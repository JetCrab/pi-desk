import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { join } from 'node:path'
import { setTimeout as delay } from 'node:timers/promises'

export function attachWindowsInstallJob(workerId, token) {
  const helper = spawn(
    'powershell.exe',
    [
      '-NoProfile',
      '-NonInteractive',
      '-ExecutionPolicy',
      'Bypass',
      '-File',
      join(import.meta.dirname, 'npm-install-windows-job.ps1'),
      '-WorkerId',
      String(workerId),
      '-WorkerToken',
      token
    ],
    { windowsHide: true, stdio: ['pipe', 'pipe', 'pipe'] }
  )
  let stdout = ''
  let stderr = ''
  const closed = once(helper, 'close')
  helper.stdin.on('error', () => {
    // 提前退出时用 close 的退出码和 stderr 诊断，不用 EPIPE 覆盖原错误。
  })
  helper.stderr.setEncoding('utf8').on('data', (chunk) => {
    stderr = `${stderr}${chunk}`.slice(-4000)
  })
  const started = new Promise((resolve) => {
    helper.stdout.setEncoding('utf8').on('data', (chunk) => {
      stdout += chunk
      if (stdout.startsWith('ready\r\n') || stdout.startsWith('ready\n')) resolve()
    })
  })
  const failure = (code) =>
    new Error(`Windows 验收 Job 失败：worker=${workerId}，code=${code}\n${stderr.trim()}`)
  return {
    ready: Promise.race([
      started,
      closed.then(([code]) => {
        throw failure(code)
      })
    ]),
    async stop() {
      helper.stdin.end()
      try {
        const [code] = await Promise.race([
          closed,
          delay(12_000, undefined, { ref: false }).then(() => {
            throw new Error(`Windows 验收 Job 未在 12 秒内释放：worker=${workerId}`)
          })
        ])
        const released = stdout.match(/^released (\d+)\r?$/m)
        if (code !== 0 || !released) throw failure(code)
        return Number(released[1])
      } finally {
        if (helper.exitCode === null && helper.signalCode === null) helper.kill()
        helper.stdout.destroy()
        helper.stderr.destroy()
      }
    }
  }
}
