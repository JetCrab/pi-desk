import 'server-only'

// 沙箱没有同源权限。快捷键由每层 iframe 逐级上报，站内导航只由最外层预览接管。
const bridge = Buffer.from(`<script>
(function () {
  if (parent === window) return;
  function notify(message) {
    parent.postMessage(message, '*');
  }
  window.addEventListener('keydown', function (event) {
    if (event.defaultPrevented || event.isComposing || event.repeat) return;
    if (event.key === 'Escape' && !event.ctrlKey && !event.altKey && !event.metaKey && !event.shiftKey) {
      event.preventDefault();
      notify('pi-desk:file-escape');
    } else if (event.key === 'Tab' && event.ctrlKey && !event.altKey && !event.metaKey) {
      event.preventDefault();
      notify('pi-desk:file-switch-pane');
    }
  });
  window.addEventListener('error', function (event) {
    var target = event.target;
    if (target && (target.src || target.href)) notify({kind: 'pi-desk:asset-error', url: target.src || target.href});
  }, true);
  window.addEventListener('message', function (event) {
    var message = event.data;
    if (message !== 'pi-desk:file-escape' && message !== 'pi-desk:file-switch-pane' && message?.kind !== 'pi-desk:asset-error') return;
    for (var i = 0; i < frames.length; i++) {
      if (event.source === frames[i]) return notify(message);
    }
  });
  if (parent !== top) return;
  window.addEventListener('click', function (event) {
    var link = event.target.closest?.('a[href]');
    if (!link || event.defaultPrevented || link.getAttribute('href').startsWith('#')) return;
    var target = new URL(link.href, document.baseURI);
    if (target.origin === location.origin && /\\.html?$/i.test(target.pathname)) {
      if (target.pathname === location.pathname && target.search === location.search && target.hash) return;
      event.preventDefault();
      notify({kind: 'pi-desk:page', url: target.href});
    }
  });
})();
</script>`)

export const L4_PREVIEW_BRIDGE_BYTES = bridge.length

export function injectL4PreviewBridge(first: Uint8Array): Uint8Array {
  // 只检查开头，后续分块按原始字节透传，避免把大型单文件应用整份解码再拼接。
  const prefix = Buffer.from(first.buffer, first.byteOffset, Math.min(first.length, 4096)).toString(
    'utf8'
  )
  const preamble = /^\s*(?:<!--[^]*?-->\s*)*(?:<!doctype[^>]*>)?/i.exec(prefix)![0]
  const offset = Buffer.byteLength(preamble)
  return Buffer.concat([first.subarray(0, offset), bridge, first.subarray(offset)])
}
