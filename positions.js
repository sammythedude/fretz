// Plan from the score, so seeking into a phrase gives the same position as
// playing into it. Each simultaneous attack counts as a single hand position.
function handPositions(attacks) {
  // Compare the cost of reaching outside a six-fret span with the cost of
  // shifting the hand. Short excursions cost little. Held notes and repeated
  // attacks in the new position justify a move, even at the end of a phrase.
  if (!attacks.length) return []
  const start = attacks[0][0][0]
  const end = Math.max(...attacks.at(-1).map(([t, d]) => t + d))
  const windows = Array.from({ length: 20 }, (_, i) => i)
  let paths = windows.map((left) => ({ left, cost: 0 }))
  for (const stack of attacks) {
    // A very short pickup or tail only pays for a single move in this
    // phrase. Discourage treating it as a position of its own.
    const at = stack[0][0]
    const edgeTime = Math.min(at - start, end - at)
    const moveCost = 2.4 + 1.5 * clamp((0.5 - edgeTime) / 0.2, 0, 1)
    const best = paths.reduce((a, b) => (a.cost <= b.cost ? a : b))
    paths = windows.map((left) => {
      const stay = paths[left]
      const shift = stay.cost > best.cost + moveCost
      const prev = shift ? best : stay
      let cost = prev.cost + (shift ? moveCost : 0)
      for (const [, d, , , f] of stack) {
        const distance = Math.max(0, left - f, f - left - 5)
        if (distance)
          cost += (0.48 + Math.min(1.4, distance * 0.3) + Math.min(2, d * 2.5)) / stack.length
      }
      return { left, cost, prev, stack }
    })
  }
  const runs = []
  for (let node = paths.reduce((a, b) => (a.cost <= b.cost ? a : b)); node.stack; node = node.prev) {
    if (node.left !== runs.at(-1)?.left) runs.push({ left: node.left, attacks: [] })
    runs.at(-1).attacks.push(node.stack)
  }
  return runs.reverse().map((run) => {
    const notes = run.attacks.reverse().flat()
    const inside = notes.filter((n) => n[4] >= run.left && n[4] <= run.left + 5)
    const core = inside.length ? inside : notes
    const frets = core.map((n) => n[4]),
      lo = Math.min(...frets),
      hi = Math.max(...frets)
    const size = Math.max(5, hi - lo + 1)
    const home = position === '' ? Math.round((lo + hi - size + 1) / 2) : +position
    const left = clamp(home, Math.max(0, hi - size + 1), Math.min(25 - size, lo))
    return { at: notes[0][0], notes, core, left, right: left + size - 1 }
  })
}

function splitBoxes(attacks, cuts) {
  // A long slide changes position continuously. Exclude the destination
  // from the previous box so it won't pull the view away before the slide.
  cuts = cuts.concat(attacks.filter(stack => stack.some(n => n[6] === 'slide' && n[5][0][1] >= 6)).map(stack => stack[0][0]))
  const parts = []
  for (const stack of attacks) {
    const part = cuts.filter((t) => stack[0][0] >= t - 0.001).length
    if (parts.at(-1)?.part !== part) parts.push({ part, attacks: [] })
    parts.at(-1).attacks.push(stack)
  }
  return parts.flatMap((p) => handPositions(p.attacks))
}

function boxLayout(map, box, full = false) {
  let left = box?.left ?? (position === '' ? 5 : +position),
    right = box?.right ?? left + 4
  const [family, color] = shapeKind(map)
  if (full)
    return {
      left: 0,
      right: 24,
      family,
      color,
      reference: [],
      label: '',
      anchorText: '',
      anchorColor: color,
    }
  const gripBox = box?.core ? { ...box, notes: box.core } : box
  let match = findAnchor(map, gripBox, left, right)
  const nearby = nearbyGrip(map, gripBox, left, right)
  if (nearby?.extension && match && 'CAGE'.includes(match.id) && match.id !== 'C') match = null
  if (match) {
    left = Math.min(left, match.lo)
    right = Math.max(right, match.hi)
  }
  const reference = match?.positions || nearby?.grip || []
  const shapeLabel = match && 'CAGE'.includes(match.id) ? match.id : nearby?.name
  const form = match?.id === 'dorian' ? 'E' : shapeLabel
  const shape = form === 'A' ? 'A transition' : form ? form + ' shape' : ''
  const quality = map.scale.replace(/^[A-G][#b♭♯]?\s+/, '')
  const sound = /Phrygian dominant/i.test(map.scale)
    ? noteName(map.root, map) + '7'
    : match?.id === 'pent' && family === 'Pentatonic' && match.caption.includes('box')
      ? match.caption.split(' · ')[1]
      : family === 'Scale'
        ? quality.charAt(0).toUpperCase() + quality.slice(1) + ' box'
        : family
  const label = [sound, shape].filter(Boolean).join(' · ')
  if (match?.link) {
    left = match.lo
    right = match.hi
  }
  if (form === 'E' && map.intervals.includes(4) && (!match || match.id === 'E')) {
    left = clamp(match?.base ?? nearby.fret - 1, 0, 21)
    right = left + 3
  }
  const anchorText = match?.caption || (nearby ? shape + ' · shared tones' : '')

  return {
    left,
    right,
    family,
    color,
    reference,
    anchorText,
    label,
    form,
    anchorColor: match?.color || '#71dec9',
    pent: match?.id === 'pent' && family === 'Pentatonic',
  }
}

// Keep a familiar pentatonic underlay if all five tones still belong to
// the incoming scale. The new root, interval names and added tones change
// immediately. A neighbouring fret can be reached without changing grips.
function connectBoxes(prev, current) {
  const a = prev.layout,
    b = current.layout
  const reach = current.notes.filter((n) => n[4] < a.left || n[4] > a.right)
  if (
    reach.length > 2 ||
    reach.length * 2 > current.notes.length ||
    reach.some((n) => n[4] < a.left - 1 || n[4] > a.right + 1)
  )
    return
  const shared = prev.map.intervals.every((i) =>
    current.map.intervals.includes(pc(prev.map.root + i - current.map.root)),
  )
  if (a.pent && shared && current.map.intervals.length > 5 && a.right - a.left <= 5) {
    current.layout = {
      ...b,
      left: a.left,
      right: a.right,
      reference: a.reference,
      anchorColor: a.anchorColor,
      anchorText: a.anchorText,
      label: a.label,
      form: a.form,
    }
  } else if (
    a.left <= b.right &&
    b.left <= a.right &&
    a.right - a.left === 4 &&
    !b.pent &&
    b.reference.filter(([, f]) => f >= a.left && f <= a.right).length >= b.reference.length * 0.65 &&
    b.form !== 'A' &&
    !(b.form === 'E' && current.map.intervals.includes(4))
  ) {
    b.left = a.left
    b.right = a.right
  }
}

function shapeKind(map) {
  const s = map.scale
  if (/chromatic approach/i.test(s)) return ['Chromatic approach', '#f4a9d5']
  if (/diminished|°|whole.half/i.test(s)) return ['Diminished', '#ff9280']
  if (/triad/i.test(s)) return ['Triad', '#67e1c7']
  if (/arpeggio|dominant 7/i.test(s)) return ['Arpeggio', '#ffbf6d']
  if (/pentatonic/i.test(s)) return ['Pentatonic', '#71ccff']
  if (/blues/i.test(s)) return ['Blues', '#c2a3ff']
  if (/cell/i.test(s)) return ['Minor cell', '#f4a9d5']
  return ['Scale', '#96adff']
}
