use crate::{logging, runtime::ShellState};
use std::path::{Path, PathBuf};
use tauri::{Manager, Window};

fn choose_file(window: &Window, suggested: &Path) -> Option<PathBuf> {
    let mut dialog = rfd::FileDialog::new().set_parent(window);
    if let Some(name) = suggested.file_name() {
        dialog = dialog.set_file_name(name.to_string_lossy());
    }
    if let Some(ext) = suggested.extension().and_then(|ext| ext.to_str()) {
        dialog = dialog.add_filter(ext.to_uppercase(), &[ext]);
    }
    dialog.save_file()
}

fn failed(window: &Window, reason: &str) {
    let state = window.state::<ShellState>();
    logging::write(
        &state.log_path,
        "download-failed",
        &format!("label={} reason={reason}", window.label()),
    );
    rfd::MessageDialog::new()
        .set_parent(window)
        .set_level(rfd::MessageLevel::Error)
        .set_title("保存失败")
        .set_description("文件未能保存，请检查网络和保存位置后重试。")
        .show();
}

#[cfg(windows)]
pub(crate) fn install(
    webview: &webview2_com::Microsoft::Web::WebView2::Win32::ICoreWebView2,
    window: Window,
) -> windows_core::Result<()> {
    use webview2_com::Microsoft::Web::WebView2::Win32::{
        ICoreWebView2_4, COREWEBVIEW2_DOWNLOAD_INTERRUPT_REASON_NONE,
        COREWEBVIEW2_DOWNLOAD_STATE_INTERRUPTED,
    };
    use webview2_com::{take_pwstr, DownloadStartingEventHandler, StateChangedEventHandler};
    use windows_core::{Interface, HSTRING, PWSTR};

    let handler = DownloadStartingEventHandler::create(Box::new(move |_, args| unsafe {
        let Some(args) = args else {
            return Ok(());
        };
        args.SetHandled(true)?;
        let operation = args.DownloadOperation()?;
        // WebView2 断流重试会带着上次中断原因再发 DownloadStarting，Tauri 的 Requested 不包含它。
        let mut reason = COREWEBVIEW2_DOWNLOAD_INTERRUPT_REASON_NONE;
        operation.InterruptReason(&mut reason)?;
        if reason != COREWEBVIEW2_DOWNLOAD_INTERRUPT_REASON_NONE {
            args.SetCancel(true)?;
            failed(&window, &reason.0.to_string());
            return Ok(());
        }
        let mut path = PWSTR::null();
        args.ResultFilePath(&mut path)?;
        let Some(path) = choose_file(&window, Path::new(&take_pwstr(path))) else {
            return args.SetCancel(true);
        };
        args.SetResultFilePath(&HSTRING::from(path.as_os_str()))?;
        let parent = window.clone();
        let changed = StateChangedEventHandler::create(Box::new(move |operation, _| {
            if let Some(operation) = operation {
                let mut state = Default::default();
                operation.State(&mut state)?;
                if state == COREWEBVIEW2_DOWNLOAD_STATE_INTERRUPTED {
                    let mut reason = COREWEBVIEW2_DOWNLOAD_INTERRUPT_REASON_NONE;
                    operation.InterruptReason(&mut reason)?;
                    failed(&parent, &reason.0.to_string());
                }
            }
            Ok(())
        }));
        operation.add_StateChanged(&changed, &mut 0)
    }));
    unsafe {
        webview
            .cast::<ICoreWebView2_4>()?
            .add_DownloadStarting(&handler, &mut 0)
    }
}

#[cfg(not(windows))]
pub(crate) fn handler() -> impl Fn(tauri::Webview, tauri::webview::DownloadEvent<'_>) -> bool {
    use tauri::webview::DownloadEvent;

    // WebKit 可能把取消另存为也报告为下载失败，只跟踪已选定目标的下载。
    let active = std::sync::Mutex::new(Vec::<url::Url>::new());
    move |view, event| match event {
        DownloadEvent::Requested { url, destination } => {
            let Some(path) = choose_file(&view.window(), destination) else {
                return false;
            };
            *destination = path;
            active.lock().unwrap().push(url);
            true
        }
        DownloadEvent::Finished { url, success, .. } => {
            let mut downloads = active.lock().unwrap();
            if let Some(index) = downloads.iter().position(|item| item == &url) {
                downloads.swap_remove(index);
                drop(downloads);
                if !success {
                    failed(&view.window(), "WebKit");
                }
            }
            true
        }
        _ => true,
    }
}
