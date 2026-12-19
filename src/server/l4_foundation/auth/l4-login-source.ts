import { AsyncLocalStorage } from 'node:async_hooks'
import { BlockList, isIP } from 'node:net'
import type { IncomingMessage } from 'node:http'
import type { L4LoginSource } from '@common/l4_foundation/l4-login-activity'

type Source = {
  peer: string | undefined
  real: string | string[] | undefined
  forwarded: string | string[] | undefined
}
declare global {
  var __piDeskLoginSource: AsyncLocalStorage<Source> | undefined
}

// 原生入口和 Next 路由加载不同模块实例；只让当前登录请求继承原始地址信息。
export function withL4LoginSource<T>(req: IncomingMessage, handle: () => T): T {
  const storage = (globalThis.__piDeskLoginSource ??= new AsyncLocalStorage<Source>())
  return storage.run(
    {
      peer: req.socket.remoteAddress,
      real: req.headers['x-real-ip'],
      forwarded: req.headers['x-forwarded-for']
    },
    handle
  )
}

function address(input: string | undefined): string | null {
  const value = input?.trim()
  if (!value || value.includes('%') || !isIP(value)) return null
  const v4 = value.slice(7)
  return value.toLowerCase().startsWith('::ffff:') && isIP(v4) === 4 ? v4 : value
}

export function resolveL4LoginIp(
  policy: L4LoginSource,
  source = globalThis.__piDeskLoginSource?.getStore()
): string | null {
  const peer = address(source?.peer)
  if (!source || !peer || policy.mode === 'connection') return peer
  const allowed = new BlockList()
  const matches = (ip: string): boolean => allowed.check(ip, isIP(ip) === 4 ? 'ipv4' : 'ipv6')
  if (policy.mode === 'selected') {
    for (const entry of policy.peers) {
      const [ip, prefix] = entry.split('/')
      const family = isIP(ip) === 4 ? 'ipv4' : 'ipv6'
      if (prefix === undefined) allowed.addAddress(ip, family)
      else allowed.addSubnet(ip, Number(prefix), family)
    }
    if (!matches(peer)) return peer
  }
  if (policy.header === 'x-real-ip')
    return typeof source.real === 'string' ? address(source.real) : null
  const chain = typeof source.forwarded === 'string' ? source.forwarded.split(',') : []
  if (policy.mode === 'all') return address(chain[0])
  for (const hop of chain.reverse()) {
    const ip = address(hop)
    if (!ip || !matches(ip)) return ip
  }
  return null
}
