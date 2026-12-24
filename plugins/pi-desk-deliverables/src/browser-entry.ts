import { defineBrowserEntry } from '@jetcrab/pi-desk-sdk/browser'
import { publishDeliverablePush, resetDeliverableBrowserRuntime } from './browser-runtime.js'

export default defineBrowserEntry((plugin) => {
  const unregisterPush = plugin.onPush((message) => {
    publishDeliverablePush(message)
  })

  plugin.registerContribution('session-sidebar-tab', 'deliverables', {
    label: '会话文件',
    icon: { type: 'builtin', name: 'file' },
    load: () => import('./browser.js').then((module) => module.default)
  })

  return () => {
    unregisterPush()
    resetDeliverableBrowserRuntime()
  }
})
