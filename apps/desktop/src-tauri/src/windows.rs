use crate::{logging, reminder, runtime::ShellState, tunnels, window_chrome};
use std::collections::HashMap;
use std::path::PathBuf;
use std::sync::atomic::{AtomicBool, AtomicU64, Ordering};
use std::sync::{Arc, Mutex};
use tauri::webview::NewWindowResponse;
use tauri::{AppHandle, Manager, WebviewUrl, WebviewWindow, WebviewWindowBuilder, WindowEvent};
use url::Url;

struct BrowserWindow {
    label: String,
    target: String,
    invalid: Arc<AtomicBool>,
}

pub struct WindowRegistry {
    labels: Mutex<HashMap<String, BrowserWindow>>,
    sequence: AtomicU64,
    data_directory: PathBuf,
}

impl WindowRegistry {
    pub fn new(data_directory: PathBuf) -> Self {
        Self {
            labels: Mutex::new(HashMap::new()),
            sequence: AtomicU64::new(1),
            data_directory,
        }
    }
}

#[cfg(windows)]
pub(crate) fn window_origin(app: &AppHandle, label: &str) -> Option<url::Origin> {
    if label == "control" {
        // Windows 默认将 bundled 页面映射到 http://tauri.localhost。
        return Some(
            Url::parse("http://tauri.localhost")
                .expect("Tauri 内置页面地址无效")
                .origin(),
        );
    }
    let state = app.state::<ShellState>();
    let labels = state.windows.labels.lock().ok()?;
    let window = labels.values().find(|window| window.label == label)?;
    Url::parse(&window.target).ok().map(|url| url.origin())
}

pub(crate) fn reminder_origin(app: &AppHandle, label: &str) -> Option<url::Origin> {
    workspace_origin(app, label)
}

pub(crate) fn workspace_origin(app: &AppHandle, label: &str) -> Option<url::Origin> {
    if !label.starts_with("browser-") || label.starts_with("browser-preview-") {
        return None;
    }
    let state = app.state::<ShellState>();
    let labels = state.windows.labels.lock().ok()?;
    let window = labels.values().find(|window| window.label == label)?;
    if window.invalid.load(Ordering::Acquire) {
        return None;
    }
    Url::parse(&window.target).ok().map(|url| url.origin())
}

pub fn open_control(app: &AppHandle) -> Result<(), String> {
    if let Some(window) = app.get_webview_window("control") {
        return show(&window);
    }
    let navigate_app = app.clone();
    let builder = WebviewWindowBuilder::new(app, "control", WebviewUrl::App("index.html".into()))
        .title("Pi Desk")
        .inner_size(960.0, 720.0)
        .min_inner_size(720.0, 560.0)
        .on_navigation(move |_| {
            if let Some(window) = navigate_app.get_webview_window("control") {
                window_chrome::restore(&window, "navigation");
            }
            true
        })
        .on_page_load(|window, payload| {
            if matches!(payload.event(), tauri::webview::PageLoadEvent::Started) {
                window_chrome::restore(&window, "page-started");
            }
            let state = window.app_handle().state::<ShellState>();
            logging::write(
                &state.log_path,
                "control-page-load",
                &format!("event={:?} url={}", payload.event(), payload.url()),
            );
        });
    #[cfg(not(windows))]
    let builder = builder.on_download(crate::webview_download::handler());
    #[cfg(windows)]
    let builder = builder.initialization_script(include_str!("window-chrome.js"));
    let window = builder
        .build()
        .map_err(|error| format!("打开控制中心失败：{error}"))?;
    #[cfg(windows)]
    watch_process(&window, None)?;
    let hidden = window.clone();
    window.on_window_event(move |event| {
        if let WindowEvent::CloseRequested { api, .. } = event {
            api.prevent_close();
            let _ = hidden.hide();
        }
    });
    show(&window)
}

fn show(window: &WebviewWindow) -> Result<(), String> {
    let state = window.app_handle().state::<ShellState>();
    logging::write(
        &state.log_path,
        "window-show",
        &format!("label={} source=user", window.label()),
    );
    window
        .unminimize()
        .map_err(|error| format!("恢复窗口失败：{error}"))?;
    window
        .show()
        .map_err(|error| format!("显示窗口失败：{error}"))?;
    window
        .set_focus()
        .map_err(|error| format!("聚焦窗口失败：{error}"))
}

pub fn open_browser(app: &AppHandle, value: &str) -> Result<(), String> {
    let url = Url::parse(value).map_err(|_| "网页地址无效".to_string())?;
    open_page(app, value, url, false)
}

pub fn open_preview(app: &AppHandle, target: &str, url: &Url) -> Result<(), String> {
    open_page(app, target, url.clone(), true)
}

fn open_page(app: &AppHandle, value: &str, url: Url, preview: bool) -> Result<(), String> {
    let state = app.state::<ShellState>();
    let registry = &state.windows;
    // 同一网址串行创建工作台；临时预览始终创建新窗口。
    let mut labels = registry
        .labels
        .lock()
        .map_err(|_| "窗口状态不可用".to_string())?;
    if state.closing.load(Ordering::Acquire) {
        return Err("桌面程序正在退出".into());
    }
    if preview && state.config()?.target(value).is_none() {
        return Err("网址配置不存在".into());
    }
    if let Some((window, invalid)) = labels
        .get(value)
        .filter(|_| !preview)
        .and_then(|registered| {
            app.get_webview_window(&registered.label)
                .map(|window| (window, registered.invalid.load(Ordering::Acquire)))
        })
    {
        if !invalid {
            return show(&window);
        }
        labels.remove(value);
        drop(labels);
        logging::write(
            &state.log_path,
            "browser-recreate",
            &format!("label={} url={value}", window.label()),
        );
        window
            .destroy()
            .map_err(|error| format!("释放失效网页窗口失败：{error}"))?;
        return open_browser(app, value);
    }
    let label = format!(
        "browser-{}{}",
        if preview { "preview-" } else { "" },
        registry.sequence.fetch_add(1, Ordering::Relaxed)
    );
    let key = if preview {
        label.clone()
    } else {
        value.to_string()
    };
    let origin = url.origin();
    let popup_origin = origin.clone();
    let navigate_app = app.clone();
    let navigate_label = label.clone();
    let popup_app = app.clone();
    let popup_label = label.clone();
    let popup_target = value.to_string();
    let invalid = Arc::new(AtomicBool::new(false));
    let reminder_script = reminder::script(&url.origin());
    let builder = WebviewWindowBuilder::new(app, &label, WebviewUrl::External(url.clone()))
        .title("Pi Desk")
        .inner_size(1280.0, 820.0)
        .min_inner_size(720.0, 480.0)
        .on_document_title_changed(move |window, title| {
            if !preview || title.trim().is_empty() {
                return;
            }
            if let Err(error) = window.set_title(&title) {
                let state = window.app_handle().state::<ShellState>();
                logging::write(
                    &state.log_path,
                    "preview-title-update-failed",
                    &format!("label={} error={error}", window.label()),
                );
            }
        })
        .on_navigation(move |next| {
            let accepted = if next.origin() == origin {
                true
            } else if !matches!(next.scheme(), "http" | "https") {
                let state = navigate_app.state::<ShellState>();
                logging::write(&state.log_path, "browser-navigation-denied", next.as_str());
                false
            } else {
                open_external(&navigate_app, next, "navigation").is_err()
            };
            if accepted {
                tunnels::invalidate(&navigate_app, &navigate_label);
                if let Some(window) = navigate_app.get_webview_window(&navigate_label) {
                    window_chrome::restore(&window, "navigation");
                    if !preview {
                        reminder::clear(&window);
                    }
                }
            }
            accepted
        })
        .on_new_window(move |next, _| {
            let state = popup_app.state::<ShellState>();
            let supported = matches!(next.scheme(), "http" | "https");
            logging::write(
                &state.log_path,
                "browser-new-window-request",
                &format!("label={popup_label} url={next} supported={supported}"),
            );
            if !supported {
                return NewWindowResponse::Deny;
            }
            if next.origin() == popup_origin && next.path() == "/project-preview" {
                let app = popup_app.clone();
                let target = popup_target.clone();
                // WebView 回调不阻塞等待另一个 WebView 在主线程创建。
                tauri::async_runtime::spawn_blocking(move || {
                    if let Err(error) = open_preview(&app, &target, &next) {
                        let state = app.state::<ShellState>();
                        logging::write(&state.log_path, "preview-open-failed", &error);
                    }
                });
                return NewWindowResponse::Deny;
            }
            if open_external(&popup_app, &next, "new-window").is_ok() {
                NewWindowResponse::Deny
            } else {
                NewWindowResponse::Allow
            }
        })
        .on_page_load(move |window, payload| {
            if matches!(payload.event(), tauri::webview::PageLoadEvent::Started) {
                tunnels::invalidate(window.app_handle(), window.label());
                window_chrome::restore(&window, "page-started");
                if !preview {
                    reminder::clear(&window);
                }
            }
            #[cfg(any(windows, target_os = "macos"))]
            if !preview && matches!(payload.event(), tauri::webview::PageLoadEvent::Finished) {
                if let Err(error) = tunnels::inject(&window) {
                    tunnels::failed(window.app_handle(), window.label(), &error);
                }
                if let Err(error) = window.eval(&reminder_script) {
                    let state = window.app_handle().state::<ShellState>();
                    logging::write(
                        &state.log_path,
                        "reminder-injection-failed",
                        &error.to_string(),
                    );
                }
            }
            let state = window.app_handle().state::<ShellState>();
            logging::write(
                &state.log_path,
                "browser-page-load",
                &format!(
                    "label={} event={:?} url={}",
                    window.label(),
                    payload.event(),
                    payload.url()
                ),
            );
        });
    #[cfg(any(windows, target_os = "macos"))]
    let builder = if preview {
        builder
    } else {
        builder.initialization_script(tunnels::script(&url.origin(), None))
    };
    #[cfg(windows)]
    let builder = builder.initialization_script(include_str!("window-chrome.js"));
    #[cfg(not(windows))]
    let builder = builder.on_download(crate::webview_download::handler());
    #[cfg(not(target_os = "macos"))]
    let builder = builder.data_directory(registry.data_directory.clone());
    let window = builder
        .build()
        .map_err(|error| format!("创建网页窗口失败：{error}"))?;
    #[cfg(windows)]
    watch_process(&window, Some(invalid.clone()))?;
    labels.insert(
        key.clone(),
        BrowserWindow {
            label: label.clone(),
            target: value.to_string(),
            invalid,
        },
    );
    drop(labels);
    if !preview {
        reminder::install(&window)?;
        tunnels::install(&window)?;
    }
    let app_for_close = app.clone();
    let target = value.to_string();
    let hidden = window.clone();
    window.on_window_event(move |event| {
        if !preview && matches!(event, WindowEvent::Focused(true) | WindowEvent::Destroyed) {
            reminder::clear(&hidden);
        }
        if let WindowEvent::CloseRequested { api, .. } = event {
            if preview {
                return;
            }
            api.prevent_close();
            let _ = hidden.hide();
            if let Err(error) = crate::runtime::workspace_window_closed(&app_for_close) {
                let state = app_for_close.state::<ShellState>();
                logging::write(&state.log_path, "workspace-close-failed", &error);
            }
        }
        if matches!(event, WindowEvent::Destroyed) {
            tunnels::invalidate(&app_for_close, &label);
            let state = app_for_close.state::<ShellState>();
            if let Ok(mut labels) = state.windows.labels.lock() {
                if labels.get(&key).map(|registered| &registered.label) == Some(&label) {
                    labels.remove(&key);
                }
            }
            logging::write(
                &state.log_path,
                "browser-destroyed",
                &format!("label={label} url={target} preview={preview}"),
            );
        }
    });
    logging::write(
        &state.log_path,
        "browser-open",
        &format!("label={} url={url} preview={preview}", window.label()),
    );
    show(&window)
}

pub fn remove(app: &AppHandle, url: &str) {
    remove_matching(app, |window| window.target == url);
}

pub fn remove_all(app: &AppHandle) {
    remove_matching(app, |_| true);
}

fn remove_matching(app: &AppHandle, matches: impl Fn(&BrowserWindow) -> bool) {
    let state = app.state::<ShellState>();
    let labels = state
        .windows
        .labels
        .lock()
        .map(|mut labels| {
            let mut removed = Vec::new();
            labels.retain(|_, window| {
                if matches(window) {
                    removed.push(window.label.clone());
                    false
                } else {
                    true
                }
            });
            removed
        })
        .unwrap_or_default();
    for label in labels {
        tunnels::invalidate(app, &label);
        if let Some(window) = app.get_webview_window(&label) {
            if let Err(error) = window.destroy() {
                logging::write(
                    &state.log_path,
                    "browser-destroy-failed",
                    &format!("label={label} error={error}"),
                );
            }
        }
    }
}

#[cfg(windows)]
fn watch_process(window: &WebviewWindow, invalid: Option<Arc<AtomicBool>>) -> Result<(), String> {
    use webview2_com::Microsoft::Web::WebView2::Win32::{
        COREWEBVIEW2_PROCESS_FAILED_KIND_BROWSER_PROCESS_EXITED,
        COREWEBVIEW2_PROCESS_FAILED_KIND_RENDER_PROCESS_EXITED,
    };
    use webview2_com::ProcessFailedEventHandler;

    let app = window.app_handle().clone();
    let label = window.label().to_string();
    let parent = window.as_ref().window();
    window
        .with_webview(move |platform| {
            let result = unsafe {
                platform.controller().CoreWebView2().and_then(|webview| {
                    if let Err(error) = crate::webview_download::install(&webview, parent) {
                        let state = app.state::<ShellState>();
                        logging::write(&state.log_path, "download-handler-failed", &error.to_string());
                    }
                    let event_app = app.clone();
                    let event_label = label.clone();
                    let handler = ProcessFailedEventHandler::create(Box::new(move |_, args| {
                        let Some(args) = args else {
                            return Ok(());
                        };
                        let mut kind = COREWEBVIEW2_PROCESS_FAILED_KIND_BROWSER_PROCESS_EXITED;
                        args.ProcessFailedKind(&mut kind)?;
                        let requires_recreation = matches!(
                            kind,
                            COREWEBVIEW2_PROCESS_FAILED_KIND_BROWSER_PROCESS_EXITED
                                | COREWEBVIEW2_PROCESS_FAILED_KIND_RENDER_PROCESS_EXITED
                        );
                        if requires_recreation {
                            tunnels::invalidate(&event_app, &event_label);
                            if let Some(invalid) = &invalid {
                                invalid.store(true, Ordering::Release);
                            }
                            if let Some(window) = event_app.get_webview_window(&event_label) {
                                window_chrome::restore(&window, "process-failed");
                                reminder::clear(&window);
                            }
                        }
                        let state = event_app.state::<ShellState>();
                        logging::write(
                            &state.log_path,
                            "browser-process-failed",
                            &format!(
                                "label={event_label} kind={} requires_recreation={requires_recreation}",
                                kind.0
                            ),
                        );
                        Ok(())
                    }));
                    let mut token = 0;
                    webview.add_ProcessFailed(&handler, &mut token)
                })
            };
            if let Err(error) = result {
                let state = app.state::<ShellState>();
                logging::write(
                    &state.log_path,
                    "browser-process-watch-failed",
                    &format!("label={label} error={error}"),
                );
            }
        })
        .map_err(|error| format!("监听网页进程失败：{error}"))
}

pub fn open_external(app: &AppHandle, url: &Url, source: &str) -> Result<(), String> {
    let state = app.state::<ShellState>();
    match webbrowser::open(url.as_str()) {
        Ok(()) => {
            logging::write(
                &state.log_path,
                "browser-external-open",
                &format!("source={source} url={url}"),
            );
            Ok(())
        }
        Err(error) => {
            logging::write(
                &state.log_path,
                "browser-external-open-failed",
                &format!("source={source} url={url} error={error}"),
            );
            Err(format!("无法使用系统默认浏览器打开 {url}：{error}"))
        }
    }
}
