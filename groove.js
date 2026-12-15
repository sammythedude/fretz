// One clock for the lead, comping, bass and kit. Times below are beats in 4/4.
const bandStyles = {
  fusion: { label: 'Fusion funk', swing: 0 },
  swing: { label: 'Jazz swing', swing: 0.113 },
  shuffle: { label: 'Blues shuffle', swing: 0.159 },
  soul: { label: 'Laid-back R&B', swing: 0.042 },
}
function groove(vamp, bar, swing, style, lengths) {
  const walking = style === 'swing'
  const shuffle = style === 'shuffle'
  const funk = style === 'fusion'
  let cursor = 0
  const beat = bar / 4
  const events = []
  let keys
  for (const [i, chord] of vamp.entries()) {
    const start = cursor
    const span = lengths?.[i] ?? 4
    cursor += span
    const half = span === 2
    const backHalf = start % 4 === 2
    const { root, intervals } = chord
    const next = vamp[(i + 1) % vamp.length]
    const play = (at, length, key, voice, level) => {
      if (at >= span) return
      const lilt =
        swing * Math.sin(Math.PI * at) ** 2 +
        (voice === 'snare' ? 0.019 : voice === 'keys' && at ? 0.014 : 0)
      const gate = Math.min(length, span - at - lilt)
      events.push([(start + at + lilt) * beat, gate * beat, key, voice, level])
    }
    const low = (r) => 32 + pc(r - 32)
    const bass = low(root),
      approach = low(next.root)
    const fifth = bass + (chord.bassFifth ?? intervals[2])
    play(0, walking ? 0.96 : funk ? 0.72 : shuffle ? 0.56 : 1.28, bass, 'bass', 1)
    if (walking) {
      const above = approach > bass
      const link = above ? approach - 1 : approach + 1
      const passing = bass + intervals[1]
      play(1, 0.93, half ? link : i % 2 ? fifth : passing, 'bass', 0.77)
      play(2, 0.965, i % 2 ? passing : fifth, 'bass', 0.9)
      play(3, 0.94, link, 'bass', 0.73)
    } else if (funk) {
      // The kick and octave answer each other. Anticipate the new bass
      // under the keys on the last eighth of each half-bar change.
      play(0.75, 0.23, bass + 12, 'bass', 0.48)
      play(1.5, 0.39, half ? approach : fifth, 'bass', 0.89)
      play(2, 0.44, bass, 'bass', 0.84)
      play(2.75, 0.22, bass + 12, 'bass', 0.64)
      play(3.5, 0.43, approach, 'bass', 0.73)
    } else if (shuffle) {
      const sixth = intervals[1] === 4 && intervals[3] === 10 && !chord.extra ? 9 : intervals[3]
      for (const [j, pitch] of [bass, fifth, bass + sixth, fifth].entries()) {
        if (j) play(j, 0.55, pitch, 'bass', 0.85)
        play(
          j + 0.5,
          0.29,
          j === span - 1 ? approach + (approach > bass ? -1 : 1) : pitch,
          'bass',
          0.49,
        )
      }
    } else if (i % 2) {
      play(1.5, 0.36, bass + 12, 'bass', 0.62)
      play(2, 0.85, fifth, 'bass', 0.86)
      play(3.5, 0.43, approach + (approach > bass ? -1 : 1), 'bass', 0.68)
    } else {
      play(1.5, 0.85, fifth, 'bass', 0.82)
      play(2.75, 0.48, bass + 12, 'bass', 0.64)
      play(3.5, 0.38, approach - 1, 'bass', 0.66)
    }
    // Invert the upper voices for the smallest motion. Keep the third and seventh.
    const voicing = [
      intervals[1],
      chord.tension ?? intervals[2],
      intervals[3],
      ...(chord.extra ? [chord.extra] : []),
    ]
      .map((n) => 50 + pc(root + n - 50))
      .sort((a, b) => a - b)
    const options = []
    for (let k = 0; k < voicing.length; k++) {
      options.push(voicing.slice())
      voicing.push(voicing.shift() + 12)
    }
    const cost = (a) => a.reduce((sum, n, j) => sum + (n - (keys?.[j] ?? 55 + j * 4)) ** 2, 0)
    keys = options.sort((a, b) => cost(a) - cost(b))[0]
    const stabs = funk
      ? backHalf
        ? [
            [0, 0.61, 1],
            [0.75, 0.18, 0.48],
            [1.5, 0.28, 0.7],
          ]
        : [
            [0, 0.38, 0.97],
            [0.75, 0.19, 0.5],
            [1.5, 0.32, 0.82],
            [2.5, 0.37, 0.74],
            [3.25, 0.31, 0.68],
          ]
      : shuffle
        ? [
            [0, 0.65, 0.74],
            [1, 0.3, 1],
            [1.5, 0.28, 0.45],
            [2.5, 0.29, 0.55],
            [3, 0.38, 0.96],
          ]
        : i % 2
          ? [
              [0, 0.63, 0.82],
              [0.75, 0.26, 0.46],
              [1.5, 1.25, 1],
              [3, 0.48, 0.72],
            ]
          : [
              [0, 1.1, 1],
              [1.5, 0.36, 0.66],
              [2.5, 0.88, 0.85],
              [3.75, 0.17, 0.39],
            ]
    for (const [at, d, v] of stabs)
      keys.forEach((n, j) => play(at, d, n, 'keys', v * (j === 2 ? 0.84 : 1)))
    if (funk || shuffle) {
      for (let j = 0; j < 8; j++)
        play(
          j / 2,
          j === 7 ? 0.25 : 0.15,
          0,
          'hat',
          j % 2 ? (shuffle ? 0.62 : 0.39) : j % 4 ? 0.94 : 0.69,
        )
      for (const j of shuffle ? [0, 2, 3.5] : backHalf ? [0, 0.5, 0.75] : [0, 1.5, 2, 2.5, 2.75])
        play(j, 0.39, 0, 'kick', j % 1 ? 0.67 : 0.93)
      play(1, 0.36, 0, 'snare', backHalf ? 1 : 0.88)
      play(3, 0.38, 0, 'snare', 0.98)
      if (funk) play(backHalf ? 0.75 : 1.75, 0.12, 0, 'snare', 0.21)
      continue
    }
    if (walking) {
      for (const j of [0, 1, 1.5, 2, 3, 3.5])
        play(j, 0.32, 0, 'hat', j % 1 ? 0.49 : j % 2 ? 0.96 : 0.72)
      play(0, 0.42, 0, 'kick', 0.76)
      play(i % 2 ? 2.5 : 2, 0.36, 0, 'kick', 0.44)
      play(1, 0.22, 0, 'snare', 0.46)
      play(3, 0.28, 0, 'snare', 0.63)
      play(i % 2 ? 1.5 : 2.5, 0.16, 0, 'snare', 0.19)
      continue
    }
    for (let j = 0; j < 8; j++)
      play(j / 2, j === 7 ? 0.37 : 0.18, 0, 'hat', [1, 0.48, 0.72, 0.55, 0.87, 0.55, 0.74, 0.69][j])
    for (const at of i % 2 ? [0, 1.75, 2.5] : [0, 1.5, 2.75])
      play(at, 0.5, 0, 'kick', at === 0 ? 1 : 0.7)
    play(1, 0.4, 0, 'snare', 0.86)
    play(3, 0.4, 0, 'snare', 1)
    play(i % 2 ? 0.75 : 2.25, 0.18, 0, 'snare', 0.19)
    if (i === vamp.length - 1) play(3.75, 0.17, 0, 'snare', 0.42)
  }
  return events.sort((a, b) => a[0] - b[0])
}

// Render short, deterministic one-shots once. A plucked bass with a falling
// pitch transient, electric piano with a decaying tine, and a small dry kit.
const rhythmBank = new Map()
function rhythmSample(voice, midi, context) {
  const id = voice + midi
  if (rhythmBank.has(id)) return rhythmBank.get(id)
  const sr = 24000,
    duration = { bass: 2, keys: 2, kick: 0.34, snare: 0.27, hat: 0.23 }[voice]
  const buf = context.createBuffer(1, Math.ceil(sr * duration), sr)
  const x = buf.getChannelData(0)
  const hz = 440 * 2 ** ((midi - 69) / 12)
  let seed = 5531,
    prev = 0,
    smooth = 0
  for (let i = 0; i < x.length; i++) {
    const t = i / sr,
      p = 2 * Math.PI * hz * t
    const noise = (seed = (Math.imul(seed, 1664525) + 1013904223) | 0) / 2147483648
    const hi = noise - prev
    prev = noise
    smooth += 0.59 * (noise - smooth)
    const decay = (k) => Math.exp(-k * t)
    if (voice === 'bass') {
      const u = p + 0.25 * (1 - decay(85))
      x[i] =
        0.147 *
        (1 - decay(360)) *
        decay(1.7) *
        (Math.sin(u) +
          0.46 * Math.sin(2 * u) * decay(2.5) +
          0.24 * Math.sin(3 * u) * decay(4) +
          0.12 * noise * decay(120))
    } else if (voice === 'keys') {
      x[i] =
        0.052 *
        (1 - decay(180)) *
        decay(2.35) *
        (Math.sin(p + 0.54 * decay(6) * Math.sin(2 * p)) +
          0.22 * decay(4) * Math.sin(3.01 * p) +
          0.13 * decay(14) * Math.sin(6.95 * p))
    } else if (voice === 'kick') {
      x[i] =
        0.26 * decay(15) * Math.sin(2 * Math.PI * (52 * t + 1.53 * (1 - decay(72)))) +
        0.036 * noise * decay(210)
    } else if (voice === 'snare') {
      x[i] =
        0.1 * Math.sin(2 * Math.PI * 183 * t + 0.91 * (1 - decay(80))) * decay(29) +
        0.15 * (smooth + 0.18 * hi) * decay(21)
    } else {
      x[i] = 0.049 * hi * decay(36) * (0.84 + 0.16 * Math.sin(2 * Math.PI * 763 * t))
    }
  }
  rhythmBank.set(id, buf)
  return buf
}
function rhythmHit([at, d, m, voice, level], t, rate, context = ctx, output = bus) {
  const elapsed = Math.max(0, t - at) / rate
  const buffer = rhythmSample(voice, m, context)
  if (elapsed >= buffer.duration || (elapsed > 0.03 && !m)) return
  const start = context.currentTime + Math.max(0, at - t) / rate
  const source = context.createBufferSource(),
    gain = context.createGain()
  source.buffer = buffer
  gain.gain.setValueAtTime(level, start)
  const off = start + Math.max(0.01, d / rate - elapsed)
  gain.gain.setTargetAtTime(0, off, voice === 'keys' ? 0.048 : 0.015)
  source.connect(gain).connect(output)
  source.start(start, elapsed)
  source.stop(off + 0.35)
}
