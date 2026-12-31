import fs from 'node:fs'
import path from 'node:path'

// Windows npm launchers are batch files. Resolve the installed package's
// declared JS entry point and run it with Node, without starting cmd.exe.
export function cliArgs(name, args, platform = process.platform, search = process.env.PATH) {
  if (platform !== 'win32') return [name, args]
  for (const entry of (search ?? '').split(';')) {
    const dir = entry.replace(/^"|"$/g, '')
    if (!path.isAbsolute(dir)) continue
    const exe = path.join(dir, name + '.exe')
    if (fs.existsSync(exe)) return [exe, args]
    const pkg = name === 'codex' ? '@openai/codex' : '@anthropic-ai/claude-code'
    const root = path.join(dir, 'node_modules', pkg)
    const file = path.join(root, 'package.json')
    if (!fs.existsSync(file)) continue
    const { bin } = JSON.parse(fs.readFileSync(file, 'utf8'))
    const target = typeof bin === 'string' ? bin : bin?.[name]
    if (typeof target === 'string' && /\.[cm]?js$/i.test(target))
      return [process.execPath, [path.resolve(root, target), ...args]]
  }
  throw Object.assign(Error('No native or npm installation of ' + name + ' on PATH'), { code:'ENOENT' })
}
