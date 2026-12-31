import { createHash } from 'node:crypto'

export const hash = value => createHash('sha256').update(JSON.stringify(value)).digest('hex').slice(0, 16)
export const record = x => x !== null && typeof x === 'object' && !Array.isArray(x)
const label = x => typeof x === 'string' && x.trim() && x.length <= 2048
const keyName = x => /^[\p{L}_][\p{L}\p{N}_-]{0,63}$/u.test(x) &&
  !['constructor', 'prototype', '__proto__'].includes(x)

// JSON.parse checks syntax. Walk the validated tokens once to locate each value,
// including repeated strings, escaped keys and several properties on one line.
function locate(text) {
  const lines = new Map()
  const tokens = text.matchAll(/"(?:\\.|[^"\\])*"|[{}\[\]]|[^,\s:{}\[\]"]+/g)
  let line = 1, offset = 0
  function next() {
    const token = tokens.next().value
    line += text.slice(offset, token.index).split('\n').length - 1
    offset = token.index
    return token[0]
  }
  function walk(path, token) {
    if (path.length > 32) throw Error('line ' + line + ': excessive nesting')
    const id = JSON.stringify(path)
    if (lines.has(id)) throw Error('line ' + line + ': duplicate ' + path.at(-1))
    lines.set(id, line)
    if (token === '{') {
      for (let key = next(); key !== '}'; key = next()) walk([...path, JSON.parse(key)], next())
    } else if (token === '[') {
      let i = 0
      for (let v = next(); v !== ']'; v = next()) walk([...path, i++], v)
    }
  }
  walk([], next())
  return path => {
    while (!lines.has(JSON.stringify(path))) path = path.slice(0, -1)
    return lines.get(JSON.stringify(path))
  }
}

export function parse(text) {
  text = text.replace(/^\uFEFF/, '')
  if (text.length > 2_000_000) throw Error('Recipe exceeds 2 million characters')
  let data
  try { data = JSON.parse(text) } catch (error) {
    const pos = /position (\d+)/.exec(error.message)?.[1] ?? text.length
    throw Error('line ' + text.slice(0, pos).split('\n').length + ': ' + error.message)
  }
  const at = locate(text)
  const fail = (path, why) => { throw Error('line ' + at(path) + ' (' + path.join('.') + '): ' + why) }
  function fields(x, allowed, path) {
    if (!record(x)) fail(path, 'expected an object')
    for (const k of Object.keys(x)) if (!allowed.includes(k)) fail([...path, k], 'unknown field ' + k)
  }
  fields(data, ['topic','style','axes','seed','count','exclude','fragments','family'], [])
  const { topic, style, axes, seed, count, fragments = {}, exclude = [], family } = data
  if (!label(topic)) fail(['topic'], 'expected a topic')
  if (!label(style)) fail(['style'], 'expected a fixed style')
  if (!Number.isSafeInteger(seed)) fail(['seed'], 'expected an integer seed')
  if (!Number.isInteger(count) || count < 1 || count > 1000) fail(['count'], 'expected 1 to 1000')
  if (!record(fragments)) fail(['fragments'], 'expected named fragments')
  for (const [name, f] of Object.entries(fragments)) {
    const path = ['fragments', name]
    fields(f, ['params','text'], path)
    if (!keyName(name) || !label(f.text) || !Array.isArray(f.params) ||
      !f.params.every(p => typeof p === 'string' && keyName(p)) || new Set(f.params).size !== f.params.length)
      fail(path, 'expected a fragment name, unique params and text')
  }

  // Each token is a literal argument, a parameter or a named fragment call.
  // Substituted text never goes back through the parser.
  let calls = 0
  function render(s, path, vars = new Map(), stack = []) {
    if (++calls > 30000 || stack.length > 32) fail(path, 'fragment expansion limit')
    const param = token => {
      if (!token.startsWith('$')) return token
      if (!vars.has(token.slice(1))) fail(path, 'missing parameter ' + token)
      return vars.get(token.slice(1))
    }
    const pattern = /\{\{([^{}]*)\}\}/g
    if (/{{|}}/.test(s.replace(pattern, ''))) fail(path, 'malformed fragment call')
    const result = s.replace(pattern, (_, expr) => {
      const [name, ...args] = expr.trim().split(/\s+/)
      if (name.startsWith('$') && !args.length) return param(name)
      if (!Object.hasOwn(fragments, name)) fail(path, 'unknown fragment ' + name)
      if (stack.includes(name)) fail(path, 'fragment cycle ' + [...stack, name].join(' -> '))
      const f = fragments[name]
      if (args.length !== f.params.length) fail(path, name + ' expects parameters [' + f.params.join(', ') + ']')
      return render(f.text, ['fragments', name, 'text'],
        new Map(f.params.map((p, i) => [p, param(args[i])])), [...stack, name])
    })
    if (result.length > 8192) fail(path, 'expanded text too long')
    return result
  }
  for (const [name, f] of Object.entries(fragments))
    render(f.text, ['fragments', name, 'text'], new Map(f.params.map(p => [p, p])), [name])

  if (!record(axes) || !Object.keys(axes).length || Object.keys(axes).length > 12)
    fail(['axes'], 'expected 1 to 12 named axes')
  const keys = Object.keys(axes)
  const options = keys.map(k => {
    const path = ['axes', k], values = axes[k], seen = new Set()
    if (!keyName(k) || !Array.isArray(values) || !values.length || values.length > 128)
      fail(path, 'use a name without spaces and 1 to 128 values')
    return values.map((v, i) => {
      const p = [...path, i]
      if (typeof v !== 'string') fields(v, ['value','weight'], p)
      const { value, weight = 1 } = typeof v === 'string' ? { value: v } : v
      if (!label(value) || !Number.isFinite(weight) || weight <= 0 || weight > 1000)
        fail(p, 'expected text with positive weight up to 1000')
      const display = render(value, typeof v === 'string' ? p : [...p, 'value']).trim()
      if (!display || seen.has(display)) fail(p, 'empty or duplicate rendered value')
      seen.add(display)
      return { value, display, weight }
    })
  })
  if (!Array.isArray(exclude) || exclude.length > 256) fail(['exclude'], 'expected up to 256 exclusions')
  const bans = exclude.map((rule, i) => {
    const path = ['exclude', i]
    fields(rule, keys, path)
    if (!Object.keys(rule).length) fail(path, 'empty exclusion')
    return Object.entries(rule).map(([key, v]) => {
      const j = keys.indexOf(key)
      const option = options[j].find(o => o.value === v)
      if (!option) fail([...path, key], 'unknown value for ' + key)
      return [j, option]
    })
  })
  if (family !== undefined) {
    fields(family, ['generation','parents','tree'], ['family'])
    const id = x => typeof x === 'string' && /^[a-f0-9]{16}-\d{4}$/.test(x)
    if (!Number.isSafeInteger(family.generation) || family.generation < 2 ||
        !Array.isArray(family.parents) || family.parents.length < 2 ||
        !record(family.tree) || !Object.entries(family.tree).every(([k,v]) => id(k) && Array.isArray(v) && v.every(id)))
      fail(['family'], 'invalid generation or family tree')
    const ids = new Set()
    for (const [i, parent] of family.parents.entries()) {
      const path = ['family','parents',i]
      fields(parent, ['id','axes'], path)
      if (!id(parent.id) || ids.has(parent.id)) fail(path, 'invalid or duplicate parent')
      ids.add(parent.id)
      fields(parent.axes, keys, [...path, 'axes'])
      if (!keys.every((k,j) => options[j].some(o => o.value === parent.axes[k])))
        fail(path, 'parent traits do not match recipe')
    }
  }
  return { data, keys, options, bans, at, fixed: [render(topic, ['topic']), render(style, ['style'])] }
}
