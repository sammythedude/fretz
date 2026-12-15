"""Build the offline electric lead from FreePats FSBS Clean #1, small SFZ+FLAC.
Pass the unpacked .sfz path. Requires numpy and ffmpeg. See assets/guitar-SOURCE.md.
"""
import base64
import json
import re
import subprocess
import sys
from pathlib import Path

import numpy as np

RATE = 24000


def prepare(file, key):
    raw = subprocess.check_output([
        'ffmpeg', '-v', 'error', '-i', str(file), '-t', '1.5', '-ar', str(RATE),
        '-ac', '1', '-f', 'f32le', '-'
    ])
    x = np.frombuffer(raw, dtype='<f4')
    onset = np.argmax(abs(x) > .05 * max(abs(x)))
    x = x[max(0, onset - 48):]
    # Tame pickup resonances. Keep the pick transient and bring up the
    # sustained part of the string so the release is audible at 0.25x.
    freq = np.fft.rfftfreq(len(x), 1 / RATE)
    fundamental = 440 * 2 ** ((key - 69) / 12)
    shelf = 0.22 + 0.78 / (1 + (freq / max(1300, 1.6 * fundamental)) ** 4)
    x = np.fft.irfft(np.fft.rfft(x) * shelf, n=len(x))
    step = RATE // 20
    centers = np.arange(step, len(x)-step, step)
    rms = [np.mean(x[t-step:t+step]**2)**.5 for t in centers]
    x *= np.interp(np.arange(len(x)), centers, .25 / np.maximum(.02, rms))
    x = np.tanh(1.7 * x) * .74
    x[:32] *= np.linspace(0, 1, 32)
    # Find a phase-matched loop and crossfade the two ends. The source rate
    # can now follow any pitch path without having to re-pick the note.
    start, fade = int(.65*RATE), int(.125*RATE)
    end = min(range(int(1.02*RATE), int(1.32*RATE)),
              key=lambda i: np.sum((x[i-fade:i]-x[start-fade:start])**2))
    w = .5 - .5 * np.cos(np.linspace(0, np.pi, fade))
    x[end-fade:end] = x[end-fade:end]*(1-w) + x[start-fade:start]*w
    pcm = (x[:end] * 32767).round().astype('<i2')
    return [key, start, base64.b64encode(pcm.tobytes()).decode()]


def build(sfz):
    samples = []
    for region in sfz.read_text().split('<region>')[1:]:
        key = int(re.search(r'pitch_keycenter=(\d+)', region)[1])
        file = sfz.parent / re.search(r'sample=(.*)', region)[1]
        samples.append(prepare(file, key))
    bank = dict(rate=RATE, samples=samples)
    Path('assets/guitar.js').write_text('// FreePats FSBS Clean #1 (CC0). See guitar-SOURCE.md.\n'
                                       'const electricBank=' + json.dumps(bank) + ';\n')


if __name__ == '__main__':
    build(Path(sys.argv[1]))
