'use strict'
const $ = (id) => document.getElementById(id),
  $$ = (s) => [...document.querySelectorAll(s)]
const icon = (k) => '<svg aria-hidden="true" viewBox="0 0 24 24">' + icons[k] + '</svg>'
const put = (id, html) => ($(id).innerHTML = html),
  say = (id, txt) => ($(id).textContent = txt)
const on = (id, f) => ($(id).onclick = f)
const pad = (n) => String(n).padStart(2, '0'),
  time = (t) => Math.floor(t / 60) + ':' + pad(Math.floor(t % 60)),
  precise = (t) => time(t) + '.' + Math.floor((t * 10) % 10)
const clamp = (t, a, b) => Math.min(b, Math.max(a, t))
const active = (id, i) => [...$(id).children].forEach((el, j) => el.classList.toggle('active', j === i))
const bind = (id, f) => [...$(id).children].forEach((el, i) => (el.onclick = () => f(i)))
for (let el of $$('[data-i]')) el.outerHTML = icon(el.dataset.i)
for (let el of $$('button[title]')) el.setAttribute('aria-label', el.title)
let song = studies[0],
  si = 0,
  seg = song.segments[0],
  page = 'player',
  lab = null,
  labAt = 0,
  labEpoch = 0,
  labPlaying = false
let mix = 0,
  labMix = 0,
  volume = 0.85,
  muted = false,
  rate = 1,
  repeat = null,
  customA = null,
  originalTime = 0,
  previousLoop = null
let lastBar = -1,
  position = '',
  intervalMode = true,
  boardMap = null,
  ns = [],
  stacks = [],
  offset = 0,
  lastHit = '',
  saved = [],
  view = 0,
  transpose = 0,
  scenario = 0,
  backingStyle
const video = $('video'),
  splitTrack = new Audio(),
  splitMix = () => !lab && mix === 3,
  withGuitar = () => !lab && mix !== 0,
  playing = () => (lab ? labPlaying : !video.paused)
const duration = () => (lab ? lab.duration : song.duration)
const now = () =>
  lab ? labAt + (labPlaying ? (ctx.currentTime - labEpoch) * rate : 0) : video.currentTime
const key = (s, i) => {
  const unit = s.segments[i]
  return s.id + '-' + (unit.parts ? 'sequence-' + unit.first + '-' + unit.last : (unit.first ?? i))
}
const unitName = () => (song.source ? 'sequence' : 'phrase')
const partAt = (t) => seg.parts?.findLast((p) => p.start <= t + 0.001) || seg
let currentPart
const savedKey = 'fretz-bookmarks'
try {
  saved = JSON.parse(localStorage.getItem(savedKey) || '[]')
} catch {}
function toast(s) {
  say('toast', s)
  $('toast').hidden = false
  clearTimeout(toast.t)
  toast.t = setTimeout(() => ($('toast').hidden = true), 2400)
}
function dialog(title, html) {
  say('modalTitle', title)
  put('body', html)
  $('modal').showModal()
  $('body').scrollTop = 0
}
const closeModal = () => $('modal').close()
on('close', closeModal)
$('modal').onclick = (e) => {
  if (e.target === $('modal')) closeModal()
}
on('keys', () =>
  dialog(
    'Keyboard shortcuts',
    Object.entries({
      Space: 'Play or pause',
      '←  →': 'Previous or next note',
      '[  ]': 'Previous or next sequence or phrase',
      L: 'Loop sequence or phrase',
      'A  B': 'Set loop start and end',
      G: 'Switch audio',
      M: 'Mute',
      '/': 'Search library',
    })
      .map(([k, v]) => '<p class="row">' + v + '<kbd class="right">' + k + '</kbd></p>')
      .join(''),
  ),
)
on('about', () =>
  dialog(
    'Transcription notes',
    '<h3>' +
      song.title +
      '</h3><p>' +
      song.description +
      '</p><p>' +
      (seg.confidence || '') +
      '</p><p>Standard tuning · sounding pitch. Guitar only plays the tab with sampled electric guitar. Both mixes it with the video. L/R puts the video on the left and the tab on the right. While paused, tap a bent fret to hear it rise and release. Tap the amber target to check the pitch. Alternative positions are suggested fingerings. Check stretches, slides and bends against the recording.</p>',
  ),
)
function mark() {
  const yes = saved.includes(key(song, si))
  $('save').classList.toggle('marked', yes)
  $('save').title = yes ? 'Remove from saved' : 'Save ' + unitName()
  $('save').setAttribute('aria-label', $('save').title)
}
on('save', () => {
  let k = key(song, si)
  saved = saved.includes(k) ? saved.filter((v) => v !== k) : [...saved, k]
  try {
    localStorage.setItem(savedKey, JSON.stringify(saved))
  } catch {}
  mark()
  toast(saved.includes(k) ? 'Saved ' + unitName() : 'Removed ' + unitName())
})
function show(pageName) {
  page = pageName
  $('library').hidden = page !== 'library'
  $('desk').hidden = page === 'library'
  $('songHeader').hidden = $('film').hidden = !!lab
  $('labHeader').hidden = $('lab').hidden = !lab
  for (const k of ['player', 'library', 'practice'])
    $(k + 'Nav').classList.toggle('selected', k === page)
  $('apply').hidden = !!lab
  document.body.classList.toggle('practicing', !!lab)
  if (lab || !song.headlines) $('idea').classList.remove('soloHeadline')
  window.scrollTo(0, 0)
}
let compareReturn = null
function openSong(
  s,
  i = Math.max(
    0,
    s.segments.findIndex((unit) => unit.start === s.entry),
  ),
) {
  compareReturn = null
  pause()
  lab = null
  repeat = null
  customA = null
  song = s
  $('film').classList.toggle('example', !!song.demo)
  document
    .querySelector('.playCover')
    .setAttribute('aria-label', song.demo ? 'Play study' : 'Play video')
  $('demoPanel').hidden = !song.demo
  $('full').hidden = !!song.demo
  if (song.demo) showDemo(song)
  position = ''
  if (video.getAttribute('src') !== s.src) {
    video.src = s.src
    video.load()
  }
  say('song', s.title)
  say('artist', s.artist)
  updateScope()
  show('player')
  setMix()
  select(i)
  seek(s.segments[i].start)
  refresh()
}
function updateScope() {
  active('scope', song.source ? 0 : 1)
  $('scope').hidden = !sequencePlans[song.id]
  if (!repeat) $('loop').title = 'Loop ' + unitName() + ' (L)'
  say('count', song.segments.length + ' ' + unitName() + 's')
  for (const id of ['prev', 'previous', 'next', 'forward']) {
    const text = (['prev', 'previous'].includes(id) ? 'Previous ' : 'Next ') + unitName()
    $(id).title = text
    $(id).setAttribute('aria-label', text)
  }
}
bind('scope', (i) => {
  if (!!song.source === (i === 0)) return
  const t = now()
  const trackLoop = repeat && repeat.a === seg.start && repeat.b === seg.end
  song = i === 0 ? sequenceBooks.find((s) => s.id === song.id) : song.source
  updateScope()
  select(
    Math.max(
      0,
      song.segments.findLastIndex((s) => s.start <= t),
    ),
  )
  if (trackLoop) setLoop({ a: seg.start, b: seg.end, label: unitName() })
  paint()
})
function setLoop(range) {
  repeat = range
  syncMotif()
  $('loop').parentElement.classList.toggle('looping', !!range)
  $('loop').title = range ? 'Clear ' + range.label + ' loop' : 'Loop ' + unitName() + ' (L)'
  drawRail()
}
function syncMotif() {
  const motif = !lab && partAt(now()).motif
  const button = $('motifLoop')
  button.hidden = !motif
  if (!motif) return
  const looping = repeat?.a === motif.start && repeat?.b === motif.end
  button.setAttribute('aria-pressed', String(looping))
  button.title = (looping ? 'Clear loop' : 'Loop these notes') + ' · ' + motif.steps.join('–')
  button.setAttribute('aria-label', 'Loop ' + motif.name)
  button.querySelector('span').textContent = motif.name + ' · ' + precise(motif.start)
}
on('motifLoop', () => {
  if ($('motifLoop').getAttribute('aria-pressed') === 'true') return setLoop(null)
  const { start: a, end: b, name: label } = partAt(now()).motif
  setLoop({ a, b, label })
  seek(a)
  if (!playing()) play()
})
// Give each line time to land even across a loop wrap or a change of speed.
// Manual seeks still show the line at the exact requested position.
let headlineUntil = 0,
  alternateLine = false
function paintHeadline(t) {
  const cue = song.headlines.findLast(([at]) => at <= t + 0.00001)
  const line = (alternateLine && cue?.[2]) || cue?.[1]
  const text = line || seg.title
  const title = $('idea')
  if (title.textContent === text) return
  const clock = performance.now()
  if (playing() && clock < headlineUntil) return
  title.textContent = text
  title.classList.toggle('soloHeadline', !!line)
  headlineUntil = line ? clock + 2450 : 0
}
on('storyView', () => pause())
on('allLines', () => {
  pause()
  const lines = song.headlines.flatMap(([at, first, second]) =>
    second
      ? [
          [at, first, false],
          [at, second, true],
        ]
      : [[at, first, false]],
  )
  const current = lines.findIndex(([, text]) => text === $('idea').textContent)
  dialog(
    'Performance notes',
    lines
      .map(
        ([at, text], i) =>
          '<button class="listItem ' +
          (i === current ? 'chosen' : '') +
          '"><small>' +
          precise(at) +
          '</small><b>' +
          text +
          '</b></button>',
      )
      .join(''),
  )
  bind('body', (i) => {
    closeModal()
    const [at, , alternate] = lines[i]
    if (repeat && (at < repeat.a || at >= repeat.b)) setLoop(null)
    seek(at)
    alternateLine = alternate
    paintHeadline(at)
  })
  $('body').querySelector('.chosen')?.scrollIntoView({ block: 'center' })
})
function select(i) {
  si = i
  seg = song.segments[i]
  $('previous').disabled = !i
  $('next').disabled = i === song.segments.length - 1
  $('phraseNo').classList.toggle('progression', !!seg.parts)
  say(
    'phraseNo',
    (song.source ? 'SEQUENCE ' : 'Phrase ') +
      pad(i + 1) +
      ' / ' +
      pad(song.segments.length) +
      '  ·  ' +
      precise(seg.start) +
      (seg.parts ? '   ·   ' + seg.chord : seg.group ? '   ·   ' + seg.group : ''),
  )
  currentPart = null
  $('allLines').hidden = !song.headlines
  $('storyView').hidden = !!song.demo
  $('storyView').href = 'story.html#' + song.id
  if (!song.headlines) say('idea', seg.title)
  $('tip').scrollTop = 0
  put(
    'chips',
    [seg.chord, scaleName(seg), ...seg.tags.slice(0, 2)]
      .map((x) => '<button>' + x + '</button>')
      .join(''),
  )
  bind('chips', (j) => (j < 2 ? practice() : library(1, seg.tags[j - 2])))
  say('tip', seg.tip)
  say(
    'estimate',
    seg.confidence?.startsWith('Low confidence') ? 'Uncertain' : seg.confidence ? 'Estimated' : '',
  )
  updateCompare()
  $('apply').disabled = !seg.notes.length
  $('apply').textContent = seg.notes.length ? 'Where else can I use this? ' : 'Accompaniment only'
  if (seg.notes.length) $('apply').insertAdjacentHTML('beforeend', icon('ArrowUpRight'))
  mark()
  refreshNotes()
  drawRail()
}
function go(i) {
  i = clamp(i, 0, song.segments.length - 1)
  if (lab) {
    if (song.segments[i].notes.length) practice(i)
    return
  }
  const wasLoop = repeat
  select(i)
  const keep = wasLoop && wasLoop.a <= seg.start && wasLoop.b >= seg.end
  setLoop(keep ? wasLoop : wasLoop ? { a: seg.start, b: seg.end, label: unitName() } : null)
  seek(seg.start)
}
function songList() {
  dialog(
    song.source ? 'Sequences' : 'Phrases',
    song.segments
      .map(
        (s, i) =>
          '<button class="listItem ' +
          (si === i ? 'chosen' : '') +
          '" data-n="' +
          i +
          '"><small>' +
          time(s.start) +
          '</small><div><b>' +
          s.title +
          '</b><small>' +
          (s.group ? s.group + ' · ' : '') +
          scaleName(s) +
          '</small></div><span class="right">' +
          s.chord +
          '</span></button>',
      )
      .join(''),
  )
  for (const el of $$('#body button'))
    el.onclick = () => {
      closeModal()
      go(+el.dataset.n)
    }
  document.querySelector('.chosen')?.scrollIntoView({ block: 'center' })
}
on('openList', songList)
function toggleLoop() {
  if (lab) return setLoop(repeat ? null : { a: 0, b: lab.duration, label: 'progression' })
  const was = repeat
  setLoop(was ? null : { a: seg.start, b: seg.end, label: unitName() })
  if (!was) seek(seg.start)
}
function setA() {
  customA = now()
  toast('Start set at ' + precise(customA) + ' · Press B to finish')
}
function setB() {
  if (customA == null || now() <= customA + 0.08) return toast('Set A before B')
  let a = customA
  customA = null
  setLoop({ a, b: now(), label: 'custom' })
  seek(a)
}
on('loop', toggleLoop)
on('loopOptions', () => {
  const source = song.source || song
  const group = partAt(now()).group
  const g = source.segments.filter((s) => s.group === group)
  const options = [
    [
      'Full ' + (lab ? 'progression' : 'video'),
      () => {
        setLoop({ a: 0, b: duration(), label: 'full' })
        seek(0)
      },
    ],
  ]
  if (!lab) {
    options.unshift([
      'Current ' + unitName(),
      () => {
        setLoop(null)
        toggleLoop()
      },
    ])
    if (seg.parts) {
      const part = partAt(now())
      options.splice(1, 0, [
        'Current phrase · ' + part.title,
        () => {
          setLoop({ a: part.start, b: part.end, label: part.title })
          seek(part.start)
        },
      ])
    }
    if (seg.notes.length)
      options.push([
        'Just the notes',
        () => {
          const a = Math.max(seg.start, seg.notes[0][0] - 0.045),
            b = Math.min(seg.end, Math.max(...seg.notes.map((n) => n[0] + n[1])) + 0.025)
          setLoop({ a, b, label: 'notes' })
          seek(a)
        },
      ])
    if (group && g.length > 1)
      options.push([
        'Whole line · ' + group,
        () => {
          setLoop({ a: g[0].start, b: g.at(-1).end, label: group })
          seek(g[0].start)
        },
      ])
    if (si + 1 < song.segments.length)
      options.push([
        'This ' + unitName() + ' + next',
        () => {
          setLoop({ a: seg.start, b: song.segments[si + 1].end, label: 'pair' })
          seek(seg.start)
        },
      ])
  }
  options.push(
    ['Set A here', setA],
    ['Set B here', setB],
    [
      'Clear loop',
      () => {
        customA = null
        setLoop(null)
      },
    ],
  )
  dialog(
    'Loop range',
    '<p>' +
      (repeat ? repeat.label + ' · ' + precise(repeat.a) + ' – ' + precise(repeat.b) : 'Loop off') +
      (customA != null ? ' · A at ' + precise(customA) : '') +
      '</p>' +
      options.map(([s]) => '<button class="listItem">' + s + '</button>').join(''),
  )
  bindOptions(options)
})
function bindOptions(options) {
  $$('#body button').forEach(
    (el, i) =>
      (el.onclick = () => {
        closeModal()
        options[i][1]()
      }),
  )
}
function drawRail() {
  const marks = lab
    ? Array.from({ length: Math.round(lab.duration / lab.bar) }, (_, i) => i * lab.bar)
    : song.segments.map((s) => s.start)
  const pct = (t) => (100 * t) / duration() + '%'
  const a = lab ? lab.notes[0][0] : seg.start,
    b = lab ? (lab.through ? lab.duration : lab.starts[2]) : seg.end
  put(
    'rail',
    '<div class="range ' +
      (repeat ? 'repeat' : '') +
      '" style="left:' +
      pct(repeat?.a ?? a) +
      ';width:' +
      pct(repeat ? repeat.b - repeat.a : b - a) +
      '"></div><div id="elapsed"></div>' +
      marks
        .slice(1)
        .map((t) => '<i style="left:' + pct(t) + '"></i>')
        .join(''),
  )
  $('seek').max = duration()
}
function refresh() {
  put('play', icon(playing() ? 'Pause' : 'Play'))
  $('film').classList.toggle('running', !video.paused)
  $('speed').value = rate
  say('speedLabel', rate + '×')
  paint()
}
function pause() {
  if (lab) {
    labAt = now()
    labPlaying = false
  } else {
    video.pause()
    splitTrack.pause()
  }
  flush()
  refresh()
}
function play() {
  unlock()
  if (bendPreview) flush()
  if (now() >= duration() - 0.015 || (repeat && (now() >= repeat.b || now() < repeat.a - 0.02)))
    seek(repeat?.a || 0)
  if (lab) {
    labEpoch = ctx.currentTime
    labPlaying = true
  } else
    video.play().catch((e) => {
      if (e.name !== 'AbortError') toast('Playback error · ' + e.message)
    })
  refresh()
}
function toggle() {
  playing() ? pause() : play()
}
let bendPreview
function previewBend(note) {
  const [, d, m, , , curve] = note
  const length = Math.max(0.48, d / rate)
  bendPreview = { note, bus, start: ctx.currentTime, length }
  pluck(m, length, 0, false, curve)
}
function seek(t, hear = false, audition = false, loopWrap = false) {
  if (loopWrap) alternateLine = !alternateLine
  else {
    alternateLine = false
    headlineUntil = 0
  }
  lastPaint = -1
  $('board').classList.remove('flow')
  t = clamp(t, 0, duration())
  flush()
  if (lab) {
    labAt = t
    labEpoch = ctx?.currentTime || 0
  } else {
    video.currentTime = t
    syncSegment(t)
  }
  if (hear && !muted && !playing() && ns.length) {
    unlock()
    const stack = ns.filter(([at, d]) => at <= t + 0.001 && at + d > t)
    const bent = audition && stack.find((n) => n[5] && Math.abs(t - n[0]) < 0.002)
    for (const note of stack) {
      const [at, d, m, , , curve] = note
      if (note === bent) previewBend(note)
      else if (curve) pluck(m + bendAt(curve, (t - at) / d), 0.22)
      else pluck(m, bent ? Math.max(0.22, d / rate) : 0.22)
    }
  }
  paint()
}
function syncSegment(t) {
  if (t >= seg.end || t < seg.start) {
    const i = song.segments.findLastIndex((s) => s.start <= t + 0.00001)
    if (i >= 0 && si !== i) select(i)
  }
}
// Local video cannot feed a Web Audio panner in Chrome. Only L/R uses
// a left-only copy. Video time remains authoritative for both parts.
function syncSplit(force = false) {
  if (!splitMix() || video.paused || video.seeking || video.readyState < 2) {
    splitTrack.pause()
    return
  }
  if (splitTrack.seeking && !force) return
  if (force || Math.abs(splitTrack.currentTime - video.currentTime) > 0.048 * rate) {
    splitTrack.currentTime = video.currentTime
  }
  if (splitTrack.playbackRate !== rate) splitTrack.playbackRate = rate
  if (splitTrack.paused && !splitTrack.ended)
    splitTrack.play().catch((e) => {
      if (e.name !== 'AbortError' && splitMix()) fallbackMix()
    })
}
function fallbackMix() {
  if (!splitMix()) return
  mix = 2
  setMix()
  toast('Left channel unavailable · playing both together')
}
splitTrack.onerror = fallbackMix
video.onseeking = () => splitTrack.pause()
video.onwaiting = () => splitTrack.pause()
video.onplaying = () => syncSplit(true)
function setMix() {
  put(
    'mix',
    lab
      ? '<button>' +
          icon('AudioLines') +
          'Full mix</button><button>' +
          icon('Guitar') +
          'Guitar only</button><button>Backing</button>'
      : '<button>' +
          icon('Video') +
          (song.demo ? 'Band' : 'Video audio') +
          '</button><button>' +
          icon('Guitar') +
          'Guitar only</button><button title="Source and guitar together">Both</button><button title="Source left · Guitar right" aria-label="L/R · Source left, guitar right">L/R</button>',
  )
  bind('mix', (i) => {
    unlock()
    if (lab) labMix = i
    else mix = i
    setMix()
  })
  active('mix', lab ? labMix : mix)
  if (splitMix()) {
    const src = song.left || 'local/left/' + song.id + '.m4a'
    if (splitTrack.getAttribute('src') !== src) splitTrack.src = src
  }
  setVolume()
  syncSplit(true)
  flush()
}
function setVolume() {
  video.volume = volume * (!lab && mix === 2 ? 0.72 : 1)
  video.muted = muted || mix === 1 || splitMix() || !!lab
  splitTrack.volume = volume
  splitTrack.muted = muted || !splitMix()
  if (master) master.gain.value = muted ? 0 : volume * (!lab && mix === 2 ? 0.83 : 1)
  put('mute', icon(muted || !volume ? 'VolumeX' : 'Volume2'))
  $('volume').value = muted ? 0 : volume
}
on('mute', () => {
  muted = !muted
  setVolume()
})
$('volume').oninput = (e) => {
  volume = +e.target.value
  muted = false
  setVolume()
}
put(
  'speed',
  [0.25, 0.4, 0.5, 0.6, 0.7, 0.75, 0.8, 0.9, 1, 1.1, 1.25, 1.5]
    .map((r) => '<option value="' + r + '">' + r + '×</option>')
    .join(''),
)
$('speed').onchange = (e) => {
  if (lab) {
    labAt = now()
    labEpoch = ctx?.currentTime || 0
  }
  rate = +e.target.value
  video.playbackRate = rate
  syncSplit(true)
  flush()
  refresh()
}
let scrubbing = false
$('seek').onpointerdown = () => {
  scrubbing = playing()
  pause()
}
$('seek').oninput = (e) => {
  const t = +e.target.value
  if (repeat && (t < repeat.a || t >= repeat.b)) setLoop(null)
  seek(t, lab || withGuitar())
}
function endScrub() {
  if (scrubbing) {
    scrubbing = false
    play()
  }
}
$('seek').onchange = endScrub
window.addEventListener('pointerup', endScrub)
on('play', toggle)
on('film', toggle)
on('full', (e) => {
  e.stopPropagation()
  if (video.requestFullscreen) video.requestFullscreen()
  else video.webkitEnterFullscreen?.()
})
document.onfullscreenchange = () => (video.controls = !!document.fullscreenElement)
video.onplay = () => {
  if (!lab) {
    unlock()
    refresh()
  }
}
video.onpause = () => {
  splitTrack.pause()
  if (!lab) {
    flush()
    refresh()
  }
}
video.onended = () => {
  if (!lab && repeat && repeat.b >= duration() - 0.03) {
    seek(repeat.a)
    play()
  }
}
video.onloadedmetadata = () => {
  video.playbackRate = rate
  refresh()
}
video.onseeked = () => {
  syncSplit(true)
  if (!lab) {
    if (!video.paused) flush()
    paint()
  }
}
for (const id of ['prev', 'previous']) on(id, () => (lab ? seek(0) : go(si - 1)))
for (const id of ['forward', 'next'])
  on(id, () =>
    lab
      ? seek(
          lab.timeline.find((step) => step.at > now() + 0.001)?.at ?? (lab.through ? 0 : lab.starts[3]),
        )
      : go(si + 1),
  )

function refreshNotes() {
  groupBoxes()
  $('bendKey').hidden = !ns.some((n) => n[5])
  offset = -1
  lastHit = '?'
  boardMap = null
  say(
    'posName',
    position === ''
      ? lab?.chain
        ? 'Suggested position'
        : lab?.shift
          ? 'Transposed'
          : 'Original position'
      : 'Near fret ' + position,
  )
  $('position').value = position
  syncMotif()
  currentPart = null
  say('tabHint', ns.length ? '' : 'No lead in this section')
  drawTab(0)
}
put(
  'position',
  '<option value="">Default fingering</option>' +
    [1, 3, 5, 7, 9, 12, 15, 17, 19]
      .map((n) => '<option value="' + n + '">Near fret ' + n + '</option>')
      .join(''),
)
$('position').onchange = (e) => {
  position = e.target.value
  refreshNotes()
  paint()
}
active('labelMode', 1)
bind('labelMode', (i) => {
  intervalMode = !!i
  active('labelMode', i)
  offset = -1
  boardMap = null
  paint()
})
function chordAt(t) {
  if (lab) return lab.timeline.findLast((step) => step.at <= t + 0.001).chord
  const cue = song.harmony?.findLast((c) => c.at <= t + 0.001)
  if (cue) return cue
  const part = partAt(t)
  if (!part.chord.includes('→') && chordRoot(part.chord) >= 0) return { name: part.chord }
  const map = part.changes?.findLast((c) => c.at <= t + 0.001) || part
  const name = part.chord
    .split('→')
    .map((x) => x.trim())
    .find((x) => chordRoot(x) === map.root)
  return name ? { name } : null
}
function liveDegree(m, map, chord) {
  if (chord) return intervalAt(chord, m)
  return degreeName(map, pc(m - map.root))
}
function bendInfo(curve, m, map, technique, asDegree = false) {
  const pitchLabel = asDegree
    ? (pitch) => liveDegree(pitch, map, chordAt(now()))
    : (pitch) => noteName(pitch, map)
  if (technique === 'slide') {
    const high = curve[0][1],
      peak = Math.round(high)
    const route = pitchLabel(m + peak) + ' ↘ ' + pitchLabel(m)
    return { high, peak, route, title: 'Slide · ' + route, label: 'Slide', size: 'slide' }
  }
  const high = Math.max(...curve.map((p) => p[1]))
  // Give a playable quarter-tone landmark, while the trace and audio keep
  // the measured pitch. Don't treat each crest of a vibrato as a new note.
  const peak = Math.max(0.5, Math.round(high * 2) / 2)
  const size =
    { 0.5: '¼', 1: '½', 1.5: '¾', 2: '1', 2.5: '1¼', 3: '1½' }[peak] || +(peak / 2).toFixed(2)
  const tone = (n) =>
    pitchLabel(m + Math.floor(n)) + (n % 1 ? ' +' + Math.round(100 * (n % 1)) + '¢' : '')
  const end = Math.round(curve.at(-1)[1] * 2) / 2,
    release = end < peak
  const initial = Math.round(curve[0][1] * 2) / 2
  const route =
    tone(initial) + (initial < peak ? ' ↗ ' + tone(peak) : '') + (release ? ' ↘ ' + tone(end) : '')
  const label = peak === 2 ? 'Full' : size + ' tone'
  return { size, peak, high, release, route, label, title: label + ' bend · ' + route }
}
// Anchor the string to its resting line on either side of the finger.
// Keep the same x coordinate even when a bend reaches another fretted pitch.
function bendingString(origin, string, fret) {
  const board = $('board')
  const steel = board.querySelectorAll('.steel')[string - 1]
  const x = origin.offsetLeft,
    y = steel.offsetTop
  const gap = board.clientHeight / 5
  const reach = Math.min(175, board.clientWidth * 0.135)
  const left = Math.max(0, x - reach),
    right = Math.min(board.clientWidth, x + reach)
  let direction = string <= 3 ? 1 : -1
  const neighbor = () => $('n' + (string + direction) + '-' + fret)
  if (string > 1 && string < 6 && neighbor()?.classList.contains('now')) direction *= -1
  const adjacent = neighbor()
  board.insertAdjacentHTML(
    'beforeend',
    '<svg class="bentString" aria-hidden="true"><path/><circle cx="' +
      x +
      '" cy="' +
      y +
      '" r="8"/></svg>',
  )
  const svg = board.lastElementChild,
    path = svg.querySelector('path')
  steel.style.maskImage =
    'linear-gradient(to right,black ' +
    left +
    'px,transparent ' +
    (left + 8) +
    'px,transparent ' +
    (right - 8) +
    'px,black ' +
    right +
    'px)'
  return {
    move(semitones) {
      const offset = direction * gap * Math.min(1.12, 0.43 * semitones)
      const cy = y + offset
      origin.style.translate = '0 ' + offset + 'px'
      adjacent?.classList.toggle('underBend', Math.abs(offset) > gap * 0.18)
      path.setAttribute(
        'd',
        'M ' +
          left +
          ' ' +
          y +
          ' C ' +
          (left + (x - left) * 0.35) +
          ' ' +
          y +
          ' ' +
          (x - 16) +
          ' ' +
          cy +
          ' ' +
          x +
          ' ' +
          cy +
          ' S ' +
          (right - (right - x) * 0.35) +
          ' ' +
          y +
          ' ' +
          right +
          ' ' +
          y,
      )
    },
    remove() {
      origin.style.translate = ''
      adjacent?.classList.remove('underBend')
      steel.style.maskImage = ''
      svg.remove()
    },
  }
}
// Follow fractional frets horizontally, including the slight fret taper.
function slidingString(origin, f) {
  const center = (i) => (fretEdges[i] + fretEdges[i + 1]) / 2
  const width = $('board').clientWidth
  return {
    move(offset) {
      const x = clamp(f + offset, 0, 24),
        left = Math.floor(x)
      const position = center(left) + (center(Math.min(24, left + 1)) - center(left)) * (x - left)
      origin.style.translate = ((position - center(f)) * width) / 100 + 'px 0px'
      const scroll = $('scrollNeck')
      if (!fullNeck && scroll.scrollWidth > scroll.clientWidth) {
        const px = origin.offsetLeft + ((position - center(f)) * width) / 100
        scroll.scrollLeft = clamp(scroll.scrollLeft, px - scroll.clientWidth + 24, px - 24)
      }
    },
    remove() {
      origin.style.translate = ''
    },
  }
}
let currentHarmony, liveBend
function clearBend() {
  if (!liveBend) return
  liveBend.string.remove()
  liveBend.origin.classList.remove('bending')
  liveBend.target?.classList.remove('bendTarget')
  $('bendTrace').hidden = true
  $('bendTrace').replaceChildren()
  $('readout').hidden = false
  liveBend = null
}
function paintBend(t, map) {
  const preview = bendPreview && bendPreview.bus === bus && !playing() && ns.includes(bendPreview.note)
  const note = preview ? bendPreview.note : ns.find((n) => n[5] && n[0] <= t + 0.001 && t < n[0] + n[1])
  if (liveBend && (note !== liveBend.note || !liveBend.origin.isConnected)) {
    clearBend()
  }
  if (!note) return
  const [at, d, m, s, f, curve, technique] = note
  if (!liveBend) {
    const origin = $('n' + s + '-' + f)
    const { peak, high, route, title, label } = bendInfo(curve, m, map, technique, intervalMode)
    const target = Number.isInteger(peak) ? $('n' + s + '-' + (f + peak)) : null
    origin.classList.add('bending')
    target?.classList.add('bendTarget')
    $('readout').hidden = true
    $('bendTrace').hidden = false
    $('bendTrace').title = title + (target ? ' · dashed ring marks the equivalent pitch' : '')
    const points = curve.map(([x, y]) => [4 + 74 * x, 20 - (16 * y) / high].join(',')).join(' ')
    put(
      'bendTrace',
      '<svg viewBox="0 0 82 24" aria-hidden="true"><polyline points="' +
        points +
        '"/><circle r="3.4"/></svg><strong>' +
        label +
        '</strong> ' +
        route,
    )
    liveBend = {
      note,
      origin,
      target,
      peak: high,
      head: $('bendTrace').querySelector('circle'),
      string: technique === 'slide' ? slidingString(origin, f) : bendingString(origin, s, f),
    }
  }
  const progress = preview
    ? clamp((ctx.currentTime - bendPreview.start) / bendPreview.length, 0, 1)
    : clamp((t - at) / d, 0, 1)
  const height = bendAt(curve, progress)
  liveBend.head.setAttribute('cx', 4 + progress * 74)
  liveBend.head.setAttribute('cy', 20 - (16 * height) / liveBend.peak)
  liveBend.string.move(height)
}
function drawTab(current) {
  const width = $('tablature').clientWidth || 480
  const visible = Math.max(5, Math.floor((width - 30) / (ns.some((n) => n[5]) ? 41 : 29)))
  const first = clamp(current - Math.floor(visible * 0.32), 0, Math.max(0, stacks.length - visible))
  if (offset === first) return
  offset = first
  let html = strings
    .slice(1)
    .map((s, i) => '<div class="string" style="top:' + i * 20 + '%"><small>' + s + '</small></div>')
    .join('')
  const cols = Math.max(5, Math.min(stacks.length, visible))
  stacks.slice(first, first + visible).forEach((stack, j) => {
    const ix = first + j
    html +=
      '<button class="column" data-index="' +
      ix +
      '" style="left:calc(24px + (100% - 28px)*' +
      j / cols +
      ');width:calc((100% - 28px)/' +
      cols +
      ')" title="Seek to ' +
      precise(stack[0][0]) +
      '">'
    const motif =
      !lab && (seg.motifs?.find((m) => stack[0][0] >= m.start && stack[0][0] < m.end) || seg.motif)
    if (motif && stack[0][0] >= motif.start && stack[0][0] < motif.end) {
      const step = motif.steps[ns.indexOf(stack[0]) - motif.index]
      html += '<span class="motifStep">' + step + '</span>'
    }
    const context = lab
      ? lab.through
        ? lab
        : lab.chain || stack[0][0] < lab.starts[1] || stack[0][0] >= lab.starts[2]
          ? chordAt(stack[0][0]).map
          : lab
      : seg
    const map = context.changes?.findLast((c) => c.at <= stack[0][0] + 0.001) || context
    if (
      intervalMode &&
      !stack.some((n) => n[5]) &&
      !(motif && stack[0][0] >= motif.start && stack[0][0] < motif.end)
    ) {
      const top = Math.max(...stack.map((n) => n[2]))
      html += '<span class="degreeStep">' + liveDegree(top, map, chordAt(stack[0][0])) + '</span>'
    }
    for (const [, , m, s, f, curve, technique] of stack) {
      const bend = curve && bendInfo(curve, m, map, technique)
      if (bend)
        html +=
          '<span class="tabBend" title="' +
          bend.title +
          '">' +
          (technique === 'slide' ? f + bend.peak + '↘' : '↗' + bend.size) +
          (bend.release ? '↘' : '') +
          '</span>'
      html +=
        '<b style="top:' +
        (s - 1) * 20 +
        '%" title="' +
        noteName(m, map) +
        (bend ? ' · ' + bend.title : '') +
        '">' +
        f +
        (bend && technique !== 'slide' ? '<i>b</i>' : '') +
        '</b>'
    }
    html += '</button>'
  })
  put('tablature', html)
  $$('#tablature button').forEach(
    (el) =>
      (el.onclick = () => {
        const t = stacks[+el.dataset.index][0][0]
        if (repeat && (t < repeat.a || t >= repeat.b)) setLoop(null)
        seek(t, true, true)
      }),
  )
}
let boxes = [],
  fullNeck = false,
  boxKey = '',
  plan
function groupBoxes() {
  boxKey = ''
  if (lab) {
    ns = position === '' ? lab.notes : fingering(lab.notes, +position) || lab.notes
    ns.beat = lab.bar / 4
    stacks = groups(ns)
    boxes = splitBoxes(
      stacks,
      [...lab.timeline.slice(1).map((step) => step.at), ...lab.changes.map((c) => c.at)].sort(
        (a, b) => a - b,
      ),
    )
    return
  }
  if (!plan || plan.song !== song || plan.position !== position || plan.preferences !== preferences) {
    let previous
    const sections = song.segments.map((section) => {
      const raw = section.notes
      const notes = position === '' ? raw : fingering(raw, +position) || raw
      const part = splitBoxes(
        groups(notes),
        (section.changes || []).map((c) => c.at),
      )
      for (const box of part) {
        box.map = section.changes?.findLast((c) => c.at <= box.at + 0.001) || section
        box.layout = boxLayout(box.map, box)
        if (previous && box.at - previous.notes.at(-1)[0] - previous.notes.at(-1)[1] < 1.25)
          connectBoxes(previous, box)
        previous = box
      }
      if (!part.length) previous = null
      return { notes, boxes: part }
    })
    plan = { song, position, preferences, sections }
  }
  boxes = plan.sections[si].boxes
  ns = plan.sections[si].notes
  stacks = groups(ns)
}
// Strings, frets, inlays and note buttons stay mounted across every change.
// Only the part of the map that actually changed needs to be revealed.
function buildNeck() {
  const count = 24
  let html = ''
  // One quarter of the equal-temperament taper keeps the upper register legible.
  const widths = Array.from({ length: count + 1 }, (_, f) => (f === 0 ? 0.62 : 2 ** (-(f - 1) / 48)))
  const length = widths.reduce((a, b) => a + b, 0),
    edges = [0]
  for (const w of widths) edges.push(edges.at(-1) + (100 * w) / length)
  const center = (f) => (edges[f] + edges[f + 1]) / 2
  for (let f = 0; f <= count; f++) {
    const x = center(f)
    html += '<small class="fretNo" style="left:' + x + '%">' + f + '</small>'
    if (f < count)
      html +=
        '<div class="wire ' + (f === 0 ? 'nut' : '') + '" style="left:' + edges[f + 1] + '%"></div>'
    if ([3, 5, 7, 9, 12, 15, 17, 19, 21, 24].includes(f))
      for (const y of f % 12 ? [50] : [30, 70])
        html += '<i class="inlay" style="left:' + x + '%;top:' + y + '%"></i>'
  }

  html += '<span id="boxName"></span><div id="area"></div>'
  for (let s = 1; s <= 6; s++) {
    const y = (s - 1) * 20
    html += '<span class="steel" style="height:' + (s * 0.38 + 0.6) + 'px;top:' + y + '%"></span>'
    for (let f = 0; f <= count; f++)
      html +=
        '<button id="n' +
        s +
        '-' +
        f +
        '" class="dot" data-pitch="' +
        (tuning[s] + f) +
        '" style="top:' +
        y +
        '%;left:' +
        center(f) +
        '%"></button>'
  }
  put('board', html)
  return edges
}
const fretEdges = buildNeck()
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)')
let reaches = [],
  lastPaint = -1
function makeBoard(map, box, flow = false) {
  boardMap = map
  boxKey = box?.at ?? 'rest'
  lastHit = '?'
  const { left, right, reference, label, anchorText, color, anchorColor, family } =
    !fullNeck && box?.map === map ? box.layout : boxLayout(map, box, fullNeck)
  $('anchorKey').hidden = !anchorText
  $('fretHint').hidden = !!anchorText
  say('anchorName', anchorText)
  document.querySelector('.neck').style.setProperty('--anchor', anchorColor)
  document.querySelector('.neck').style.setProperty('--shape', color)
  say('scale', scaleName(map) + '  ·  ' + (fullNeck ? 'Full neck' : 'Frets ' + left + '–' + right))
  say('family', family)
  const degreeChord = chordAt(now())
  say(
    'rootKey',
    degreeChord && chordRoot(degreeChord.name) !== map.root
      ? 'Shape root'
      : scaleName(map) === map.scale
        ? 'Root'
        : noteName(map.root, map) + '7 root',
  )

  clearBend()
  const board = $('board'),
    area = $('area'),
    title = $('boxName')
  board.classList.toggle('flow', flow)
  board.style.setProperty('--reveal', clamp(490 / rate, 300, 850) + 'ms')
  const start = fretEdges[left],
    end = fretEdges[right + 1]
  area.hidden = title.hidden = fullNeck
  area.style.left = start + '%'
  area.style.width = end - start + '%'
  area.style.setProperty('--left', 0)
  area.style.setProperty('--right', 0)
  area.style.setProperty(
    '--leftWidth',
    left > 0 ? ((start - fretEdges[left - 1]) / (end - start)) * 100 + '%' : '0%',
  )
  area.style.setProperty(
    '--rightWidth',
    right < 24 ? ((fretEdges[right + 2] - end) / (end - start)) * 100 + '%' : '0%',
  )
  title.style.left = 'clamp(112px,' + (start + end) / 2 + '%,calc(100% - 112px))'
  title.textContent = label
  $$('#board .fretNo').forEach((el, f) =>
    el.classList.toggle('localFret', !fullNeck && f >= left && f <= right),
  )
  const notes = fullNeck ? ns : box?.notes || []
  const harmony = degreeChord
  const pivot = notes[0]?.[4] ?? (left + right) / 2
  reaches = []
  for (let s = 1; s <= 6; s++) {
    for (let f = 0; f <= 24; f++) {
      const el = $('n' + s + '-' + f)
      const pitch = tuning[s] + f,
        n = pc(pitch - map.root),
        within = f >= left && f <= right
      const path = notes.filter((a) => a[3] === s && a[4] === f)
      const inside = within && map.intervals.includes(n)
      const name = noteName(pitch, map),
        degree = liveDegree(pitch, map, harmony)
      const landmark = inside && reference.some(([string, fret]) => string === s && fret === f)
      const role = inside ? ' in' + (landmark ? ' landmark' : '') + (n === 0 ? ' root' : '') : ''
      const part = path.length ? (map.intervals.includes(n) ? ' path' : ' outside') : ''
      const bend = path.find((a) => a[5])
      el.className = 'dot' + role + part
      el.textContent = intervalMode ? degree : name
      el.title = strings[s] + ' · fret ' + f + ' · ' + name + ' (' + degree + ')'
      if (bend) {
        el.dataset.bend = ns.indexOf(bend)
        el.classList.toggle('slideMark', bend[6] === 'slide')
        el.title += ' · Pause and tap to hear ' + bendInfo(bend[5], bend[2], map, bend[6]).title
      } else delete el.dataset.bend
      // The first sounding fret is the centre of the reveal. Notes needed
      // for the line arrive before the more distant background tones.
      const delay = path.length || !inside ? 0 : Math.min(6, Math.abs(f - pivot)) * 0.065
      el.style.setProperty('--lag', String(delay))
      el.style.removeProperty('--reach')
      if (!within && path.length) reaches.push({ el, path, side: f < left ? 'left' : 'right' })
    }
  }
  const scroll = $('scrollNeck')
  if (
    scroll.scrollWidth > scroll.clientWidth &&
    !fullNeck &&
    !notes.some((n) => n[6] === 'slide' && n[0] === box?.at && n[5][0][1] >= 6)
  ) {
    // Follow only as far as necessary. The outgoing box may still be easing,
    // so use target geometry rather than the current animated rectangle.
    const width = board.clientWidth,
      view = scroll.clientWidth
    const center = clamp((width * (start + end)) / 200, 112, width - 112)
    const halfTitle = title.offsetWidth / 2
    const lo =
      Math.min((width * start) / 100, center - halfTitle, ...reaches.map((r) => r.el.offsetLeft - 14)) -
      5
    const hi =
      Math.max((width * end) / 100, center + halfTitle, ...reaches.map((r) => r.el.offsetLeft + 14)) + 5
    const x = scroll.scrollLeft
    const target = hi - lo > view ? (lo + hi - view) / 2 : clamp(x, hi - view, lo)
    if (Math.abs(target - x) > 1)
      scroll.scrollTo({ left: target, behavior: flow ? 'smooth' : 'instant' })
  }
}
function paintReaches(t) {
  if (!reaches.length) return
  const glow = { left: 0, right: 0 }
  for (const { el, path, side } of reaches) {
    const distance = Math.min(...path.map(([at, d]) => Math.max(0, at - t, t - at - d)))
    const x = reducedMotion.matches ? 1 : clamp(1 - distance / 0.7, 0, 1)
    const weight = x * x * (3 - 2 * x)
    el.style.setProperty('--reach', 0.34 + 0.66 * weight)
    glow[side] = Math.max(glow[side], weight)
  }
  for (const side of ['left', 'right']) $('area').style.setProperty('--' + side, glow[side])
}
on('myShapes', showShapes)
$('modal').addEventListener('close', () => {
  if ($('shapeCards')) flush()
})
on('focus', () => {
  fullNeck = !fullNeck
  document.querySelector('#focus span').textContent = fullNeck ? 'Full neck' : 'Active box'
  boardMap = null
  paint()
})

$('board').onclick = (e) => {
  const el = e.target.closest('button')
  if (!el) return
  unlock()
  const bend = liveBend?.origin === el ? liveBend.note : ns[el.dataset.bend]
  if (!playing() && bend && liveBend?.target !== el) {
    flush()
    previewBend(bend)
    return
  }
  if (!playing() && bendPreview) flush()
  pluck(+el.dataset.pitch, 0.65)
  el.classList.add('sounding')
  setTimeout(() => el.classList.remove('sounding'), 430)
}
function paint() {
  if (!$('rail').children.length) return
  const t = clamp(now(), 0, duration())
  if (!lab) {
    syncSegment(t)
    if (song.demo) paintDemo(t)
    if (song.headlines) paintHeadline(t)
  }
  const step = lab?.timeline.findLastIndex((item) => item.at <= t + 0.001)
  const bar = step
  if (lab && step !== lastBar) {
    lastBar = step
    active('changes', step)
    if (lab.through && lab.chords.length > 1) {
      const next = lab.chords[(step + 1) % lab.chords.length]
      say('guideMove', guideTone(lab.chords[step], next))
    }
    say(
      'barHint',
      lab.through
        ? 'Play over ' + lab.chords[step].name
        : lab.chain
          ? 'Target ' + intervalAt(lab.chords[bar], lab.targets[bar]) + ' of ' + lab.chords[bar].name
          : bar === 0
            ? lab.notes[0][0] < lab.starts[1]
              ? 'Play the pickup'
              : 'Listen to the setup'
            : bar === 1
              ? lab.leadBars > 1
                ? 'Play the sequence · ' + lab.leadBars + ' bars'
                : 'Play the borrowed phrase'
              : bar === 2
                ? 'Resolve to ' + lab.degree + ' of ' + lab.chords[2].name
                : 'Answer from ' +
                  intervalAt(lab.chords[3], lab.notes[lab.answerStart][2]) +
                  ' of ' +
                  lab.chords[3].name,
    )
  }
  let map = lab
    ? lab.through || (bar === 1 && !lab.chain)
      ? lab.changes.findLast((c) => c.at <= t + 0.001) || lab
      : lab.timeline[step].chord.map
    : seg.changes?.findLast((c) => c.at <= t + 0.001) || seg

  const soundingChord = chordAt(t)
  if (currentHarmony !== soundingChord?.name) {
    currentHarmony = soundingChord?.name
    boardMap = null
  }
  if (!lab) {
    const part = partAt(t)
    if (currentPart !== part) {
      currentPart = part
      syncMotif()
      if (seg.parts) {
        const n = seg.parts.indexOf(part) + 1
        say('tabHint', part.motif ? '' : n + '/' + seg.parts.length + ' · ' + part.title)
        $('tabHint').title = part.tip
      } else $('tabHint').title = ''
    }
    if (boardMap !== map) {
      const chips = $('chips').children
      chips[1].textContent = scaleName(map)
      if (seg.parts || song.harmony || soundingChord) {
        chips[0].textContent = soundingChord?.name || part.chord
        chips[0].title = seg.chord
      }
    }
  }
  if (lab || song.pulse) {
    const beat = lab ? lab.bar / 4 : 60 / song.pulse.bpm
    const from = lab ? 0 : song.pulse.at
    const count = Math.floor((t - from) / beat + 0.0001)
    const label = lab ? 'Bar ' + (Math.floor(count / 4) + 1) : '≈' + song.pulse.bpm + ' BPM'
    const text = lab || t >= from ? label + ' · Beat ' + (1 + (count % 4)) : label
    if ($('tabHint').textContent !== text) say('tabHint', text)
    if (lab) {
      const strip = $('changes')
      const start = lab.starts[step]
      const length = Math.round(((lab.starts[step + 1] ?? lab.duration) - start) / beat)
      const slot = clamp(Math.floor((t - start) / beat + 0.0001), 0, length - 1)
      if (strip.dataset.beat !== step + '-' + slot) {
        strip.dataset.beat = step + '-' + slot
        strip.style.setProperty('--step', (100 * slot) / length + '%')
        strip.style.setProperty('--beat-width', 100 / length + '%')
      }
    }
  }
  const local = boxes.findLast((b) => b.at <= t + 0.001) || boxes[0]
  const flow =
    playing() &&
    (lab || !video.seeking) &&
    !reducedMotion.matches &&
    t >= lastPaint &&
    t - lastPaint < 0.25
  if (boardMap !== map || boxKey !== (local?.at ?? 'rest')) makeBoard(map, local, flow)
  lastPaint = t
  paintReaches(t)
  const hit = stacks.findLastIndex((a) => a[0][0] <= t + 0.001)
  const idx = Math.max(0, hit),
    stack = stacks[idx] || []
  const ringing = ns.filter(([a, d]) => t >= a - 0.001 && t < a + d)
  const token = idx + '-' + ringing.map((n) => n[3] + '-' + n[4]).join(',')
  if (token !== lastHit) {
    lastHit = token
    drawTab(idx)
    $$('#board .now').forEach((el) => {
      el.classList.remove('now')
      el.classList.add('played')
    })
    $$('#tablature .column').forEach((el) => el.classList.toggle('current', +el.dataset.index === idx))
    for (const [, , , s, f] of ringing) {
      const el = $('n' + s + '-' + f)
      if (el) el.classList.add('now')
    }
    const selected = ringing.length ? ringing : stack
    say(
      'readout',
      selected.length
        ? (ringing.length ? '' : hit < 0 ? 'Next · ' : '') +
            selected
              .map((n) => (intervalMode ? liveDegree(n[2], map, chordAt(t)) : noteName(n[2], map)))
              .join(' ') +
            (selected.length === 1 ? '  ·  ' + strings[selected[0][3]] + ' ' + selected[0][4] : '')
        : '',
    )
  }
  paintBend(t, map)
  if ($('elapsed')) $('elapsed').style.width = (t / duration()) * 100 + '%'
  $('seek').value = t
  say('clock', time(t) + ' / ' + time(duration()))
}
function tick() {
  if (bendPreview) {
    const { note, start, length, bus: previewBus } = bendPreview
    if (bus !== previewBus || playing() || !ns.includes(note) || ctx.currentTime >= start + length)
      bendPreview = null
    if (!playing() && boardMap && page !== 'library') paintBend(now(), boardMap)
  }
  if (playing() && page !== 'library') {
    let t = now()
    if (repeat && t >= repeat.b - 0.007) {
      seek(repeat.a, false, false, true)
      t = repeat.a
    } else if (lab && t >= duration()) {
      pause()
      seek(0)
    }
    paint()
    if (lab && labPlaying) schedule(t, labMix === 2 ? [] : ns, rate, labMix === 1 ? [] : lab.backing)
    else if (withGuitar() && !video.seeking && video.readyState >= 2) {
      if (splitMix()) syncSplit()
      const sum = seg.notes
        .concat(song.segments[si + 1]?.notes || [])
        .filter((n) => !repeat || n[0] < repeat.b)
      if (song.demo) sum.beat = 60 / song.pulse.bpm
      schedule(t, sum, rate, [])
    }
  }
  requestAnimationFrame(tick)
}
function practice(i = si) {
  if (!song.segments[i].notes.length) {
    const next = song.segments.findIndex((s, j) => j >= i && s.notes.length)
    i = next >= 0 ? next : song.segments.findLastIndex((s) => s.notes.length)
    toast('Using the nearest lead phrase')
  }
  if (!lab) {
    originalTime = now()
    previousLoop = repeat
    customA = null
  }
  pause()
  si = i
  seg = song.segments[i]
  scenario = 0
  backingStyle = undefined
  transpose = 0
  buildLab()
}
function buildLab() {
  const result = arrange(seg, scenario, transpose, backingStyle)
  if (!result) {
    toast('Beyond the playable range')
    return
  }
  if (lab) pause()
  lab = result
  if (song.demo) sessionBalance(lab.backing, lab.style)
  const functions = lab.roman.split(' · ')
  lab.timeline = lab.chords.map((chord, i) => ({ at: lab.starts[i], chord, roman: functions[i] }))

  labAt = 0
  lastBar = -1
  show('practice')
  say('estimate', lab.chain ? 'Exercise' : 'Adapted')
  say('labName', seg.title)
  put(
    'lab',
    '<div class="row"><div class="cap">Practice · ' +
      Math.round(lab.duration / lab.bar) +
      (lab.duration === lab.bar ? ' bar' : ' bars') +
      '</div><label class="pill right" id="styleLabel">' +
      bandStyles[lab.style].label +
      icon('ChevronDown') +
      '<select aria-label="Backing style" id="backingStyle">' +
      Object.entries(bandStyles)
        .map(
          ([key, { label }]) =>
            '<option value="' +
            key +
            '" ' +
            (key === lab.style ? 'selected' : '') +
            '>' +
            label +
            '</option>',
        )
        .join('') +
      '</select></label><small>' +
      Math.round(240 / lab.bar) +
      ' BPM</small></div>' +
      '<div class="choices">' +
      lab.choices
        .map(([s], i) => '<button class="' + (i === scenario ? 'active' : '') + '">' + s + '</button>')
        .join('') +
      '</div>' +
      '<div id="changes"' +
      (lab.timeline.length > 5 ? ' class="manyChanges"' : '') +
      '>' +
      lab.timeline
        .map(
          ({ chord, roman }) =>
            '<button><small>' +
            roman +
            '</small><b>' +
            chord.name.replace('(', '<span>(').replace(')', ')</span>') +
            '</b></button>',
        )
        .join('') +
      '</div>' +
      '<div class="row"><b id="barHint"></b><label class="pill right">Transpose ' +
      (lab.shift > 0 ? '+' : '') +
      lab.shift +
      ' st ' +
      icon('ChevronDown') +
      '<select aria-label="Transpose in semitones" id="shift">' +
      Array.from(
        { length: 23 },
        (_, i) =>
          '<option value="' +
          (i - 11) +
          '" ' +
          (transpose === i - 11 ? 'selected' : '') +
          '>' +
          (i - 11) +
          ' semitones</option>',
      ).join('') +
      '</select></label></div>',
  )
  $$('.choices button').forEach(
    (e, i) =>
      (e.onclick = () => {
        scenario = i
        buildLab()
      }),
  )
  $('backingStyle').onchange = (e) => {
    const wasPlaying = playing(),
      t = now(),
      loop = repeat
    backingStyle = e.target.value
    buildLab()
    setLoop(loop)
    seek(t)
    if (wasPlaying) play()
  }
  $('shift').onchange = (e) => {
    transpose = +e.target.value
    buildLab()
  }
  bind('changes', (i) => seek(lab.timeline[i].at))
  $('phraseNo').classList.remove('progression')
  say('phraseNo', (lab.chain ? 'Inspired by · ' : 'Borrowed from · ') + song.title)
  say('idea', lab.name)
  put(
    'chips',
    lab.through
      ? '<span id="guideMove">' + lab.chords[0].name + '</span>'
      : lab.chain
        ? '<span>Target thirds</span><span>♭3 → 3 → 3 → 3</span>'
        : '<span>' +
          lab.chords[1].name +
          ' · ' +
          lab.colors.join('–') +
          '</span><span>Target ' +
          lab.degree +
          ' of ' +
          lab.chords[2].name +
          '</span>',
  )
  say(
    'tip',
    lab.chain || lab.through || lab.blues
      ? lab.tip
      : lab.tip +
          ' Land on ' +
          lab.degree +
          ' of ' +
          lab.chords[2].name +
          '. Answer on the ' +
          intervalAt(lab.chords[3], lab.chords[3].root + lab.chords[3].intervals[1]) +
          ' of ' +
          lab.chords[3].name +
          '.',
  )
  mark()
  refreshNotes()
  setLoop({ a: 0, b: lab.duration, label: 'progression' })
  setMix()
  refresh()
}
function back() {
  if (lab) {
    pause()
    lab = null
    customA = null
    show('player')
    select(si)
    setLoop(previousLoop)
    seek(originalTime)
    setMix()
    refresh()
  } else {
    show('player')
    paint()
  }
}
on('return', back)
on('playerNav', back)
on('home', back)
on('practiceNav', () => (lab ? show('practice') : practice()))
on('apply', () => practice())
// Compare the two performances without losing the player's place or loop.
function updateCompare() {
  $('compare').hidden = !compareReturn && seg.compare == null
  say('compare', compareReturn ? '← Back to player' : 'Compare lesson · ' + time(seg.compare ?? 0))
}
on('compare', () => {
  if (compareReturn) {
    const prior = compareReturn
    openSong(prior.song, prior.si)
    position = prior.position
    refreshNotes()
    seek(prior.at)
    setLoop(prior.repeat)
    if (prior.playing) play()
    return
  }
  const target = sequenceBooks.find((book) => book.id === song.compareTo)
  if (!target) return
  const i = target.segments.findIndex((unit) => unit.start === seg.compare)
  if (i < 0) return
  const prior = { song, si, at: now(), position, repeat, playing: playing() }
  openSong(target, i)
  compareReturn = prior
  updateCompare()
  toggleLoop()
  if (prior.playing) play()
})
function norm(q) {
  return q
    .toLowerCase()
    .replaceAll('♭', 'b')
    .replaceAll('♯', '#')
    .replace(/ii[ –—-]*v[ –—-]*i\b/g, '251')
    .replace(/2[ –—-]*5[ –—-]*1/g, '251')
    .replace(/[^a-z0-9#°]/g, ' ')
}
const rowsFor = (books) => books.flatMap((song) => song.segments.map((seg, i) => ({ song, seg, i })))
const all = rowsFor(studies)
const sequences = rowsFor(sequenceBooks)
// Unmerged phrases use their original bookmarks in both editions.
const sequenceKeys = new Set(sequences.map((x) => key(x.song, x.i)))
const bookmarkRows = [...sequences, ...all.filter((x) => !sequenceKeys.has(key(x.song, x.i)))]
function library(mode = 0, q = '') {
  pause()
  show('library')
  view = mode
  $('query').value = q
  say(
    'stats',
    studies.length +
      (studies.length === 1 ? ' study · ' : ' studies · ') +
      sequences.filter((x) => x.seg.notes.length).length +
      ' practice sequences',
  )
  search()
}
function longLines(list) {
  const lines = []
  for (const s of studies) {
    const names = [...new Set(s.segments.map((a) => a.group).filter(Boolean))]
    names.forEach((name) => {
      const g = s.segments.filter((a) => a.group === name)
      if (
        g.length < 2 ||
        !g.some((a) => a.notes.length) ||
        !list.some((x) => x.song === s && x.seg.group === name)
      )
        return
      lines.push({
        song: s,
        i: s.segments.indexOf(g[0]),
        name,
        from: g[0].start,
        to: g.at(-1).end,
        total: g.reduce((n, a) => n + a.notes.length, 0),
        chords: g.map((a) => a.chord).filter((v, j, l) => v !== l[j - 1]),
      })
    })
  }
  $('results').className = 'rows'
  put(
    'results',
    lines
      .map(
        (x) =>
          '<button class="listItem"><img alt="" src="' +
          (x.song.cover || 'assets/cover.svg') +
          '"><div><b>' +
          x.name +
          '</b><small>' +
          x.song.title +
          ' · ' +
          x.song.artist +
          ' · ' +
          time(x.from) +
          ' – ' +
          time(x.to) +
          ' · ' +
          x.total +
          ' notes</small></div><div class="right tags"><span>' +
          x.chords.join('  /  ') +
          '</span></div>' +
          icon('Repeat') +
          '</button>',
      )
      .join('') || '<p>No matching lines.</p>',
  )
  if (lines.length)
    bind('results', (j) => {
      const x = lines[j]
      const book = sequenceBooks.find((s) => s.source === x.song)
      openSong(
        book,
        book.segments.findIndex((s) => s.last >= x.i),
      )
      setLoop({ a: x.from, b: x.to, label: x.name })
      seek(x.from)
      toast('Looping ' + x.name)
    })
}
function search() {
  const q = norm($('query').value).trim().split(/\s+/)
  const source = view === 2 || view === 4 ? all : view === 3 ? bookmarkRows : sequences
  const list = source.filter(({ song: s, seg: a, i }) => {
    if (view === 3 && !saved.includes(key(s, i))) return false
    const index = norm(
      [
        s.title,
        s.artist,
        a.title,
        a.group,
        a.chord,
        a.scale,
        scaleName(a),
        ...(a.parts || []).flatMap((p) => [
          p.group,
          p.title,
          p.chord,
          scaleName(p),
          p.tip,
          p.motif?.name,
          p.motif?.steps.join(' '),
        ]),
        a.motif?.name,
        a.motif?.steps.join(' '),
        ...(a.changes || []).map((c) => c.scale),
        ...a.tags,
        a.tip,
      ].join(' '),
    )
    return q.every((word) => index.includes(word))
  })
  active('views', view)
  if (view === 2) return longLines(list)
  let matches = view ? list : list.filter((x, i) => list.findIndex((y) => x.song === y.song) === i)
  if ((view === 1 || view === 4) && !q[0]) matches = matches.filter((x) => x.seg.notes.length)
  $('results').className = view ? 'rows' : 'grid'
  put(
    'results',
    matches.length
      ? matches
          .map(({ song: s, seg: a, i }) =>
            view
              ? '<button class="listItem"><img src="' +
                (s.cover || 'assets/cover.svg') +
                '" alt=""><div><b>' +
                a.title +
                '</b><small>' +
                s.title +
                ' · ' +
                time(a.start) +
                (s.source && a.notes.length
                  ? ' – ' + time(a.end) + ' · ' + a.notes.length + ' notes'
                  : '') +
                (a.group ? ' · ' + a.group : '') +
                '</small></div><div class="tags right"><span>' +
                a.chord +
                '</span><span>' +
                scaleName(a) +
                '</span><span>' +
                a.tags[0] +
                '</span></div>' +
                icon('ChevronRight') +
                '</button>'
              : '<button class="videoCard"><div><img src="' +
                (s.cover || 'assets/cover.svg') +
                '" alt=""><small>' +
                time(s.duration) +
                '</small></div><h3>' +
                s.title +
                '</h3><p>' +
                s.artist +
                ' · ' +
                s.segments.filter((seg) => seg.notes.length).length +
                ' sequences</p><small>' +
                [...new Set(s.segments.flatMap((v) => v.tags))].slice(0, 3).join('  /  ') +
                '</small></button>',
          )
          .join('')
      : '<p>' +
          (view === 3 && !saved.length
            ? 'Save sequences or phrases with the bookmark in the player.'
            : 'No matches. Try fewer words or another technique.') +
          '</p>',
  )
  bind('results', (i) => {
    const item = matches[i]
    openSong(item.song, view || q[0] ? item.i : undefined)
  })
}
const topics = [
  'Bebop',
  'Sequence',
  'ii–V–I',
  'Secondary dominant',
  'Dorian',
  'Diminished',
  'Augmented triad',
  'Altered',
  'Enclosure',
  'Chromatic approach',
  'Blues',
  'Legato',
  'Hybrid picking',
  'Bend',
].filter((topic) =>
  sequences.some(({ seg }) =>
    norm(
      [seg.title, seg.scale, ...seg.tags, ...(seg.parts || []).map((part) => part.scale)].join(' '),
    ).includes(norm(topic)),
  ),
)
put('topics', topics.map((t) => '<button>' + t + '</button>').join(''))
bind('topics', (i) => {
  if (view !== 2 && view !== 4) view = 1
  $('query').value = topics[i]
  search()
})
bind('views', (i) => {
  view = i
  search()
})
$('query').oninput = () => {
  if (!view && $('query').value) view = 1
  search()
}
on('libraryNav', () => library())
on('savedNav', () => library(3))
document.onkeydown = (e) => {
  if (
    $('modal').open ||
    e.target.matches('input:not([type=range]),select') ||
    e.altKey ||
    e.ctrlKey ||
    e.metaKey
  )
    return
  if (e.key === '/') {
    e.preventDefault()
    library(1)
    $('query').focus()
    return
  }
  if (page === 'library') return
  const k = e.key.toLowerCase()
  if (k === ' ') {
    e.preventDefault()
    toggle()
  }
  if (k === 'g') $('mix').children[((lab ? labMix : mix) + 1) % $('mix').children.length].click()
  if (k === 'l') toggleLoop()
  if (k === 'm') $('mute').click()
  if (k === 'a') setA()
  if (k === 'b') setB()
  if (k === '[' || k === ']') $(k === '[' ? 'prev' : 'forward').click()
  if (k === 'arrowleft' || k === 'arrowright') {
    e.preventDefault()
    pause()
    const notes = lab ? ns : song.segments.flatMap((s) => s.notes)
    const n =
      k === 'arrowleft'
        ? notes.findLast((n) => n[0] < now() - 0.03)
        : notes.find((n) => n[0] > now() + 0.03)
    if (n) {
      if (repeat && (n[0] < repeat.a || n[0] >= repeat.b)) setLoop(null)
      seek(n[0], true, true)
    }
  }
}
window.addEventListener('resize', () => {
  offset = -1
  lastHit = '?'
  boardMap = null
  paint()
})
const startStudy = sequenceBooks.find((s) => s.id === location.hash.slice(1))
async function start() {
  const first = startStudy || sequenceBooks[0]
  if (first.demo) {
    await Promise.all(
      sequenceBooks.map(async (book) => {
        const sound = await renderDemo(book)
        Object.assign(book, sound)
        Object.assign(book.source, sound)
      }),
    )
    setupDemos()
    mix = 2
  }
  openSong(first)
  tick()
}
start()
