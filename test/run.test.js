import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { setTimeout as sleep } from 'node:timers/promises'
import { resolveObjectURL } from 'node:buffer'
import { parse } from '../src/recipe.js'
import { json, local, createRecipe, read } from '../src/files.js'
import { run, plan } from '../src/run.js'
import { mock, imageType } from '../src/mock.js'
import { board, bindBoard } from '../src/board.js'
import { main } from '../src/cli.js'
import { cliArgs } from '../src/launch.js'
import { artifact } from '../src/codex.js'

const settings = { yes: true, log() {}, delay: async () => {} }
function workspace(t) {
  const root = process.cwd()
  const dir = fs.mkdtempSync(path.join(root, 'variloom-test-'))
  process.chdir(dir)
  t.after(() => {
    process.chdir(root)
    fs.rmSync(dir, { recursive: true, force: true })
  })
}
const data = { topic:'moon', style:'simple', seed:13, count:8, axes:{ sky:[...'abcd'], sea:[...'1234'] } }
const recipe = parse(json(data))

test('dry run and cancelled confirmation cannot generate or write', async t => {
  workspace(t)
  let calls = 0
  const provider = { name:'test', generate() { calls++ } }
  const logs = []
  await run(recipe,provider,{ dry:true, log:s => logs.push(s) })
  assert.match(logs[0], /8 pending/)
  assert.match(logs[1], /moon/)
  await assert.rejects(run(recipe,provider,{ log() {} }), /Cancelled/)
  assert.equal(calls, 0)
  assert.equal(fs.existsSync('out'), false)
})

test('concurrency, retry ceiling, partial board and resume with digest checks', async t => {
  workspace(t)
  let active = 0, peak = 0, calls = 0
  const provider = { name:'test', async generate(job) {
    active++
    peak = Math.max(peak, active)
    calls++
    await sleep(2)
    active--
    if (job.id.endsWith('1') || (job.id.endsWith('2') && job.attempts === 1)) throw Error('temporary')
    return mock(job)
  } }
  await assert.rejects(run(recipe,provider,{ ...settings, jobs:3, retries:2 }), /failed/)
  assert.equal(peak, 3)
  assert.equal(calls,11)
  const { batch } = plan(recipe,provider)
  const dir = 'out/' + batch + '/'
  assert.equal(read(dir + 'board.html').match(/<article /g).length, 7)
  const recovered = { name:'test', generate(job) { calls++; return mock(job) } }
  const state = await run(recipe,recovered,settings)
  assert.equal(calls,12)
  await run(recipe,recovered,settings)
  assert.equal(calls,12)
  fs.writeFileSync(dir + state.jobs[0].file, 'bad')
  await run(recipe,recovered,settings)
  assert.equal(calls,13)
  assert.equal(imageType(fs.readFileSync(dir + state.jobs[0].file)), 'png')
})

test('quota stops scheduling, records progress and lets in-flight work finish', async t => {
  workspace(t)
  let calls = 0
  const provider = { name:'limited', async generate(job) {
    if (++calls === 2) throw Error('HTTP 429')
    await sleep(5)
    return mock(job)
  } }
  await assert.rejects(run(recipe,provider,{ ...settings, jobs:2 }),/429/)
  assert.equal(calls,2)
  const state = JSON.parse(read('out/' + plan(recipe,provider).batch + '/manifest.json'))
  assert.deepEqual(state.jobs.slice(0,3).map(j=>j.status), ['done','failed','pending'])
  assert.match(state.stopped,/429/)
  await run(recipe,provider,settings)
  assert.equal(calls,9)
})

test('a second invocation cannot spend against a running batch', async t => {
  workspace(t)
  let release
  const wait = new Promise(resolve => { release = resolve })
  const provider = { name:'mock', async generate(job) { await wait; return mock(job) } }
  const first = run(recipe,provider,settings)
  try {
    await assert.rejects(run(recipe,provider,settings), /already running/)
  } finally {
    release()
    await first
  }
})

test('portable paths reject traversal, device names, streams, absolute paths and links', t => {
  workspace(t)
  for (const name of ['../escape','a\\..\\b','C:\\temp\\a','//server/share','C:relative',
    '/tmp','\\\\?\\UNC\\a','CON.json','x:ads','a/.. /x','./NUL','x//foo']) {
    assert.throws(() => local(name), /Unsafe/)
  }
  local('nested', true)
  createRecipe('nested\\a.json',data)
  assert.deepEqual(JSON.parse(read('./nested/a.json')),data)
  assert.throws(() => createRecipe('nested/a.json',data), /EEXIST/)
  fs.symlinkSync(path.resolve('nested'), 'out', process.platform === 'win32' ? 'junction' : 'dir')
  assert.throws(() => local('out/x.png'), /Unsafe/)
})

test('Windows npm package launch uses a direct argument list', t => {
  workspace(t)
  const root = local('bin with spaces/node_modules/@openai/codex',true)
  const bin = path.resolve('bin with spaces')
  createRecipe('bin with spaces/node_modules/@openai/codex/package.json', { bin:{ codex:'start.js' } })
  assert.deepEqual(cliArgs('codex',['exec','-'],'win32',bin),
    [process.execPath,[path.join(root,'start.js'),'exec','-']])
})

test('Codex savedPath fallback requires a matching tool and thread', t => {
  workspace(t)
  local('generated_images/thread', true)
  const savedPath = local('generated_images/thread/call_1.png')
  const bytes = mock({ axes:{ a:'red' }, prompt:'red' })
  fs.writeFileSync(savedPath,bytes)
  const item = { id:'call.1', status:'completed', savedPath }
  assert.deepEqual(artifact(item,'thread'), bytes)
  assert.throws(() => artifact(item,'different'),/no usable/)
  assert.throws(() => artifact({ ...item,id:'other' },'thread'),/no usable/)
})

test('offline board escapes data and supports combining filters with starred selection', async t => {
  workspace(t)
  const bad = '</script><img src="https://invalid/">'
  const state = await run(parse(json({ ...data, topic:bad, axes:{ color:[bad,'blue'] } })),
    { name:'mock', generate:mock }, settings)
  const html = board(state)
  assert.ok(!html.includes(bad))
  assert.equal(html.match(/<script>/g).length, 1)
  assert.equal(html.match(/<img /g).length, 2)
  assert.match(html, /&lt;\/script&gt;/)
  assert.equal(html.match(/src="data:image\/png;base64,/g).length, 2)
  assert.match(html, /img-src data:;/)
  assert.equal(read('out/' + state.batch + '/board.html'), html)
  assert.doesNotThrow(() => new Function('document', html.split('<script>')[1].split('</script>')[0]))
  const button = () => ({ setAttribute(name, value) { this[name] = value } })
  const cards = state.jobs.map(j => {
    const parts = {
      '.star':button(), '.zoom':button(), img:{ cloneNode:() => ({ id:j.id }) },
      '.caption':{ cloneNode:() => ({ querySelector:() => ({}) }) }
    }
    return { id:j.id, dataset:{ labels:JSON.stringify(j.labels) }, querySelector:q => parts[q] }
  })
  const filter = { dataset:{ axis:'color' }, value:'' }
  const elements = {
    only:{}, grid:{ dataset:{ batch:state.batch, next:'next.json' } }, total:{}, save:{}, copy:{}, steps:{},
    theme:{}, empty:{}, warning:{}, feedback:{}, command:{ value:'breed', select() { this.selected = true } },
    viewer:{ showModal() { this.open = true }, close() { this.open = false } },
    mark:button(), next:{}, prev:{}, close:{},
    large:{ ...button(), getAttribute(k) { return this[k] }, replaceChildren(img) { this.img = img } },
    info:{ replaceChildren() {} }
  }
  let exported, copied
  const storage = new Map()
  const anchor = { click() { exported = resolveObjectURL(this.href) } }
  const doc = {
    documentElement:{ lang:'en' },
    defaultView:{
      localStorage:{ getItem:k => storage.get(k), setItem:(k,v) => storage.set(k,v) },
      navigator:{ clipboard:{ writeText:value => { copied = value } } }
    },
    getElementById:id => elements[id], querySelectorAll:q => q === 'article' ? cards : [filter],
    createElement:() => anchor
  }
  bindBoard(doc)
  assert.ok(elements.copy.disabled)
  cards[0].querySelector('.zoom').onclick()
  assert.ok(elements.viewer.open)
  elements.large.onclick()
  assert.equal(elements.large['aria-pressed'], 'true')
  elements.mark.onclick()
  assert.ok(elements.copy.disabled)
  for (const [key,index] of [['ArrowLeft',1],['ArrowRight',0],['ArrowRight',1]]) {
    elements.viewer.onkeydown({ key, preventDefault() {} })
    assert.equal(elements.large.img.id, cards[index].id)
    assert.equal(elements.large['aria-pressed'], 'false')
  }
  elements.mark.onclick()
  elements.close.onclick()
  assert.ok(!elements.copy.disabled)
  await elements.copy.onclick()
  assert.equal(copied,'npx github:ppcvote/variloom breed --batch ' + state.batch + ' --picks "0001,0002"')
  delete doc.defaultView.navigator.clipboard
  await elements.copy.onclick()
  assert.ok(elements.command.selected && !elements.command.hidden)
  elements.grid.dataset.batch = 'other'
  bindBoard(doc)
  assert.ok(elements.save.disabled)
  elements.grid.dataset.batch = state.batch
  bindBoard(doc)
  assert.ok(cards.every(c => c.querySelector('.star')['aria-pressed'] === 'true'))
  elements.only.checked = true
  elements.only.onchange()
  assert.equal(elements.save.textContent,'Export stars (2)')
  elements.save.onclick()
  assert.equal(anchor.download,'stars.json')
  assert.deepEqual(JSON.parse(await exported.text()), { batch:state.batch, ids:cards.map(c => c.id) })
  filter.value = 'blue'
  filter.onchange()
  assert.equal(elements.total.textContent, '1 / 2')
  const visible = cards.find(c => !c.hidden)
  visible.querySelector('.zoom').onclick()
  elements.next.onclick()
  assert.equal(elements.large.img.id, visible.id)
  elements.mark.onclick()
  assert.equal(elements.total.textContent, '0 / 2')
  assert.equal(elements.viewer.open,false)
  delete doc.defaultView.localStorage
  bindBoard(doc)
  assert.match(elements.warning.textContent, /storage unavailable/)
})

test('CLI creates, previews, runs, breeds from exported ids and shows family', async t => {
  workspace(t)
  const log = console.log, output = []
  console.log = s => output.push(s)
  t.after(() => { console.log = log })
  createRecipe('recipe.json',data)
  await main(['run','--dry'])
  const state = await main(['run','--yes'])
  createRecipe('stars.json',{ batch:state.batch, ids:state.jobs.slice(0,3).map(j => j.id) })
  await main(['breed','stars.json','--count','5'])
  const next = await main(['run','next.json','--yes'])
  const html = read('out/' + next.batch + '/board.html')
  assert.match(html, /Family tree/)
  assert.match(html, /data-next="gen3.json"/)
  for (const id of next.jobs[0].parents) {
    assert.ok(html.includes('.p' + id + '{display:inline-block;background-image:url("data:image/png;base64,'))
    assert.ok(html.includes('class="p' + id + '"></i>#' + id.slice(-4)))
  }
  assert.ok(output.some(s => s.includes('unique prompts')))
  const picks = ['--batch',state.batch,'--picks','0001,0002,0003']
  await main(['breed',...picks,'--count','5','--out','copied.json'])
  assert.equal(read('copied.json'), read('next.json'))
  await assert.rejects(main(['breed','stars.json',...picks,'--out','bad.json']), /stars file/)
  for (const invalid of ['0001','0001,0001','0001,9999','0001,0002;echo']) {
    await assert.rejects(main(['breed','--batch',state.batch,'--picks',invalid,'--out','bad.json']),
      /stars file|two distinct/)
  }
  await assert.rejects(main(['run','--jobs','0']),/integer/)
  await assert.rejects(main(['run','--command','bad']),/Unknown option/)
})
