// Standard tuning, sounding MIDI. Keep simultaneous voices on separate strings.
const tuning = [0, 64, 59, 55, 50, 45, 40],
  strings = ['', 'e', 'B', 'G', 'D', 'A', 'E']
const flat = 'C D♭ D E♭ E F G♭ G A♭ A B♭ B'.split(' '),
  sharp = 'C C♯ D D♯ E F F♯ G G♯ A A♯ B'.split(' ')
const pc = (n) => ((n % 12) + 12) % 12,
  noteName = (n, s) => {
    // Spell the leading tone as the third of the dominant.
    if (dominantColor(s) && pc(n - s.root) === 4) {
      if (s.root === 1) return 'E♯'
      if (s.root === 8) return 'B♯'
    }
    return (
      /[#♯]|^[EABDG](?![b♭])(?:\s|$)/.test(s.scale) &&
      !/^[DG] (?:minor|natural minor|Dorian|Phrygian|altered|half.whole)/i.test(s.scale)
        ? sharp
        : flat
    )[pc(n)]
  }
const dominantColor = (map) =>
  /Phrygian dominant/i.test(map.scale) || /half.whole diminished/i.test(map.scale)
function scaleName(map) {
  if (!/Phrygian dominant/i.test(map.scale)) return map.scale
  // The fingering is the destination minor scale with its seventh raised.
  // Keep the dominant as the reference for degrees, shapes and transposition.
  return noteName(map.root + 5, map) + ' harmonic minor'
}
function degreeName(map, n) {
  if (dominantColor(map) || /altered|7♭9/i.test(map.scale))
    return (
      { 1: '♭9', 3: '♯9', 6: '♭5', 8: /altered/i.test(map.scale) ? '♯5' : '♭13', 9: '13' }[n] ||
      degrees[n]
    )
  return degrees[n]
}
const degrees = ['1', '♭2', '2', '♭3', '3', '4', '♭5', '5', '♭6', '6', '♭7', '7']
function groups(ns) {
  const out = []
  for (const n of ns) {
    if (!out.length || Math.abs(n[0] - out.at(-1)[0][0]) > 0.001) out.push([])
    out.at(-1).push(n)
  }
  return out
}
function fingering(notes, anchor, delta = 0) {
  const out = []
  let prev = anchor + 2
  for (const stack of groups(notes)) {
    let best,
      low = Infinity
    function fit(i, frets, score) {
      if (score >= low) return
      if (i === stack.length) {
        const f = frets.map((n) => n[4]).filter(Boolean)
        const span = f.length ? Math.max(...f) - Math.min(...f) : 0
        score += Math.max(0, span - 3) ** 2 * 6
        if (score < low) {
          low = score
          best = frets
        }
        return
      }
      const [t, d, p] = stack[i],
        m = p + delta
      for (let s = 1; s <= 6; s++) {
        const f = m - tuning[s]
        if (out.some((n) => n[3] === s && n[0] + n[1] > t + 0.001)) continue
        if (
          (stack[i][6] === 'slide' && f + Math.round(stack[i][5][0][1]) > 24) ||
          (stack[i][5] && !f) ||
          f < 0 ||
          f > 24 ||
          frets.some((n) => n[3] === s)
        )
          continue
        const cost =
          4 * Math.max(0, Math.abs(f - anchor - 2) - 2) ** 2 +
          Math.abs(f - anchor - 2) +
          Math.abs(f - prev) * 0.64
        fit(i + 1, [...frets, [t, d, m, s, f, ...stack[i].slice(5)]], score + cost)
      }
    }
    fit(0, [], 0)
    if (!best) return null
    out.push(...best)
    prev = best.at(-1)[4]
  }
  return out
}
const voices = {
  7: [0, 4, 7, 10],
  m7: [0, 3, 7, 10],
  maj7: [0, 4, 7, 11],
  ø7: [0, 3, 6, 10],
  '°7': [0, 3, 6, 9],
  m6: [0, 3, 7, 9],
}
function experiments(section) {
  const s = section.anchor || section
  // Each progression is relative to the borrowed phrase's anchor, not a claim about the recording.
  const diminished = /°|dim/i.test(s.chord),
    minor = /minor|dorian|aeolian|phrygian/i.test(s.scale)
  const dominant = /(?:^|\s)[A-G][#b♭♯]?(?:7|9|13)/.test(s.chord) || /mixolydian/i.test(s.scale)
  // Use a named dominant if a lead shape superimposes another root over it.
  const match = s.chord.match(/^([A-G][#b♭♯]?)(7|9|13|°|dim)/)
  let anchor = s.root
  if (match)
    anchor = Math.max(
      flat.indexOf(match[1].replace('b', '♭')),
      sharp.indexOf(match[1].replace('#', '♯')),
    )
  if (anchor < 0) anchor = s.root
  const choices = [
    [
      'Blues vamp',
      [
        [0, '7'],
        [0, '7'],
        [5, '7'],
        [0, '7'],
      ],
      'I7 · I7 · IV7 · I7',
      'Start the line on the second bar of the blues. Listen for the blues third rubbing against the major third. Drop the seventh of I7 by a semitone to reach the third of IV7.',
    ],
    [
      'Secondary dominant',
      [
        [8, 'maj7'],
        [0, '7'],
        [5, 'm7'],
        [10, 'm7'],
      ],
      'I · V/vi · vi · ii',
      'In this turnaround the second chord temporarily points to vi. Its major third leads up a half step to the minor root. Try ending the line on that root as the bass changes.',
    ],
    [
      'Tritone substitution',
      [
        [7, 'ø7'],
        [6, '7'],
        [5, 'm7'],
        [5, 'm6'],
      ],
      'iiø · subV7 · i · i6',
      'Keep the original line while the bass moves down by semitones. The substitute shares the original dominant’s third and seventh, with their roles reversed. Shorten any clash and land on the minor tonic.',
    ],
    [
      'Major ii–V–I',
      [
        [7, 'm7'],
        [0, '7'],
        [5, 'maj7'],
        [5, 'maj7'],
      ],
      'ii · V7 · I · I',
      'Use the line as the V chord answer to ii. Let the dominant seventh fall one fret to the major third of I. Repeat with only the last three notes.',
    ],
    [
      'Minor ii–V–i',
      [
        [7, 'ø7'],
        [0, '7'],
        [5, 'm7'],
        [5, 'm6'],
      ],
      'iiø · V7 · i · i6',
      'Compare the minor landing with the major one. Hold the dominant root across the change. It becomes the fifth of the new minor chord.',
    ],
    [
      'Dorian vamp',
      [
        [0, 'm7'],
        [0, 'm7'],
        [5, '7'],
        [0, 'm7'],
      ],
      'i7 · i7 · IV7 · i7',
      'Settle into the minor groove. Start the line in bar two. Find the natural sixth of the minor root as IV7 arrives, then let it fall to the fifth.',
    ],
    [
      'Minor turnaround',
      [
        [5, 'm7'],
        [0, 'm7'],
        [2, 'ø7'],
        [7, '7'],
      ],
      'iv · i · iiø · V7',
      'Start on the minor tonic in bar two. Keep one note of the lick ringing as iiø arrives. Its flat fifth is the minor tonic’s flat sixth.',
    ],
    [
      'Major tonic',
      [
        [7, '7'],
        [0, 'maj7'],
        [9, 'm7'],
        [2, 'm7'],
      ],
      'V7 · I · vi · ii',
      'Use the phrase as an answer to V. Hear how the third of I becomes the fifth of vi. Keep that note and change the rhythm on the repeat.',
    ],
    [
      'Diminished passing chord',
      [
        [11, '7'],
        [0, '°7'],
        [6, '7'],
        [6, '7'],
      ],
      'IV7 · ♯IV°7 · I7 · I7',
      'Borrow the sharp-four diminished sound from the blues. Keep the tonic still and move the other three diminished chord tones up one fret to spell I7.',
    ],
  ]
  const blues = /blues|minor pentatonic/i.test(s.scale)
  const altered = /altered|phrygian|half.whole|♭9|♭13/i.test(s.scale + ' ' + s.chord)
  const dorian = /dorian/i.test(s.scale)
  // A repeated pattern over one harmony can travel. A line already spelling
  // several changes needs the backing to move with it.
  const follow = section.chord.includes('→') || section.parts?.some((p) => p.chord.includes('→'))
  if (chordRoot(s.chord) >= 0) anchor = chordRoot(s.chord)
  let order = follow
    ? []
    : diminished
      ? [8]
      : dominant
        ? altered
          ? [4, 1]
          : blues
            ? [0, 1]
            : [3, 1]
        : minor
          ? dorian
            ? [5]
            : blues
              ? [5, 6]
              : [6]
          : blues
            ? [0, 7]
            : [7]
  if (!follow && s.tags.includes('hybrid picking') && dominant) order = [0, 1, 2]
  const chain = [
    'Bebop chain',
    [
      [2, 'm7'],
      [7, '7'],
      [0, 'maj7'],
      [9, '7'],
    ],
    'ii · V7 · I · V/ii',
    'An original exercise using the opening contour. Aim for the third of every chord. The last two eighth notes of each bar approach the next third from above and below. Sing the four targets first.',
  ]
  const options = order.map((i) => choices[i])
  if (follow) options.push(['Play the changes'])
  else if (section.rhythm) options.unshift(['Original groove'])
  if (
    section.notes.length >= 8 &&
    !section.notes.some((n) => n[5]) &&
    /bebop|enclosure|chromatic approach|chromaticism/i.test(section.tags.join(' ')) &&
    groups(section.notes)
      .slice(0, 4)
      .every((stack) => stack.length === 1)
  )
    options.push(chain)
  return { anchor, choices: options }
}
function chordRoot(name) {
  const key = name
    ?.match(/^[A-G][b♭#♯]?/)?.[0]
    .replace('b', '♭')
    .replace('#', '♯')
  return Math.max(sharp.indexOf(key), flat.indexOf(key))
}
function intervalAt(chord, midi) {
  const root = chord.root ?? chordRoot(chord.name)
  const degree = pc(midi - root)
  if (/^[A-G][b♭#♯]?(?:7|9|13)/.test(chord.name))
    return (
      { 1: '♭9', 2: '9', 3: '♯9', 6: chord.lydian ? '♯11' : '♭5', 8: '♭13', 9: '13' }[degree] ||
      degrees[degree]
    )
  if (degree === 9 && /°7|dim7/.test(chord.name)) return '♭♭7'
  if (degree === 9 && /m6|m7|maj7/.test(chord.name)) return '6'
  if (degree === 6 && /maj7/.test(chord.name)) return '♯4'
  return { 2: '9', 8: '♭13', 9: '13' }[degree] || degrees[degree]
}
function practiceChord(root, q, sub = false, preferSharp = false) {
  const name = (preferSharp ? sharp : flat)[root] + q
  const modes = {
    7: sub ? ['Lydian dominant', [0, 2, 4, 6, 7, 9, 10]] : ['Mixolydian', [0, 2, 4, 5, 7, 9, 10]],
    m7: ['Dorian', [0, 2, 3, 5, 7, 9, 10]],
    ø7: ['Locrian', [0, 1, 3, 5, 6, 8, 10]],
    maj7: ['major', [0, 2, 4, 5, 7, 9, 11]],
    m6: ['melodic minor', [0, 2, 3, 5, 7, 9, 11]],
    '°7': ['diminished', [0, 2, 3, 5, 6, 8, 9, 11]],
  }
  const [mode, scaleIntervals] = modes[q]
  return {
    name,
    root,
    intervals: voices[q],
    lydian: sub,
    map: { root, intervals: scaleIntervals, scale: (preferSharp ? sharp : flat)[root] + ' ' + mode },
  }
}
// The first and last note of a turn, the target of an approach and the
// starts of repeated cells carry more weight than the notes between them.
function rhythmicTargets(section) {
  const targets = new Set()
  for (const m of section.motifs || (section.motif ? [section.motif] : [])) {
    const offsets = m.targets || [0, m.steps.length - 1]
    for (const offset of offsets) targets.add(section.notes[m.index + offset][0])
  }
  return targets
}

// Fit the *whole* line in one pass. Each path assigns ordered attacks to
// subdivisions, trading local changes in duration against displacement from
// the played contour. A short grace note can borrow half a sixteenth.
// A simultaneous grip is one attack, never a string of separate events.
function phraseTiming(stacks, start, end, beat, swing, targets = new Set(), pattern) {
  const n = stacks.length
  if (!n) return []
  const span = (end - start) / beat
  const gaps = stacks.map((g, i) =>
    i + 1 < n ? stacks[i + 1][0][0] - g[0][0] : Math.max(...g.map((note) => note[1])),
  )
  const typical = gaps.slice().sort((a, b) => a - b)[Math.floor(n / 2)]
  const weights = gaps.map((g) => Math.min(g, typical * 3.25))
  const total = weights.reduce((a, b) => a + b, 0)
  const raw = [0]
  for (const g of weights) raw.push(raw.at(-1) + (span * g) / total)
  const ticks = Math.round(span * 8)
  const origin = Math.round((start / beat) * 8)
  const marks = stacks.map((g) => targets.has(g[0][0]))
  let grid = pattern
  if (grid?.length !== n || grid.at(-1) >= span) {
    // Only consider nearby placements. Keep a complete path even in a
    // dense roll by reserving one subdivision for every remaining attack.
    let paths = [{ at: 0, cost: 0 }]
    for (let i = 1; i <= n; i++) {
      const ideal = raw[i] * 8
      const step = (raw[i] - raw[i - 1]) * 8
      const lo = i === n ? ticks : clamp(Math.floor(ideal - 6), i, ticks - n + i)
      const hi = i === n ? ticks : clamp(Math.ceil(ideal + 6), lo, ticks - n + i)
      const next = []
      for (let j = lo; j <= hi; j++) {
        const phase = (origin + j) % 8
        const distance = Math.abs(j - ideal)
        const gravity = phase % 2 ? 3.8 : phase % 4 ? 0.74 : phase ? 0.08 : 0
        const target = i < n && marks[i] ? (phase % 4 ? 12 : phase ? 1.25 : 0) : 0
        let best,
          cost = Infinity
        for (const prev of paths) {
          const width = j - prev.at
          if (width < 1) continue
          const stretch = (width - step) / Math.max(1.7, step)
          const penalty = prev.cost + 2.6 * stretch * stretch + (width === 1 && step > 1.55 ? 3 : 0)
          if (penalty < cost) {
            cost = penalty
            best = prev
          }
        }
        if (best)
          next.push({ at: j, cost: cost + gravity + target + 0.17 * distance * distance, prev: best })
      }
      paths = next
    }
    grid = []
    for (let p = paths[0]?.prev; p; p = p.prev) grid.push(p.at / 8)
    grid.reverse()
    if (grid.length !== n) throw Error('Too many attacks for practice span')
  }
  return grid.map((value, i) => {
    const at = start / beat + value
    const phase = at - Math.floor(at)
    // Bend the two halves of the beat around the same offbeat as the kit.
    // A tiny residue of the original timing keeps consecutive runs distinct.
    const delay = 2 * Math.min(phase, 1 - phase) * swing
    const width = Math.min(value - (grid[i - 1] ?? 0), (grid[i + 1] ?? span) - value)
    const limit = Math.min(0.024, width * 0.11)
    const feel =
      marks[i] || !i || (grid === pattern && phase === 0)
        ? 0
        : clamp((raw[i] - value) * 0.12, -limit, limit)
    return i === 0 && value === 0 && delay < 1e-8 ? start : beat * (at + delay + feel)
  })
}
function practiceDuration(n, line, i, times, end) {
  const at = times[i],
    span = (times[i + 1] ?? end) - at
  const originalSpan = line[i + 1]?.[0][0] - n[0]
  const gate = originalSpan ? clamp(n[1] / originalSpan, 0.42, 1) : 0.96
  let duration = span * (n[5] ? 1 : gate < 0.6 ? gate + 0.08 : Math.min(1, 0.76 + 0.28 * gate))
  // Map a held voice through the other string's intervening attacks.
  if (n[1] > originalSpan + 0.01) {
    const off = n[0] + n[1]
    for (let j = i + 1; j < line.length && line[j][0][0] < off; j++) {
      if (line[j].some((note) => note[3] === n[3])) break
      const until = line[j + 1]?.[0][0] ?? off
      const fraction = clamp((off - line[j][0][0]) / (until - line[j][0][0]), 0, 1)
      duration = times[j] - at + fraction * ((times[j + 1] ?? end) - times[j])
    }
  }
  return duration
}
function chordForLine(symbol, shift) {
  const root = pc(chordRoot(symbol) + shift)
  const quality = symbol.replace(/^[A-G][#♯b♭]?/, '')
  const q = /°|dim/.test(quality)
    ? '°7'
    : /ø|m7♭5/.test(quality)
      ? 'ø7'
      : /^m6/.test(quality)
        ? 'm6'
        : /^m(?!aj)/.test(quality)
          ? 'm7'
          : /^maj/.test(quality) || quality === '' || quality === '5' || quality === '6'
            ? 'maj7'
            : '7'
  const c = practiceChord(
    root,
    q,
    /♯11/.test(symbol),
    shift === 0 ? /[#♯]/.test(symbol) : [1, 6].includes(root),
  )
  const key = c.name.slice(0, -q.length)
  c.name = key + quality.replace('m7♭5', 'ø7')
  c.intervals = c.intervals.slice()
  if (quality.includes('sus')) c.intervals[1] = 5
  if (/♭9|alt/.test(quality)) c.tension = 1
  else if (/♯9/.test(quality)) c.tension = 3
  else if (/♭13/.test(quality)) c.tension = 8
  else if (/♯11/.test(quality)) c.tension = 6
  else if (/9/.test(quality)) c.tension = 2
  else if (/11/.test(quality)) c.tension = 5
  else if (/13/.test(quality)) c.tension = 9
  if (/alt|♭13/.test(quality)) c.extra = 8
  if (c.tension === 8) delete c.extra
  if (quality === '6') c.intervals[3] = 9
  if (quality === '5') {
    c.intervals = [0, 7, 12, 19]
    c.bassFifth = 7
  }
  if (quality === '' || quality === 'm') c.intervals[3] = 12
  return c
}
function lineChords(s, stacks, harmony) {
  // Use annotated bass/keys when available. In their absence, use part
  // boundaries and scale changes only where the chord chart agrees.

  const runs = []
  for (const stack of stacks) {
    const t = stack[0][0]
    const part = s.parts?.findLast((p) => p.start <= t + 0.001) || s
    const map = part.changes?.findLast((c) => c.at <= t + 0.001) || part
    const chart = part.chord.split('→').map((str) => str.trim())
    const cue = harmony?.findLast((c) => c.at <= t + (stack === stacks[0] ? 0.13 : 0.035))
    let symbol = cue?.name || chart.find((c) => chordRoot(c) === map.root) || chart[0]
    if (!cue && stack.length >= 3 && chart.length > 1) {
      const bass = pc(Math.min(...stack.map((n) => n[2])))
      const grip = chart.find((c) => chordRoot(c) === bass)
      if (grip) symbol = grip
    }
    if (symbol !== runs.at(-1)?.symbol) runs.push({ symbol, line: [] })
    runs.at(-1).line.push(stack)
  }
  return runs
}
function transposeMap({ root, intervals, scale }, shift) {
  return {
    root: pc(root + shift),
    intervals,
    scale: shift ? flat[pc(root + shift)] + scale.replace(/^[A-G][♯♭#b]?/, '') : scale,
  }
}
// Voice-leading prompts refer to the backing. The first melody note may
// deliberately be an extension or a passing note instead.
function guideTone(from, to) {
  const tones = (c) =>
    [c.intervals[1], c.intervals[3], 0, c.tension, c.extra, c.intervals[2]].filter((x) => x != null)
  for (const gap of [1, 0]) {
    for (const a of tones(from).slice(0, 2))
      for (const b of tones(to)) {
        const motion = pc(to.root + b - from.root - a + 6) - 6
        if (Math.abs(motion) === gap) {
          const direction = motion === 0 ? ' stays as ' : motion === 1 ? ' rises to ' : ' falls to '
          return (
            intervalAt(from, from.root + a) +
            ' of ' +
            from.name +
            direction +
            intervalAt(to, to.root + b) +
            ' of ' +
            to.name
          )
        }
      }
  }
  return from.name + ' → ' + to.name
}
function playChanges(s, source, shift, choices, targets, style) {
  const book = studies.find((b) => b.segments.some((p) => p.notes[0] === s.notes[0]))
  const runs = lineChords(s, groups(s.notes), book?.harmony)
  const written = s.rhythm
  const beat = 60 / (book?.pulse?.bpm || (source.length > 28 ? 98 : 106)),
    bar = beat * 4,
    swing = bandStyles[style].swing
  const notes = [],
    starts = [],
    chords = [],
    changes = [],
    vamp = [],
    labels = []
  // Keep quick ii–V pairs together in one bar. When we have a measured
  // pulse, count the beats between attacks across each chord boundary.
  const beats = runs.map(({ line }, i) => {
    if (!book?.pulse) return line.length <= 4 ? 2 : 4 * Math.ceil(line.length / 16)
    const until = runs[i + 1]?.line[0][0][0] ?? s.end
    return ((until - line[0][0][0]) * book.pulse.bpm) / 60
  })
  const spans = runs.map(({ line }, i) => {
    if (written?.[i]) return 2 * Math.ceil((written[i].at(-1) + 0.01) / 2)
    return 2 * Math.max(1, Math.round(beats[i] / 2), Math.ceil(line.length / 12))
  })
  if (spans.reduce((a, b) => a + b, 0) % 4) {
    // Put the spare two beats where the original line needs the most room.
    const need = spans.map((span, i) => beats[i] - span + (runs[i].line.length / span) * 0.08)
    spans[need.indexOf(Math.max(...need))] += 2
  }
  let index = 0,
    cursor = 0
  const lengths = []
  for (const [k, { symbol, line }] of runs.entries()) {
    const pattern = written?.[k]
    const length = spans[k]
    const chord = chordForLine(symbol, shift)
    const start = cursor * beat,
      end = (cursor + length) * beat
    starts.push(start)
    chords.push(chord)
    labels.push(length + ' beats')
    for (let j = 0; j < length; j += 4) {
      vamp.push(chord)
      lengths.push(Math.min(4, length - j))
    }
    cursor += length
    // On the original groove preserve the performed pickups, mutes and rests.
    const originalFeel = book?.demo && book.style === style && pattern?.length === line.length
    const times = originalFeel
      ? line.map((stack) => stack[0][0] - s.start)
      : phraseTiming(line, start, end, beat, swing, targets, pattern)
    let lastMap
    for (const [i, stack] of line.entries()) {
      const at = times[i]
      const shape = s.changes?.findLast((c) => c.at <= stack[0][0] + 0.001) || s
      // Keep deliberate upper structures, but replace a stale box after
      // the harmony has moved on to another root in the chart.
      const otherRoot = pc(shape.root + shift) !== chord.root
      const stale = otherRoot && (runs.some((r) => chordRoot(r.symbol) === shape.root) || !s.changes)
      const map = stale ? chord.map : shape
      if (map !== lastMap) {
        changes.push({ ...transposeMap(map, stale ? 0 : shift), at: i ? at : start })
        lastMap = map
      }
      for (const n of stack) {
        const played = source[index++]
        notes.push([
          at,
          originalFeel ? n[1] : practiceDuration(n, line, i, times, end),
          ...played.slice(2),
        ])
      }
    }
  }
  notes.beat = beat
  const tip =
    runs.length > 1
      ? 'In the backing, ' +
        guideTone(chords[0], chords[1]) +
        '. Sing that move with the bass, then play the whole line and listen for where the melody crosses it.'
      : s.tip
  return {
    through: true,
    name: choices[0][0],
    choices,
    roman: labels.join(' · '),
    tip,
    starts,
    bar,
    notes,
    chords,
    changes,
    shift,
    style,
    backing: groove(vamp, bar, swing, style, lengths),
    duration: cursor * beat,
  }
}
function arrange(s, which, transpose, requestedStyle) {
  const { anchor, choices } = experiments(s),
    [name, changes, roman, tip] = choices[which]
  const style =
    requestedStyle ||
    s.style ||
    (name === 'Blues vamp'
      ? 'shuffle'
      : s.tags.includes('R&B') || name === 'Dorian vamp'
        ? 'soul'
        : s.tags.includes('funk')
          ? 'fusion'
          : 'swing')
  const played = s.notes
  let source, shift
  for (const delta of [transpose, transpose - 12, transpose + 12].sort(
    (a, b) => Math.abs(a) - Math.abs(b),
  )) {
    // A ringing open-string grip may need a different position after transposition.
    source =
      delta === 0
        ? played
        : fingering(played, 6, delta) || fingering(played, 12, delta) || fingering(played, 0, delta)
    if (source) {
      shift = delta
      break
    }
  }
  if (!source) return
  const stacks = groups(source),
    chain = name === 'Bebop chain',
    sub = name === 'Tritone substitution'
  const targets = rhythmicTargets(s)
  if (!changes) return playChanges(s, source, shift, choices, targets, style)
  const chords = changes.map(([n, q], i) => {
    const r = pc(anchor + shift + n)
    return practiceChord(
      r,
      q,
      sub && i === 1,
      [1, 6, 8].includes(r) && q !== 'ø7' && !(r === 8 && q === 'maj7') && !(sub && i === 1),
    )
  })
  const cadence = [
    'Major ii–V–I',
    'Minor ii–V–i',
    'Secondary dominant',
    'Tritone substitution',
  ].includes(name)
  const body = stacks,
    setupBars = 1
  const len = body.at(-1)[0][0] - body[0][0][0] + body.at(-1)[0][1]
  const leadBars = chain
    ? 1
    : Math.max(1, Math.ceil(body.length / 16), Math.round(Math.min(len / 2.75, body.length / 8)))
  const density = body.length / leadBars
  const bpm = chain ? 118 : density > 13 ? 94 : density > 9 ? 102 : 108
  const beat = 60 / bpm,
    bar = beat * 4,
    swing = chain && style === 'swing' ? 0.137 : bandStyles[style].swing
  const starts = [0, setupBars * bar, (setupBars + leadBars) * bar, (setupBars + leadBars + 1) * bar]
  const vamp = [
    ...Array(setupBars).fill(chords[0]),
    ...Array(leadBars).fill(chords[1]),
    ...chords.slice(2),
  ]
  const backing = groove(vamp, bar, swing, style)
  if (chain) return bebopChain(s, shift, chords, bar, backing, choices, roman, tip, style, swing)
  const notes = [],
    mappedTimes = new Map()
  const closest = (pitch, c, allowed) =>
    Array.from({ length: 49 }, (_, i) => i + 40)
      .filter((m) => allowed.includes(pc(m - c.root)))
      .sort((a, b) => Math.abs(a - pitch) - Math.abs(b - pitch))[0]
  const write = (line, idx, begin, end) => {
    if (!line.length) return
    const times = phraseTiming(line, begin, end, beat, swing, targets)
    const c = chords[idx]
    line.forEach((stack, i) => {
      const at = times[i],
        span = (times[i + 1] ?? end) - at
      mappedTimes.set(stack[0][0], at)
      for (const n of stack) {
        const duration = practiceDuration(n, line, i, times, end)
        let pitch = n[2]
        // Keep intentional chromatic surrounds and passing notes. In the
        // reharmonization, move exposed clashes and sustained chord grips.
        if (idx === 1 && !n[5] && (sub || cadence || name === 'Dorian vamp')) {
          const neighbors = [line[i - 1]?.[0][2], line[i + 1]?.[0][2]]
          const approach = neighbors.some((v) => Math.abs(v - pitch) === 1) && span < beat * 0.57
          const original = pc((s.anchor || s).root + shift) === c.root
          if (
            !original &&
            (!approach || stack.length > 1) &&
            !c.map.intervals.includes(pc(pitch - c.root))
          ) {
            const allowed = c.map.intervals.filter((d) => !neighbors.includes(closest(pitch, c, [d])))
            pitch = closest(pitch, c, allowed.length ? allowed : c.map.intervals)
          }
        }
        const fret = n[4] + pitch - n[2]
        if (fret < 0 || fret > 24 || stack.some((x) => x !== n && x[2] === pitch)) pitch = n[2]
        notes.push([at, duration, pitch, n[3], n[4] + pitch - n[2], ...n.slice(5)])
      }
    })
  }
  const entrance = body.length < 7 ? starts[1] + beat * (body.length < 4 ? 2.5 : 1.5) : starts[1]
  const blues = name === 'Blues vamp'
  write(body, 1, entrance, starts[2] - (blues ? 0.5 * beat : 0))
  // The thirds and sevenths move by opposite roles on the IV chord.
  // Keep the lick and use the final upbeat to set up a one-fret resolution.
  const lastNote = notes.at(-1)
  const lastDegree = pc(lastNote[2] - chords[1].root)
  const blueThird = blues && [3, 4].includes(lastDegree)
  const pickupTone = blueThird ? 4 : 10
  if (blues) {
    const pickupPitch = closest(clamp(lastNote[2], 44, 85), chords[1], [pickupTone])
    const at = starts[2] - (0.5 - swing) * beat
    if (!lastNote[5]) lastNote[1] = at - lastNote[0]
    add(at, starts[2] - at, pickupPitch)
  }
  const mainEnd = notes.length
  const chord = chords[2]
  const previous = notes.at(-1)
  const allowedGoal = chord.intervals.slice(0, 3)
  const target = blues ? previous[2] - 1 : closest(previous[2], chord, allowedGoal)
  function add(at, d, pitch) {
    const n = fingering([[at, d, pitch]], clamp(notes.at(-1)[4] - 2, 0, 19))[0]
    notes.push(n)
    return n
  }
  add(starts[2], beat * 1.55, target)
  const goal = notes[mainEnd]
  const answerStart = notes.length
  // Answer the cadence with the direction of the original line and a
  // two-sided approach to the following third. Leave a breath before looping.
  const direction = Math.sign((body[1]?.[0][2] ?? 0) - body[0][0][2]) || 1
  const near = notes.at(-1)[2]
  const third = closest(clamp(near, 47, 81), chords[3], [chords[3].intervals[1]])
  if (blues) {
    add(starts[2] + beat * (1.5 + swing), beat * (0.5 - swing), closest(near, chord, [7]))
    add(starts[2] + beat * 2, beat * 1.5, closest(near, chord, [0]))
    add(starts[3] - beat * (0.5 - swing), beat * (0.5 - swing), third + 1)
  } else {
    add(starts[2] + beat * 2.024, beat * 0.57, closest(near + direction * 3, chord, chord.intervals))
    add(starts[2] + beat * (2.51 + swing), beat * 0.387, third + 1)
    add(starts[2] + beat * (3.48 + swing), beat * (0.52 - swing), third - 1)
  }
  add(starts[3], beat * 1.56, third)
  add(
    starts[3] + beat * (1.5 + swing),
    beat * (0.5 - swing),
    closest(third + 3, chords[3], [chords[3].intervals[2]]),
  )
  add(starts[3] + beat * 2.01, beat * 1.46, closest(third, chords[3], [0]))
  notes.beat = beat
  const borrowed = notes.slice(0, mainEnd)
  const colors = borrowed.slice(0, 4).map((n) => intervalAt(chords[1], n[2]))
  const degree = intervalAt(chord, goal[2])
  const adaptMap = sub || cadence
  const cues = adaptMap
    ? []
    : (s.changes || []).flatMap((c) => {
        const firstAttack = body.find((g) => g[0][0] >= c.at - 0.001)
        return firstAttack
          ? [{ ...transposeMap(c, shift), at: mappedTimes.get(firstAttack[0][0]) }]
          : []
      })
  const guide = blues
    ? (blueThird
        ? (lastDegree === 3 ? 'Lift the blue 3rd to the major 3rd' : 'Repeat the major 3rd') +
          ' of I7 on the “and” of 4. Drop one fret to ♭7 of IV7.'
        : 'Play ♭7 of I7 on the “and” of 4. Drop one fret to 3 of IV7 as the bass moves.') +
      ' On the way back, move ♭7 of IV7 down to 3 of I7.'
    : tip
  return {
    name,
    starts,
    style,
    blues,
    leadBars,
    choices,
    roman,
    tip: guide,
    bar,
    chords,
    backing,
    notes,
    shift,
    goal,
    degree,
    colors,
    answerStart,
    mainEnd,
    entrance,
    ...(adaptMap ? chords[1].map : transposeMap(s, shift)),
    changes: cues,
    duration: starts[3] + bar,
  }
}

// The transport and note previews share one output. A seek fades the old voices together.
let ctx,
  master,
  leadBus,
  bus,
  scheduled = -1
function unlock() {
  if (!ctx) {
    ctx = new AudioContext()
    master = ctx.createGain()
    master.connect(ctx.destination)
    master.gain.value = muted ? 0 : volume
    flush()
  }
  if (ctx.state === 'suspended') ctx.resume()
}
function flush() {
  scheduled = -1
  if (!ctx) return
  if (bus) {
    const old = bus
    old.gain.setTargetAtTime(0, ctx.currentTime, 0.006)
    setTimeout(() => old.disconnect(), 70)
  }
  bus = ctx.createGain()
  leadBus = song.demo ? demoAmp(ctx, bus, lab?.style || song.style) : bus
  if (splitMix()) {
    const right = ctx.createStereoPanner()
    right.pan.value = 1
    bus.connect(right).connect(master)
  } else bus.connect(master)
}
const guitarSamples = new Map()

// Read the bank synchronously, including from file://. Only the closest
// recording is decoded, once, even when a note is moved to another position.
function electricString(source, midi, start, duration, curve, fraction) {
  const [root, loop, data] = electricBank.samples.reduce((best, item) =>
    Math.abs(item[0] - midi) < Math.abs(best[0] - midi) ? item : best,
  )
  if (!guitarSamples.has(root)) {
    const bytes = atob(data)
    const buffer = ctx.createBuffer(1, bytes.length / 2, electricBank.rate)
    const out = buffer.getChannelData(0)
    for (let i = 0; i < out.length; i++) {
      const word = bytes.charCodeAt(2 * i) | (bytes.charCodeAt(2 * i + 1) << 8)
      out[i] = (word >= 32768 ? word - 65536 : word) / 32768
    }
    guitarSamples.set(root, buffer)
  }
  source.buffer = guitarSamples.get(root)
  source.loop = true
  source.loopStart = loop / electricBank.rate
  source.loopEnd = source.buffer.duration
  source.playbackRate.value = 2 ** ((midi - root) / 12)
  // One voice from attack to release. Linear interpolation in cents follows
  // the same semitone path as the animated string, including a mid-bend seek.
  source.detune.setValueAtTime(100 * bendAt(curve, fraction), start)
  for (const [u, semitones] of curve || []) {
    if (u > fraction)
      source.detune.linearRampToValueAtTime(100 * semitones, start + (u - fraction) * duration)
  }
}

function bendAt(curve, fraction) {
  if (!curve) return 0
  for (let i = 1; i < curve.length; i++) {
    const [end, b] = curve[i]
    if (fraction <= end) {
      const [start, a] = curve[i - 1]
      return a + ((b - a) * Math.max(0, fraction - start)) / (end - start)
    }
  }
  return curve.at(-1)[1]
}
// Infer the left hand from the last event on this string, even inside a grip.
// Touch is decided at the written tempo. Slowing the transport keeps a mute short.
function leadTouch(notes, i, rate) {
  const [at, d, pitch, string, , curve, technique] = notes[i]
  let prev,
    voices = 1
  for (let k = i - 1; k >= 0; k--) {
    if (notes[k][0] === at) voices++
    if (notes[k][3] === string) {
      prev = notes[k]
      break
    }
  }
  let j = i + 1
  while (j < notes.length && notes[j][0] < at + d - 0.002) {
    if (notes[j][0] === at) voices++
    j++
  }
  const next = notes[j]
  const gap = next ? Math.max(0, next[0] - at - d) : 0.5
  const repeated = gap < 0.09 && next?.[2] === pitch && next?.[3] === string
  const contiguous = prev && Math.abs(at - prev[0] - prev[1]) < 0.036
  const tied = contiguous && curve && prev[5] && pitch === prev[2]
  const linked =
    contiguous &&
    (tied || technique === 'slide' || (pitch !== prev[2] && Math.abs(pitch - prev[2]) <= 5))
  const beat = notes.beat
  const muted = d < 0.19 && (gap > (beat ? 0.092 : 0.065) || repeated)
  // Light downbeats, lean on the offbeat, ease out of a connected run.
  const phase = beat ? at / beat : 0
  const emphasis = beat
    ? 0.96 -
      0.087 * Math.cos(phase * 2 * Math.PI) +
      0.06 * Math.sin((phase * Math.PI) / 2) +
      (d > beat * 0.72 ? 0.085 : 0)
    : 1
  const accent = 1 + 0.043 * Math.sin(1.8 * i + string) + 0.019 * Math.sin(9 * i)
  const power =
    ((tied ? 0.86 : linked ? (pitch > prev[2] ? 0.9 : 0.84) : 1) * accent * emphasis) /
    Math.sqrt(voices)
  const carry = muted ? 0 : Math.min(gap / rate, 0.1) * clamp(1 - gap / 0.16, 0, 1)
  const open = clamp(0.052 + d * 0.105, 0.061, 0.165)
  const release = muted
    ? 0.012
    : repeated
      ? 0.016
      : gap > 0.14
        ? open
        : Math.min((d / rate) * 0.32, next?.[3] === string ? 0.024 : 0.052)
  const connect = beat && !muted && !repeated && gap < 0.08
  return {
    linked,
    tied,
    muted,
    power,
    carry,
    release: connect ? Math.max(release, next?.[3] === string ? 0.035 : 0.064) : release,
    string,
    written: d,
    pick: i % 3,
  }
}
const driveCurve = Float32Array.from({ length: 1025 }, (_, i) => Math.tanh((i / 512 - 1) * 1.54) * 0.83)
function pluck(m, d, when = 0, back = false, curve, fraction = 0, touch = {}) {
  if (!ctx || !d || fraction >= 1) return
  const start = ctx.currentTime + Math.max(0, when),
    source = ctx.createBufferSource(),
    env = ctx.createGain()
  electricString(source, m, start, d, curve, fraction)
  const length = d * (1 - fraction),
    held = touch.written ?? d
  const soft = touch.linked || fraction > 0.01
  const attack = Math.min(length * 0.38, soft ? 0.009 : touch.muted ? 0.0025 : 0.004)
  const v = (touch.power ?? 1) * (soft ? 0.296 : 0.337)
  const release = touch.release ?? 0.095
  const off = start + Math.max(attack + 0.002, length + (touch.carry || 0))
  const decay = clamp(0.065 + held * 0.3, 0.079, 0.51)
  const level = touch.muted ? 0.28 : held > 0.65 ? 0.66 : 0.75
  env.gain.setValueAtTime(0, start)
  env.gain.linearRampToValueAtTime(v, start + attack)
  env.gain.setTargetAtTime(v * level, start + attack + 0.001, touch.muted ? 0.042 : decay)
  env.gain.setTargetAtTime(0, off, release)
  // Pick position, string mass and the hand lifting off the fret all affect
  // the spectrum. Roll off upper partials before the end of the amplitude tail.
  const filter = ctx.createBiquadFilter(),
    drive = ctx.createWaveShaper()
  drive.curve = driveCurve
  filter.type = 'lowpass'
  filter.Q.value = 0.52
  const bright = (touch.muted ? 1820 : soft ? 3200 : 4950) - (touch.string ?? 2) * 105
  filter.frequency.setValueAtTime(bright, start)
  filter.frequency.setTargetAtTime(Math.max(1120, bright * 0.63), start + 0.001, decay * 0.59)
  filter.frequency.setTargetAtTime(touch.muted ? 440 : 940, off, release * 0.62)
  source.connect(drive).connect(filter).connect(env).connect(leadBus)
  // A little finger vibrato arrives late, only on held, unbent notes.
  if (!curve && held > 0.52 && length > 0.28 && touch.string) {
    const speed = 5.04 + 0.09 * touch.string
    for (let k = 0.26; k < length; k += 0.018) {
      const amount = Math.min(1, (k - 0.26) * 3.4) * 6
      source.detune.linearRampToValueAtTime(amount * Math.sin(k * speed * 2 * Math.PI), start + k)
    }
  }
  const offset =
    fraction > 0.01 ? 0.29 : touch.tied ? 0.42 : soft ? 0.099 : ([0, 0.003, 0.007][touch.pick] ?? 0)
  source.start(start, offset)
  source.stop(off + release * 7)
}
function schedule(t, ns, rate, backing) {
  if (!ctx) return
  const until = Math.min(repeat?.b ?? Infinity, t + 0.105 * rate)
  const play = (list, back) => {
    for (let i = 0; i < list.length; i++) {
      const [at, d, m, , , curve] = list[i]
      if (at >= until || (scheduled < 0 ? at + d <= t : at < scheduled)) continue
      if (back) {
        rhythmHit(list[i], t, rate)
        continue
      }
      const touch = leadTouch(list, i, rate)
      pluck(m, d / rate, (at - t) / rate, back, curve, Math.max(0, (t - at) / d), touch)
    }
  }
  play(ns, false)
  play(backing, true)
  scheduled = until
}

// Compose a connected exercise from the opening contour. The source tab remains intact.
// Every downbeat is the new third. Each bar ends two semitones above and one below it.
function bebopChain(s, shift, chords, bar, backing, choices, roman, tip, style, swing) {
  const seed = groups(s.notes)
    .slice(0, 4)
    .map((stack) => Math.max(...stack.map((n) => n[2])))
  const nearest = (pcs, m, lo = 44, hi = 83) =>
    Array.from({ length: hi - lo + 1 }, (_, i) => lo + i)
      .filter((n) => pcs.includes(pc(n)))
      .sort((a, b) => Math.abs(a - m) - Math.abs(b - m))[0]
  let prev = clamp(seed[0] + shift, 52, 77)
  const targets = chords.map((c) => {
    const pitch = nearest([pc(c.root + c.intervals[1])], prev, 51, 77)
    prev = pitch
    return pitch
  })
  const notes = []
  for (const [i, c] of chords.entries()) {
    const tones = c.intervals.map((n) => pc(c.root + n))
    const next = targets[(i + 1) % 4],
      start = targets[i]
    const line = [start]
    for (let j = 1; j <= 3; j++) {
      const dif = seed[j] - seed[j - 1]
      const move = Number.isFinite(dif) && dif !== 0 ? clamp(dif, -6, 6) : [0, 3, 4, -3][j]
      const aim = line.at(-1) + move
      const scale = (
        c.name.endsWith('m7')
          ? [0, 2, 3, 5, 7, 9, 10]
          : c.name.endsWith('maj7')
            ? [0, 2, 4, 5, 7, 9, 11]
            : [0, 2, 4, 5, 7, 9, 10]
      ).map((n) => pc(n + c.root))
      const allow = scale.filter((n) => n !== pc(line.at(-1)))
      line.push(nearest(allow, aim))
    }
    const last = line.at(-1)
    line.push(
      nearest(
        tones.filter((n) => n !== pc(last)),
        last + (next > last ? 3 : -3),
      ),
    )
    line.push(
      nearest(
        tones.filter((n) => n !== pc(line.at(-1)) && n !== pc(next + 2)),
        next,
      ),
    )
    line.push(next + 2, next - 1)
    // Vary the pickup and relax into the enclosure. Each target still
    // coincides with the next downbeat, including the wrap to bar one.
    const beat = bar / 4
    const rhythm = [
      [0, 0.626, 1.02, 1.653, 2.012, 2.61, 3.018, 3.62],
      [0, 0.66, 1.04, 1.633, 2.03, 2.65, 3.01, 3.608],
      [0, 0.65, 1.017, 1.64, 2.01, 2.593, 2.99, 3.635],
      [0, 0.638, 1.028, 1.6, 1.982, 2.628, 2.987, 3.6],
    ][i].map((at, j) => (j % 2 ? at + swing - 0.137 : at))
    for (const [j, n] of line.entries()) {
      const span = (rhythm[j + 1] ?? 4) - rhythm[j]
      const gate = j === 4 && i === 1 ? 0.75 : j === 0 ? 0.93 : j === 5 ? 0.89 : 0.992
      notes.push([bar * i + beat * rhythm[j], beat * span * gate, n])
    }
  }
  const mapped = fingering(notes, clamp(Math.round((targets[0] - 50) / 2), 2, 15))
  mapped.beat = bar / 4
  return {
    name: 'Bebop chain',
    chain: true,
    style,
    starts: chords.map((_, i) => bar * i),
    leadBars: 1,
    changes: [],
    choices,
    roman,
    tip,
    bar,
    chords,
    backing,
    notes: mapped,
    shift,
    targets,
    duration: bar * 4,
  }
}
