// Reference fingerings are written low E to high e in a familiar example key.
// Translating the whole fingering preserves the physical landmark on each string.
const landmarks = [
  {
    id: 'C',
    name: 'C shape',
    label: 'C major / A minor',
    hint: 'Find C on the A string. The C and Am grips share E and C. F is the IV chord of C.',
    root: 0,
    start: 0,
    color: '#68daca',
    scale: [0, 2, 4, 5, 7, 9, 11],
    options: [
      ['C grip', 'x 3 2 0 1 0'],
      ['C + Am', 'x 0,3 2 0,2 1 0'],
      ['Am beside C', 'x 0 2 2 1 0'],
      ['F beside C', 'x x 3 2 1 1'],
    ],
  },
  {
    id: 'A',
    name: 'A transition',
    label: 'C major',
    hint: 'Play 5–7 on A, D and G. Continue into A minor pentatonic at fret 5 or return to C on the A string at fret 3.',
    root: 0,
    start: 2,
    color: '#68daca',
    scale: [0, 2, 4, 5, 7, 9, 11],
    options: [
      ['A grip', 'x 3 5 5 5 3'],
      ['Inner triad', 'x x 5 5 5 x'],
      ['5–7 link', 'x 5,7 5,7 5,7 x x'],
    ],
  },
  {
    id: 'G',
    name: 'G shape',
    label: 'C major / A minor',
    hint: 'This is Am pentatonic box 1 from the C major side. Low E fret 5 is A, fret 8 is C.',
    root: 0,
    start: 4,
    color: '#68daca',
    scale: [0, 2, 4, 7, 9],
    options: [
      ['G grip', '8 7 5 5 5 8'],
      ['Inner triad', 'x 7 5 5 5 x'],
    ],
  },
  {
    id: 'E',
    name: 'E shape',
    label: 'C major',
    hint: 'Stay on frets 7–10. Find C on low E at 8 and the major third on G at 9.',
    root: 0,
    start: 7,
    color: '#68daca',
    scale: [0, 2, 4, 5, 7, 9, 11],
    options: [
      ['E grip', '8 10 10 9 8 8'],
      ['Upper triad', 'x x x 9 8 8'],
      ['7–10 box', '7,8,10 7,8,10 7,9,10 7,9,10 8,10 7,8,10'],
    ],
  },
  {
    id: 'maj7',
    name: 'Maj7 arpeggio',
    label: 'Gmaj7',
    hint: 'Gmaj7 uses G, B, D and F♯. G–A–B adds the ninth. The 4-per-string option is a G major scale route. Try both against the arpeggio.',
    root: 7,
    start: 1,
    color: '#ffbe72',
    scale: [0, 2, 4, 5, 7, 9, 11],
    options: [
      ['Gmaj7', '3 2,5 4,5 4 3 2,3'],
      ['G–A–B', '3,5 2,5 4,5 x x x'],
      ['4 per string', '0,2,3,5 2,3,5,7 4,5,7,9 5,7,9,11 8,10,12,13 10,12,14,15', 0],
      ['Chord grip', '3 x 4 4 3 x'],
      ['Upper strings', 'x x 5 4 3 2'],
    ],
  },
  {
    id: 'pent',
    name: 'Pentatonic',
    label: 'A minor / C major',
    hint: 'The same five pitches can sound like A minor or C major. Find A, C and E before adding D and G.',
    root: 9,
    start: 5,
    color: '#71ccff',
    scale: [0, 3, 5, 7, 10],
    options: [
      ['Box 1', '5,8 5,7 5,7 5,7 5,8 5,8'],
      ['Box 2', '8,10 7,10 7,10 7,9 8,10 8,10', 7],
      ['Box 3', '10,12 10,12 10,12 9,12 10,13 10,12', 9],
      ['Box 4', '12,15 12,15 12,14 12,14 13,15 12,15', 12],
      ['Box 5', '3,5 3,5 2,5 2,5 3,5 3,5', 2],
    ],
  },
  {
    id: 'dorian',
    name: 'E-shape Dorian',
    label: 'A Dorian',
    hint: 'Start from the E-minor-shaped Am barre. Add B and F♯ to the pentatonic. The natural sixth, F♯, is the note to hear over D7.',
    root: 9,
    start: 4,
    color: '#b8a2ff',
    scale: [0, 2, 3, 5, 7, 9, 10],
    options: [
      ['Barre + sixth', '5 7 4,7 5 5,7 5'],
      ['Full position', '5,7,8 5,7 4,5,7 4,5,7 5,7,8 5,7,8'],
      ['Am grip', '5 7 7 5 5 5'],
    ],
  },
]
const defaults = () =>
  Object.fromEntries(landmarks.map((s) => [s.id, { enabled: true, choice: s.id === 'A' ? 2 : 0 }]))
const preferenceKey = 'fretz-shapes-1'
let preferences = defaults()
try {
  Object.assign(preferences, JSON.parse(localStorage.getItem(preferenceKey) || '{}'))
} catch {}
function readShape(shape, config) {
  const [title, spec, lo = shape.start] = shape.options[config.choice]
  const dots =
    config.dots ||
    spec.split(' ').flatMap((str, i) => (str === 'x' ? [] : str.split(',').map((f) => [6 - i, +f])))
  return {
    title: config.dots ? 'My fingering' : title,
    dots: shape.id === 'E' ? dots.filter(([, f]) => f >= 7 && f <= 10) : dots,
    lo,
  }
}
function findAnchor(map, box, left, right) {
  const pitches = new Set(map.intervals.map((d) => pc(map.root + d)))
  const middle = (left + right) / 2
  let best = null
  for (const sh of landmarks) {
    const pref = preferences[sh.id]
    if (!pref.enabled) continue
    const { dots, title } = readShape(sh, pref)
    if (!dots.length) continue
    const major = map.intervals.includes(4),
      minor = map.intervals.includes(3) && !major
    // A reference describes the underlying notes. Never imply Dorian or maj7
    // from an arbitrary collection of nearby frets.
    let root = map.root
    if ('CAGE'.includes(sh.id)) {
      if (minor) root = pc(root + 3)
      if (![0, 4, 7].every((n) => pitches.has(pc(root + n)))) continue
    }
    if (sh.id === 'pent') {
      if (major) root = pc(root + 9)
      if (!sh.scale.every((n) => pitches.has(pc(root + n)))) continue
    }
    if (sh.id === 'dorian' && !/dorian/i.test(map.scale)) continue
    if (sh.id === 'maj7') {
      if (![0, 4, 7, 11].every((n) => pitches.has(pc(root + n)))) continue
      if (pref.choice === 2 && !sh.scale.every((n) => pitches.has(pc(root + n)))) continue
    }
    for (let delta = pc(root - sh.root) - 12; delta <= 24; delta += 12) {
      const positions = dots
        .map(([s, f]) => [s, f + delta])
        .filter(([, f]) => !(sh.id === 'maj7' && pref.choice === 2) || (f >= left && f <= right))
      if (!positions.length) continue
      const frets = positions.map((p) => p[1]),
        lo = Math.min(...frets),
        hi = Math.max(...frets)
      if (lo < 0 || hi > 24 || Math.max(right, hi) - Math.min(left, lo) > 6) continue
      if (!positions.every(([s, f]) => pitches.has(pc(tuning[s] + f)))) continue
      const touches = (box?.notes || []).filter((n) =>
        positions.some(([s, f]) => n[3] === s && n[4] === f),
      )
      const common = touches.length
      // The inner 5–7 pairs also occur in the G box. A linking run needs
      // both frets and more than one string before we call it a transition.
      const link = sh.id === 'A' && title === '5–7 link'
      if (
        link &&
        (common < 3 ||
          common * 3 < box.notes.length * 2 ||
          new Set(touches.map((n) => n[3])).size < 2 ||
          new Set(touches.map((n) => n[4])).size < 2)
      )
        continue
      const relevant =
        sh.id === 'dorian' ||
        (sh.id === 'maj7' && /maj(?:or)?\s*7|major 7 arpeggio/i.test(map.scale)) ||
        (sh.id === 'pent' && /pentatonic|blues/i.test(map.scale))
      const score =
        (relevant ? 5 : link ? 3 : 0) + Math.min(4, common) - Math.abs((lo + hi) / 2 - middle)
      const name = noteName(root, map)
      const caption = 'CAGE'.includes(sh.id)
        ? name + ' · ' + sh.name
        : {
            pent:
              name + 'm · ' + (title.startsWith('Box') ? 'Pentatonic ' + title.toLowerCase() : title),
            dorian: name + ' Dorian · E shape',
            maj7:
              name +
              (pref.choice === 2
                ? ' major · 4 per string'
                : pref.choice === 1
                  ? 'maj7 + 9'
                  : title === 'Gmaj7'
                    ? 'maj7 arpeggio'
                    : 'maj7 · ' + title),
          }[sh.id]
      if (!best || score > best.score)
        best = {
          caption,
          positions,
          lo,
          hi,
          score,
          base: sh.start + delta,
          link,
          color: sh.color,
          id: sh.id,
        }
    }
  }
  return best
}
function diagram(sh, config, editable = false) {
  const { dots, lo } = readShape(sh, config),
    cols = config.choice === 2 && sh.id === 'maj7' ? 16 : sh.id === 'E' ? 4 : 6,
    w = 25 + 47 * cols + 5
  let svg =
    '<svg class="shapeDiagram" style="min-width:' +
    (cols > 6 ? w : 0) +
    'px" viewBox="0 0 ' +
    w +
    ' 158" role="img" aria-label="' +
    sh.label +
    ' fretboard">'
  for (let i = 0; i < cols; i++) {
    const x = 25 + i * 47
    svg +=
      '<path class="fretLine" d="M' +
      x +
      ' 17v138"/><text x="' +
      (x + 23.5) +
      '" y="10">' +
      (lo + i) +
      '</text>'
  }
  for (let i = 0; i < 6; i++) {
    const y = 28 + i * 23
    svg +=
      '<path class="stringLine" d="M25 ' +
      y +
      'H' +
      (w - 5) +
      '"/><text x="10" y="' +
      (y + 1) +
      '">' +
      strings[i + 1] +
      '</text>'
  }
  for (let string = 1; string <= 6; string++) {
    for (let f = lo; f < lo + cols; f++) {
      const pitch = tuning[string] + f,
        degree = pc(pitch - sh.root),
        active = dots.some(([s, n]) => s === string && n === f)
      const x = 48.5 + (f - lo) * 47,
        y = 28 + (string - 1) * 23
      if (!sh.scale.includes(degree) && !active) continue
      const text = sharp[pc(pitch)]
      svg +=
        '<g transform="translate(' +
        x +
        ' ' +
        y +
        ')" data-string="' +
        string +
        '" data-fret="' +
        f +
        '" class="' +
        (active ? 'selected' : sh.scale.includes(degree) ? 'other' : 'extra') +
        '"><circle r="10"/><text y="1">' +
        text +
        '</text></g>'
    }
  }
  return svg + '</svg>'
}

// Name the area independently of the scale or arpeggio being superimposed.
// The usual D area shares this player's C label and uses the same high root.
function nearbyGrip(map, box, left, right) {
  const root = map.root
  const isMinor = map.intervals.includes(3) && !map.intervals.includes(4)
  const majorForms = {
    D: [null, null, 0, 2, 3, 2],
    C: [null, 3, 2, 0, 1, 0],
    A: [null, 0, 2, 2, 2, 0],
    G: [3, 2, 0, 0, 0, 3],
    E: [0, 2, 2, 1, 0, 0],
  }
  const minorForms = {
    D: [null, null, 0, 2, 3, 1],
    C: [null, 3, 1, 0, 1, 3],
    A: [null, 0, 2, 2, 1, 0],
    G: [3, 1, 0, 3, 3, 3],
    E: [0, 2, 2, 0, 0, 0],
  }
  const forms = isMinor ? minorForms : majorForms
  const home = { C: 0, A: 9, G: 7, E: 4, D: 2 }
  const location = box?.notes.length
    ? (box.notes.reduce((total, n) => total + n[4], 0) + 2 * box.notes[0][4]) / (box.notes.length + 2)
    : (left + right) / 2
  let chosen
  for (const name of 'CAGED') {
    const label = name === 'D' ? 'C' : name
    if (!preferences[label].enabled) continue
    for (let fret = pc(root - home[name]) - 12; fret <= 24; fret += 12) {
      const grip = forms[name]
        .flatMap((v, i) => (v === null ? [] : [[6 - i, fret + v]]))
        .filter(([s, f]) => f >= 0 && f <= 24 && map.intervals.includes(pc(tuning[s] + f - root)))
      if (grip.filter(([, f]) => f >= left && f <= right).length < 2) continue
      const mid = fret + { C: 1.25, A: 1, G: 1.7, E: 1, D: 1.8 }[name]
      const distance = Math.abs(mid - location)
      const support = (box?.notes || []).filter((n) =>
        grip.some(([s, f]) => n[3] === s && n[4] === f),
      ).length
      const cost = distance - Math.min(2, support) * 0.35
      if (!chosen || cost < chosen.cost)
        chosen = { cost, fret, name: label, grip, extension: name === 'D' }
    }
  }
  return chosen
}
function showShapes() {
  pause()
  const draft = structuredClone(preferences)
  dialog(
    'My shapes',
    '<div class="shapeIntro"><p>Pick the landmarks you know. The first four show C major in different places. The D area shares the C label.</p><p>Bright dots mark your fingering. Tap any note to hear it and add or remove it. Use Play to hear the shape from low to high.</p></div><div id="shapeCards"></div><div class="shapeFooter row"><button id="restoreShapes">Reset</button><button class="right" id="useShapes">Use my shapes</button></div>',
  )
  function draw() {
    put(
      'shapeCards',
      landmarks.map((sh) => '<section id="card-' + sh.id + '" class="shapeCard"></section>').join(''),
    )
    landmarks.forEach(render)
  }
  function render(sh) {
    const card = $('card-' + sh.id),
      config = draft[sh.id]
    card.style.setProperty('--accentTone', sh.color)
    card.innerHTML =
      '<div class="row"><h3>' +
      sh.name +
      '</h3><label class="right"><input type="checkbox" ' +
      (config.enabled ? 'checked' : '') +
      '>Use</label></div>' +
      '<div class="row"><small>' +
      sh.label +
      '</small><button class="right hearShape">' +
      icon('Play') +
      ' Play</button></div>' +
      '<div class="shapeScroll">' +
      diagram(sh, config, true) +
      '</div><div class="choices">' +
      sh.options
        .map(
          ([title], i) =>
            '<button class="' +
            (config.choice === i && !config.dots ? 'active' : '') +
            '">' +
            title +
            '</button>',
        )
        .join('') +
      '</div><p>' +
      sh.hint +
      '</p>'
    card.querySelector('input').onchange = (e) => (config.enabled = e.target.checked)
    card.querySelector('.hearShape').onclick = () => {
      unlock()
      flush()
      readShape(sh, config)
        .dots.map(([s, f]) => tuning[s] + f)
        .sort((a, b) => a - b)
        .forEach((p, i) => pluck(p, 0.3, i * 0.24))
    }
    card.querySelectorAll('.choices button').forEach(
      (el, i) =>
        (el.onclick = () => {
          config.choice = i
          delete config.dots
          config.enabled = true
          render(sh)
        }),
    )
    card.querySelectorAll('g[data-fret]').forEach(
      (el) =>
        (el.onclick = () => {
          const s = +el.dataset.string,
            f = +el.dataset.fret
          const { dots } = readShape(sh, config)
          const selected = dots.some(([a, b]) => a === s && b === f)
          const offset = card.querySelector('.shapeScroll').scrollLeft
          config.dots = selected ? dots.filter(([a, b]) => a !== s || b !== f) : dots.concat([[s, f]])
          config.enabled = !!config.dots.length
          unlock()
          flush()
          pluck(tuning[s] + f, 0.5)
          render(sh)
          card.querySelector('.shapeScroll').scrollLeft = offset
        }),
    )
  }
  draw()
  on('restoreShapes', () => {
    Object.assign(draft, defaults())
    draw()
  })
  on('useShapes', () => {
    preferences = draft
    try {
      localStorage.setItem(preferenceKey, JSON.stringify(draft))
    } catch {
      toast('Shapes changed for this session')
    }
    fullNeck = false
    document.querySelector('#focus span').textContent = 'Active box'
    refreshNotes()
    closeModal()
    paint()
  })
}
