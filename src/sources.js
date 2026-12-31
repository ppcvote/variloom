import { execFile } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { setTimeout as sleep } from 'node:timers/promises'
import { hash, record } from './recipe.js'
import { read } from './files.js'
import { mock } from './mock.js'
import { codex, stop } from './codex.js'

export function invoke(file, args, input) {
  return new Promise((resolve, reject) => {
    const p = execFile(file, args, { shell: false, encoding: 'buffer', windowsHide: true,
      timeout: 600000, maxBuffer: 64 * 1024 * 1024 }, (err, stdout, stderr) => {
      if (!err) return resolve(stdout)
      const error = Error((stderr.toString().trim() || err.message).slice(-2048))
      error.code = err.code
      if (err.code === 75 || err.killed) error.stop = true
      reject(error)
    })
    p.stdin.on('error', () => {}) // execFile reports early process exits.
    p.stdin.end(input)
  })
}

export function command(settings, run = invoke) {
  if (!record(settings) || typeof settings.file !== 'string' || !path.isAbsolute(settings.file) ||
      !Array.isArray(settings.args) || !settings.args.every(x => typeof x === 'string'))
    throw Error('Set command.file (absolute executable) and command.args in ~/.variloom.json')
  return job => run(settings.file, settings.args, job.prompt)
}

export function comfy(config, workflow, request = fetch, delay = sleep) {
  const { port = 8188, prompt, seed, output } = config
  if (!Number.isInteger(port) || port < 1 || port > 65535 || !Object.hasOwn(workflow, output))
    throw Error('Check ComfyUI port and output node')
  function set(graph, target, value) {
    if (!Array.isArray(target) || target.length !== 2 || !target.every(s => typeof s === 'string') ||
        !Object.hasOwn(graph, target[0]) || !record(graph[target[0]].inputs) ||
        !Object.hasOwn(graph[target[0]].inputs, target[1])) throw Error('Unknown ComfyUI field ' + JSON.stringify(target))
    graph[target[0]].inputs[target[1]] = value
  }
  const check = structuredClone(workflow)
  set(check, prompt, '')
  if (seed) set(check, seed, 0)
  async function api(route, options) {
    const res = await request('http://127.0.0.1:' + port + route,
      { ...options, redirect: 'error', signal: AbortSignal.timeout(60000) })
    if (!res.ok) throw Error('ComfyUI HTTP ' + res.status + ' ' + (await res.text()).slice(0,512))
    return res
  }
  return async job => {
    const graph = structuredClone(workflow)
    set(graph, prompt, job.prompt)
    if (seed) set(graph, seed, job.seed)
    const response = await api('/prompt', { method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ prompt: graph }) })
    const { prompt_id: id } = await response.json()
    if (typeof id !== 'string' || !/^[\w-]+$/.test(id)) throw Error('Missing ComfyUI prompt_id')
    for (let i = 0; i < 600; i++) {
      const history = await (await api('/history/' + id)).json()
      const entry = history[id]
      if (entry?.status?.status_str === 'error') throw Error('ComfyUI execution failed: ' + JSON.stringify(entry.status.messages).slice(-512))
      const img = entry?.outputs?.[output]?.images?.[0]
      if (img) {
        const query = new URLSearchParams({ filename: img.filename, subfolder: img.subfolder || '', type: img.type || 'output' })
        return Buffer.from(await (await api('/view?' + query)).arrayBuffer())
      }
      if (entry?.status?.completed) throw stop('ComfyUI output contains no image at node ' + output)
      await delay(1000)
    }
    throw stop('Check ComfyUI queue before resuming: ' + id)
  }
}

export function source(name) {
  if (name === 'mock') return { name, generate: mock }
  if (name === 'codex') return { name, generate: codex }
  if (!['command', 'comfyui'].includes(name)) throw Error('Unknown source ' + name)
  const file = path.join(os.homedir(), '.variloom.json')
  const stat = fs.lstatSync(file)
  if (!stat.isFile() || stat.nlink !== 1) throw Error('Expected personal settings in ' + file)
  const config = JSON.parse(fs.readFileSync(file, 'utf8').replace(/^\uFEFF/, ''))[name]
  if (!record(config)) throw Error('Missing ' + name + ' in ' + file)
  if (name === 'command') return { name, key: hash(config), generate: command(config) }
  const workflow = JSON.parse(read(config.workflow))
  return { name, key: hash([config, workflow]), generate: comfy(config, workflow) }
}
