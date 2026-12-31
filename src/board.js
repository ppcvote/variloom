import { readFileSync } from 'node:fs'
import { local } from './files.js'
import { imageType } from './mock.js'
import { styles } from './styles.js'

const escape = s => s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
  .replaceAll('"','&quot;').replaceAll("'",'&#39;')

// This function is embedded unchanged. No project data becomes script source.
export function bindBoard(doc) {
  const byId = id => doc.getElementById(id)
  const grid = byId('grid')
  const { batch } = grid.dataset
  const zh = doc.documentElement.lang === 'zh-TW'
  const cards = [...doc.querySelectorAll('article')]
  const traits = new Map(cards.map(card => [card, JSON.parse(card.dataset.labels)]))
  const filters = [...doc.querySelectorAll('select')]
  const dialog = byId('viewer')
  const key = 'variloom:stars:' + batch
  const stars = new Set()
  let current
  function storageWarning() {
    byId('warning').textContent = zh ? '瀏覽器無法儲存星選，關閉前請先匯出。'
      : 'Browser storage unavailable. Export your stars before closing.'
  }
  try {
    const saved = new Set(JSON.parse(doc.defaultView.localStorage.getItem(key) || '[]'))
    for (const card of cards) if (saved.has(card.id)) stars.add(card.id)
  } catch { storageWarning() }

  function paint(button, id) {
    button.setAttribute('aria-pressed', String(stars.has(id)))
    button.textContent = stars.has(id) ? '★' : '☆'
  }
  function refresh() {
    let visible = 0
    for (const card of cards) {
      const labels = traits.get(card)
      card.hidden = (byId('only').checked && !stars.has(card.id)) ||
        filters.some(f => f.value && labels[f.dataset.axis] !== f.value)
      if (!card.hidden) visible++
    }
    byId('total').textContent = visible + ' / ' + cards.length
    byId('empty').hidden = visible > 0
    byId('save').textContent = (zh ? '匯出星選' : 'Export stars') + ' (' + stars.size + ')'
    byId('save').disabled = !stars.size
    byId('copy').disabled = stars.size < 2
    byId('steps').hidden = stars.size < 2
    byId('feedback').textContent = ''
    byId('command').hidden = true
  }
  function show(card) {
    current = card
    const img = card.querySelector('img').cloneNode()
    img.loading = 'eager'
    byId('large').setAttribute('aria-pressed', 'false')
    byId('large').replaceChildren(img)
    const caption = card.querySelector('.caption').cloneNode(true)
    caption.querySelector('details').open = true
    byId('info').replaceChildren(caption)
    byId('info').scrollTop = 0
    paint(byId('mark'), card.id)
    if (!dialog.open) dialog.showModal()
  }
  function move(step) {
    const index = cards.indexOf(current)
    for (let i = 1; i <= cards.length; i++) {
      const next = cards[(index + step * i + cards.length) % cards.length]
      if (!next.hidden) return show(next)
    }
    dialog.close()
  }
  for (const f of [...filters, byId('only')]) f.onchange = refresh
  for (const card of cards) {
    const button = card.querySelector('.star')
    paint(button, card.id)
    button.onclick = () => {
      if (stars.has(card.id)) stars.delete(card.id)
      else stars.add(card.id)
      try { doc.defaultView.localStorage.setItem(key, JSON.stringify([...stars])) }
      catch { storageWarning() }
      paint(button, card.id)
      refresh()
      if (dialog.open) {
        if (card.hidden) move(1)
        else paint(byId('mark'), card.id)
      }
    }
    card.querySelector('.zoom').onclick = () => show(card)
  }
  byId('mark').onclick = () => current.querySelector('.star').onclick()
  byId('large').onclick = function () {
    this.setAttribute('aria-pressed', String(this.getAttribute('aria-pressed') !== 'true'))
  }
  byId('prev').onclick = () => move(-1)
  byId('next').onclick = () => move(1)
  byId('close').onclick = () => dialog.close()
  dialog.onkeydown = event => {
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      event.preventDefault()
      move(event.key === 'ArrowLeft' ? -1 : 1)
    }
  }
  byId('theme').onclick = () => {
    const root = doc.documentElement
    const dark = root.dataset.theme ? root.dataset.theme === 'dark'
      : doc.defaultView.matchMedia('(prefers-color-scheme: dark)').matches
    root.dataset.theme = dark ? 'light' : 'dark'
  }
  byId('save').onclick = () => {
    const a = doc.createElement('a')
    const blob = new Blob([JSON.stringify({ batch, ids: [...stars] }, null, 2)], { type: 'application/json' })
    a.href = URL.createObjectURL(blob)
    a.download = 'stars.json'
    a.click()
    setTimeout(() => URL.revokeObjectURL(a.href), 1000)
  }
  byId('copy').onclick = async () => {
    const field = byId('command')
    // Only manifest IDs enter the command. Topic and prompt text stay out of the shell.
    const picks = [...stars].map(id => id.slice(-4)).join(',')
    if (!/^[a-f0-9]{16}$/.test(batch) || !/^\d{4}(,\d{4}){1,999}$/.test(picks) ||
        !/^(next|gen\d+)\.json$/.test(grid.dataset.next)) return
    field.value = 'npx github:ppcvote/variloom breed --batch ' + batch + ' --picks "' + picks + '"' +
      (grid.dataset.next === 'next.json' ? '' : ' --out ' + grid.dataset.next)
    try {
      await doc.defaultView.navigator.clipboard.writeText(field.value)
      byId('feedback').textContent = zh ? '已複製繁殖指令。' : 'Breed command copied.'
    } catch {
      field.hidden = false
      field.select()
      byId('feedback').textContent = zh ? '請手動複製選取的指令。' : 'Copy the selected command manually.'
    }
  }
  refresh()
}

function ancestry(ids, tree, zh) {
  const visited = new Set(ids), rows = []
  for (const id of visited) {
    const parents = tree[id] ?? []
    rows.push('<li>' + escape(id) + (parents.length ? ' ← ' + escape(parents.join(' + ')) :
      (zh ? ' · 初代' : ' · founder')) + '</li>')
    for (const p of parents) visited.add(p)
  }
  return rows.length ? '<h4>' + (zh ? '家譜' : 'Family tree') + '</h4><ul>' + rows.join('') + '</ul>' : ''
}

function caption(job, recipe, zh) {
  const gen = recipe.family?.generation ?? 1
  const parents = job.parents.map(id =>
    '<span title="' + escape(id) + '"><i class="p' + escape(id) + '"></i>#' + escape(id.slice(-4)) + '</span>')
  const traits = Object.entries(job.labels).map(([k,v]) => {
    const origin = job.mutations.includes(k) ? (zh ? '✦ 突變' : '✦ mutation')
      : job.donors[k] ? (zh ? '來自 #' : 'from #') + job.donors[k].slice(-4) : ''
    return '<div><dt>' + escape(k) + '</dt><dd>' + escape(v) + '<small>' + escape(origin) + '</small></dd></div>'
  })
  return '<div class="caption"><div class="lineage">' +
    (parents.length ? '<span>G' + (gen - 1) + '</span>' + parents.join(' + ') + ' → ' : '') +
    '<b>G' + gen + ' #' + job.id.slice(-4) + '</b></div>' +
    '<details><summary>' + (zh ? '特徵與提示詞' : 'Traits &amp; prompt') + '</summary><dl>' +
    traits.join('') + '</dl><pre>' + escape(job.prompt) + '</pre><small>' + job.id + '</small>' +
    ancestry(job.parents, recipe.family?.tree, zh) + '</details></div>'
}

export function board(state) {
  return [...boardParts(state)].join('')
}

function embed(file) {
  const bytes = readFileSync(local('out/' + file.slice(0, 16) + '/' + file))
  const type = imageType(bytes)
  return 'data:image/' + (type === 'jpg' ? 'jpeg' : type) + ';base64,' + bytes.toString('base64')
}

function parentImage(id) {
  for (const ext of ['png', 'jpg', 'webp']) {
    try { return embed(id + '.' + ext) }
    catch { /* The previous generation may have been moved. Keep its ID visible. */ }
  }
}

// Yield one image at a time so a large wall need not fit in a single JS string.
export function* boardParts({ batch, source, recipe, jobs }) {
  const done = jobs.filter(j => j.status === 'done')
  const gen = recipe.family?.generation ?? 1
  const zh = /\p{Script=Han}/u.test(recipe.topic)
  const t = (en, tw) => zh ? tw : en
  const filters = Object.keys(recipe.axes).map(k => {
    const values = new Set(done.map(j => j.labels[k]))
    return '<label>' + escape(k) + '<select data-axis="' + escape(k) + '"><option value="">' + t('All','全部') + '</option>' +
      [...values].map(v => '<option value="' + escape(v) + '">' + escape(v) + '</option>').join('') + '</select></label>'
  })
  const next = gen === 1 ? 'next.json' : 'gen' + (gen + 1) + '.json'
  yield `<!doctype html><html lang="${t('en','zh-TW')}"><head><meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data:; style-src 'unsafe-inline'; script-src 'unsafe-inline'; base-uri 'none'; form-action 'none'">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Variloom · ${escape(recipe.topic)}</title><style>${styles}`
  for (const id of new Set(done.flatMap(j => j.parents))) {
    if (!/^[a-f0-9]{16}-\d{4}$/.test(id)) throw Error('Invalid parent ID')
    const url = parentImage(id)
    if (url) yield '.p' + id + '{display:inline-block;background-image:url("' + url + '")}'
  }
  yield `</style></head><body>
<header><div class="mast"><strong><svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true">
<path fill="currentColor" d="M0 0h6v12L0 6zm9 0h6v6l-6 6zm9 0h6v12l-6-6zM0 12l6 6v6H0zm9 6 6-6v12H9zm9-6 6 6v6h-6z"/></svg>VARILOOM</strong>
<span>GEN ${String(gen).padStart(2,'0')} · ${escape(source)}</span>
<button id="theme" aria-label="${t('Switch theme','切換深淺色')}" title="${t('Switch theme','切換深淺色')}">◐</button></div>
<h1>${escape(recipe.topic)}</h1>
<p>${t('Star two or more images to breed the next generation. Click an image to enlarge.',
  '挑至少兩張圖標星，就能繁殖下一代。點圖放大，用左右鍵切換。')}</p></header>
<nav><details id="filters"><summary>${t('Filters','篩選')}</summary><div>${filters.join('')}</div></details>
<label><input id="only" type="checkbox"> ${t('Starred','只看星選')}</label><output id="total"></output>
<div class="actions"><button id="save"></button><button id="copy">${t('Copy breed command','複製繁殖指令')}</button></div></nav>
<div class="notes"><div id="warning" role="status"></div><div id="steps" hidden>
${t('Run the copied command in the folder containing out/. It includes your picks. Then run',
'指令已包含星選編號。請在 out/ 所在的資料夾執行複製的指令，再執行')}
<code>npx github:ppcvote/variloom run ${next} --source ${escape(source)}</code></div>
<span id="feedback" role="status"></span><input id="command" aria-label="${t('Breed command','繁殖指令')}" readonly hidden></div>
<p id="empty" hidden>${t('No images to show. Check your filters or batch progress.', '目前沒有圖片，請檢查篩選條件或批次進度。')}</p>
<main id="grid" data-batch="${escape(batch)}" data-next="${next}">`
  for (const job of done) {
    if (!/^[a-f0-9]{16}-\d{4}$/.test(job.id) || !/^[a-f0-9]{16}-\d{4}\.(png|jpg|webp)$/.test(job.file))
      throw Error('Invalid board image')
    const num = job.id.slice(-4)
    yield `<article id="${job.id}" data-labels="${escape(JSON.stringify(job.labels))}">
<button class="star" aria-label="${t('Star','標星')} #${num}" aria-pressed="false">☆</button>
<button class="zoom" aria-label="${t('Enlarge','放大')} #${num}"><img loading="lazy" src="`
    yield embed(job.file)
    yield '" alt="' + escape(job.prompt) + '"></button>' + caption(job, recipe, zh) + '</article>'
  }
  yield `</main><dialog id="viewer" aria-label="${t('Image viewer','圖片檢視器')}">
<div id="frame"><button id="large" aria-label="${t('Toggle zoom','切換放大倍率')}" aria-pressed="false"></button></div><aside>
<div class="controls"><button id="prev" aria-label="${t('Previous','上一張')}">←</button>
<button id="next" aria-label="${t('Next','下一張')}">→</button>
<button id="mark" aria-label="${t('Star','標星')}" aria-pressed="false">☆</button>
<button id="close" aria-label="${t('Close','關閉')}" autofocus>×</button></div>
<div id="info"></div></aside></dialog>
<script>(${bindBoard.toString()})(document)</script></body></html>`
}
