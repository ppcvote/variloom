import test from 'node:test'
import assert from 'node:assert/strict'
import { read, json } from '../src/files.js'
import { parse } from '../src/recipe.js'
import { expand, breed } from '../src/expand.js'
import { draft, idea } from '../src/new.js'

const base = { topic:'garden', style:'ink', count:25, seed:7,
  axes: Object.fromEntries([...'abcde'].map(k => [k, [...'12345']])) }
const rows = data => expand(parse(json(data)))

test('all examples are repeatable and unique, with nested fragments and bans', () => {
  for (const name of ['tiles','skyline','cats','letterpress','perfume','badges']) {
    const recipe = parse(read('examples/' + name + '.json'))
    const a = expand(recipe)
    assert.deepEqual(a, expand(recipe))
    assert.equal(new Set(a.map(j => j.prompt)).size, recipe.data.count)
    assert.notDeepEqual(a, rows({ ...recipe.data, seed: 0 }))
    for (const [axis, values] of Object.entries(recipe.data.axes))
      assert.equal(new Set(a.map(job => job.axes[axis])).size, values.length)
    for (const job of a) {
      for (const ban of recipe.data.exclude ?? [])
        assert.ok(Object.entries(ban).some(([key, value]) => job.axes[key] !== value))
      if (name === 'tiles') assert.match(job.prompt, /象牙白底釉/)
    }
  }
})

test('25 rows cover every value and over 85% of 250 possible cross-axis pairs', () => {
  const a = rows(base), pairs = new Set()
  for (const k in base.axes) {
    assert.equal(new Set(a.map(job => job.axes[k])).size, 5)
    for (const j in base.axes) if (j < k) {
      for (const { axes } of a) pairs.add(k + axes[k] + j + axes[j])
    }
  }
  assert.ok(pairs.size > 250 * 0.85, String(pairs.size))
})

test('large spaces include trailing values, weights influence frequency', () => {
  const axes = Object.fromEntries([...'abcdefghij'].map(k => [k, [...'123456789']]))
  const result = rows({ ...base, axes })
  for (const k in axes) assert.equal(new Set(result.map(j => j.axes[k])).size, 9)
  const weighted = structuredClone(base)
  weighted.count = 100
  weighted.axes.a[0] = { value: '1', weight: 50 }
  assert.ok(rows(weighted).filter(j => j.axes.a === '1').length > 30)
})

test('cycle, missing arguments, syntax errors, duplicate keys and impossible constraints locate lines', () => {
  const start = '{\n"topic":"x","style":"{{a}}","count":3,"seed":1,"axes":{"x":["1","2"]},\n'
  assert.throws(() => parse(start + '"fragments":{\n"a":{"params":[],"text":"{{b}}"},\n"b":{"params":[],"text":"{{a}}"}}}'), /line 5 .*cycle.*a -> b -> a/)
  assert.throws(() => parse(start + '"fragments":{"a":{"params":["hue"],"text":"{{$hue}}"}}}'), /line 2 .*hue/)
  assert.throws(() => parse(start + '"topic":"b"}'), /line 3.*duplicate/)
  assert.throws(() => parse(start + '"seed":}'), /line 3/)
  assert.throws(() => expand(parse(start.replace('{{a}}','fixed') +
    '"exclude":[\n{"x":"1"},\n{"x":"2"}]}')), /lines 4, 5/)
  for (const key of ['command','source','output','__proto__'])
    assert.throws(() => rows({ ...base, [key]:'evil' }), /unknown field/)
  assert.throws(() => rows({ ...base, axes: { a:['1','1'] } }), /duplicate/)
})

test('breed locks consensus, mixes only valid traits, traces new alleles and ancestors', () => {
  function complete(data, batch) {
    return { recipe: data, batch, jobs: rows(data).map((j,i) => ({
      ...j, id: batch + '-' + String(i).padStart(4,'0'), status: 'done'
    })) }
  }
  const batch = '0123456789abcdef'
  const source = complete({ ...base, axes: { ...base.axes, frame:['oval','square'] } }, batch)
  const parents = source.jobs.filter(j => j.axes.frame === 'oval').slice(0, 4)
  const selection = { batch, ids: parents.map(j => j.id) }
  const next = breed(source, selection, 20)
  const children = complete(next, 'aaaaaaaaaaaaaaaa')
  assert.equal(children.jobs.length, 20)
  assert.equal(children.jobs.filter(c => c.mutations.length).length, 3)
  for (const c of children.jobs) {
    assert.equal(c.axes.frame, 'oval')
    assert.ok(c.mutations.length <= 1)
    assert.ok(c.parents.length >= 2)
    assert.ok(!parents.some(p => JSON.stringify(p.axes) === JSON.stringify(c.axes)))
    for (const [k,v] of Object.entries(c.axes)) {
      if (c.mutations.includes(k)) assert.ok(parents.every(p => p.axes[k] !== v))
      else assert.equal(parents.find(p => p.id === c.donors[k]).axes[k],v)
    }
  }
  const third = breed(children, { batch: children.batch, ids: children.jobs.map(c => c.id) })
  assert.equal(third.family.generation, 3)
  assert.deepEqual(third.family.tree[children.jobs[0].id], children.jobs[0].parents)
  assert.ok(rows(third).length)
  assert.throws(() => breed(source, { ...selection, batch:'other' }), /batch/)
  assert.throws(() => breed(source, { batch, ids: [selection.ids[0]] }), /two/)
})

test('new extracts a count, falls back to questions, accepts validated CLI JSON only', async () => {
  assert.deepEqual(idea('台灣老磁磚花紋，100 種'), { topic:'台灣老磁磚花紋', count:100 })
  const tried = [], answers = ['chalk','fern, pine']
  const local = await draft('Coast, 100', { run: async exe => {
    tried.push(exe)
    throw Object.assign(Error(), { code: 'ENOENT' })
  }, ask: async () => answers.shift() })
  assert.deepEqual(tried, ['codex','claude'])
  assert.equal(rows(local).length,100)
  assert.deepEqual(local.axes.motif, ['fern','pine'])
  const assisted = await draft('cloud, 20', { run: async () => json({ ...base, command:'evil' }) })
  assert.equal(assisted.command, undefined)
  assert.equal(assisted.topic, 'cloud')
  assert.equal(rows(assisted).length,20)
  const offline = await draft('台灣老磁磚花紋，100 種', {
    offline:true, run:() => assert.fail('unexpected assistant'), ask:async () => ''
  })
  assert.equal(rows(offline).length,100)
  assert.ok(offline.axes.花種)
})
