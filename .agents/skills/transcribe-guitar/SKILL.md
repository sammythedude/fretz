---
name: transcribe-guitar
description: Transcribe a guitar recording into a local Fretz study with synchronized tab, chord-relative explanations, bends and playable practice loops. Use when adding a solo, checking suspect notes or timing, separating lead from accompaniment, or improving the feel of a sequence.
---

# Transcribe guitar for Fretz

Treat the player’s recording as the reference. Produce a checked, editable study for learning by ear. Read [the score format](references/score.md) and inspect `demo.js` before writing data. Work from the repository root.

## Identify the take

- Use the supplied recording and the user’s scope. Confirm the lead, solo entry, tuning, capo and any exclusions from context. If two different players or entrances remain genuinely ambiguous, ask one focused question. Keep the full take unless a cut was requested.
- Keep originals intact. Write derived media and analysis under `local/`. Use a short neutral ID. Inspect duration, streams and time offsets with ffprobe. Prepare a browser-playable MP4 with sound. For audio alone, pair the sound with a plain still frame. If cutting narration, keep musical pickups and releases. Recheck sync on the resulting file after every cut.
- Listen natively when available. If audio access is limited, say precisely what you can inspect. Never claim you heard a take based on a filename, waveform or transcript. Respect audio-only requests. Use hands or on-screen tab to corroborate difficult attacks when video is in scope.

## Make three passes

1. **Time and harmony.** Listen straight through. Mark first downbeat, tempo, subdivision and feel. Count through the transitions and check for drift at the end. Use the bass, comping and guide tones to chart the actual changes. Locate half-bar dominants, substitutions, vamps and the resolution. Separate what you heard from possible reharmonizations. Omit a single global pulse for a drifting or unmetered take.
2. **Lead and articulation.** Work in overlapping short windows, replay at full and reduced speed with pitch preserved. Track the line by ear, then check ambiguous pitches against harmonic spacing in a spectrogram or a pitch track. Inspect the fundamental and overtones before accepting an octave jump. Compare repeated passages. A transient alone can be string noise, a drum or the comping hand. Require melodic or physical evidence for a new attack. Follow the same player across windows. Keep rests, ghosted articulations, simultaneous strings and ringing notes. Trace bends from fretted pitch through their apex, hold, dips and release. A slide or a continuous bend usually has just one attack. Check that the string and fret sound the recorded octave.
3. **Challenge the draft.** Compare recording alone, sampled tab alone, Both and headphones L/R. Check a quiet stretch, a dense run, each chord boundary, bend peaks and the last release. If timing feels right but pitch sounds busy, look for false positives before adding notes. Check both ends of long takes for drift. With multiple guitars, check whether each suspect attack matches the lead hand. If the hand is hidden, label fingerings as inferred. Keep unexpected but audible pitches. Preserve any already verified sections when correcting a specific passage.

If evaluating accuracy, hold out a manually checked excerpt before revising. Compare aligned attacks, missed and extra notes, pitch/octave errors and bend trajectories separately. Report the time tolerance, data and exclusions. Without reference annotations report listening judgments and timestamps, never an invented accuracy percentage.

## Make it teachable

- Join related phrases into whole musical sequences. Include the pickup before a recognizable high note and the arrival after the change. Use a nested motif for a short useful turn. Tag the function, technique and harmonic context for search. Use a shared group for a continuous long line.
- Explain degrees against the sounding chord. For an enclosure identify both neighbors, the target and its beat. For a sequence identify the repeated cell and how its targets move. Distinguish a one-sided approach, an enclosure and a scale run. Test diminished symmetry, augmented triads and altered extensions against the backing before naming them. Avoid guessing the player’s intent. A dominant into minor can be explained as the destination harmonic minor with a raised leading tone.
- Use a local, playable shape through an idea. Retain the player’s CAGED, pentatonic, maj7 or Dorian landmarks. Treat a one-note reach as a reach. Shift on a real hand move or harmonic change. Verify alternate positions keep the same pitches and allow the bend or slide.
- Keep the source tab faithful. Put variations in Practice. Preserve actual chord changes with the → chart and timed harmony. Test the original progression first. For Fm7 → G7 → Cm keep the dominant. For a blues check 7th-to-3rd motion at IV. Only use a tritone substitution if the shared guide tones resolve. Reject inappropriate fits even when a scale overlaps.
- Check phrasing inside each chord. Map the pickup, long/short pairs, syncopation, rests and targets before fitting a bar. Use explicit beat patterns for difficult lines. Avoid double swing. Listen through the loop seam, including the return to the first downbeat. Keep chord answers and extra landing notes out of the source.

## Deliver

Run `python3 scripts/build.py` and test `local.html#<id>`. Run `npm ci` if needed and `npm test` with Chrome installed. Verify the correct study opens, scrub, loop a motif, compare audio modes, slow a bend and test practice with the source changes. Report files, uncertain timestamps, what you checked and a specific thing to play. If playback or listening was unavailable, describe the remaining check honestly. Keep takes, scores, thumbnails, analysis, agent logs and exports private.
