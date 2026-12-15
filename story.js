'use strict'
// Layout uses export pixels so the player and the encoded story share a clock and a frame.
const position = ''
const clamp = (x, min, max) => Math.max(min, Math.min(max, x))
const solo = studies.find((s) => s.id === location.hash.slice(1)) || studies[0]
solo.entry ??= 0
const surface = document.getElementById('overlay')
const pen = surface.getContext('2d', { willReadFrequently: true })
const lime = '#d3ff75',
  amber = '#ffc17b',
  ink = '#101216',
  white = '#fafafd'
const atTime = (list, t) => list?.findLast((item) => item.at <= t + 0.00001)
const mapAt = (s, t) => atTime(s.changes, t) || s
function backing(s, t) {
  const cue = atTime(solo.harmony, t)
  if (cue) return cue
  const root = mapAt(s, t).root
  const names = s.chord.split('→').map((c) => c.trim())
  return { name: names.find((n) => chordRoot(n) === root) || names[0] }
}
let lastBox
const frames = solo.segments.map((s) => {
  const boxes = splitBoxes(
    groups(s.notes),
    (s.changes || []).map((c) => c.at),
  )
  for (const b of boxes) {
    b.map = mapAt(s, b.at)
    b.layout = boxLayout(b.map, b)
    if (lastBox && b.at - lastBox.notes.at(-1)[0] - lastBox.notes.at(-1)[1] < 1.25)
      connectBoxes(lastBox, b)
    lastBox = b
  }
  // Keep a stationary window for each line, including the starting fret of slides.
  const frets = s.notes.flatMap((n) => [n[4], n[4] + (n[6] === 'slide' ? n[5][0][1] : 0)])
  const lo = frets.length ? Math.min(...frets) : 4,
    hi = frets.length ? Math.max(...frets) : 10
  const count = Math.max(11, Math.ceil(hi) - lo + 1)
  const start = clamp(Math.floor((lo + hi - count + 1) / 2), 1, 25 - count)
  const widths = Array.from({ length: count }, (_, i) => 2 ** (-i / 48))
  const edges = [64],
    total = widths.reduce((a, b) => a + b)
  for (const w of widths) edges.push(edges.at(-1) + (952 * w) / total)
  const center = (f) => (edges[f - start] + edges[f - start + 1]) / 2
  return { boxes, start, count, edges, center }
})
function rect(x, y, w, h, r, fill, border) {
  pen.beginPath()
  pen.roundRect(x, y, w, h, r)
  pen.fillStyle = fill
  pen.fill()
  if (border) {
    pen.lineWidth = 2
    pen.strokeStyle = border
    pen.stroke()
  }
}
function stroke(x, y, x2, y2, color, w = 2) {
  pen.beginPath()
  pen.moveTo(x, y)
  pen.lineTo(x2, y2)
  pen.strokeStyle = color
  pen.lineWidth = w
  pen.stroke()
}
function font(size, bold = 600, family = 'DM') {
  pen.font = bold + ' ' + size + 'px ' + family + ', sans-serif'
}
function text(str, x, y, size, color = white, align = 'left', weight = 600, family = 'DM', max = 980) {
  font(size, weight, family)
  pen.textBaseline = 'middle'
  pen.textAlign = align
  pen.fillStyle = color
  pen.fillText(str, x, y, max)
}
function mono(str, x, y, size, col, align = 'left', max = 980) {
  text(str, x, y, size, col, align, 500, 'Mono', max)
}
function title(str) {
  // Pick a balanced two-line break, keeping trailing emoji with their words.
  const words = str.split(' ')
  let best,
    score = Infinity
  for (let i = 1; i < words.length; i++) {
    const a = words.slice(0, i).join(' '),
      b = words.slice(i).join(' ')
    if (!/[a-z0-9]/i.test(b) || b.startsWith('E to ')) continue
    font(67, 800)
    const w = Math.max(pen.measureText(a).width, pen.measureText(b).width)
    if (w < score) {
      best = [a, b]
      score = w
    }
  }
  font(67, 800)
  const single = pen.measureText(str).width <= 966
  const lines = single ? [str] : best
  const size = single ? 67 : Math.min(67, Math.floor((966 * 67) / score))
  pen.shadowColor = '#000c'
  pen.shadowBlur = 14
  pen.shadowOffsetY = 3
  lines.forEach((s, i) =>
    text(s, 540, 953 + (i - (lines.length - 1) / 2) * 73, size, white, 'center', 800),
  )
  pen.shadowBlur = pen.shadowOffsetY = 0
}
function tablature(s, t, live, chord) {
  const notes = s.notes
  const index = notes.findLastIndex((n) => n[0] <= t)
  const count = Math.min(notes.length, 11)
  const first = clamp(index - 3, 0, Math.max(0, notes.length - count))
  const step = 890 / Math.max(6, count)
  const x = (i) => 126 + step * (i + 0.5)
  text('Live tab', 70, 1024, 36)
  const line = live?.[5]
  if (line) {
    const slide = live[6] === 'slide'
    const top = Math.max(...line.map((p) => p[1]))
    const p = clamp((t - live[0]) / live[1], 0, 1)
    const amount = Math.max(0.25, Math.round(top * 2) / 4)
    const label = slide
      ? 'Slide'
      : ({ 0.25: '¼', 0.5: '½', 0.75: '¾', 1: 'Full', 1.25: '1¼', 1.5: '1½' }[amount] || amount) +
        ' bend'
    text(label, 1006, 1024, 31, amber, 'right')
    const cy = (v) => 1041 - (34 * v) / top
    pen.beginPath()
    for (const [u, v] of line) pen.lineTo(650 + 180 * u, cy(v))
    pen.strokeStyle = amber
    pen.lineWidth = 4
    pen.lineJoin = 'round'
    pen.stroke()
    rect(650 + 180 * p - 8, cy(bendAt(line, p)) - 8, 16, 16, 8, lime)
  } else if (live) {
    mono(
      intervalAt(chord, live[2]) + '  ·  ' + strings[live[3]] + ' ' + live[4],
      1006,
      1024,
      31,
      lime,
      'right',
    )
  }
  if (!notes.length) {
    text('Your turn to answer', 540, 1174, 48, '#bac2d1', 'center')
    return
  }
  const y = (k) => 1115 + (k - 1) * 33
  for (let k = 1; k <= 6; k++) {
    mono(strings[k], 81, y(k), 27, '#c4c7ce', 'center')
    stroke(110, y(k), 1010, y(k), '#596069')
  }
  for (let i = 0; i < count; i++) {
    const n = notes[i + first],
      cx = x(i),
      cy = y(n[3]),
      hot = i + first === index
    const slide = n[6] === 'slide'
    if (hot) rect(cx - step * 0.46, 1093, step * 0.92, 209, 12, '#ceff7018', '#caff706b')
    const label = n[4] + (n[5] && !slide ? 'b' : '')
    const tag = n[5]
      ? slide
        ? Math.round(n[4] + n[5][0][1]) + '↘'
        : '↗' +
          ({ 1: '¼', 2: '½', 3: '¾', 4: '1', 5: '1¼', 6: '1½' }[
            Math.max(1, Math.round(Math.max(...n[5].map((p) => p[1])) * 2))
          ] || '')
      : intervalAt(backing(s, n[0]), n[2])
    mono(tag, cx, 1069, 25, n[5] ? amber : '#bdacff', 'center', step - 5)
    const w = label.length * 19 + 13
    rect(cx - w / 2, cy - 17, w, 34, 7, hot ? lime : '#16191e')
    mono(label, cx, cy, 32, hot ? ink : white, 'center')
  }
}
function neck(i, s, t, live, chord) {
  const { start, count, center, edges, boxes } = frames[i]
  const map = mapAt(s, t)
  const box = atTime(boxes, t) || boxes[0]
  const layout = box?.map === map ? box.layout : boxLayout(map, box)
  const { left, right, reference, color, label } = layout
  text('Fretboard', 70, 1366, 36)
  text(label, 1008, 1366, 30, color, 'right', 600, 'DM', 710)
  const y = (k) => 1458 + (k - 1) * 40
  rect(64, 1435, 952, 250, 16, '#26292f')
  const x0 = edges[clamp(left - start, 0, count)],
    x1 = edges[clamp(right - start + 1, 0, count)]
  if (x1 > x0) rect(x0, 1435, x1 - x0, 250, 12, color + '26', color + 'ae')
  for (let f = start; f < start + count; f++) {
    const x = center(f)
    mono(f, x, 1411, 25, f >= left && f <= right ? color : '#aab0bc', 'center')
    if (f > start) stroke(edges[f - start], 1436, edges[f - start], 1684, '#595d66', 3)
    if ([3, 5, 7, 9, 12, 15, 17, 19, 21, 24].includes(f)) {
      for (const yy of f % 12 ? [1558] : [1518, 1598]) rect(x - 8, yy - 8, 16, 16, 8, '#a3a7b0')
    }
  }
  const slide = live?.[6] === 'slide'
  const lift = live?.[5] ? bendAt(live[5], (t - live[0]) / live[1]) : 0
  const dest = live ? live[4] + (slide ? lift : 0) : 0
  const from = Math.floor(dest),
    base = live ? center(from) : 0
  const activeX = base + (dest - from) * ((center(from + 1) || base) - base)
  const shift = live && !slide ? (live[3] <= 3 ? 1 : -1) * Math.min(46, 18 * lift) : 0
  for (let k = 1; k <= 6; k++) {
    const cy = y(k)
    pen.beginPath()
    pen.moveTo(64, cy)
    if (live?.[3] === k && shift) {
      const a = Math.max(64, activeX - 205),
        b = Math.min(1016, activeX + 205)
      pen.lineTo(a, cy)
      pen.bezierCurveTo((a + activeX) / 2, cy, activeX - 34, cy + shift, activeX, cy + shift)
      pen.bezierCurveTo(activeX + 34, cy + shift, (activeX + b) / 2, cy, b, cy)
    }
    pen.lineTo(1016, cy)
    pen.strokeStyle = live?.[3] === k && shift ? amber : '#828791'
    pen.lineWidth = 1.5 + 0.45 * k
    pen.stroke()
    for (let f = start; f < start + count; f++) {
      const tone = tuning[k] + f,
        degree = pc(tone - map.root)
      const inside = f >= left && f <= right && map.intervals.includes(degree)
      const path = box?.notes.some((n) => n[3] === k && n[4] === f)
      if (!inside && !path) continue
      if (live?.[3] === k && live[4] === f) continue
      const grip = reference.some(([string, fret]) => string === k && fret === f)
      const x = center(f)
      const bright = grip || degree === 0
      rect(
        x - 19,
        cy - 19,
        38,
        38,
        grip ? 9 : 19,
        grip ? '#72ded0' : bright ? color : inside ? '#414d68' : '#733c4f',
        path ? lime : inside ? color + 'ab' : '#f6a2ab',
      )
      mono(intervalAt(chord, tone), x, cy, 21, bright ? ink : white, 'center', 34)
    }
  }
  if (live) {
    const cy = y(live[3]) + shift
    rect(activeX - 29, cy - 29, 58, 58, 29, '#ccff7355')
    rect(activeX - 23, cy - 23, 46, 46, 23, lime, '#e8ffba')
    mono(intervalAt(chord, live[2]), activeX, cy, 26, ink, 'center', 40)
  }
}
// Preserve the full frame over a blurred copy in the vertical layout.
const scene = document.getElementById('scene').getContext('2d')
const blurBuffer = document.createElement('canvas')
blurBuffer.width = 90
blurBuffer.height = 90
function videoFrame() {
  if (film.readyState < 2) return
  const w = film.videoWidth,
    h = film.videoHeight
  blurBuffer.getContext('2d').drawImage(film, 0, 0, 90, 90)
  scene.filter = 'blur(42px) brightness(50%)'
  scene.drawImage(blurBuffer, -100, -100, 1280, 1280)
  scene.filter = 'none'
  const scale = Math.min(1080 / w, 775 / h)
  scene.drawImage(film, (1080 - w * scale) / 2, 180 + (775 - h * scale) / 2, w * scale, h * scale)
}
function drawStory(t, exporting = false) {
  if (!exporting) videoFrame()
  const i = solo.segments.findLastIndex((s) => s.start <= t)
  const s = solo.segments[i],
    map = mapAt(s, t),
    chord = backing(s, t)
  const live = s.notes.find((n) => n[0] <= t && t < n[0] + n[1])
  pen.clearRect(0, 0, 1080, 1920)
  const fade = pen.createLinearGradient(0, 0, 0, 1920)
  for (const [y, c] of [
    [0, '#0c0e12'],
    [190, '#0c0e12'],
    [197, '#0c0e1200'],
    [685, '#0c0e1200'],
    [804, '#0c0e12bf'],
    [957, '#0c0e12fa'],
    [1060, '#0c0e12'],
  ])
    fade.addColorStop(y / 1920, c)
  pen.fillStyle = fade
  pen.fillRect(0, 0, 1080, 1920)
  // Album title, live levels and the original song clock.
  for (let j = 0; j < 5; j++) {
    const height = live ? 10 + 28 * (0.5 + 0.5 * Math.sin(t * 14 + j * 1.7)) : 6
    rect(54 + j * 10, 137 - height / 2, 6, height, 3, lime)
  }
  text(solo.title, 122, 137, 45, white, 'left', 800, 600)
  const clock = (v) => Math.floor(v / 60) + ':' + String(Math.floor(v % 60)).padStart(2, '0')
  mono(clock(t) + ' / ' + clock(solo.duration), 1020, 138, 30, '#d2d3db', 'right')
  const width = 978 / solo.duration
  for (const part of solo.segments) {
    const x = 51 + width * part.start,
      w = width * (part.end - part.start) - 4
    rect(x, 793, w, 8, 4, '#ffffff50')
    if (t > part.start) rect(x, 793, Math.min(w, (t - part.start) * width), 8, 4, lime)
  }
  rect(40 + width * t, 786, 22, 22, 11, lime)
  mono('SEQUENCE ' + String(i + 1).padStart(2, '0') + ' / ' + solo.segments.length, 62, 850, 29, lime)
  let end = 1018
  for (const [str, col, bg] of [
    [scaleName(map), '#dbceff', '#2c2544eb'],
    [chord.name, lime, '#26311cef'],
  ]) {
    font(29, 700)
    const w = pen.measureText(str).width + 34
    rect(end - w, 822, w, 56, 13, bg)
    text(str, end - w / 2, 851, 29, col, 'center', 700)
    end -= w + 14
  }
  title(solo.headlines?.findLast((row) => row[0] <= t)?.[1] || s.title)
  rect(34, 1044, 1012, 338, 33, '#16191e', '#3a3d45')
  rect(34, 1400, 1012, 377, 33, '#16191e', '#3a3d45')
  pen.save()
  pen.translate(0, 62)
  tablature(s, t, live, chord)
  pen.translate(0, 14)
  neck(i, s, t, live, chord)
  pen.restore()
}
const film = document.querySelector('video'),
  toggle = document.querySelector('button')
film.src = solo.src + '#t=' + solo.entry
const ready = Promise.all([
  document.fonts.load('800 66px DM'),
  document.fonts.load('500 29px Mono'),
]).then(() => drawStory(film.currentTime || solo.entry))
function render() {
  drawStory(film.currentTime)
  if (!film.paused) requestAnimationFrame(render)
}
toggle.onclick = () => {
  if (film.paused) {
    if (film.ended || film.currentTime < solo.entry) film.currentTime = solo.entry
    film.play()
  } else film.pause()
}
film.onplay = () => {
  toggle.classList.add('playing')
  toggle.setAttribute('aria-label', 'Pause story')
  render()
}
film.onpause = () => {
  toggle.classList.remove('playing')
  toggle.setAttribute('aria-label', 'Play story')
}
film.onseeked = () => drawStory(film.currentTime)
