import { hash } from './recipe.js'

function random(seed) {
  let state = parseInt(hash(seed).slice(0, 8), 16)
  return () => {
    state = (Math.imul(1664525, state) + 1013904223) >>> 0
    return state / 4294967296
  }
}

// A shuffled depth-first pass handles small spaces exactly. For large spaces
// anchor one value at a time and vary the order of the remaining choices.
function candidates(recipe, domains, rng, budget) {
  const { bans, at, data } = recipe
  const pool = new Map(), row = []
  const rules = domains.map(() => [])
  for (const rule of bans) rules[Math.max(...rule.map(([j]) => j))].push(rule)
  const limit = 4096
  function search(i, one, anchor, fixed) {
    if (--budget.left < 0) return true
    if (i === domains.length) {
      pool.set(JSON.stringify(row.map(o => o.value)), row.slice())
      return one || pool.size >= limit
    }
    const choices = i === anchor ? [fixed] : domains[i]
    const start = Math.floor(rng() * choices.length)
    for (let k = 0; k < choices.length; k++) {
      row[i] = choices[(start + k) % choices.length]
      if (rules[i].some(rule => rule.every(([j, v]) => row[j] === v))) continue
      if (search(i + 1, one, anchor, fixed)) return true
    }
    return false
  }
  if (search(0, false)) {
    if (budget.left < 0 && !pool.size)
      throw Error('line ' + at(['exclude']) + ': search limit reached. Simplify exclusions.')
    if (pool.size === limit) {
      pool.clear()
      for (let pass = 0; pass < 256 && pool.size < limit && budget.left > 0; pass++) {
        for (const [i, values] of domains.entries()) {
          for (const value of values) {
            if (pool.size >= limit || budget.left < 0) break
            search(0, true, i, value)
          }
        }
      }
    }
  }
  if (!pool.size) {
    const lines = data.exclude?.map((_, i) => at(['exclude', i])) ?? []
    throw Error('Contradictory exclusions at lines ' + lines.join(', ') + ': no valid combination')
  }
  return [...pool.values()]
}

// Score single values and unordered cross-axis pairs. Numeric IDs keep
// comparisons independent of delimiters, locale and fragment spelling.
function choose(rows, count, options, rng) {
  const ids = new Map(options.flat().map((o, i) => [o, i]))
  const seen = new Uint32Array(ids.size)
  const pairs = new Uint16Array(ids.size * ids.size)
  const pool = rows.map(row => {
    const singles = row.map(o => ids.get(o))
    const links = singles.flatMap((x, i) => singles.slice(i + 1).map(y => x * ids.size + y))
    return { row, singles, links, tie: rng() }
  })
  const result = []
  while (pool.length && result.length < count) {
    let best = -Infinity, index = 0
    for (let i = 0; i < pool.length; i++) {
      const { row, singles, links, tie } = pool[i]
      let score = tie * 0.001
      for (let j = 0; j < singles.length; j++) {
        const hits = seen[singles[j]]
        if (!hits) score += 1000
        score += row[j].weight / (row[j].weight + 1 + hits)
      }
      for (const p of links) score += pairs[p] ? 0.1 / pairs[p] : 10
      if (score > best) { best = score; index = i }
    }
    const winner = pool[index]
    for (const x of winner.singles) seen[x]++
    for (const p of winner.links) pairs[p]++
    result.push(winner.row)
    pool[index] = pool.at(-1)
    pool.pop()
  }
  return result
}

function cross(recipe, rng, budget) {
  const { options, keys, data: { family: { parents }, count } } = recipe
  const inherited = options.map((opts, i) =>
    opts.filter(o => parents.some(p => p.axes[keys[i]] === o.value)))
  const clones = row => parents.some(p => row.every((o,i) => o.value === p.axes[keys[i]]))
  const mixes = candidates(recipe, inherited, rng, budget).filter(row => !clones(row))
  const mutations = []
  for (const [i, values] of inherited.entries()) {
    if (values.length === 1 || values.length === options[i].length) continue
    const domains = inherited.slice()
    domains[i] = options[i].filter(o => !values.includes(o))
    try {
      mutations.push(...candidates(recipe, domains, rng, budget))
    } catch (e) {
      if (!e.message.startsWith('Contradictory exclusions')) throw e
    }
  }
  // Limit a mutation to one non-shared axis. Prefer new mixes over exact copies.
  const wild = Math.min(mutations.length, Math.max(1, Math.ceil(Math.min(count, mixes.length / 0.85) * 0.15)))
  const normal = choose(mixes, count - wild, options, rng)
  const variants = choose(mutations, wild, options, rng)
  for (const v of variants) normal.splice(Math.floor(rng() * (normal.length + 1)), 0, v)
  if (!normal.length) throw Error('No new children. Star more images with different traits.')
  return normal
}

function trace(axes, parents, rng) {
  const donors = {}, mutations = []
  const used = new Set()
  for (const [key, value] of Object.entries(axes)) {
    const matches = parents.filter(p => p.axes[key] === value)
    if (!matches.length) { mutations.push(key); continue }
    const fresh = matches.filter(p => !used.has(p.id))
    const pool = fresh.length ? fresh : matches
    const donor = pool[Math.floor(rng() * pool.length)]
    used.add(donor.id)
    donors[key] = donor.id
  }
  // Even when the only variable trait mutates, record the breeding pair.
  for (const p of parents) {
    if (used.size >= 2) break
    used.add(p.id)
  }
  return { parents: [...used], donors, mutations }
}

export function expand(recipe) {
  const { data, options, keys, fixed } = recipe
  const rng = random(data.seed), budget = { left: 2_000_000 }
  const rows = data.family ? cross(recipe, rng, budget)
    : choose(candidates(recipe, options, rng, budget), data.count, options, rng)
  const unique = new Map()
  for (const row of rows) {
    const axes = Object.fromEntries(keys.map((k,i) => [k, row[i].value]))
    const labels = Object.fromEntries(keys.map((k,i) => [k, row[i].display]))
    const prompt = [...fixed, ...keys.map(k => k + ': ' + labels[k])].join('\n')
    if (!unique.has(prompt)) unique.set(prompt, { prompt, axes, labels,
      seed: Math.floor(rng() * 2 ** 32),
      ...(data.family ? trace(axes, data.family.parents, rng) : { parents: [], donors: {}, mutations: [] }) })
  }
  return [...unique.values()]
}

export function breed(manifest, selection, count, seed) {
  const { recipe, jobs, batch } = manifest
  if (selection.batch !== batch || !Array.isArray(selection.ids))
    throw Error('Export stars from this batch')
  const ids = new Set(selection.ids)
  const chosen = jobs.filter(job => ids.has(job.id) && job.status === 'done')
  if (chosen.length < 2 || chosen.length !== ids.size)
    throw Error('Select at least two distinct completed images from this board')
  const tree = { ...recipe.family?.tree }
  for (const j of chosen) tree[j.id] = j.parents
  return { ...recipe, count: count ?? recipe.count, seed: seed ?? ((recipe.seed + 1) | 0),
    family: { generation: (recipe.family?.generation ?? 1) + 1,
      parents: chosen.map(({id, axes}) => ({ id, axes })), tree } }
}
