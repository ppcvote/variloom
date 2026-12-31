import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { main } from '../src/cli.js'
import { signedIn } from '../src/doctor.js'
import { read } from '../src/files.js'
import { mock } from '../src/mock.js'

function workspace(t) {
  const root = process.cwd()
  const dir = fs.mkdtempSync(path.join(root, 'variloom-test-'))
  process.chdir(dir)
  t.after(() => {
    process.chdir(root)
    fs.rmSync(dir, { recursive:true, force:true })
  })
}

test('no arguments: one question, local recipe, standalone Chinese board and no overwrite', async t => {
  workspace(t)
  fs.writeFileSync('recipe.json', 'keep')
  const questions = []
  const state = await main([], {
    login:async () => false, log() {},
    question:q => { questions.push(q); return '登山徽章，3 張' }
  })
  assert.equal(questions.length, 1)
  assert.match(questions[0], /一整牆|wall of/)
  assert.equal(state.source, 'mock')
  assert.equal(state.jobs.length, 3)
  assert.equal(read('recipe.json'), 'keep')
  assert.ok(JSON.parse(read('recipe-2.json')).axes.地景)
  const html = read('out/' + state.batch + '/board.html')
  assert.match(html, /複製繁殖指令/)
  assert.match(html, /npx github:ppcvote\/variloom breed --batch/)
  assert.doesNotMatch(html, /(?:src|href)="(?:https?:|file:|[^"]+\.png")/)
})

test('Codex receives no prompt before opt-in, defaults to mock and only confirms missing images', async t => {
  workspace(t)
  let answer = '', generated = 0, confirmed = false
  const questions = []
  const io = {
    login:async () => true, log() {},
    question(q) {
      if (/一整牆|wall of/.test(q)) return 'perfume bottles, 3'
      questions.push(q)
      confirmed = answer === 'y'
      return answer
    },
    renderer:name => ({ name, generate(job) {
      if (name === 'codex') {
        assert.ok(confirmed)
        generated++
      }
      return mock(job)
    } })
  }
  assert.equal((await main([],io)).source, 'mock')
  assert.match(questions[0], /Codex.*3 張.*方案額度/)
  assert.equal(generated, 0)
  answer = 'y'
  const paid = await main([],io)
  assert.equal(paid.source, 'codex')
  assert.equal(generated, 3)
  assert.ok(paid.recipe.axes.stopper)
  fs.unlinkSync('out/' + paid.batch + '/' + paid.jobs[1].file)
  answer = 'no'
  assert.equal((await main([],io)).source, 'mock')
  assert.match(questions.at(-1), /1 張/)
  assert.equal(generated, 3)
})

test('login status accepts successful status on either stream and fails closed', async () => {
  for (const stream of ['stdout','stderr']) {
    assert.equal(await signedIn(async args => {
      assert.deepEqual(args, ['login','status'])
      return { [stream]:'Logged in using ChatGPT' }
    }), true)
  }
  assert.equal(await signedIn(async () => ({ stdout:'Not logged in' })), false)
  assert.equal(await signedIn(async () => { throw Error('timeout') }), false)
})

test('doctor probes the CLI and loopback only, without rendering', async () => {
  const lines = []
  const log = line => lines.push(line)
  await main(['doctor'], {
    log, node:'20.0.0',
    probe:async args => {
      assert.deepEqual(args,['--version'])
      return { stdout:'codex-cli 0.180.0' }
    },
    request:async (url, options) => {
      assert.equal(url, 'http://127.0.0.1:8188/system_stats')
      assert.equal(options.redirect, 'error')
      return Response.json({ system:{}, devices:[] })
    }
  })
  assert.match(lines.join(' '), /Node.js 20.*OK.*Codex.*0.180.0.*ComfyUI.*running/)
  lines.length = 0
  await main(['doctor','--port','8189'], {
    log, node:'18.0.0',
    probe:async () => { throw Object.assign(Error(), { code:'ENOENT' }) },
    request:async () => { throw Error('refused') }
  })
  assert.match(lines.join(' '), /requires Node.js 20.*not found.*8189.*unreachable/)
  await assert.rejects(main(['doctor','--port','0']), /integer/)
})
