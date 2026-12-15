# Fretz score format

From the repo root, run `python3 scripts/build.py` to create ignored directories. Keep a source copy outside the build. For a video, substitute the user's file and a unique lowercase ID in this command.

```sh
ffmpeg -i INPUT -map 0:v:0 -map 0:a:0 -map_metadata -1 -c:v libx264 -pix_fmt yuv420p -crf 19 -c:a aac -b:a 192k -movflags +faststart local/media/take-one.mp4
ffprobe -v error -show_entries format=duration -of csv=p=0 local/media/take-one.mp4
```

For audio only, use a blank image track with `ffmpeg -f lavfi -i color=c=0x152828:s=960x540:r=15 -i INPUT -map 0:v -map 1:a:0 -shortest -c:v libx264 -pix_fmt yuv420p -c:a aac local/media/take-one.mp4`. Use the final media clock for every time. Never replace a user's file without checking.

Write a single UTF-8 JSON object to `local/data/take-one.json`. See the object inside the array in [demo.js](../../../../demo.js). Omit the JavaScript assignment, array wrapper and demo flag. Use plain text, no markup. The builder supplies paths.

## Minimal two-second study

```json
{
  "id": "take-one",
  "title": "Into the third",
  "artist": "Practice take",
  "description": "One bar in standard tuning. Fingering inferred by ear.",
  "duration": 2,
  "pulse": {"at": 0, "bpm": 120},
  "harmony": [{"at": 0, "name": "G7"}],
  "segments": [{
    "start": 0, "end": 2, "title": "Enclose the third",
    "chord": "G7", "root": 7, "scale": "G Mixolydian", "intervals": [0,2,4,5,7,9,10],
    "tags": ["enclosure", "dominant"], "style": "swing",
    "tip": "Hear 4 and ♯9 close in on 3. Sustain 3 through beat four.",
    "notes": [[0.5,0.28,72,1,8],[0.805,0.18,70,1,6],[1,0.93,71,1,7]],
    "motif": {"name": "Enclose 3", "index": 0, "steps": ["4","♯9","3"], "start": 0.5, "end": 2, "targets": [2]}
  }]
}
```

## Time and pitches

- All timestamps are **absolute seconds** in the finished media except bend/slide fractions and optional practice beat offsets. Cover 0 through duration with ordered, contiguous segments. Use an empty notes array for an intro, voice-over or accompaniment. Set optional `entry` to a sequence start for an opening seek. A short confidence string on a segment marks an estimate. Start it with “Low confidence” for uncertain material.
- A note is `[onset, duration, soundingMidi, string, fret]`. Standard tuning from string 1 through 6 is 64, 59, 55, 50, 45, 40. Fret range is 0–24. Equal onsets on distinct strings create a chord. Keep sustain independent of the next attack. The renderer assumes standard tuning. For another tuning explicitly agree on a standard-tuning arrangement or adapt the tuning model first.
- Append a curve of `[fraction, semitonesFromFrettedPitch]` pairs for bends. For example `[2,0.8,62,3,7,[[0,0],[0.35,2],[0.7,2],[1,0]]]` bends up a whole step and returns. A held bend can end high. For a slide use destination pitch and fret, a curve from the starting offset to zero and a seventh field of `"slide"`.
- Use `root` as pitch class (C = 0), and `intervals` as sorted semitone offsets from the map root. Name the root in the scale label. The sounding chord and the shape can have different roots. Put chronological chord cues in `harmony` starting at 0. For changing maps within a phrase add `changes` with objects containing `at, root, scale, intervals`. Use actual chord symbols with Unicode accidentals. Separate changes with →. The pulse marks a reference downbeat in 4/4 and approximate BPM.
- A motif's zero-based index refers to a note in this phrase. Give one degree per note, plus a loop window including the release. Target indices count from that index. Use a contiguous shared `group` name across phrases for a long line.
- Optional top-level `sequences` is an array of non-overlapping rows. Each row is `[first, last, title, chordChart, tip, focus, rhythm]`. Phrase indices are zero-based and inclusive. Focus is an optional phrase index within the row. Leave independent phrases out of the rows. Use arrows for a line crossing changes to activate **Play the changes**. Keep each group of phrases playable and avoid enclosing unrelated silence.
- Optional rhythm is one array per consecutive chord run, containing increasing unswung beat offsets from the run start, one per distinct attack including chords. Examples are `[0,0.5,1,1.5,2,3]` and `[0.5,1,2,2.5,3,3.5]`. Style applies swing later. Set the opening segment’s style to `swing`, `fusion`, `shuffle` or `soul`. Practice infers spans in two-beat increments. Listen for odd-length, rubato or sparse lines that need manual checking. Inspect `lineChords` and `playChanges` in music.js if changing the arrangement.

Run the builder again after editing. It validates score structure and media length and creates ignored local playback files. If the source changed, recheck timing at the beginning, middle and end. Never hand-edit the generated catalog.
