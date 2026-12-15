const { chromium } = require('playwright-core')
const { pathToFileURL } = require('node:url')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const url = (name) => pathToFileURL(process.cwd() + '/' + name).href
;(async () => {
  const browser = await chromium.launch({ channel: 'chrome', args: ['--mute-audio'] })
  try {
    const p = await browser.newPage({ viewport: { width: 1440, height: 1000 } })
    p.setDefaultTimeout(6000)
    const errors = []
    p.on('pageerror', (e) => {
      errors.push(e.message)
      console.error(e.stack)
    })
    p.on('requestfailed', (r) => {
      if (!r.url().startsWith('blob:') && !r.failure().errorText.includes('ABORTED'))
        errors.push(r.failure().errorText)
    })
    await p.goto(url('index.html'))
    await p.waitForFunction(() => video.readyState >= 2)
    assert.equal(await p.textContent('#demoChord'), 'Dm7♭5')
    await p.click('#theme')
    await p.reload()
    await p.waitForFunction(() => video.readyState >= 2)
    assert.equal(await p.getAttribute('html', 'data-theme'), 'light')
    await p.click('#play')
    await p.waitForFunction(() => now() > 0.1 && ctx.state === 'running')
    await p.click('#mix button:last-child')
    await p.waitForFunction(() => splitMix() && !splitTrack.paused && splitTrack.currentTime > 0)
    await p.click('#play')
    await p.click('#demoChanges button:nth-child(2)')
    await p.waitForFunction(() => $('demoChord').textContent === 'G7♭9')
    await p.click('#motifLoop')
    assert.deepEqual(await p.evaluate(() => [repeat.a, repeat.b]), [2.027027, 2.837838])
    await p.click('#motifLoop')
    await p.click('#apply')
    assert.deepEqual(await p.evaluate(() => lab.chords.map((c) => c.name)), [
      'Dø7',
      'G7♭9',
      'Cm9',
      'Cm6',
    ])
    await p.selectOption('#shift', '2')
    await p.selectOption('#backingStyle', 'fusion')
    assert.deepEqual(await p.evaluate(() => lab.chords.map((c) => c.root)), [4, 9, 2, 2])
    await p.click('#play')
    await p.waitForFunction(() => labPlaying && now() > 0.1)
    await p.click('#return')
    await p.click('#scope button:last-child')
    await p.click('#demoPicker button:last-child')
    await p.waitForFunction(() => song.id === 'blue-hour' && video.readyState >= 2)
    await p.evaluate(() => seek(0.5))
    await p.waitForSelector('#bendTrace')
    await p.click('#save')
    await p.click('#savedNav')
    await p.waitForSelector('#results .listItem')
    await p.click('#libraryNav')
    await p.fill('#query', 'enclosure')
    await p.locator('#results .listItem').first().click()
    assert.match(await p.textContent('#idea'), /Enclose/)
    await p.setViewportSize({ width: 375, height: 812 })
    assert(await p.evaluate(() => document.body.scrollWidth <= innerWidth))
    for (const [i, id] of ['minor-bop', 'pocket', 'blue-hour'].entries()) {
      await p.locator('#demoPicker button').nth(i).click()
      await p.waitForFunction(
        (id) => song.id === id && video.readyState >= 2 && location.hash === '#' + id,
        id,
      )
      assert(await p.evaluate(() => document.body.scrollWidth <= innerWidth))
      assert.equal(await p.locator('#demoChanges button').count(), 8)
      assert(await p.evaluate(() => Math.abs(video.duration - song.duration) < 0.001))
      await p.click('#demoChanges button:nth-child(7)')
      await p.waitForFunction(() => si === 1 && !video.seeking)
      await p.click('#play')
      await p.waitForFunction(() => playing() && now() > song.harmony[6].at + 0.05)
      await p.click('#play')
    }
    const timing = await p.evaluate(() =>
      bookmarkRows.map(({ seg: s }) => {
        const a = arrange(s, 0, 0)
        return (
          a.notes.length === s.notes.length &&
          a.notes.every(([at, d, pitch], i) => {
            const [t, g, m] = s.notes[i]
            return Math.abs(t - s.start - at) < 0.0001 && Math.abs(g - d) < 0.0001 && pitch === m
          })
        )
      }),
    )
    assert.deepEqual(timing, Array(30).fill(true))
    for (const file of ['index.html', ...(fs.existsSync('local.html') ? ['local.html'] : [])]) {
      await p.goto(url(file))
      await p.waitForFunction(() => video.readyState >= 2)
      const result = await p.evaluate(() => {
        let total = 0,
          wrong = []
        for (const { seg: s } of bookmarkRows) {
          if (!s.notes.length) continue
          const { choices } = experiments(s)
          for (let i = 0; i < choices.length; i++)
            for (const style of Object.keys(bandStyles))
              for (let k = -11; k <= 11; k++) {
                const plan = arrange(s, i, k, style)
                if (!plan && k !== 0) continue
                if (
                  !plan ||
                  !plan.notes.length ||
                  plan.notes.some(
                    (n, j) =>
                      !Number.isFinite(n[0] + n[1]) ||
                      n[0] < 0 ||
                      n[0] >= plan.duration ||
                      n[1] <= 0 ||
                      n[2] !== tuning[n[3]] + n[4] ||
                      n[4] < 0 ||
                      n[4] > 24 ||
                      (j && n[0] < plan.notes[j - 1][0]),
                  )
                )
                  wrong.push([s.title, i, k, style])
                total++
              }
        }
        return { total, wrong }
      })
      assert.deepEqual(result.wrong.slice(0, 4), [])
      console.log(file, result.total, 'playable arrangements checked')
      if (file === 'local.html') {
        await p.goto(url('story.html'))
        await p.click('button')
        await p.waitForFunction(() => document.querySelector('video').currentTime > 0.1)
      }
    }
    await p.goto(url('guide.html'))
    await p.click('#theme')
    assert(await p.evaluate(() => document.body.scrollWidth <= innerWidth))
    assert.deepEqual(errors, [])
    console.log(
      'Playback, theme, split audio, loops, practice, bends, bookmarks, search and mobile layout passed.',
    )
  } finally {
    await browser.close()
  }
})().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
