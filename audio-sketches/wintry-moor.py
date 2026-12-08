"""Wintry moor: wind, hurdy-gurdy drone, bass drone, scattered triangle hits.

A 70-second generative test piece. Everything is synthesised; no samples.

Usage:
    python3 wintry-moor.py [output.wav]

Writes wintry-moor.wav next to this script unless a path is given.
Needs numpy and scipy. For an MP3:
    ffmpeg -i wintry-moor.wav -b:a 192k wintry-moor.mp3
"""
import sys
from pathlib import Path

import numpy as np
from scipy import signal
from scipy.interpolate import CubicSpline
from scipy.io import wavfile

SR = 44100
DUR = 70.0
N = int(SR * DUR)
t = np.arange(N) / SR
rng = np.random.default_rng(1225)


def smooth_noise(n_points, length, seed_rng, lo=0.0, hi=1.0):
    """Slow random curve via cubic interpolation of random control points."""
    xs = np.linspace(0, length, n_points)
    ys = seed_rng.uniform(lo, hi, n_points)
    return np.clip(CubicSpline(xs, ys)(np.linspace(0, length, length)), lo, hi)


def env_fade(x, fin=6.0, fout=10.0):
    e = np.ones(len(x))
    a, b = int(fin * SR), int(fout * SR)
    e[:a] = np.linspace(0, 1, a) ** 2
    e[-b:] = np.linspace(1, 0, b) ** 2
    return x * e


# ---------- Wind ----------
def wind_channel(seed):
    r = np.random.default_rng(seed)
    noise = r.standard_normal(N)
    out = np.zeros(N)
    # Process in blocks with a time-varying band-pass. The pitch drifts only
    # slightly and the level barely moves, so the wind reads as a steady bed
    # rather than waves.
    centre = smooth_noise(10, N, r, 450, 850)
    gust = smooth_noise(8, N, r, 0.8, 1.0)
    block = 2048
    zi = None
    for i in range(0, N, block):
        c = centre[i]
        b, a = signal.butter(2, [c * 0.6 / (SR / 2), c * 1.6 / (SR / 2)], btype="band")
        seg = noise[i:i + block]
        if zi is None or len(zi) != max(len(a), len(b)) - 1:
            zi = signal.lfilter_zi(b, a) * 0
        y, zi = signal.lfilter(b, a, seg, zi=zi)
        out[i:i + block] = y
    # Airy high whistle layer
    b, a = signal.butter(2, [2500 / (SR / 2), 6000 / (SR / 2)], btype="band")
    hiss = signal.lfilter(b, a, r.standard_normal(N)) * 0.12 * smooth_noise(8, N, r, 0.5, 0.8)
    # Low rumble
    b, a = signal.butter(2, 120 / (SR / 2))
    rumble = signal.lfilter(b, a, r.standard_normal(N)) * 2.0
    return (out * gust + hiss + rumble * gust)


wind = np.stack([wind_channel(1), wind_channel(2)], axis=1)
wind /= np.abs(wind).max()
# Quiet background ambience: rounded off at the top and kept low in the mix
b, a = signal.butter(1, 3000 / (SR / 2))
wind = signal.lfilter(b, a, wind, axis=0)
wind *= 0.22
# Slow rise over the first 18 seconds, then hold
WIND_RISE = 18.0
rise = np.minimum(t / WIND_RISE, 1.0)
wind *= (0.5 - 0.5 * np.cos(np.pi * rise))[:, None]

# ---------- Hurdy-gurdy-ish drone (D + A) ----------
def bowed_string(freq, start, length, rngd, bright=3000, buzz=False):
    n = int(length * SR)
    tt = np.arange(n) / SR
    vib = 1 + 0.003 * np.sin(2 * np.pi * 4.8 * tt + rngd.uniform(0, 6)) \
            + 0.002 * smooth_noise(8, n, rngd, -1, 1)
    phase = 2 * np.pi * np.cumsum(freq * vib) / SR
    # band-limited sawtooth via additive partials (rosin-y, nasal)
    x = np.zeros(n)
    for k in range(1, 28):
        if freq * k > 9000:
            break
        amp = 1 / k
        if k in (3, 5):
            amp *= 1.4  # nasal emphasis
        x += amp * np.sin(k * phase)
    # Wheel "scratch": noise modulated by the waveform
    scratch = rngd.standard_normal(n) * 0.08 * (1 + np.sin(phase))
    x += scratch
    if buzz:  # trompette-like buzzing bridge
        x *= 1 + 0.15 * np.sign(np.sin(phase * 0.5))
    b, a = signal.butter(2, bright / (SR / 2))
    x = signal.lfilter(b, a, x)
    # Slow swells like the wheel being cranked unevenly
    sw = 0.6 + 0.4 * smooth_noise(max(4, int(length / 3)), n, rngd, 0, 1)
    a_in, a_out = int(min(8, length / 3) * SR), int(min(10, length / 3) * SR)
    e = np.ones(n)
    e[:a_in] = np.linspace(0, 1, a_in) ** 2
    e[-a_out:] = np.linspace(1, 0, a_out) ** 2
    full = np.zeros(N)
    s = int(start * SR)
    full[s:s + n] = (x * sw * e)[: N - s]
    return full


dr = np.random.default_rng(7)
D2, A2, D3, A3, F3s, E4 = 73.42, 110.0, 146.83, 220.0, 185.0, 329.63
drone_L = bowed_string(D2, 4, 62, dr, 1800) + 0.7 * bowed_string(A2, 9, 55, dr, 2200, buzz=True)
drone_R = bowed_string(D3, 6, 60, dr, 2500) * 0.6 + 0.7 * bowed_string(A2 * 1.002, 10, 54, dr, 2200)
# A faint melodic chanter line, very sparse: D–E–F#–A carols-ish rising and falling
chanter = np.zeros(N)
notes = [(22, 5, 293.66), (28, 4, 329.63), (33, 6, 369.99), (41, 5, 329.63), (47, 8, 293.66)]
for st, ln, f in notes:
    chanter += bowed_string(f, st, ln, dr, 3500)
drone = np.stack([drone_L + 0.35 * chanter, drone_R + 0.5 * chanter], axis=1)
drone /= np.abs(drone).max()
drone *= 0.32

# ---------- Bass drone (low D + A, soft and steady) ----------
def soft_bass(freq, start, length, rngb, fade_in=14.0, fade_out=12.0):
    """Warm, rounded low tone: two slightly detuned voices beating slowly,
    a few gentle harmonics so it carries on small speakers, then low-passed."""
    n = int(length * SR)
    tt = np.arange(n) / SR
    x = np.zeros(n)
    # Second voice quieter and only 0.06 Hz apart: a slow shimmer, not a pulse
    for detune, level in ((0.0, 1.0), (0.06, 0.35)):
        f = freq + detune
        ph = rngb.uniform(0, 6)
        for k, amp in ((1, 1.0), (2, 0.45), (3, 0.18), (4, 0.08)):
            x += level * amp * np.sin(2 * np.pi * f * k * tt + ph * k)
    b, a = signal.butter(2, 380 / (SR / 2))
    x = signal.lfilter(b, a, x)
    x *= 0.85 + 0.15 * smooth_noise(max(4, int(length / 10)), n, rngb, 0, 1)
    a_in, a_out = int(fade_in * SR), int(fade_out * SR)
    e = np.ones(n)
    e[:a_in] = 0.5 - 0.5 * np.cos(np.linspace(0, np.pi, a_in))
    e[-a_out:] = 0.5 + 0.5 * np.cos(np.linspace(0, np.pi, a_out))
    full = np.zeros(N)
    s = int(start * SR)
    full[s:s + n] = (x * e)[: N - s]
    return full


br = np.random.default_rng(31)
D1, A1 = 36.71, 55.0
bass_mono = soft_bass(D1, 10, 58, br) + 0.55 * soft_bass(A1, 16, 50, br)
bass = np.stack([bass_mono, bass_mono], axis=1)
bass /= np.abs(bass).max()
bass *= 0.38

# ---------- Triangle hits ----------
def triangle_hit(f0, length, rngt):
    n = int(length * SR)
    tt = np.arange(n) / SR
    # Inharmonic metal-bar partials (free–free beam ratios, slightly detuned)
    ratios = [1.0, 2.756, 5.404, 8.933, 13.34, 18.64]
    x = np.zeros(n)
    for i, r in enumerate(ratios):
        f = f0 * r * rngt.uniform(0.995, 1.005)
        if f > 18000:
            continue
        decay = length / (1 + i * 0.9)
        beat = 1 + 0.08 * np.sin(2 * np.pi * rngt.uniform(0.5, 3) * tt)  # shimmer
        x += (0.9 ** i) * np.sin(2 * np.pi * f * tt + rngt.uniform(0, 6)) * np.exp(-tt * 4 / decay) * beat
    # bright strike transient
    click = rngt.standard_normal(n) * np.exp(-tt * 400) * 0.4
    b, a = signal.butter(2, 4000 / (SR / 2), btype="high")
    x += signal.lfilter(b, a, click)
    return x


tri = np.zeros((N, 2))
tr = np.random.default_rng(99)
times = []
TWINKLES_FROM = 30.0  # seconds: let the drones settle first
tcur = TWINKLES_FROM
while tcur < DUR - 8:
    times.append(tcur)
    tcur += tr.choice([tr.uniform(0.15, 0.4), tr.uniform(1.5, 6.0)], p=[0.2, 0.8])
pitches = [1174.66, 1318.5, 1567.98, 1760.0, 2349.3, 2637.0]  # D/E/G/A in high octaves
for st in times:
    f0 = tr.choice(pitches) * tr.uniform(0.99, 1.01)
    hit = triangle_hit(f0, tr.uniform(3.5, 6.0), tr) * tr.uniform(0.35, 1.0)
    pan = tr.uniform(0.1, 0.9)
    s = int(st * SR)
    e = min(N, s + len(hit))
    tri[s:e, 0] += hit[: e - s] * np.sqrt(1 - pan)
    tri[s:e, 1] += hit[: e - s] * np.sqrt(pan)
tri /= np.abs(tri).max()
tri *= 0.22

# ---------- Reverb (synthetic hall IR) ----------
def reverb(x, secs=4.5, seed=3):
    r = np.random.default_rng(seed)
    n = int(secs * SR)
    tt = np.arange(n) / SR
    out = np.zeros_like(x)
    for ch in range(2):
        ir = r.standard_normal(n) * np.exp(-tt * 6.9 / secs)
        b, a = signal.butter(1, 5000 / (SR / 2))
        ir = signal.lfilter(b, a, ir)
        ir /= np.sqrt((ir ** 2).sum())
        out[:, ch] = signal.fftconvolve(x[:, ch], ir)[: len(x)]
    return out


wet_tri = reverb(tri, 6.0, 3)
wet_drone = reverb(drone, 4.0, 4)
mix = wind + bass + 0.5 * drone + 0.6 * wet_drone + 0.5 * tri + 1.1 * wet_tri

for ch in range(2):
    mix[:, ch] = env_fade(mix[:, ch], 5, 9)

# gentle soft-clip and normalise to -1 dBFS
mix = np.tanh(mix * 1.1)
mix /= np.abs(mix).max()
mix *= 10 ** (-1 / 20)
out_path = Path(sys.argv[1]) if len(sys.argv) > 1 else Path(__file__).with_name("wintry-moor.wav")
wavfile.write(out_path, SR, (mix * 32767).astype(np.int16))
print(f"Wrote {out_path} ({len(times)} triangle hits)")
