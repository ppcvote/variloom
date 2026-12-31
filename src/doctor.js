import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import { cliArgs } from './launch.js'

const execute = promisify(execFile)

async function probeCodex(args) {
  return execute(...cliArgs('codex', args), {
    shell: false, windowsHide: true, timeout: 5000, maxBuffer: 65536
  })
}

export async function signedIn(probe = probeCodex) {
  try {
    // CLI versions may report authentication status on stderr. Never print it.
    const { stdout, stderr } = await probe(['login', 'status'])
    return [stdout, stderr].some(s => /^logged in\b/im.test(s))
  } catch {
    return false
  }
}

export async function doctor({ node = process.versions.node, probe = probeCodex,
  port = 8188, request = fetch, log = console.log } = {}) {
  log('Node.js ' + node + (Number(node.split('.')[0]) >= 20 ? ' · OK' : ' · requires Node.js 20+'))
  try {
    const { stdout } = await probe(['--version'])
    log('Codex · installed' + (stdout.trim() ? ' (' + stdout.trim() + ')' : ''))
  } catch (error) {
    log('Codex · ' + (error.code === 'ENOENT' ? 'not found on PATH' : 'could not run codex --version'))
  }
  const host = 'http://127.0.0.1:' + port
  let status = 'unreachable'
  try {
    const res = await request(host + '/system_stats', {
      redirect: 'error', signal: AbortSignal.timeout(2500)
    })
    const stats = res.ok && await res.json()
    status = stats?.system && Array.isArray(stats.devices) ? 'running' : 'unexpected response'
  } catch { /* Optional local server. */ }
  log('ComfyUI · ' + host + ' · ' + status)
  log('Mock works locally without Codex or ComfyUI.')
}
