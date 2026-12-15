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
  const rate = 44100
  const offline = new OfflineAudioContext(1, rate * book.duration, rate)
  const chords = book.harmony.map((c) => chordForLine(c.name, 0))
  const events = groove(chords, 240 / book.pulse.bpm, bandStyles.swing.swing, 'swing')
  const output = offline.createGain()
  output.connect(offline.destination)
  for (const event of events) rhythmHit(event, 0, 1, offline, output)
  const pcm = (await offline.startRendering()).getChannelData(0)
  say('demoTempo', book.pulse.bpm + ' BPM · Swing')
  put('demoBeats', '<i></i>'.repeat(4))
  put('demoChanges', book.harmony.map((c) => '<span>' + c.name + '</span>').join(''))
  return { src: bandUrl(pcm, rate, false), left: bandUrl(pcm, rate, true) }
}
function paintDemo(t) {
  const current = song.harmony.findLastIndex((c) => c.at <= t)
  const beat = Math.floor((t * song.pulse.bpm) / 60) % 4
  if ($('demoChord').textContent !== song.harmony[current].name) {
    say('demoChord', song.harmony[current].name)
    active('demoChanges', current)
  }
  if (!$('demoBeats').children[beat].classList.contains('active')) active('demoBeats', beat)
}
