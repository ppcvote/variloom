import fs from 'node:fs'
import path from 'node:path'
import { randomUUID } from 'node:crypto'

// Resolve both separator styles on every platform. Reject drive-relative,
// device, stream, link and traversal spellings before touching a target.
export function local(name, directory = false) {
  if (typeof name !== 'string' || !name) throw Error('Missing local path')
  let target = process.cwd()
  for (const part of name.split(/[\\/]/)) {
    if (part === '.') continue
    if (!part || /[<>:"|?*\x00-\x1f]|[. ]$/.test(part) ||
        /^(con|prn|aux|nul|com[0-9]|lpt[0-9])(\.|$)/i.test(part)) throw Error('Unsafe path: ' + name)
    target = path.join(target, part)
    const stat = fs.lstatSync(target, { throwIfNoEntry: false })
    if (stat?.isSymbolicLink() || (stat && !stat.isDirectory() && (!stat.isFile() || stat.nlink > 1)))
      throw Error('Unsafe link or device: ' + name)
    if (!stat && directory) fs.mkdirSync(target)
  }
  return target
}

export const read = name => fs.readFileSync(local(name), 'utf8').replace(/^\uFEFF/, '')
export const json = value => JSON.stringify(value, null, 2) + '\n'

export function checkNewRecipe(name) {
  if (!name.endsWith('.json')) throw Error('Use a new .json file')
  const file = local(name)
  if (fs.existsSync(file)) throw Error('EEXIST: choose another --out file for ' + name)
  if (!fs.statSync(path.dirname(file)).isDirectory()) throw Error('Missing output directory')
  return file
}

export function createRecipe(name, data) {
  fs.writeFileSync(checkNewRecipe(name), json(data), { flag: 'wx' })
}

export function atomic(name, contents) {
  const file = local(name), tmp = file + '.' + randomUUID()
  const fd = fs.openSync(tmp, 'wx')
  try {
    try {
      if (typeof contents === 'string' || Buffer.isBuffer(contents)) fs.writeFileSync(fd, contents)
      else for (const part of contents) fs.writeFileSync(fd, part)
    } finally {
      fs.closeSync(fd)
    }
    fs.renameSync(tmp, file)
  } catch (error) {
    fs.unlinkSync(tmp)
    throw error
  }
}
