export function installL4FocusNavigation(): () => void {
  const root = document.documentElement
  const onPointerDown = (): void => {
    root.toggleAttribute('data-pi-desk-pointer', true)
  }
  const onKeyDown = (event: KeyboardEvent): void => {
    if (event.isComposing || event.ctrlKey || event.altKey || event.metaKey) return
    // Esc 关闭浮层、编辑文字时移动光标，都不代表开始了键盘导航。
    const arrow = event.key.startsWith('Arrow') && !document.activeElement?.matches(':read-write')
    if (event.key === 'Tab' || arrow) root.removeAttribute('data-pi-desk-pointer')
  }
  document.addEventListener('pointerdown', onPointerDown, true)
  document.addEventListener('keydown', onKeyDown, true)
  return () => {
    document.removeEventListener('pointerdown', onPointerDown, true)
    document.removeEventListener('keydown', onKeyDown, true)
    root.removeAttribute('data-pi-desk-pointer')
  }
}
