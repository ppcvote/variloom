import test from 'node:test'
import assert from 'node:assert/strict'
import { PassThrough } from 'node:stream'
import { EventEmitter } from 'node:events'
import { artifact, codex } from '../src/codex.js'
import { command, comfy } from '../src/sources.js'
import { mock, imageType } from '../src/mock.js'

const job = { prompt:'$(echo unsafe) & " | > NUL\n--help', seed:12, axes:{ a:'ink' } }
const png = mock(job)

test('command keeps arguments static and sends the prompt only via stdin', async () => {
  const settings = { file: process.execPath, args: ['render.js'] }
  const generate = command(settings, async (...args) => {
    assert.deepEqual(args,[process.execPath,['render.js'],job.prompt])
    return png
  })
  assert.deepEqual(await generate({ ...job, command:'bad', file:'bad' }), png)
  assert.throws(() => command({ file:'relative', args:[] }),/absolute/)
  assert.throws(() => imageType(Buffer.from('<svg onload="alert(1)"></svg>')),/Expected/)
})

test('ComfyUI uses a separate graph, fixed loopback URLs, history polling and encoded image query', async () => {
  const graph = { 1:{ inputs:{ text:'', seed:0 } }, 4:{ inputs:{} } }
  const settings = { prompt:['1','text'], seed:['1','seed'], output:'4' }
  let calls = 0
  const request = async (url, options) => {
    assert.match(url,/^http:\/\/127\.0\.0\.1:8188\//)
    assert.equal(options.redirect,'error')
    switch (++calls) {
      case 1:
        assert.equal(options.method,'POST')
        assert.deepEqual(JSON.parse(options.body).prompt[1].inputs,{ text:job.prompt,seed:12 })
        return Response.json({ prompt_id:'test-1' })
      case 2:
        assert.ok(url.endsWith('/history/test-1'))
        return Response.json({})
      case 3:
        return Response.json({ 'test-1':{ outputs:{ 4:{ images:[{ filename:'a&b.png' }] } } } })
      default:
        assert.match(url,/\/view\?filename=a%26b.png/)
        return new Response(png)
    }
  }
  const generate = comfy(settings,graph,request,async () => {})
  assert.deepEqual(await generate(job), png)
  assert.equal(graph[1].inputs.text, '')
  assert.throws(() => comfy({ ...settings, prompt:['1','__proto__'] },graph),/Unknown/)
  await assert.rejects(comfy(settings,graph,async () => new Response('', {status:429}))(job),/429/)
})

test('Codex JSONL handshake accepts only typed image results from the active thread', async () => {
  const messages = []
  function launch(file, args, options) {
    assert.equal(file,'codex')
    assert.equal(args[0],'app-server')
    assert.equal(options.shell,false)
    const child = Object.assign(new EventEmitter(), {
      stdin:new PassThrough(), stdout:new PassThrough(), stderr:new PassThrough(), kill() {}
    })
    const send = m => child.stdout.write(JSON.stringify(m) + '\n')
    child.stdin.on('data', buf => {
      const m = JSON.parse(buf)
      messages.push(m.method)
      queueMicrotask(() => {
        if (m.id === 0) send({ id:0, result:{} })
        if (m.id === 1) {
          assert.equal(m.params.sandbox,'read-only')
          send({ id:1, result:{ thread:{ id:'local' } } })
        }
        if (m.id === 2) {
          send({ id:2,result:{} })
          send({ method:'item/completed', params:{ threadId:'local', item:{
            type:'imageGeneration',status:'completed',result:png.toString('base64')
          } } })
          send({ method:'item/completed', params:{ threadId:'other', item:{ type:'imageGeneration' } } })
          send({ method:'turn/completed', params:{ threadId:'local', turn:{ status:'completed' } } })
        }
      })
    })
    return child
  }
  assert.deepEqual(await codex(job,launch),png)
  assert.deepEqual(messages,['initialize','initialized','thread/start','turn/start'])
  assert.throws(() => artifact({ status:'completed',savedPath:process.execPath,id:'x' },'thread'), /no usable/)
  assert.throws(() => artifact({ status:'failed',failure:{ type:'usageLimitExceeded' } }), /usageLimit/)
  assert.throws(() => artifact(), /No completed/)
})
