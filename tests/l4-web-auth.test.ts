import assert from 'node:assert/strict'
import test from 'node:test'
import {
  L2AuthLoginRequestSchema,
  L2AuthNewPasswordSchema,
  L2AuthLogoutRequestSchema,
  L2AuthSettingsGetRequestSchema,
  L2AuthSettingsReplaceRequestSchema
} from '../src/common/l2_biz/auth/l2-auth-contract'
import {
  areL4WebAuthSecretsEqual,
  createL4WebAuthCookieHeader,
  createL4WebAuthSessionToken,
  isValidL4WebAuthSessionToken,
  readL4WebAuthCookie,
  shouldUseL4SecureWebCookie
} from '../src/server/l4_foundation/auth/l4-web-auth'

import { resolveL4LoginIp } from '../src/server/l4_foundation/auth/l4-login-source'

const PASSWORD = 'Test-only password 42!'

test('来源 IP 使用直接地址或指定策略，不信任未选择入口，缺失值不猜测', () => {
  const input = {
    peer: '::ffff:127.0.0.1',
    real: '192.0.2.3',
    forwarded: '192.0.2.8, 2001:db8::3, 10.3.2.1'
  }
  assert.equal(resolveL4LoginIp({ mode: 'connection' }, input), '127.0.0.1')
  assert.equal(
    resolveL4LoginIp({ mode: 'selected', header: 'x-real-ip', peers: ['10.0.0.0/8'] }, input),
    '127.0.0.1'
  )
  assert.equal(
    resolveL4LoginIp(
      { mode: 'selected', header: 'x-forwarded-for', peers: ['127.0.0.1', '10.0.0.0/8'] },
      input
    ),
    '2001:db8::3'
  )
  assert.equal(resolveL4LoginIp({ mode: 'all', header: 'x-forwarded-for' }, input), '192.0.2.8')
  assert.equal(resolveL4LoginIp({ mode: 'all', header: 'x-real-ip' }, input), '192.0.2.3')
  assert.equal(
    resolveL4LoginIp({ mode: 'all', header: 'x-real-ip' }, { ...input, real: 'not-an-ip' }),
    null
  )
  assert.equal(
    resolveL4LoginIp(
      { mode: 'all', header: 'x-forwarded-for' },
      { ...input, forwarded: undefined }
    ),
    null
  )
})

test('登录与设置仅接收密码并拒绝用户名及额外字段', () => {
  assert.equal(L2AuthLoginRequestSchema.safeParse({ password: PASSWORD }).success, true)
  assert.equal(L2AuthLoginRequestSchema.safeParse({ password: '' }).success, false)
  assert.equal(
    L2AuthLoginRequestSchema.safeParse({ username: 'legacy', password: PASSWORD }).success,
    false
  )
  assert.equal(
    L2AuthLoginRequestSchema.safeParse({ password: PASSWORD, remember: true }).success,
    false
  )
  assert.equal(L2AuthLogoutRequestSchema.safeParse({}).success, true)
  assert.equal(L2AuthLogoutRequestSchema.safeParse({ clientId: 'other' }).success, false)
  assert.equal(L2AuthSettingsGetRequestSchema.safeParse({}).success, true)
  assert.equal(L2AuthSettingsReplaceRequestSchema.safeParse({ password: PASSWORD }).success, true)
  assert.equal(L2AuthSettingsReplaceRequestSchema.safeParse({ password: 'short' }).success, false)
  assert.equal(L2AuthSettingsReplaceRequestSchema.safeParse({ password: null }).success, true)
  assert.equal(L2AuthSettingsReplaceRequestSchema.safeParse({ username: null }).success, false)
})

test('新密码为12–64位且满足三类字符，旧短密码仍可登录', () => {
  for (const password of [
    'OnlylettersHere',
    '123456789012',
    'Abcdefghij1',
    ' abcDEF123456',
    'abcDEF123456 ',
    'abcDEF123456\n',
    'abcDEF123456\t',
    'abcDEF123456\u200b',
    `Ab1${'x'.repeat(62)}`
  ]) {
    assert.equal(
      L2AuthNewPasswordSchema.safeParse(password).success,
      false,
      JSON.stringify(password)
    )
  }
  for (const password of [
    'Abcdefghijk1',
    'abcdefghij1!',
    'ABCDEFGHIJ1!',
    'Abcdefghijk!',
    'Abcd efgh12!',
    'Password123!',
    `Ab1${'x'.repeat(61)}`
  ]) {
    assert.equal(
      L2AuthNewPasswordSchema.safeParse(password).success,
      true,
      JSON.stringify(password)
    )
  }
  assert.equal(L2AuthLoginRequestSchema.safeParse({ password: 'old-pass' }).success, true)
  assert.equal(
    L2AuthSettingsReplaceRequestSchema.safeParse({ password: 'old-pass' }).success,
    false
  )
})

test('登录和设置请求允许64位密码并拒绝超长密码', () => {
  for (const [length, accepted] of [
    [64, true],
    [65, false],
    [256, false],
    [1000, false]
  ] as const) {
    const input = { password: `Ab1${'x'.repeat(length - 3)}` }
    assert.equal(L2AuthLoginRequestSchema.safeParse(input).success, accepted, `${length}位登录密码`)
    assert.equal(
      L2AuthSettingsReplaceRequestSchema.safeParse(input).success,
      accepted,
      `${length}位设置密码`
    )
  }
})

test('签名会话绑定密钥、校验过期时间并安全解析 Cookie', () => {
  const now = 1_700_000_000_000
  const token = createL4WebAuthSessionToken('secret', 60, now)

  assert.equal(areL4WebAuthSecretsEqual('账号', '账号'), true)
  assert.equal(areL4WebAuthSecretsEqual('账号', '其他'), false)
  assert.equal(isValidL4WebAuthSessionToken(token, 'secret', now), true)
  assert.equal(isValidL4WebAuthSessionToken(token, 'changed', now), false)
  assert.equal(isValidL4WebAuthSessionToken(token, 'secret', now + 60_001), false)
  assert.equal(isValidL4WebAuthSessionToken(`${token}0`, 'secret', now), false)
  assert.equal(readL4WebAuthCookie(`other=1; pi-desk-session=${token}`, 'pi-desk-session'), token)

  assert.equal(shouldUseL4SecureWebCookie('https://pi-desk.test/login', null), true)
  assert.equal(shouldUseL4SecureWebCookie('http://pi-desk.test/login', 'https'), true)
  assert.equal(shouldUseL4SecureWebCookie('http://pi-desk.test/login', 'http, https'), false)
  assert.equal(
    createL4WebAuthCookieHeader('pi-desk-session', token, 60, true),
    `pi-desk-session=${token}; Path=/; Max-Age=60; HttpOnly; SameSite=Strict; Secure`
  )
  assert.equal(
    createL4WebAuthCookieHeader('pi-desk-session', '', 0, true),
    'pi-desk-session=; Path=/; Max-Age=0; HttpOnly; SameSite=Strict; Secure'
  )
})
