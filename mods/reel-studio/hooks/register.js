// reel-studio: helpers for the reel-edit repo.
//  1. Spend guard — holds any paid API call (HeyGen avatar/voice, ElevenLabs, Replicate) and asks first,
//     showing the estimate and the HeyGen wallet; logs what each call actually spent (/spend).
//  2. Status band — one line above the prompt: latest reel project, its last stage, a running render, wallet.
//  3. /storyboard [slug] — opens that reel's review page (the Artifact) in the browser.
// Costs are the measured ones from .claude/skills/reel/references/generated-presenter.md §3.

// Paid calls, matched against a Bash command. `est` is dollars when known.
const PAID = [
  { re: /\bheygen\s+video\s+create\b/, what: 'HeyGen avatar video', note: '~$2.30 per minute (45 s ≈ $1.75)', est: 1.75 },
  { re: /\bheygen\s+voice\s+speech\s+create\b/, what: 'HeyGen voice take', note: '~$0.10 per 45 s take', est: 0.1 },
  { re: /\bheygen\s+(video-agent|lipsync|video-translate|ai-clipping|template|background-removal|filler-word-removal)\b.*\b(create|generate)\b/, what: 'HeyGen job', note: 'paid, price varies' },
  { re: /api\.heygen\.com.*(-X\s*POST|--data|\s-d\s)|(-X\s*POST|--data|\s-d\s).*api\.heygen\.com/, what: 'HeyGen API call', note: 'paid, price varies' },
  { re: /api\.elevenlabs\.io\/v1\/(text-to-speech|speech-to-speech|sound-generation|music|text-to-voice)/, what: 'ElevenLabs generation', note: 'uses ElevenLabs credits' },
]

let root = null          // repo root, or null when this session isn't in the reel-edit repo
let wallet = null        // HeyGen API wallet in dollars, null until read
let project = null       // { slug, pack, last, ago }
let render = null        // slug of a running render.mjs, or '' for a render with no slug, null when idle
let trusted = false      // "don't ask again this session"

// ---------- helpers (top-level so the validator can follow $) ----------

async function sh($, cmd, timeoutMs) {
  try {
    const r = await $.process.run(['sh', '-c', cmd], { timeoutMs: timeoutMs || 30000 })
    return r.exitCode === 0 ? r.stdout : ''
  } catch {
    return ''
  }
}

async function readWallet($) {
  if (!root) return null
  const out = await sh($, 'cd "' + root + '" && set -a && . ./.env >/dev/null 2>&1; set +a; heygen user me get 2>/dev/null')
  try {
    const bal = JSON.parse(out).data.wallet.remaining_balance
    return typeof bal === 'number' ? bal : null
  } catch {
    return null
  }
}

function ago(iso) {
  const s = Math.max(0, (Date.now() - Date.parse(iso)) / 1000)
  if (s < 90) return 'just now'
  if (s < 5400) return Math.round(s / 60) + 'm ago'
  if (s < 129600) return Math.round(s / 3600) + 'h ago'
  return Math.round(s / 86400) + 'd ago'
}

async function readProject($) {
  if (!root) return null
  // newest state.json, skipping G0 shadow builds (<slug>--dir-<pack>)
  const out = await sh($, 'cd "' + root + '" && ls -t projects/*/state.json 2>/dev/null | grep -v -- "--dir-" | head -1')
  const file = out.trim()
  if (!file) return null
  try {
    const s = JSON.parse(await $.fs.read(root + '/' + file))
    const done = Object.entries(s.stages || {}).filter(([, v]) => v && v.done && v.at)
    done.sort((a, b) => Date.parse(b[1].at) - Date.parse(a[1].at))
    const last = done[0]
    return { slug: file.split('/')[1], pack: s.pack || '', last: last ? last[0] : 'new', ago: last ? ago(last[1].at) : '' }
  } catch {
    return null
  }
}

async function readRender($) {
  const out = await sh($, 'ps -axo command | grep -E "pipeline/render\\.mjs" | grep -v grep | head -1')
  if (!out.trim()) return null
  const m = out.match(/render\.mjs\s+([\w.-]+)/)
  return m ? m[1] : ''
}

async function refresh($, withWallet) {
  project = await readProject($)
  render = await readRender($)
  if (withWallet) {
    const w = await readWallet($)
    if (w !== null) wallet = w
  }
  $.ui.invalidate('ui.render')
}

function money(n) {
  return '$' + n.toFixed(2)
}

// ---------- hooks ----------

export function register(on) {
  on('session.start', async ($, e, next) => {
    const top = (await sh($, 'git rev-parse --show-toplevel 2>/dev/null')).trim()
    if (top && (await $.fs.exists(top + '/pipeline/render.mjs'))) root = top
    if (root) {
      await refresh($, true)
      // project + render every 10 s (cheap, local); wallet every 10 min (network)
      $.clock.every(10_000, () => refresh($, false))
      $.clock.every(600_000, () => refresh($, true))
    }
    try {
      await $.command.register({ name: 'spend', description: 'reel-studio: paid API calls this mod has logged, and the HeyGen wallet' })
    } catch {}
    try {
      await $.command.register({ name: 'storyboard', description: 'reel-studio: open a reel\'s review page in the browser', argumentHint: '[slug]', immediate: true })
    } catch {}
    return next(e)
  })

  // The review itself lives on the Artifact page (real frames, video, comments); this just opens it.
  on('command.run', { command: 'storyboard' }, async ($, e) => {
    if (!root) return { text: 'Not in the reel-edit repo.' }
    const slug = (e.args || '').trim() || (project && project.slug)
    if (!slug) return { text: 'No project found. Usage: /storyboard <slug>' }
    let url = ''
    try {
      const st = JSON.parse(await $.fs.read(root + '/projects/' + slug + '/state.json'))
      url = (st.review && st.review.url) || ''
    } catch {}
    if (!url) return { text: slug + ' has no review page yet. Ask Claude to publish one (review.mjs --gate g2).' }
    await sh($, 'open "' + url.replace(/"/g, '') + '"')
    return { text: 'Opened the review page for ' + slug + ': ' + url }
  })

  // Spend guard for Bash commands
  on('tool.call', { tool: 'Bash' }, async ($, e, next) => {
    const hit = PAID.find((p) => p.re.test(e.command || ''))
    if (!hit) return next(e)
    if (wallet === null) {
      const w = await readWallet($)
      if (w !== null) wallet = w
    }
    const low = hit.est && wallet !== null && wallet < hit.est
    const head = 'Paid call: ' + hit.what + ' (' + hit.note + ')'
    const bal = hit.what.startsWith('HeyGen') && wallet !== null ? ' · HeyGen wallet ' + money(wallet) + (low ? ' — probably NOT enough' : '') : ''
    if (!trusted) {
      let answer = 'Refuse'
      try {
        answer = await $.ui.ask(head + bal + '. Run it?', ['Run it', 'Run it, stop asking this session', 'Refuse'])
      } catch {}
      if (answer === 'Run it, stop asking this session') trusted = true
      else if (answer !== 'Run it') {
        return { deny: 'The user declined this paid call (' + hit.what + '). Do not retry it; ask the user how to proceed.' }
      }
    }
    const before = wallet
    const result = await next(e)
    if (hit.what.startsWith('HeyGen')) {
      const after = await readWallet($)
      if (after !== null) {
        wallet = after
        const spent = before !== null ? Math.max(0, before - after) : null
        const log = (await $.store.get('spend')) || []
        log.push({ at: new Date().toISOString(), what: hit.what, spent, wallet: after })
        await $.store.set('spend', log.slice(-200))
        $.ui.log(hit.what + (spent !== null ? ' · spent ' + money(spent) : '') + ' · wallet ' + money(after))
        $.ui.invalidate('ui.render')
      }
    }
    return result
  }).catch(async ($, e, next) => {
    // fail closed: if the guard itself broke before deciding, don't let a paid call through unasked
    if (next.called) return next(e)
    return { deny: 'reel-studio spend guard failed (' + next.error.kind + '), so this paid call was not run. Tell the user.' }
  })

  // Replicate model runs through the connector
  on('tool.call', { tool: /Replicate__invoke_api_endpoint$/ }, async ($, e, next) => {
    if (trusted) return next(e)
    let answer = 'Refuse'
    try {
      answer = await $.ui.ask('Paid call: Replicate model run (billed to your Replicate account). Run it?', ['Run it', 'Refuse'])
    } catch {}
    if (answer !== 'Run it') return { deny: 'The user declined this Replicate run. Ask the user how to proceed.' }
    return next(e)
  })

  on('command.run', { command: 'spend' }, async ($) => {
    const log = (await $.store.get('spend')) || []
    const w = await readWallet($)
    if (w !== null) wallet = w
    const today = new Date().toISOString().slice(0, 10)
    const sum = (rows) => rows.reduce((n, r) => n + (r.spent || 0), 0)
    const lines = [
      'HeyGen wallet: ' + (wallet !== null ? money(wallet) : 'unknown'),
      'Logged today: ' + money(sum(log.filter((r) => r.at.startsWith(today)))) + ' · all time: ' + money(sum(log)),
      ...log.slice(-8).map((r) => '  ' + r.at.slice(0, 16).replace('T', ' ') + '  ' + r.what + (r.spent !== null ? '  ' + money(r.spent) : '')),
    ]
    return { text: lines.join('\n') }
  })

  // Status band above the prompt
  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    if (!root || !project) return next(e)
    const { Box, Text } = $.ui.resolve(e)
    const parts = [
      Text({ bold: true, children: ['🎬 ' + project.slug] }),
      Text({ dimColor: true, children: [project.pack ? ' · ' + project.pack : ''] }),
      Text({ dimColor: true, children: [' · last: ' + project.last + (project.ago ? ' ' + project.ago : '')] }),
    ]
    if (render !== null) parts.push(Text({ color: 'yellow', children: [' · rendering' + (render ? ' ' + render : '') + '…'] }))
    if (wallet !== null) parts.push(Text({ color: wallet < 1.75 ? 'red' : 'green', children: [' · HeyGen ' + money(wallet)] }))
    return Box({ flexDirection: 'row', children: parts })
  })
}
