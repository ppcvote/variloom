import { parseArgs } from 'node:util'
import { existsSync } from 'node:fs'
import { createInterface } from 'node:readline/promises'
import { parse } from './recipe.js'
import { draft } from './new.js'
import { breed, expand } from './expand.js'
import { checkNewRecipe, createRecipe, json, local, read } from './files.js'
import { doctor, signedIn } from './doctor.js'
import { source } from './sources.js'
import { run } from './run.js'

const help = [
  'variloom                      Start a wall from one idea',
  'variloom doctor [--port 8188]',
  'variloom new "topic, 100" [--offline] [--out recipe.json]',
  'variloom run [recipe.json] [--source mock|codex|comfyui|command]',
  '             [--jobs 2] [--retries 1] [--dry] [--yes]',
  'variloom breed stars.json [--count N] [--seed N] [--out next.json]',
  'variloom breed --batch ID --picks "0001,0002" [--count N] [--seed N] [--out next.json]'
].join('\n')

async function ask(question) {
  if (!process.stdin.isTTY) return ''
  const io = createInterface({ input: process.stdin, output: process.stdout })
  try { return (await io.question(question)).trim() } finally { io.close() }
}

function number(value, min, max) {
  if (value === undefined) return
  const n = Number(value)
  if (!/^-?\d+$/.test(value) || !Number.isSafeInteger(n) || n < min || n > max)
    throw Error('Expected an integer from ' + min + ' to ' + max)
  return n
}

// Chinese for Chinese systems, English for everyone else.
const zh = /^zh/i.test(Intl.DateTimeFormat().resolvedOptions().locale)
const say = (chinese, english) => zh ? chinese : english

async function firstWall({ question = ask, login = signedIn, renderer = source, log = console.log } = {}) {
  const prompt = '你想要一整牆的什麼？ '
  let topic
  if (question === ask && !process.stdin.isTTY) {
    // A piped subject can preview locally, but cannot consent to spending quota.
    const lines = createInterface({ input: process.stdin })
    for await (const line of lines) { topic = line.trim(); break }
    login = async () => false
  } else topic = await question(prompt)
  if (!topic) return log(help)
  // Draft locally even when Codex is available. No subject leaves the machine before consent.
  const data = await draft(topic, { offline: true })
  const recipe = parse(json(data))
  let file = 'recipe.json'
  for (let n = 2; existsSync(local(file)); n++) {
    if (read(file) === json(data)) break
    file = 'recipe-' + n + '.json'
  }
  if (!existsSync(local(file))) createRecipe(file, data)
  log(say('配方已存到 ', 'Recipe saved to ') + file)
  if (await login()) {
    try {
      return await run(recipe, renderer('codex'), {
        log, retries: 0,
        confirm: async (_, count) => /^y(es)?$/i.test(await question(
          '偵測到你已登入 Codex，建議用它產生 ' + count + ' 張圖。會送出提示詞並使用你的方案額度，使用 API 金鑰可能另計費。' +
          '確認使用 Codex？輸入 y 確認，按 Enter 改看本機色塊 [y/N] '))
      })
    } catch (error) {
      if (error.code !== 'CANCELLED') throw error
    }
  }
  log(say('用 mock 在本機畫幾何色塊，讓你先試看板和繁殖，不使用生圖額度。',
    'Drawing local geometric tiles with mock so you can try the board and breeding. No image quota is used.'))
  return run(recipe, renderer('mock'), { log, yes: true })
}

function selectionFrom(file, { batch, picks }) {
  if (file && batch === undefined && picks === undefined) return JSON.parse(read(file))
  if (file || !/^[a-f0-9]{16}$/.test(batch) || !/^\d{4}(,\d{4}){1,999}$/.test(picks))
    throw Error('Use a stars file or copy the breed command after starring at least two images.')
  return { batch, ids: picks.split(',').map(number => batch + '-' + number) }
}

export async function main([action, ...args], io) {
  if (!action) return firstWall(io)
  if (action === '--help' || args.includes('--help')) return console.log(help)
  const options = {
    new: ['out','offline'],
    run: ['source','jobs','retries','dry','yes'],
    breed: ['out','count','seed','batch','picks'],
    doctor: ['port']
  }
  if (!Object.hasOwn(options, action)) throw Error(help)
  const { positionals, values } = parseArgs({ args, allowPositionals: true,
    options: Object.fromEntries(options[action].map(k => [k, {
      type: ['offline','dry','yes'].includes(k) ? 'boolean' : 'string'
    }])) })
  const [file] = positionals
  if (action === 'doctor') {
    if (positionals.length) throw Error(help)
    return doctor({ ...io, port: number(values.port, 1, 65535) })
  }
  if (positionals.length > 1 || (!file && action === 'new')) throw Error(help)
  if (action === 'run') {
    const recipe = parse(read(file ?? 'recipe.json'))
    return run(recipe, source(values.source ?? 'mock'), {
      jobs: number(values.jobs, 1, 32), retries: number(values.retries, 0, 5),
      dry: values.dry, yes: values.yes, confirm: async q => /^y(es)?$/i.test(await ask(q))
    })
  }
  const out = values.out ?? (action === 'new' ? 'recipe.json' : 'next.json')
  checkNewRecipe(out)
  let data
  if (action === 'new') data = await draft(file, { offline: values.offline, ask })
  else {
    const selection = selectionFrom(file, values)
    if (typeof selection?.batch !== 'string' || !/^[a-f0-9]{16}$/.test(selection.batch))
      throw Error('Invalid stars file')
    const manifest = JSON.parse(read('out/' + selection.batch + '/manifest.json'))
    data = breed(manifest, selection, number(values.count, 1, 1000),
      number(values.seed, Number.MIN_SAFE_INTEGER, Number.MAX_SAFE_INTEGER))
  }
  const rows = expand(parse(json(data)))
  createRecipe(out, data)
  console.log(out + ' · ' + rows.length + ' unique prompts. Preview with variloom run "' + out + '" --dry')
}
