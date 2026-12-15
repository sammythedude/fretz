// Plans refer to contiguous phrase indices within each study.
const sequencePlans = Object.fromEntries(
  studies.filter((b) => b.sequences?.length).map((b) => [b.id, b.sequences]),
)
function sequenceEdition(source) {
  const plan = sequencePlans[source.id] || []
  const segments = []
  for (let i = 0; i < source.segments.length; i++) {
    const entry = plan.find((e) => e[0] === i)
    const first = source.segments[i]
    if (!entry) {
      segments.push({ ...first, first: i, last: i })
      continue
    }
    const [, last, title, chord, tip, focus = i] = entry
    const parts = source.segments.slice(i, last + 1)
    // Each demo phrase covers one bar and one chord run. Reuse the same
    // attack pattern when practicing that bar on its own.
    if (source.demo)
      parts.forEach((part, j) => {
        part.rhythm = [entry[6][j]]
      })
    const anchor = source.segments[focus]
    const changes = parts.flatMap((part) => [
      { at: part.start, root: part.root, scale: part.scale, intervals: part.intervals },
      ...(part.changes || []),
    ])
    const tags = [...new Set(['sequence', ...parts.flatMap((p) => p.tags)])]
    const notes = parts.flatMap((p) => p.notes)
    const motifs = parts.flatMap((p) =>
      p.motif ? [{ ...p.motif, index: notes.indexOf(p.notes[p.motif.index]) }] : [],
    )
    segments.push({
      rhythm: entry[6],
      style: first.style,
      first: i,
      last,
      parts,
      anchor,
      title,
      chord,
      tip,
      tags,
      changes,
      notes,
      motifs,
      root: anchor.root,
      scale: anchor.scale,
      intervals: anchor.intervals,
      start: first.start,
      end: parts.at(-1).end,
      group: parts.every((p) => p.group === first.group) ? first.group : undefined,
      confidence: first.confidence,
    })
    i = last
  }
  return { ...source, source, segments }
}
const sequenceBooks = studies.map(sequenceEdition)
