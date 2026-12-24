// 在 Tailwind 展开后统一处理，包含 :has() 等嵌套条件，保留类名中的转义冒号。
module.exports = function focusVisible() {
  return {
    postcssPlugin: 'pi-desk-focus-visible',
    OnceExit(root) {
      root.walkRules(/:focus-visible/, (rule) => {
        rule.selector = rule.selector.replace(
          /(?<!\\):focus-visible\b/g,
          ':focus-visible:where(:not([data-pi-desk-pointer] *), :read-write)'
        )
      })
    }
  }
}

module.exports.postcss = true
