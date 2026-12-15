// Render the example with the same kit, bass and keys as the practice room.
// A local WAV gives the media element its own seekable clock even on file://.
function bandUrl(samples, rate, split) {
  const channels = split ? 2 : 1
  const size = 2 * channels * samples.length
  const data = new DataView(new ArrayBuffer(44 + size))
  const write = (offset, value) =>
    [...value].forEach((c, i) => data.setUint8(offset + i, c.charCodeAt(0)))
  const u32 = (offset, value) => data.setUint32(offset, value, true)
  const u16 = (offset, value) => data.setUint16(offset, value, true)
  write(0, 'RIFF')
  u32(4, 36 + size)
  write(8, 'WAVEfmt ')
  u32(16, 16)
  u16(20, 1)
  u16(22, channels)
  u32(24, rate)
  u32(28, rate * channels * 2)
  u16(32, channels * 2)
  u16(34, 16)
  write(36, 'data')
  u32(40, size)
  samples.forEach((x, i) =>
    data.setInt16(44 + 2 * i * channels, Math.round(32767 * clamp(x, -1, 1)), true),
  )
  return URL.createObjectURL(new Blob([data.buffer], { type: 'audio/wav' }))
}
async function renderDemo(book) {
  const rate = 24000
  const offline = new OfflineAudioContext(1, rate * book.duration, rate)
  const chords = book.harmony.map((c) => chordForLine(c.name, 0))
  const events = groove(chords, 240 / book.pulse.bpm, bandStyles[book.style].swing, book.style)
  const output = offline.createGain()
  output.gain.value = 1.16
  output.connect(offline.destination)
  sessionBalance(events, book.style)
  for (const event of events) rhythmHit(event, 0, 1, offline, output)
  const pcm = (await offline.startRendering()).getChannelData(0)
  // Fade the last few milliseconds so scrubbing to the end won't click.
  for (let i = 0; i < 240; i++) pcm[pcm.length - 1 - i] *= i / 240
  return { src: bandUrl(pcm, rate, false), left: bandUrl(pcm, rate, true) }
}
function setupDemos() {
  $('views').firstElementChild.textContent = 'Demos'
  put('demoPicker', sequenceBooks.map((b) => '<button>' + b.title + '</button>').join(''))
  on('demoPicker', (e) => e.stopPropagation())
  on('demoChanges', (e) => e.stopPropagation())
  bind('demoPicker', (i) => {
    const next = sequenceBooks[i]
    if (song.id === next.id) return
    const resume = playing()
    openSong(next)
    if (resume) play()
  })
}
function showDemo(book) {
  if (location.hash.slice(1) !== book.id) history.replaceState(null, '', '#' + book.id)
  $('demoPanel').dataset.style = book.style
  say('demoTempo', book.pulse.bpm + ' BPM')
  put('demoBeats', '<i></i>'.repeat(4))
  put(
    'demoChanges',
    book.harmony
      .map((c, i) => '<button title="Bar ' + (i + 1) + ' · ' + c.name + '">' + c.name + '</button>')
      .join(''),
  )
  bind('demoChanges', (i) => {
    const t = book.harmony[i].at
    if (repeat && (t < repeat.a || t >= repeat.b)) setLoop(null)
    seek(t)
  })
  for (const [i, b] of sequenceBooks.entries())
    $('demoPicker').children[i].setAttribute('aria-pressed', String(b.id === book.id))
}
function paintDemo(t) {
  const current = song.harmony.findLastIndex((c) => c.at <= t + 0.0001)
  const beat = Math.min(3, Math.floor(((t - song.harmony[current].at) * song.pulse.bpm) / 60 + 0.0005))
  if (!$('demoChanges').children[current].classList.contains('active')) {
    say('demoChord', song.harmony[current].name)
    say('demoBar', 'Bar ' + (current + 1) + ' / ' + song.harmony.length)
    active('demoChanges', current)
  }
  if (!$('demoBeats').children[beat].classList.contains('active')) active('demoBeats', beat)
}

// Keep the comping audible alongside the electric lead, including in Practice.
function sessionBalance(events, style) {
  for (const event of events) {
    const voice = event[3]
    if (voice === 'keys') event[4] *= style === 'fusion' ? 1.7 : 2.05
    if (voice === 'bass') event[4] *= 1.17
    if (voice === 'snare') event[4] *= 0.83
  }
}
// Quiet, filtered reflections. All paths feed the same transport gain,
// so a seek kills the old tails and L/R keeps the guitar on its own side.
function demoAmp(context, output, style) {
  const input = context.createBiquadFilter()
  input.type = 'highshelf'
  input.frequency.value = 1560
  input.gain.value = style === 'swing' ? -4 : -1.7
  const dry = context.createGain()
  dry.gain.value = style === 'fusion' ? 0.92 : 0.85
  input.connect(dry).connect(output)
  const room = context.createBiquadFilter()
  room.type = 'lowpass'
  room.frequency.value = 2300
  input.connect(room)
  const depth = style === 'shuffle' ? 0.22 : style === 'swing' ? 0.105 : 0.14
  for (const [time, level] of [
    [0.037, 0.7],
    [0.112, 1],
    [0.197, 0.42],
  ]) {
    const delay = context.createDelay(0.25)
    delay.delayTime.value = time
    const wet = context.createGain()
    wet.gain.value = depth * level
    room.connect(delay).connect(wet).connect(output)
  }
  return input
}
