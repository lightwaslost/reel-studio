// reel-studio: helpers for the reel-edit repo.
//  1. Spend guard — holds any paid API call (HeyGen avatar/voice, ElevenLabs, Replicate) and asks first,
//     showing the estimate and the HeyGen wallet; logs what each call actually spent (/spend).
//  2. Status band — one line above the prompt: latest reel project, its last stage, a running render, wallet.
//  3. /storyboard — the G2 review as a panel: a frame preview you can play and scrub, a timeline of beats over
//     the voice waveform, a thumbnail per beat, OK / Change per beat, Approve or Send. Pictures are drawn as
//     half-block cells (▀ with fg = top pixel, bg = bottom pixel), so they work in any truecolor terminal.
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

// ---------- /storyboard panel ----------
// Writes projects/<slug>/review/feedback-g2.json in the shape apply-review.mjs reads, then starts a turn.

const PANE = 'reel-review'
const FPS = 6                         // preview frames per second
const PW = 30, PH = 54                // preview size in pixels → 30 columns × 27 rows
const TW = 8, TH = 14                 // beat thumbnail → 8 columns × 7 rows
const DEF = 0x01000000                // the terminal's default colour
const BEAT_COLORS = [0xff6b6b, 0xffc93c, 0x6bcb77, 0x4d96ff, 0xc77dff, 0xff9f43, 0x2ec4b6, 0xf72585]
const WAVE = ' ▁▂▃▄▅▆▇█'

let rv = null            // { slug, round, video, dur, beats: [{ id, start, end, what, said }], legs }
let marks = {}           // beat id → { status: 'ok' | 'change', comment }
let editing = false      // note field open for the selected beat
let sent = ''            // message after a send
let sel = 0              // selected beat index
let t = 0                // playhead, seconds
let playing = null       // the playback timer, or null
let frames = null        // Uint8Array of rgb24 frames, PW×PH each, FPS per second
let wave = null          // loudness per 0.1 s, 0..1
let tlw = 60             // timeline width in columns, from the pane's width

function clock(s) {
  const n = Math.max(0, Math.round(s))
  return Math.floor(n / 60) + ':' + String(n % 60).padStart(2, '0')
}

function fromB64(s) {
  if (Uint8Array.fromBase64) return Uint8Array.fromBase64(s)
  const bin = atob(s)
  const out = new Uint8Array(bin.length)
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i)
  return out
}

function toB64(words) {
  const bytes = new Uint8Array(words.buffer)
  if (bytes.toBase64) return bytes.toBase64()
  let s = ''
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000))
  return btoa(s)
}

function nFrames() {
  return frames ? Math.floor(frames.length / (PW * PH * 3)) : 0
}

// A picture as half-block cells: every terminal row shows two pixel rows. (w, h) = target size in pixels,
// sampled from the stored PW×PH frame nearest to time `at`.
function pictureCells(at, w, h) {
  const words = new Uint32Array(w * (h / 2) * 3)
  const n = nFrames()
  if (!n) {
    for (let k = 0; k < words.length; k += 3) { words[k] = 0x20; words[k + 1] = DEF; words[k + 2] = DEF }
    return toB64(words)
  }
  const f = Math.min(n - 1, Math.max(0, Math.round(at * FPS)))
  const base = f * PW * PH * 3
  const px = (x, y) => {
    const i = base + (Math.min(PH - 1, Math.floor((y * PH) / h)) * PW + Math.min(PW - 1, Math.floor((x * PW) / w))) * 3
    return (frames[i] << 16) | (frames[i + 1] << 8) | frames[i + 2]
  }
  let k = 0
  for (let r = 0; r < h / 2; r++) {
    for (let c = 0; c < w; c++) {
      words[k++] = 0x2580          // ▀
      words[k++] = px(c, r * 2)
      words[k++] = px(c, r * 2 + 1)
    }
  }
  return toB64(words)
}

function beatAt(s) {
  const i = rv.beats.findIndex((b) => s >= b.start && s < b.end)
  return i < 0 ? (s >= rv.dur - 0.01 ? rv.beats.length - 1 : 0) : i
}

function dim(c) {
  return (Math.round(((c >> 16) & 255) * 0.45) << 16) | (Math.round(((c >> 8) & 255) * 0.45) << 8) | Math.round((c & 255) * 0.45)
}

// Two rows: the voice waveform coloured by beat, then the beat bar with the playhead.
function timelineCells() {
  const w = tlw
  const words = new Uint32Array(w * 2 * 3)
  const head = Math.min(w - 1, Math.floor((t / rv.dur) * w))
  for (let c = 0; c < w; c++) {
    const s = ((c + 0.5) / w) * rv.dur
    const bi = beatAt(s)
    const col = BEAT_COLORS[bi % BEAT_COLORS.length]
    const amp = wave && wave.length ? wave[Math.min(wave.length - 1, Math.floor(s * 10))] : 0
    const ch = WAVE[Math.max(0, Math.min(8, Math.round(amp * 8)))]
    const fg = c === head ? 0xffffff : bi === sel ? col : dim(col)
    const k = c * 3
    words[k] = ch.codePointAt(0)
    words[k + 1] = fg
    words[k + 2] = DEF
    const k2 = (w + c) * 3
    words[k2] = c === head ? 0x2588 : 0x2580                       // █ playhead, ▀ bar
    words[k2 + 1] = fg
    words[k2 + 2] = DEF
  }
  return toB64(words)
}

async function loadReview($, slug) {
  const dir = root + '/projects/' + slug
  const sb = JSON.parse(await $.fs.read(dir + '/storyboard.json'))
  const st = JSON.parse(await $.fs.read(dir + '/state.json'))
  let words = []
  try {
    const w = JSON.parse(await $.fs.read(dir + '/transcript/words_cut.json'))
    words = Array.isArray(w) ? w : w.words || []
  } catch {}
  let legs = []
  try {
    legs = (JSON.parse(await $.fs.read(dir + '/review/verify.json')).legs || []).map((l) => ({ name: l.name, state: l.state }))
  } catch {}
  const beats = (sb.chapters || []).map((c) => {
    const rows = (c.rows || []).map((r) => r.type || r.kind).filter(Boolean)
    const said = words.filter((x) => x.start >= c.start && x.start < c.end).map((x) => x.text).join(' ')
    return { id: c.id, start: c.start, end: c.end, what: [c.layout || 'face', ...new Set(rows)].join(' · '), said }
  })
  const video = (await sh($, 'cd "' + dir + '" && ls -t out/final.mp4 out/preview.mp4 2>/dev/null | head -1')).trim()
  const dur = beats.length ? beats[beats.length - 1].end : 1
  return { slug, round: (st.review && st.review.rounds && st.review.rounds.g2) || 1, video, dur, beats, legs }
}

// Small frames + a loudness curve from the newest render, cached next to it.
async function loadMedia($) {
  frames = null
  wave = null
  if (!rv.video) return
  const dir = root + '/projects/' + rv.slug
  const rgb = 'review/frames-' + PW + 'x' + PH + '.rgb'
  const pcm = 'review/wave-1khz.s16'
  await sh($, 'cd "' + dir + '" && mkdir -p review && ' +
    '{ [ "' + rgb + '" -nt "' + rv.video + '" ] || ffmpeg -loglevel error -y -i "' + rv.video + '" -vf fps=' + FPS + ',scale=' + PW + ':' + PH + ':flags=area -f rawvideo -pix_fmt rgb24 "' + rgb + '"; } && ' +
    '{ [ "' + pcm + '" -nt "' + rv.video + '" ] || ffmpeg -loglevel error -y -i "' + rv.video + '" -vn -ac 1 -ar 1000 -f s16le "' + pcm + '"; }', 120000)
  try {
    frames = fromB64((await $.fs.read(dir + '/' + rgb, { as: 'bytes' })).base64)
  } catch {}
  try {
    const raw = fromB64((await $.fs.read(dir + '/' + pcm, { as: 'bytes' })).base64)
    const s = new Int16Array(raw.buffer, raw.byteOffset, Math.floor(raw.length / 2))
    const out = []
    for (let i = 0; i < s.length; i += 100) {           // 1000 Hz → one value per 0.1 s
      let sum = 0
      const end = Math.min(s.length, i + 100)
      for (let j = i; j < end; j++) sum += s[j] * s[j]
      out.push(Math.sqrt(sum / Math.max(1, end - i)))
    }
    let peak = 1
    for (const v of out) if (v > peak) peak = v
    wave = out.map((v) => Math.min(1, v / peak))
  } catch {}
}

async function paint($) {
  await $.ui.blit({ requestId: PANE, key: 'preview', columns: PW, rows: PH / 2, cells: pictureCells(t, PW, PH) })
  await $.ui.blit({ requestId: PANE, key: 'timeline', columns: tlw, rows: 2, cells: timelineCells() })
}

function seek($, s) {
  t = Math.max(0, Math.min(rv.dur - 0.01, s))
  const b = beatAt(t)
  if (b !== sel) {
    sel = b
    editing = false
    $.ui.invalidate('ui.render')
  } else {
    paint($)
  }
}

function stopPlay() {
  if (playing) playing.cancel()
  playing = null
}

function togglePlay($) {
  if (playing) {
    stopPlay()
  } else {
    if (t >= rv.dur - 0.2) t = 0
    playing = $.clock.every(Math.round(1000 / FPS), () => {
      if (t + 1 / FPS >= rv.dur) {
        stopPlay()
        $.ui.invalidate('ui.render')
        return
      }
      seek($, t + 1 / FPS)
    })
  }
  $.ui.invalidate('ui.render')
}

async function openVideo($) {
  if (!rv.video) return
  await sh($, 'cd "' + root + '/projects/' + rv.slug + '" && open "' + rv.video + '"')
}

async function sendReview($, approve) {
  stopPlay()
  const beats = {}
  for (const b of rv.beats) beats[b.id] = marks[b.id] || { status: 'ok', comment: '' }
  const changes = Object.entries(beats).filter(([, b]) => b.status === 'change')
  const doc = { gate: { beats, approvedRound: approve && !changes.length ? rv.round : null, via: 'reel-studio panel', at: new Date().toISOString() }, comments: [] }
  const file = 'projects/' + rv.slug + '/review/feedback-g2.json'
  await $.fs.write(root + '/' + file, JSON.stringify(doc, null, 2))
  sent = changes.length ? 'Sent ' + changes.length + ' change(s) to Claude.' : 'Approved. Claude is continuing.'
  $.ui.invalidate('ui.render')
  const ask = changes.length
    ? 'G2 storyboard notes for ' + rv.slug + ' from the review panel (' + file + '): ' + changes.map(([id, b]) => id + ': ' + (b.comment || 'change')).join('; ') + '. Run apply-review g2 on that file, fix those beats, rebuild and tell me when to look again.'
    : 'Approved G2 storyboard for ' + rv.slug + ' in the review panel (' + file + '). Run apply-review g2 on that file and continue the edit.'
  await $.prompt.submit({ text: ask, asUser: true })
}

async function openReview($, slug, focus) {
  stopPlay()
  rv = await loadReview($, slug)
  marks = {}
  editing = false
  sent = ''
  sel = 0
  t = rv.beats.length ? rv.beats[0].start : 0
  await loadMedia($)
  const pane = { id: PANE, title: 'Storyboard · ' + slug, closeOnEscape: true, columns: 96 }
  return $.ui.open(focus ? { ...pane, focus: true } : pane)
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
      await $.command.register({ name: 'storyboard', description: 'reel-studio: review a reel storyboard (G2) in a panel', argumentHint: '[slug]', immediate: true })
    } catch {}
    // Claude can ask for the panel: a slug in mods/reel-studio/.open-review opens it once on load
    if (root) {
      const flag = root + '/mods/reel-studio/.open-review'
      const want = (await $.fs.exists(flag)) ? (await $.fs.read(flag)).trim() : ''
      if (want) {
        await $.fs.write(flag, '')
        try {
          const placed = await openReview($, want, false)
          if (!placed.isPlaced) $.ui.toast('Storyboard ready: type /storyboard ' + want)
        } catch {}
      }
    }
    return next(e)
  })

  on('command.run', { command: 'storyboard' }, async ($, e) => {
    if (!root) return { text: 'Not in the reel-edit repo.' }
    const slug = (e.args || '').trim() || (project && project.slug)
    if (!slug) return { text: 'No project found. Usage: /storyboard <slug>' }
    try {
      await openReview($, slug, true)
    } catch (err) {
      return { text: 'Could not load ' + slug + ': ' + err }
    }
    return {}
  })

  on('ui.close', async ($, e, next) => {
    if (e.id === PANE) stopPlay()
    return next(e)
  })

  on('ui.render', { component: 'Pane' }, async ($, e, next) => {
    if (e.requestId !== PANE || !rv) return next(e)
    const els = $.ui.resolve(e)
    const { Box, Text, Button, Input } = els
    const R = e.surface === 'terminal' ? els.Raster : null
    const redraw = () => $.ui.invalidate('ui.render')
    const cols = e.props.bodyColumns || 96
    tlw = Math.max(20, Math.min(160, cols - 2))
    const b = rv.beats[sel]
    const m = marks[b.id]
    const hex = '#' + BEAT_COLORS[sel % BEAT_COLORS.length].toString(16).padStart(6, '0')

    // header: title + verify badges
    const badge = (l) => Text({ color: l.state === 'PASS' ? 'green' : l.state === 'FAIL' ? 'red' : 'yellow', children: [' ' + (l.state === 'PASS' ? '●' : l.state === 'FAIL' ? '✕' : '▲') + ' ' + l.name] })
    const header = Box({
      flexDirection: 'row',
      flexWrap: 'wrap',
      children: [Text({ bold: true, children: ['G2 · ' + rv.slug + ' · round ' + rv.round + '  '] }), ...rv.legs.map(badge)],
    })

    // left: preview + transport
    const left = Box({
      flexDirection: 'column',
      width: PW + 2,
      children: [
        R ? R({ key: 'preview', columns: PW, rows: PH / 2, cells: pictureCells(t, PW, PH) }) : Text({ dimColor: true, children: ['(the preview draws in the terminal)'] }),
        Text({ children: [(playing ? '▶ ' : '❚❚ ') + clock(t) + ' / ' + clock(rv.dur)] }),
        Box({
          flexDirection: 'row',
          columnGap: 1,
          children: [
            Button({ key: 'back', label: '◀◀', hotkey: 'h', plain: true, onPress: () => seek($, t - 1) }),
            Button({ key: 'play', label: playing ? 'pause' : 'play', hotkey: 'p', plain: true, onPress: () => togglePlay($) }),
            Button({ key: 'fwd', label: '▶▶', hotkey: 'l', plain: true, onPress: () => seek($, t + 1) }),
          ],
        }),
        Button({ key: 'open', label: 'open with sound', hotkey: 'o', plain: true, onPress: () => openVideo($) }),
      ],
    })

    // right: the selected beat's card, then every beat with its thumbnail
    const beatRow = (x, i) => {
      const mk = marks[x.id]
      const state = !mk ? '·' : mk.status === 'ok' ? '✓' : '✎'
      const c = '#' + BEAT_COLORS[i % BEAT_COLORS.length].toString(16).padStart(6, '0')
      const pick = { key: 'pick-' + x.id, label: (i + 1) + ' ' + x.id, plain: true, onPress: () => { stopPlay(); sel = i; editing = false; t = x.start; redraw() } }
      if (i < 9) pick.hotkey = String(i + 1)
      if (i !== sel) pick.dimColor = true
      return Box({
        key: 'row-' + x.id,
        flexDirection: 'row',
        columnGap: 1,
        children: [
          ...(R ? [R({ key: 'thumb-' + x.id, columns: TW, rows: TH / 2, cells: pictureCells((x.start + x.end) / 2, TW, TH) })] : []),
          Box({
            flexDirection: 'column',
            children: [
              Button(pick),
              Text({ color: c, children: [state + ' ' + clock(x.start) + '–' + clock(x.end)] }),
              Text({ dimColor: true, wrap: 'truncate-end', children: [x.what] }),
            ],
          }),
        ],
      })
    }
    const card = Box({
      flexDirection: 'column',
      borderStyle: 'round',
      borderColor: hex,
      paddingX: 1,
      children: [
        Text({ bold: true, color: hex, children: [(sel + 1) + ' · ' + b.id + '   ' + clock(b.start) + '–' + clock(b.end)] }),
        Text({ dimColor: true, children: [b.what] }),
        Text({ wrap: 'wrap', children: ['“' + b.said + '”'] }),
        ...(m && m.comment ? [Text({ color: 'yellow', children: ['note: ' + m.comment] })] : []),
        editing
          ? Input({
              key: 'note-' + b.id,
              label: 'What should change',
              placeholder: 'e.g. bigger text, swap the photo, slower',
              value: (m && m.comment) || '',
              submitLabel: 'save',
              autoFocus: true,
              onSubmit: (v) => { marks = { ...marks, [b.id]: { status: 'change', comment: v.trim() } }; editing = false; redraw() },
            })
          : Box({
              flexDirection: 'row',
              columnGap: 2,
              children: [
                Button({ key: 'ok', label: 'looks good', hotkey: 'k', plain: true, onPress: () => { marks = { ...marks, [b.id]: { status: 'ok', comment: '' } }; if (sel < rv.beats.length - 1) { sel += 1; t = rv.beats[sel].start } redraw() } }),
                Button({ key: 'change', label: 'change…', hotkey: 'c', plain: true, onPress: () => { stopPlay(); editing = true; redraw() } }),
              ],
            }),
      ],
    })
    const wide = cols >= PW + 50
    const right = Box({ flexDirection: 'column', flexGrow: 1, children: [card, ...rv.beats.map(beatRow)] })

    const changes = Object.values(marks).filter((x) => x.status === 'change').length
    const reviewed = Object.keys(marks).length
    const footer = Box({
      flexDirection: 'row',
      columnGap: 3,
      children: [
        Text({ dimColor: true, children: [reviewed + '/' + rv.beats.length + ' reviewed'] }),
        changes
          ? Button({ key: 'send', label: 'send ' + changes + ' change(s) to Claude', hotkey: 's', plain: true, onPress: () => sendReview($, false) })
          : Button({ key: 'approve', label: 'approve storyboard', hotkey: 'a', plain: true, onPress: () => sendReview($, true) }),
      ],
    })

    return Box({
      flexDirection: 'column',
      children: [
        header,
        Text({ dimColor: true, children: ['1–' + rv.beats.length + ' pick beat · p play · h/l seek · k looks good · c change · o open with sound · Esc close'] }),
        Box({ flexDirection: wide ? 'row' : 'column', columnGap: 2, children: [left, right] }),
        ...(R ? [R({ key: 'timeline', columns: tlw, rows: 2, cells: timelineCells() })] : []),
        footer,
        ...(sent ? [Text({ color: 'green', children: [sent] })] : []),
      ],
    })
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
