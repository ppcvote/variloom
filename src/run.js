import fs from 'node:fs'
import { createHash } from 'node:crypto'
import { setTimeout as sleep } from 'node:timers/promises'
import { hash } from './recipe.js'
import { expand } from './expand.js'
import { atomic, json, local, read } from './files.js'
import { boardParts } from './board.js'
import { imageType } from './mock.js'

const quota = /\b(?:402|429)\b|quota|rate.?limit|usage.?limit|(?:insufficient|out of|no)\W*credits|credit balance|billing.?limit|額度|配額/i

export function plan(recipe, provider) {
  const rows = expand(recipe)
  const batch = hash([recipe.data, provider.name, provider.key, rows])
  const dir = 'out/' + batch
  const file = dir + '/manifest.json'
  const previous = fs.existsSync(local(file)) ? JSON.parse(read(file)) : null
  const jobs = rows.map((row, i) => {
    const id = batch + '-' + String(i + 1).padStart(4, '0')
    const old = previous?.jobs[i]
    const job = { ...row, id, status: 'pending', attempts: old?.attempts ?? 0 }
    for (const ext of ['png','jpg','webp']) {
      const name = id + '.' + ext
      const target = local(dir + '/' + name)
      if (fs.existsSync(target)) {
        const bytes = fs.readFileSync(target)
        try {
          const digest = hashBytes(bytes)
          if (imageType(bytes) === ext && (!old?.digest || old.digest === digest)) {
            Object.assign(job, { status: 'done', file: name, digest })
            break
          }
        } catch { /* A truncated image needs another attempt. */ }
      }
    }
    return job
  })
  return { batch, recipe: recipe.data, source: provider.name, jobs }
}

function hashBytes(bytes) {
  return createHash('sha256').update(bytes).digest('hex')
}

function claim(dir) {
  const lock = local(dir + '/run.lock')
  if (fs.existsSync(lock)) {
    const pid = Number(fs.readFileSync(lock, 'utf8'))
    if (!Number.isSafeInteger(pid) || pid <= 0) throw Error('Invalid lock in ' + dir)
    try {
      process.kill(pid, 0) // Check liveness without sending a signal.
      throw Error('Batch already running in process ' + pid)
    } catch (e) {
      if (e.code !== 'ESRCH') throw e
      fs.unlinkSync(lock)
    }
  }
  fs.writeFileSync(lock, String(process.pid), { flag:'wx' })
  return () => fs.unlinkSync(lock)
}

export async function run(recipe, provider, {
  jobs = 2, retries = 1, dry = false, yes = false, confirm = async () => false,
  log = console.log, delay = sleep
} = {}) {
  const state = plan(recipe, provider)
  const pending = state.jobs.filter(j => j.status !== 'done')
  const dir = 'out/' + state.batch
  const summary = provider.name + ' · ' + pending.length + ' pending / ' + state.jobs.length +
    ' unique images · ' + jobs + ' workers · up to ' + retries + ' retries each'
  log(summary)
  if (state.jobs.length < recipe.data.count) log('Requested ' + recipe.data.count + '. Only ' +
    state.jobs.length + ' distinct prompts selected within constraints and sampling limits.')
  if (dry) {
    for (const job of pending) log(job.id + '  seed ' + job.seed + '\n' + job.prompt)
    return state
  }
  if (pending.length && (pending.length > 1 || provider.name !== 'mock') && !yes &&
      !await confirm((provider.name === 'codex' ? 'This uses your Codex plan quota. ' : '') +
        'Start ' + pending.length + ' ' + provider.name + ' images? [y/N] ', pending.length))
    throw Object.assign(Error('Cancelled. Use --yes to confirm this batch.'), { code: 'CANCELLED' })
  local(dir, true)
  const release = claim(dir)
  try {
    // Another invocation may have completed jobs while the question was open.
    const fresh = plan(recipe, provider)
    if (fresh.jobs.filter(j => j.status !== 'done').length > pending.length)
      throw Error('Pending count changed. Preview and confirm the batch again.')
    return await execute(fresh, provider, { jobs, retries, log, delay, dir })
  } finally {
    release()
  }
}

async function execute(state, provider, { jobs, retries, log, delay, dir }) {
  const pending = state.jobs.filter(j => j.status !== 'done')
  const save = () => atomic(dir + '/manifest.json', json(state))
  save()
  let cursor = 0
  async function worker() {
    while (!state.stopped && cursor < pending.length) {
      const job = pending[cursor++]
      for (let attempt = 0; attempt <= retries && !state.stopped; attempt++) {
        job.attempts++
        let bytes, ext
        try {
          bytes = await provider.generate(job)
          ext = imageType(bytes)
        } catch (e) {
          const why = String(e.message ?? e).slice(0, 2048)
          if (e.stop || ['ENOENT','EACCES','EPERM'].includes(e.code) || quota.test(why)) state.stopped = why
          if (state.stopped || attempt === retries) {
            Object.assign(job, { status: 'failed', error: why })
            log(job.id + ' failed: ' + why)
            save()
            break
          }
          await delay(250 * 2 ** attempt)
          continue
        }
        // Storage errors must never trigger another billable provider request.
        const file = job.id + '.' + ext
        atomic(dir + '/' + file, bytes)
        Object.assign(job, { status: 'done', file, digest: hashBytes(bytes) })
        save()
        log(job.id + ' saved')
        break
      }
    }
  }
  const workers = Array.from({ length: Math.min(jobs, pending.length) }, async () => {
    try { await worker() } catch (e) { state.stopped = e.message; throw e }
  })
  const results = await Promise.allSettled(workers)
  const failure = results.find(r => r.status === 'rejected')
  if (failure) throw failure.reason
  save()
  atomic(dir + '/board.html', boardParts(state))
  log(dir + '/board.html')
  if (state.jobs.some(j => j.status !== 'done'))
    throw Error((state.stopped ?? 'Some jobs failed') + '. Run the same command to resume.')
  return state
}
