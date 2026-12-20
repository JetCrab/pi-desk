// 与侧栏样式对应：文字两侧各 4px，入口之间 2px，更多按钮 32px。
export function getL2SidebarVisibleTabs(
  width: number,
  labels: readonly number[],
  selected: number
): number[] {
  const indices = labels.map((_, index) => index)
  const widths = labels.map((label) => label + 8 + 2)
  if (widths.length <= 2 || widths.reduce((sum, n) => sum + n, -2) <= width) return indices

  // 内置页签保留；当前插件优先于其他插件，超长名称由视图省略。
  const active = selected >= 2 ? selected : 2
  const visible = [0, 1, active]
  let available = width - 32 - widths[0] - widths[1] - widths[active]
  for (let i = 2; i < widths.length; i++) {
    if (i === active) continue
    if (available < widths[i]) break
    visible.push(i)
    available -= widths[i]
  }
  return visible
}

export function calculateL2SidebarShortcutLayout(
  width: number,
  // 包含末尾设置入口，宽度来自实际图文按钮。
  itemWidths: readonly number[]
): { iconsOnly: boolean; visibleApplicationCount: number } {
  const applicationCount = itemWidths.length - 1
  const gap = 2
  const required = itemWidths.reduce((sum, itemWidth) => sum + itemWidth, applicationCount * gap)
  const iconsOnly = required > width
  const capacity = Math.floor((width + gap) / (32 + gap))
  return {
    iconsOnly,
    visibleApplicationCount:
      iconsOnly && capacity < itemWidths.length ? Math.max(0, capacity - 2) : applicationCount
  }
}

export function getL2SidebarPinnedRows(listHeight: number, rowHeight: number): number {
  if (!rowHeight) return 0
  // 标题和紧凑会话行等高，共享列表可用高度的三分之一。
  return Math.min(4, Math.max(0, Math.floor(listHeight / (3 * rowHeight)) - 1))
}
