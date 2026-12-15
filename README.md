# Fretz

I wanted to experiment with Astra 6.3 since it can understand audio natively. I really just wanted to see how good a model could get at **transcribing guitar solos**. I use this for educational purposes only.

I play guitar. I wanted to get better at incorporating fusion ideas all over my playing. I’d learn a whole bebop line in one box, move somewhere else on the neck and suddenly I couldn’t play it anymore. Or I’d know exactly what frets to hit and have no idea why the line worked over that chord.

So I made a practice tool for that. I still sit with the recording, slow it down, pick up my guitar and check what I’m hearing. **It’s experimental and it gets things wrong.** On my own solo it got a lot of the timing right and somehow turned string noise into a bunch of extra notes. Hearing the tab next to what I actually played made that really obvious.

[Try the player](https://sammythedude.github.io/fretz/) · [The back and forth](https://sammythedude.github.io/fretz/guide.html) · [Transcription skill](.agents/skills/transcribe-guitar/SKILL.md)

![Fretz paused on a bend in my own solo, with the live tab, pitch curve and local fretboard shape](docs/solo.png)

*That’s me playing at rehearsal. I’m sharing a screenshot of my own solo. The live demo uses a separate four-bar exercise written for Fretz. My recordings, other people’s performances and my transcription library stay off GitHub.*

## Tell your Astra 6.3 agent

For best results I’d use Astra 6.3. There was a lot of back and forth to get here, so I turned what worked into a [skill](.agents/skills/transcribe-guitar/SKILL.md). Open a copy of this repo with your agent, give it a recording you have permission to use and tell it something like this.

> Use $transcribe-guitar in .agents/skills/transcribe-guitar/SKILL.md to add my recording to Fretz. Listen to the audio first. Figure out the groove and the chords underneath the solo. Keep the long lines together, include the pickups and show me what intervals I’m targeting. Check the bends, releases and rests against the recording a second time. Give me a practice loop that follows the changes and tell me which parts you’re unsure about. Build and test it locally. Keep the recording and tab private.

Mention where the solo starts, who to follow if there are two guitars and any tuning or capo changes. You can also tell it to work from audio alone. The agent does the transcription separately. Fretz plays the resulting score in your browser. There’s no model login or upload button on the site.

## Try it in a minute

1. [Open the demo](https://sammythedude.github.io/fretz/) and press **Play**. You’ll hear Dm7 → G7 → Cmaj7 → A7. On G7, click **Enclose the 3** above the tab. Sing the target, then play the two notes around it. You can pause in bar two to catch the button.
2. Switch between **Sequences** and **Phrases**. The first sequence takes you all the way through the ii–V–I. A phrase lets you stay on just the G7. Use **Loop**, slow down or set your own A and B points.
3. Try **Guitar only** to hear the tab on a sampled electric guitar. **Both** plays it with the source. In headphones, **L/R** puts the source on the left and the tab on the right. On the demo the source is the band. On your own videos it’s the recording. Guitar only is a replay of the transcription, so you can hear its mistakes too.
4. Pause on the bend in bar four. Tap the bent fret and the amber target separately. Toggle **Intervals** and **Notes**, try **My shapes**, then move the same pitches to another position. Check the stretch on a real guitar.
5. Open **Where else can I use this?** on the first sequence. Play the changes, transpose it, switch between jazz swing, fusion funk, blues shuffle and laid-back R&B, then leave just the backing on and play it yourself. Adaptations and new exercises are labeled separately from the transcription.
6. In **Library**, search for `enclosure`, `251`, `G7` or `bend`. Browse long lines or bookmark one. Bookmarks, shape choices and light or dark mode are saved in this browser.

**Keyboard** · Space plays or pauses. ← and → step through notes. [ and ] move between sections. L loops, A and B set boundaries, G changes the mix, M mutes and / opens search.

## What I kept asking it to fix

**“I really love bebop long sequences.”** Don’t cut every few notes into a lick. I want the pickup, the line over the dominant and the resolution together. If there’s a really good passing chord or a three-note turn inside, let me loop that too.

**“I don’t think it’s just chromatic.”** What’s being approached? Over G7 the demo goes 4–♯9–3. The first two notes sit a half step above and below the third. That third then goes up a fret to the root of Cmaj7. Once I hear that, I can take it somewhere else. Sometimes a passing note is just a passing note.

**“I’m very CAGED-y.”** Show me the box I’m in right now. I use the A shape as a transition a lot, and I think of some D shapes as part of C. Let me pick familiar landmarks. Keep a neighboring note visible without making the whole box jump around.

**“The bends are not heard.”** One picked note can bend, hang there, dip and release. I want to see the string move and hear the same curve. A short mute and a ringing note should feel different. Check the player’s hands if they’re visible, especially when someone else is comping.

**“You nailed hitting on the right chord … but you didn’t focus on the phrasing within the chord.”** Listen for which beat or offbeat the embellishment sets up. Keep the swing, leave the rests and let a pickup start before the bar. A run crammed into the front of a bar followed by dead air sounds off even if the last pitch is right.

**“Focus on the harmonic changes.”** If I’m learning Fm7 → G7 → Cm, I want that G dominant pulling into C minor. A generic Dorian vamp loses the point. In a blues, listen for the ♭7 of I7 falling a half step to the 3 of IV7. Only suggest other settings where the line makes musical sense.

**“It adds notes she’s not playing.”** Listen through once for the lead and again for everything that could be mistaken for it. Check pick attacks, slides, harmonics, backing guitar, voices and fret noise. Keep quiet sections quiet. A convincing fingering is still a guess when you can’t see the player’s hands.

[More about those decisions and how to check a take](https://sammythedude.github.io/fretz/guide.html)

## Run it locally

Download the repo or clone it and open `index.html` in a modern browser. The example works offline. To build a personal library, install Python 3 and FFmpeg with ffprobe. From the project folder run

```sh
python3 scripts/build.py
```

That checks the example and creates the local folders. Your agent can put a browser-compatible H.264/AAC video at `local/media/take-one.mp4` and a matching [score](.agents/skills/transcribe-guitar/references/score.md) at `local/data/take-one.json`. Run the same command again and open `local.html`. **Story view** opens a vertical player for local videos with the tab and fretboard. The build creates a separate audio track for L/R. It doesn’t transcribe audio by itself.

Keep your files in `local/`. Git ignores that folder and `local.html`. Check what you stage before publishing anything. A separate agent may process audio outside your device, so check its data settings before sharing a recording with it.

To run the playback and practice checks, use Node.js 20+, npm and Google Chrome. Run `npm ci` then `npm test`. These checks catch broken controls and impossible tab data. You still have to listen to judge the transcription.

## Credits

Guitar playback uses [FreePats electric guitar samples](assets/guitar-SOURCE.md). Fretz includes [Lucide icons](assets/lucide-LICENSE), [DM Sans](assets/dm-sans-LICENSE) and [IBM Plex Mono](assets/ibm-plex-mono-LICENSE).
