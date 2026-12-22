const HTML_SHORTCUT_SCRIPT = `<script>
window.addEventListener('keydown', function (event) {
  if (event.defaultPrevented || event.isComposing || event.repeat) return;
  if (event.key === 'Escape' && !event.ctrlKey && !event.altKey && !event.metaKey && !event.shiftKey) {
    event.preventDefault();
    window.parent.postMessage('pi-desk:file-escape', '*');
  } else if (event.key === 'Tab' && event.ctrlKey && !event.altKey && !event.metaKey) {
    event.preventDefault();
    window.parent.postMessage('pi-desk:file-switch-pane', '*');
  }
});
</script>`

export function buildL3FilePreviewHtml(content: string, base?: string): string {
  // sandbox iframe 是独立文档，键盘事件不会冒泡到宿主。父级只接受当前 iframe Window 的信号。
  if (!base) return `${content}\n${HTML_SHORTCUT_SCRIPT}`
  const href = base.replaceAll('&', '&amp;').replaceAll('"', '&quot;')
  const bootstrap = `<meta charset="utf-8"><meta name="referrer" content="no-referrer"><base href="${href}">
  <script>
    window.addEventListener('error',function(event){
      var target=event.target;
      if(target && (target.src || target.href)) window.parent.postMessage({kind:'pi-desk:asset-error',url:target.src || target.href},'*');
    },true);
    window.addEventListener('click',function(event){
      var link=event.target.closest && event.target.closest('a[href]');
      if(!link || event.defaultPrevented || link.getAttribute('href').startsWith('#'))return;
      var target=new URL(link.href,document.baseURI);
      if(target.origin===new URL(document.baseURI).origin && /\\.html?$/i.test(target.pathname)){
        event.preventDefault();
        window.parent.postMessage({kind:'pi-desk:page',url:target.href},'*');
      }
    });
  </script>`
  const start = content.match(/^\s*<!doctype[^>]*>/i)?.[0].length ?? 0
  return content.slice(0, start) + bootstrap + content.slice(start) + HTML_SHORTCUT_SCRIPT
}
