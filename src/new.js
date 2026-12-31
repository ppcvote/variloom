import { readFileSync } from 'node:fs'
import { invoke } from './sources.js'
import { cliArgs } from './launch.js'
import { parse } from './recipe.js'
import { json } from './files.js'

export function idea(text) {
  const match = /(?:^|[\s,，、])(\d+)\s*(?:種|張|款|images?|variations?)?\s*[。.!！]?\s*$/i.exec(text)
  const topic = (match ? text.slice(0, match.index) : text).trim().replace(/[,，、]$/, '')
  const count = match ? Number(match[1]) : 12
  if (!topic || count < 1 || count > 1000) throw Error('Supply a topic and 1 to 1000 images')
  return { topic, count }
}

function assistant(exe, args, request) {
  return invoke(...cliArgs(exe, args), request)
}

export async function draft(sentence, { offline, ask, run = assistant, log = console.error }) {
  const { topic, count } = idea(sentence)
  let recipe = {
    topic, count, seed: 42,
    style: 'Square print, constant ink texture, crisp silhouettes, no lettering.',
    axes: {
      layout: ['centered medallion','offset grid','diagonal rhythm','nested diamonds','mirror repeat'],
      palette: ['indigo and cream','rust and teal','olive and chalk','blush and ink','ochre and smoke'],
      accent: ['scalloped edge','dotted border','hairline stripes','small corner stars'],
      light: ['soft morning','flat diffuse light','long evening shadows'],
      scale: ['one large form','three small forms','tight repeat','spaced repeat']
    }
  }
  if (!offline) {
    const request = 'Return only a valid JSON object with a fixed style string and an axes object. ' +
      'Design four named axes (single words) with six distinct text choices each tailored to the subject, ' +
      'using its language. No tools or markup. Subject as JSON data: ' + JSON.stringify(topic)
    for (const [exe, args] of [
      ['codex',['exec','--skip-git-repo-check','--sandbox','read-only','-c','features.shell_tool=false','-']],
      ['claude',['-p','--tools','','--disallowedTools','mcp__*']]
    ]) {
      let response
      try { response = await run(exe, args, request) }
      catch (e) {
        if (e.code === 'ENOENT') continue
        log(exe + ' unavailable. Using local questions.')
        break
      }
      try {
        const { style, axes } = JSON.parse(response.toString().trim().replace(/^```(?:json)?\s*|\s*```$/gi,''))
        const proposed = { ...recipe, style, axes }
        parse(json(proposed))
        if (Object.values(axes).reduce((n, a) => n * a.length, 1) >= count) return proposed
      } catch { /* Keep the original subject and fall back to guided choices. */ }
      log('Draft was incomplete. Using local questions.')
      break
    }
  }
  const preset = [
    [/磁磚|花磚|taiwanese tiles/i, 'tiles'],
    [/紙雕.*天際線|paper.*skyline/i, 'skyline'],
    [/貓.*職業|cats at work/i, 'cats'],
    [/活字海報|letterpress posters?/i, 'letterpress'],
    [/香水瓶|perfume bottles?/i, 'perfume'],
    [/登山徽章|hiking (badges?|patches)/i, 'badges']
  ].find(([pattern]) => pattern.test(topic))?.[1]
  if (preset) {
    const example = readFileSync(new URL('../examples/' + preset + '.json', import.meta.url),'utf8')
    recipe = { ...parse(example).data, topic, count }
  }
  if (!ask) return recipe
  const style = await ask('Fixed style [Enter keeps the template]: ')
  if (style) recipe.style = style
  const motifs = await ask('Extra motifs separated by commas [none]: ')
  if (motifs) recipe.axes.motif = motifs.split(/[,，、]/).map(s => s.trim()).filter(Boolean)
  return recipe
}
