"""
v4 soundtrack, built in: voice clips (vo4/), a synthesised score that follows the
beat map, and sound design on every move. Mixes, masters and lays it onto the
picture preview -> cophinus-launch-v4.mp4.
"""
import json
import pathlib
import subprocess
import wave

import imageio_ffmpeg
import numpy as np

import render as k

HERE = pathlib.Path(__file__).parent
SR = 48000
TOTAL = 60.0
B = {"feel": 0.0, "problems": 4.6, "shatter": 9.2, "lights": 10.4, "reveal": 12.0, "phone": 15.2, "find": 16.6, "tap": 18.6,
     "done": 20.6, "momo": 22.4, "card": 26.0, "cash": 29.6, "map": 33.2, "door": 39.0, "no": 41.0, "cities": 45.6,
     "ready": 50.4, "finale": 53.0}
N = int(SR * TOTAL)
rng = np.random.default_rng(4)
L_, R_ = np.zeros(N), np.zeros(N)
MUS = np.zeros(N)
VO = np.zeros(N)

def t(d):
    return np.arange(int(SR * d)) / SR

def lp(x, n):
    return np.convolve(x, np.ones(n) / n, mode="same") if n > 1 else x

def add(sig, at, gain=1.0, pan=0.0, buf=None):
    i = int(at * SR)
    j = min(N, i + len(sig))
    if i < 0 or i >= N or j <= i:
        return
    s = sig[: j - i] * gain
    if buf is not None:
        buf[i:j] += s
        return
    pp = np.linspace(pan[0], pan[1], j - i) if isinstance(pan, tuple) else pan
    L_[i:j] += s * np.sqrt((1 - pp) / 2)
    R_[i:j] += s * np.sqrt((1 + pp) / 2)

# ---------------------------------------------------------------- sound design kit
def whoosh(d=0.6, bright=1.0):
    x = rng.normal(0, 1, len(t(d)))
    x = lp(x, max(2, int(10 / bright))) - lp(x, 140)
    env = np.sin(np.pi * t(d) / d) ** 2
    return x * env * 2.4

def impact(size=1.0, d=2.2):
    tt = t(d)
    sub = np.sin(2 * np.pi * np.cumsum(np.linspace(95, 30, len(tt))) / SR) * np.exp(-tt / 0.6)
    click = rng.normal(0, 1, len(tt)) * np.exp(-tt / 0.015)
    tail = lp(rng.normal(0, 1, len(tt)), 25) * np.exp(-tt / 0.8) * 0.55
    return (sub + click * 0.6 + tail) * size

def thud(f0=70, d=0.35):
    tt = t(d)
    return np.sin(2 * np.pi * np.cumsum(np.linspace(f0 * 1.8, f0, len(tt))) / SR) * np.exp(-tt / 0.08) + lp(rng.normal(0, 1, len(tt)), 6) * np.exp(-tt / 0.01) * 0.4

def tone(f0, d, decay, harm=(1.0,)):
    tt = t(d)
    return sum(a * np.sin(2 * np.pi * f0 * (i + 1) * tt) for i, a in enumerate(harm)) * np.exp(-tt / decay)

def pop(f0=900):
    tt = t(0.14)
    return np.sin(2 * np.pi * np.cumsum(np.linspace(f0 * 0.6, f0 * 1.6, len(tt))) / SR) * np.exp(-tt / 0.035)

def tick():
    return tone(3800, 0.03, 0.004)

def tap_click():
    tt = t(0.06)
    return lp(rng.normal(0, 1, len(tt)), 2) * np.exp(-tt / 0.006) + np.sin(2 * np.pi * 1800 * tt) * np.exp(-tt / 0.01) * 0.4

def riser(d=1.2):
    tt = t(d)
    ramp = (tt / d) ** 2.2
    s = np.sin(2 * np.pi * np.cumsum(np.linspace(160, 1500, len(tt))) / SR)
    x = rng.normal(0, 1, len(tt))
    return (s * 0.35 + (lp(x, 5) - lp(x, 60)) * 1.3) * ramp

def shatter():
    d = 2.0
    tt = t(d)
    burst = (rng.normal(0, 1, len(tt)) - lp(rng.normal(0, 1, len(tt)), 8)) * np.exp(-tt / 0.12) * 1.4
    out = burst + impact(0.7, d)[: len(tt)]
    for _ in range(70):  # glass tinkles
        at = rng.uniform(0.02, 1.4)
        f0 = rng.uniform(2500, 7500)
        p = tone(f0, 0.25, rng.uniform(0.02, 0.07)) * rng.uniform(0.1, 0.35)
        i = int(at * SR)
        out[i:i + len(p)] += p[: len(out) - i]
    return out

def heartbeat(n=3, bpm=72, gain=1.0):
    beat = 60 / bpm
    out = np.zeros(int(SR * (n * beat + 0.5)))
    for i in range(n):
        for off, f0, g in ((0.0, 55, 1.0), (0.22, 48, 0.7)):
            s = thud(f0, 0.3) * g
            j = int((i * beat + off) * SR)
            out[j:j + len(s)] += s[: len(out) - j]
    return out * gain

def nfc_beep():
    return np.concatenate([tone(1760, 0.09, 0.2), np.zeros(int(SR * 0.04)), tone(2350, 0.14, 0.2)])

def chime():
    return tone(1318.5, 0.5, 0.18, (1, 0.3)) + np.concatenate([np.zeros(int(SR * 0.11)), tone(1760, 0.39, 0.16, (1, 0.25))])

def success():
    return np.concatenate([tone(1046.5, 0.12, 0.25, (1, 0.4)), tone(1568, 0.5, 0.25, (1, 0.4))])

def rustle(d=0.3):
    x = rng.normal(0, 1, len(t(d)))
    x = x - lp(x, 4)
    env = np.abs(np.sin(np.linspace(0, 6 * np.pi, len(x)))) * np.exp(-t(d) / 0.15)
    return x * env * 1.2

def knock():
    tt = t(0.2)
    return np.sin(2 * np.pi * 180 * tt) * np.exp(-tt / 0.03) + lp(rng.normal(0, 1, len(tt)), 4) * np.exp(-tt / 0.008)

def motorbike(d=4.6):
    tt = t(d)
    f = 70 + 50 * (tt / d) + 8 * np.sin(2 * np.pi * 3 * tt)
    ph = 2 * np.pi * np.cumsum(f) / SR
    saw = 2 * (ph / (2 * np.pi) % 1) - 1
    eng = lp(saw, 12) + lp(rng.normal(0, 1, len(tt)), 30) * 0.4
    env = np.minimum(1, tt / 0.6) * np.minimum(1, (d - tt) / 0.8)
    return np.tanh(eng * 1.5) * env * 0.6

def applause(d=5.0):
    tt = t(d)
    x = np.zeros(len(tt))
    for _ in range(int(d * 1100)):
        i = rng.integers(0, len(tt) - 900)
        x[i:i + 800] += rng.normal(0, 1, 800) * np.exp(-np.arange(800) / 80)
    x = lp(x, 3)
    return x * np.minimum(1, tt / 0.15) * np.exp(-np.maximum(0, tt - d * 0.55) / (d * 0.3)) * 0.09

def shimmer(d=1.5):
    out = np.zeros(int(SR * d))
    for _ in range(26):
        at = rng.uniform(0, d * 0.7)
        p = tone(rng.uniform(2000, 6000), 0.4, 0.12) * 0.15
        i = int(at * SR)
        out[i:i + len(p)] += p[: len(out) - i]
    return out

# ---------------------------------------------------------------- voices (trimmed to the words)
def read(path):
    with wave.open(str(path)) as w:
        return np.frombuffer(w.readframes(w.getnframes()), np.int16).astype(np.float32) / 32768

def trim(x, thr=0.01):
    idx = np.where(np.abs(x) > thr)[0]
    if len(idx) == 0:
        return x
    a, b = max(0, idx[0] - int(0.03 * SR)), min(len(x), idx[-1] + int(0.08 * SR))
    return x[a:b]

lines = json.loads((HERE / "vo4" / "lines.json").read_text(encoding="utf-8"))
starts = {m["id"]: m["start"] for m in lines}
starts.update({"v22": 54.75, "v04": 7.42, "v06": 12.72, "v07": 14.5})
clips = {m["id"]: trim(read(HERE / "vo4" / f"{m['id']}.wav")) for m in lines}
nar = sorted([m["id"] for m in lines if m["id"].startswith("v")], key=lambda i: starts[i])
for a, b in zip(nar, nar[1:]):
    end = starts[a] + len(clips[a]) / SR
    if end > starts[b] - 0.05:
        print(f"real overlap {a}->{b}: ends {end:.2f}, next {starts[b]:.2f}")
for lid, x in clips.items():
    pan = 0.0
    if lid.startswith("r"):
        pan = [-0.6, 0.55, -0.25, 0.3, 0.0, 0.65][int(lid[1:])]
    add(x, starts[lid], 1.0 if lid.startswith("v") else 0.8, pan)
    add(x, starts[lid], 1.0, buf=VO)

# ---------------------------------------------------------------- score
drone = (np.sin(2 * np.pi * 55 * t(12)) * 0.5 + np.sin(2 * np.pi * 82.4 * t(12)) * 0.3) * np.minimum(1, t(12) / 2.5)
drone *= 0.6 + 0.4 * np.sin(2 * np.pi * 0.25 * t(12))
add(drone, 0.0, 0.16, buf=MUS)
city = lp(rng.normal(0, 1, int(SR * 9.2)), 60) * 0.25
add(city, 0.0, 0.5, 0.0)
for i in range(18):
    add(tick(), 0.3 + i * 0.5, 0.08, 0.35)
add(heartbeat(5, 72), 4.7, 0.45)
bpm = 112
beat = 60 / bpm
kick = np.sin(2 * np.pi * np.cumsum(np.linspace(160, 45, int(SR * 0.28))) / SR) * k.env(int(SR * 0.28), 0.002, 0.1)
hat = rng.normal(0, 1, int(SR * 0.05)) * np.exp(-t(0.05) / 0.012)
ohat = rng.normal(0, 1, int(SR * 0.2)) * np.exp(-t(0.2) / 0.06)
clap = lp(rng.normal(0, 1, int(SR * 0.2)), 3) * np.exp(-t(0.2) / 0.05)
chords = [(220.0, 277.18, 329.63), (185.0, 220.0, 277.18), (146.83, 185.0, 220.0), (164.81, 207.65, 246.94)]
plucks = {fr: k.pluck(fr * 2, 0.4, 0.3) for c in chords for fr in c}

def log_drum(f0):
    tt = t(0.45)
    ph = 2 * np.pi * np.cumsum(f0 * (1 + 0.6 * np.exp(-tt / 0.03))) / SR
    return np.tanh(np.sin(ph) * 2.2) * np.exp(-tt / 0.22)

def groove(start, end, hot=lambda tm: False, sparse=lambda tm: False):
    tm, i = start, 0
    while tm < end - 0.05:
        ch = chords[(i // 4) % 4]
        b = i % 4
        add(kick, tm, 0.8, buf=MUS)
        if not sparse(tm):
            add(ohat, tm + beat / 2, 0.07, buf=MUS)
            for s16 in range(4):
                add(hat, tm + s16 * beat / 4, 0.05 if s16 % 2 else 0.025, buf=MUS)
            if b in (1, 3):
                add(clap, tm, 0.24 if hot(tm) else 0.17, buf=MUS)
            if b in (0, 2):
                add(log_drum(ch[0] / 2), tm + (0.75 * beat if b == 2 else 0), 0.4, buf=MUS)
            for e8, fr in enumerate((ch[1], ch[2])):
                add(plucks[fr], tm + (e8 + 0.5) * beat / 2, 0.15, buf=MUS)
            if hot(tm) and b == 3:
                add(tone(196, 0.25, 0.08), tm + beat * 0.75, 0.22, buf=MUS)
                add(tone(147, 0.25, 0.08), tm + beat * 0.875, 0.22, buf=MUS)
        tm += beat
        i += 1

groove(B["reveal"], B["ready"], hot=lambda tm: tm >= B["no"], sparse=lambda tm: B["map"] - 0.1 < tm < B["map"] + 1.0)
groove(B["finale"], TOTAL - 0.6, hot=lambda tm: True)
# breakdown before the finale: heartbeat + drone + riser
add(heartbeat(3, 70, 1.2), B["ready"] + 0.05, 0.6)
add(np.sin(2 * np.pi * 55 * t(2.6)) * np.minimum(1, t(2.6) / 0.5), B["ready"], 0.15, buf=MUS)
add(riser(1.0), B["finale"] - 1.05, 0.45)

# ---------------------------------------------------------------- sound design on the picture
for w_ in (0.35, 0.51, 0.67, 1.15, 1.31, 1.47):
    add(whoosh(0.35, 1.5), w_ - 0.08, 0.12, (0.6, -0.2))
for i in range(3):
    add(pop(700 + i * 150), 2.6 + i * 0.32, 0.22)
for i in range(3):  # problem cards fly in and slam
    land = B["problems"] + 0.2 + i * 1.15
    add(whoosh(0.6), land - 0.1, 0.4, (0.9, -0.1))
    add(thud(65), land + 0.45, 0.55)
add(shatter(), B["shatter"], 0.85)
hum = np.sin(2 * np.pi * 220 * t(1.6)) * (0.5 + 0.5 * np.sin(2 * np.pi * 8 * t(1.6)))
add(hum, B["lights"] + 0.05, 0.05)
add(riser(1.2), B["reveal"] - 1.2, 0.5)
add(impact(1.3), B["reveal"], 1.0)
add(shimmer(1.8), B["reveal"] + 0.05, 0.6)
add(whoosh(0.5), B["phone"] - 0.35, 0.5, (0.8, -0.8))
add(whoosh(0.9), B["phone"] + 0.1, 0.35, (-0.5, 0.5))      # phone flip
add(whoosh(0.4, 2), B["find"] - 0.05, 0.4)                # zoom-through
add(tap_click(), B["tap"] - 0.45, 0.35, 0.3)
add(whoosh(0.35, 2), B["tap"] - 0.05, 0.25, (0.5, -0.3))
add(tap_click(), B["done"] - 0.5, 0.35, 0.3)
add(whoosh(0.5), B["done"] - 0.25, 0.4, (0.3, -0.6))       # pop-out
add(pop(1100), B["done"] - 0.15, 0.3)
add(thud(90), B["done"] + 1.25, 0.4)
add(pop(800), B["done"] + 1.3, 0.25)
add(whoosh(0.6), B["momo"], 0.45, (-0.9, 0.0))
add(whoosh(0.6), B["momo"] + 0.4, 0.35, (0.9, 0.2))
add(success(), B["momo"] + 1.6, 0.35, 0.3)
add(whoosh(0.7), B["card"] + 0.2, 0.45, (-0.9, 0.2))
add(nfc_beep(), B["card"] + 1.25, 0.32, 0.2)
add(success(), B["card"] + 1.55, 0.3, 0.4)
add(whoosh(0.6), B["cash"], 0.45, (-0.8, 0.0))
for i in range(3):
    add(rustle(), B["cash"] + 0.9 + i * 0.28, 0.5, 0.3)
add(whoosh(0.8, 0.7), B["map"] - 0.1, 0.4)
add(motorbike(4.8), B["map"] + 0.9, 0.55, (0.6, -0.6))
for i in range(6):
    add(tick(), B["map"] + 1.2 + i * 0.75, 0.06)
add(chime(), B["door"] + 0.15, 0.35)
add(knock(), B["door"] + 0.55, 0.8, 0.3)
add(knock(), B["door"] + 0.78, 0.8, 0.3)
add(pop(900), B["door"] + 0.75, 0.25)
for i in range(3):  # "No ..." hits
    tm = B["no"] + i * 1.45
    add(whoosh(0.35, 2), tm - 0.08, 0.35, (0.0, 0.0))
    add(impact(0.45, 1.2), tm + 0.05, 0.5)
for i in range(13):
    add(pop(600 + i * 45), B["cities"] + 0.2 + i * 0.22, 0.16, -0.5 + i * 0.08)
add(whoosh(0.5), B["cities"] + 0.35, 0.3, (0.8, 0.0))
add(whoosh(0.5), B["cities"] + 1.55, 0.3, (0.8, 0.0))
add(impact(1.5), B["finale"], 1.0)
add(shimmer(2.0), B["finale"] + 0.05, 0.7)
add(applause(5.8), B["finale"] + 0.05, 1.0, -0.3)
add(applause(5.8), B["finale"] + 0.15, 0.9, 0.4)
add(impact(0.8), TOTAL - 1.4, 0.6)

# ---------------------------------------------------------------- mix + master
lvl = np.convolve(np.abs(VO), np.ones(int(SR * 0.2)) / int(SR * 0.2), mode="same")
duck = 1 - 0.55 * np.clip(lvl / 0.04, 0, 1)
mus = MUS * duck * 0.6
fade = np.ones(N)
fo = int(SR * 0.8)
fade[-fo:] = np.linspace(1, 0, fo)
Lm, Rm = (L_ + mus) * fade, (R_ + mus) * fade
x = np.stack([Lm, Rm], axis=1)
x /= max(1e-6, np.abs(x).max())
def db(v): return 20 * np.log10(np.sqrt(np.mean(v ** 2)) + 1e-9)
env = np.sqrt(np.convolve((x ** 2).mean(axis=1), np.ones(2400) / 2400, mode="same")) + 1e-6
over = np.maximum(0, 20 * np.log10(env) + 24)
x *= (10 ** (-over * 0.5 / 20))[:, None]
x *= 10 ** ((-15.5 - db(x)) / 20)
x = np.tanh(x * 1.1) / np.tanh(1.1)
x = x / max(1e-6, np.abs(x).max()) * 0.95
print("master rms dB", round(db(x), 1))
with wave.open(str(HERE / "mix4.wav"), "wb") as w:
    w.setnchannels(2)
    w.setsampwidth(2)
    w.setframerate(SR)
    w.writeframes((x * 32767).astype(np.int16).tobytes())
ff = imageio_ffmpeg.get_ffmpeg_exe()
subprocess.run([ff, "-y", "-loglevel", "error", "-i", str(HERE / "cophinus-v4-picture-preview.mp4"), "-i", str(HERE / "mix4.wav"),
                "-map", "0:v", "-map", "1:a", "-c:v", "copy", "-c:a", "aac", "-b:a", "224k", "-shortest", "-movflags", "+faststart",
                str(HERE / "cophinus-launch-v4.mp4")], check=True)
print("done")
