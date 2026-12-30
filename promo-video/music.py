"""Original ~110 BPM instrumental bed, synthesized with numpy. Usage: music.py OUT.wav"""
import sys
import wave

import numpy as np

SR = 48000
DUR = 54.0
BPM = 110
BEAT = 60 / BPM
BAR = 4 * BEAT
LAMP = 42.3                      # light switch click on the final timeline
T0 = LAMP % BAR                  # bar grid puts a downbeat on the lamp
LAMP_BAR = round((LAMP - T0) / BAR)
rng = np.random.default_rng(7)
N = int(SR * DUR)
mix = np.zeros((N, 2))


def hz(midi):
    return 440 * 2 ** ((midi - 69) / 12)


def add(sig, t, gain=1.0, pan=0.0):
    i = int(t * SR)
    if i >= N or i < 0:
        return
    sig = sig[: N - i] * gain
    mix[i:i + len(sig), 0] += sig * np.sqrt((1 - pan) / 2)
    mix[i:i + len(sig), 1] += sig * np.sqrt((1 + pan) / 2)


def env(n, attack, release):
    e = np.ones(n)
    a, r = min(int(attack * SR), n), min(int(release * SR), n)
    e[:a] = np.linspace(0, 1, a)
    e[n - r:] *= np.linspace(1, 0, r)
    return e


def pluck(midi, dur=1.6):
    """Soft nylon-string pluck: harmonics that decay faster the higher they are."""
    t = np.arange(int(dur * SR)) / SR
    f = hz(midi)
    s = sum(np.sin(2 * np.pi * f * k * t) * np.exp(-t * (2.2 + 1.4 * k)) / k ** 1.4
            for k in range(1, 8))
    return s * env(len(t), 0.004, 0.2)


def pad(notes, dur, bright):
    t = np.arange(int(dur * SR)) / SR
    s = 0
    for m in notes:
        for detune in (-0.07, 0.07):
            f = hz(m + detune)
            s = s + sum(np.sin(2 * np.pi * f * k * t + rng.uniform(0, 6.28)) * bright ** (k - 1) / k
                        for k in range(1, 6))
    return s / len(notes) * env(len(t), 0.35, 0.5)


def bass(midi, dur):
    t = np.arange(int(dur * SR)) / SR
    f = hz(midi)
    return (np.sin(2 * np.pi * f * t) + 0.25 * np.sin(4 * np.pi * f * t)) * env(len(t), 0.01, 0.08)


def kick():
    t = np.arange(int(0.35 * SR)) / SR
    phase = 2 * np.pi * np.cumsum(48 + 80 * np.exp(-t * 30)) / SR
    return np.sin(phase) * np.exp(-t * 11)


def noise(dur, decay):
    t = np.arange(int(dur * SR)) / SR
    x = rng.standard_normal(len(t))
    x = np.diff(x, prepend=0)    # high-pass
    return x * np.exp(-t * decay)


# C  Am7  Fmaj7  G  (voiced low to high)
CHORDS = [(48, [60, 64, 67, 71]), (45, [57, 60, 64, 67]),
          (41, [53, 57, 60, 64]), (43, [55, 59, 62, 67])]
ARP = [0, 2, 1, 3, 2, 1, 3, 2]

for bar in range(-1, 26):
    start = T0 + bar * BAR
    if start >= DUR - 0.5:
        break
    root, notes = CHORDS[(bar - LAMP_BAR) % 4]
    intro = start < 18.3                        # scenes 1-2
    build = 18.3 <= start < LAMP - 0.1          # scenes 3-4
    swell = LAMP - 0.1 <= start < 46.5          # lamp lights up
    if start >= 50.5:                           # final held chord
        add(pad([root + 12] + notes, DUR - start, 0.35), start, 0.11)
        for i, m in enumerate(notes):
            add(pluck(m + 12, 3.0), start + i * 0.09, 0.16, (i - 1.5) / 4)
        add(bass(root - 12, DUR - start), start, 0.16)
        break
    add(pad(notes, BAR + 0.4, 0.55 if swell else 0.3), start,
        0.17 if swell else 0.10 if build else 0.075)
    for i, idx in enumerate(ARP):
        t = start + i * BEAT / 2
        if intro and i % 2 and bar < 3:
            continue
        add(pluck(notes[idx] + 12), t, 0.17 if intro else 0.15, -0.35 if i % 2 else 0.35)
        if swell:
            add(pluck(notes[idx] + 24), t, 0.09, 0.35 if i % 2 else -0.35)
    if build or swell or (not intro and start < 50.5):
        rise = min(1.0, max(0.35, (start - 18.3) / 20))
        for b in range(4):
            t = start + b * BEAT
            if not (46.5 <= start):              # drums drop out to resolve
                add(kick(), t, 0.30 * rise)
                add(noise(0.08, 70), t + BEAT / 2, 0.035 * rise, 0.3)
                if b % 2 and (swell or start >= 27):
                    add(noise(0.22, 22), t, 0.06 * rise, -0.1)
            add(bass(root - (0 if root < 44 else 12), BEAT * 0.9), t, 0.14 * rise)

# riser into the lamp, then a soft cymbal and low hit just after the click
t = np.arange(int(2.6 * SR)) / SR
riser = np.diff(rng.standard_normal(len(t)), prepend=0) * (t / t[-1]) ** 3
add(riser * env(len(t), 0.05, 0.05), LAMP - 2.75, 0.07)
add(noise(2.8, 1.8), LAMP + 0.05, 0.075)
add(kick(), LAMP + 0.05, 0.45)

# small stereo room
wet = mix.copy()
for delay, g in ((0.0297, 0.22), (0.0533, 0.18), (BEAT * 0.75, 0.14), (BEAT * 1.5, 0.07)):
    d = int(delay * SR)
    wet[d:] += mix[:-d, ::-1] * g
mix = wet

# level arc, a short dip so the switch click stays clear, and the ending
tt = np.arange(N) / SR
arc = np.interp(tt, [0, 1.2, 18.5, 36.5, 41.9, 42.12, 42.28, 42.4, 45.6, 48, 52.5, 54],
                [0, 0.62, 0.70, 0.95, 1.0, 0.30, 0.30, 1.22, 1.05, 0.85, 0.65, 0])
mix *= arc[:, None]
mix /= np.abs(mix).max() / 0.7

with wave.open(sys.argv[1], "wb") as w:
    w.setnchannels(2)
    w.setsampwidth(2)
    w.setframerate(SR)
    w.writeframes((mix * 32767).astype("<i2").tobytes())
