"""
Cophinus launch film, mock-up v2: a story, not a list.

Two friends text at night (the problem, lived), the beat drops on "Not anymore",
the app does its thing to word-synced captions, 13 cities shout back, and the
film ends in a celebration. Reuses the drawing kit from render.py.

    venv/Scripts/python render2.py            -> cophinus-launch-mockup-v2.mp4
    venv/Scripts/python render2.py --stills   -> stills2/*.png
"""
from __future__ import annotations

import json
import math
import random
import re
import subprocess
import sys

import imageio_ffmpeg
import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont

import render as k  # the drawing kit
from render import C, H, W, FPS, SR, TOTAL, body, clamp, display, ellipse, in_expo, in_out, lerp, out_back, out_expo, paste_center, prog, rrect, scaled, shadow, spring, text

HERE = k.HERE
CLIPS = {c["id"]: c for c in json.loads((HERE / "vo2" / "clips.json").read_text(encoding="utf-8"))["clips"]}

def speech_end(cid):
    w = CLIPS[cid]["words"]
    return w[-1]["t"] + w[-1]["d"] if w else CLIPS[cid]["dur"]

# ---------------------------------------------------------------- timeline (seconds)
T: dict[str, float] = {}
t = 1.5
for cid in ("b1", "k1", "b2", "k2"):
    T[cid] = t
    t += speech_end(cid) + 0.85
DROP = t + 0.9
T["n1"] = DROP
T["n2"] = T["n1"] + speech_end("n1") + 0.95
T["n3"] = T["n2"] + speech_end("n2") + 0.75
T["n4"] = T["n3"] + speech_end("n3") + 0.55
T["b3"] = T["n4"] + speech_end("n4") + 0.3
T["n5"] = T["b3"] + speech_end("b3") + 0.7
T["n6"] = T["n5"] + speech_end("n5") + 0.55
ROLL = T["n6"] + speech_end("n6") + 0.8
CITY_STEP = 0.72
for i in range(13):
    T[f"c{i:02d}"] = ROLL + i * CITY_STEP
T["n7"] = T["c12"] + speech_end("c12") + 0.75
T["r1"] = T["n7"] + speech_end("n7") + 0.45
T["r2"] = T["r1"] + 0.62
END_CARD = T["r2"] + speech_end("r2") + 0.2

SCENES = [  # (name, start)
    ("chat", 0.0),
    ("drop", DROP - 0.05),
    ("order", T["n3"] - 0.15),
    ("track", T["n4"] - 0.1),
    ("cash", T["n5"] - 0.2),
    ("kitchens", T["n6"] - 0.15),
    ("roll", ROLL - 0.3),
    ("finale", T["n7"] - 0.25),
]

def word_time(cid, word):
    for w in CLIPS[cid]["words"]:
        if w["w"].lower().strip(".,!?") == word.lower():
            return T[cid] + w["t"]
    raise KeyError(word)

# ---------------------------------------------------------------- emoji-aware text
EMOJI_FONT = {}
EMOJI_RE = re.compile("([\U0001F300-\U0001FAFF\u2600-\u27BF]\uFE0F?)")

def emoji_font(size):
    if size not in EMOJI_FONT:
        EMOJI_FONT[size] = ImageFont.truetype(r"C:\Windows\Fonts\seguiemj.ttf", size)
    return EMOJI_FONT[size]

def rich_width(s, font, size):
    w = 0.0
    for part in EMOJI_RE.split(s):
        if not part:
            continue
        w += emoji_font(size).getlength(part) if EMOJI_RE.fullmatch(part) else font.getlength(part)
    return w

def rich_text(img, s, font, size, x, baseline, color, alpha=1.0):
    """Draw text with colour emoji inline. (x, baseline) is the left baseline."""
    layer = Image.new("RGBA", (int(rich_width(s, font, size)) + 20, int(size * 1.9)), (0, 0, 0, 0))
    d = ImageDraw.Draw(layer)
    cx, base = 4, int(size * 1.35)
    for part in EMOJI_RE.split(s):
        if not part:
            continue
        if EMOJI_RE.fullmatch(part):
            d.text((cx, base), part, font=emoji_font(size), embedded_color=True, anchor="ls")
            cx += emoji_font(size).getlength(part)
        else:
            d.text((cx, base), part, font=font, fill=color + (255,), anchor="ls")
            cx += font.getlength(part)
    if alpha < 0.999:
        layer.putalpha(layer.getchannel("A").point(lambda v: int(v * alpha)))
    img.alpha_composite(layer, (int(x - 4), int(baseline - base)))

def wrap(s, font, size, max_w):
    lines, cur = [], ""
    for word in s.split(" "):
        trial = (cur + " " + word).strip()
        if rich_width(trial, font, size) <= max_w or not cur:
            cur = trial
        else:
            lines.append(cur)
            cur = word
    lines.append(cur)
    return lines

# ---------------------------------------------------------------- captions (word-synced)
NARRATED = ["n3", "n4", "n5", "n6"]

def chunks(cid):
    """Split a clip's words into short caption phrases, breaking at punctuation."""
    out, cur = [], []
    text_src = CLIPS[cid]["text"]
    tokens = re.findall(r"[\w'’éèêàâîôûç]+[.,!?]*", text_src)
    words = CLIPS[cid]["words"]
    for i, w in enumerate(words):
        tok = tokens[i] if i < len(tokens) else w["w"]
        cur.append((w, tok))
        if tok[-1] in ".,!?" or len(cur) >= 4:
            out.append(cur)
            cur = []
    if cur:
        out.append(cur)
    return out

CAPTIONS = {cid: chunks(cid) for cid in NARRATED}

def caption(f, now, dark_bg=False, cx=W / 2):
    for cid in NARRATED:
        start = T[cid]
        if not (start - 0.05 <= now <= start + speech_end(cid) + 0.35):
            continue
        rel = now - start
        for ci, chunk in enumerate(CAPTIONS[cid]):
            c0 = chunk[0][0]["t"]
            nxt = CAPTIONS[cid][ci + 1][0][0]["t"] if ci + 1 < len(CAPTIONS[cid]) else speech_end(cid) + 0.35
            if c0 - 0.05 <= rel < nxt:
                font = display(64, 800, 86)
                words = [tok for _, tok in chunk]
                widths = [font.getlength(wd + " ") for wd in words]
                total = sum(widths) - font.getlength(" ")
                x = cx - total / 2
                y = 985
                pop = out_back(clamp((rel - c0 + 0.05) / 0.25))
                pad = 34
                rrect(f, (x - pad, y - 70, x + total + pad, y + 24), 30, C["f950"], 0.82 if not dark_bg else 0.55)
                for (w, tok), wd in zip(chunk, widths):
                    active = w["t"] <= rel
                    col = C["b500"] if active and rel < w["t"] + max(w["d"], 0.25) else C["leaf50"]
                    yy = y - (1 - pop) * 18
                    text(f, tok, font, (x, yy), col, 1.0 if active else 0.45, anchor="ls")
                    x += wd
                return

# ---------------------------------------------------------------- night city backdrop
rng = random.Random(4)
_night = Image.new("RGBA", (int(W * 1.15), int(H * 1.15)), C["f950"] + (255,))
_d = ImageDraw.Draw(_night)
for _ in range(90):
    x, y = rng.uniform(0, _night.width), rng.uniform(_night.height * 0.35, _night.height)
    r = rng.uniform(10, 60)
    col = rng.choice([(245, 183, 0), (217, 119, 30), (255, 236, 190), (111, 182, 62)])
    _d.ellipse((x - r, y - r, x + r, y + r), fill=col + (rng.randint(40, 110),))
NIGHT = _night.filter(ImageFilter.GaussianBlur(22))
_grad = np.zeros((NIGHT.height, NIGHT.width, 4), np.uint8)
_grad[..., 3] = (np.linspace(200, 0, NIGHT.height)[:, None]).astype(np.uint8)
NIGHT.alpha_composite(Image.fromarray(_grad, "RGBA"))

def night(f, now, push=0.0):
    ox = int(-60 * now / 14 - push * 40)
    f.alpha_composite(NIGHT, (ox - int(W * 0.05), -int(H * 0.08)))

# ---------------------------------------------------------------- chat
CHAT = [
    ("b1", "me", "Kevin. I'm starving 😩"),
    ("k1", "them", "Same. Ndolé from Mama Rose? 🤤"),
    ("b2", "me", "In Akwa?? At this hour? With this traffic? 😭"),
    ("k2", "them", "Hmm… so we just sleep hungry 💀"),
]

def chat_screen(s, now, dim=0.0):
    s.paste(C["leaf100"] + (255,), (0, 0, s.width, s.height))
    rrect(s, (0, 0, s.width, 130), 0, C["f900"])
    ellipse(s, 62, 82, 32, C["b500"])
    text(s, "K", display(34, 800, 90), (62, 94), C["white"], anchor="ms")
    text(s, "Kevin", body(28, 800), (110, 80), C["leaf50"], anchor="ls")
    typing_now = any(T[c] - 0.6 < now < T[c] for c, who, _ in CHAT if who == "them")
    text(s, "typing…" if typing_now else "online", body(19, 500), (110, 108), C["leaf100"], anchor="ls")
    y = 170
    font, size = body(31, 600), 31
    for cid, who, msg in CHAT:
        start = T[cid]
        if who == "them" and start - 0.6 < now < start:
            # typing dots
            bx, by = 26, y
            rrect(s, (bx, by, bx + 110, by + 60), 26, C["white"])
            for j in range(3):
                bounce = math.sin(now * 9 - j * 0.9) * 5
                ellipse(s, bx + 32 + j * 24, by + 30 - max(0, bounce), 7, C["ink4"])
            break
        if now < start:
            break
        lines = wrap(msg, font, size, s.width - 110)
        bh = 30 + len(lines) * 44
        bw = max(rich_width(ln, font, size) for ln in lines) + 44
        p = out_back(clamp((now - start) / 0.35), 2.0)
        if who == "me":
            bx = s.width - 22 - bw
            col, tcol = C["f800"], C["white"]
        else:
            bx = 22
            col, tcol = C["white"], C["ink"]
        layer = Image.new("RGBA", (int(bw) + 4, int(bh) + 4), (0, 0, 0, 0))
        rrect(layer, (0, 0, bw, bh), 24, col)
        for li, ln in enumerate(lines):
            rich_text(layer, ln, font, size, 22, 52 + li * 44, tcol)
        if p < 0.999:
            sw, sh = max(2, int(layer.width * max(p, 0.05))), max(2, int(layer.height * max(p, 0.05)))
            layer = layer.resize((sw, sh), Image.BILINEAR)
        ox = bx if who == "them" else bx + bw - layer.width
        s.alpha_composite(layer, (int(ox), int(y)))
        y += bh + 18
    if dim > 0:
        rrect(s, (0, 0, s.width, s.height), 0, (0, 0, 0), dim * 0.55)

def s_chat(f, now, L):
    night(f, now)
    a = out_expo(prog(now, 0.1, 1.0))
    text(f, "20:47", display(190, 800, 84), (1100, 470), C["leaf50"], a, anchor="ls")
    text(f, "Bonamoussadi, Douala", body(44, 600), (1108, 545), C["leaf100"], a * 0.85, anchor="ls")
    lp = out_expo(prog(now, T["b2"] + 0.4, 0.6))
    if lp > 0:  # how far away the food is
        text(f, "Akwa: 50 min in traffic", body(36, 700), (1108, 640), C["b500"], lp, anchor="ls")
    shake = 0.0
    riser = prog(now, DROP - 0.75, 0.75)
    if riser > 0:
        shake = math.sin(now * 70) * 8 * riser
    py = lerp(H + 480, H / 2 + 20, out_expo(prog(now, 0.0, 1.1)))
    dim = prog(now, T["k2"] + speech_end("k2") - 0.2, 0.5)
    k.phone(f, 700 + shake, py, lambda s, u: chat_screen(s, now, dim), now)
    if riser > 0.6:
        rrect(f, (0, 0, W, H), 0, C["white"], (riser - 0.6) / 0.4 * 0.9)

def s_drop(f, now, L):
    u = now - DROP
    zoom = 1 + 0.05 * clamp(u / L)
    layer = k.new_frame(C["f950"])
    k.weave(layer, clamp(u / 0.45))
    flash = 1 - clamp(u / 0.35)
    # "Not anymore." slams in
    np_ = out_back(prog(u, 0.0, 0.35), 2.5)
    leave = in_expo(prog(now, T["n2"] - 0.25, 0.35))
    if np_ > 0 and leave < 1:
        bw = 1300
        x = (W - bw) / 2 + leave * (W + 200)
        sc = lerp(1.25, 1.0, np_)
        rrect(layer, (x, 420, x + bw, 660), 120, C["f950"])
        text(layer, "Not anymore.", display(int(150 * sc), 800, 82), (x + bw / 2, 600), C["leaf50"], anchor="ms")
    if now >= T["n2"] - 0.3:
        v = now - (T["n2"] - 0.3)
        k.basket_circle(layer, W / 2, H / 2, 340, out_expo(prog(v, 0, 0.5)))
        drop = spring(prog(v, 0.15, 1.1), 5, 1.5)
        paste_center(layer, scaled(k.MARK, 250, "mk250"), W / 2, lerp(-200, H / 2 - 100, drop), alpha=clamp(prog(v, 0.15, 0.1)), rotate=(1 - drop) * 18)
        k.wordmark(layer, W / 2, H / 2 + 100, v, word_time("n2", "Cophinus") - (T["n2"] - 0.3) - 0.1, size=128)
        text(layer, "The whole market, in one basket.", body(36, 600), (W / 2, H / 2 + 168), C["leaf100"], out_expo(prog(now, word_time("n2", "whole") - 0.1, 0.5)), anchor="ms")
    if zoom != 1:
        z = layer.resize((int(W * zoom), int(H * zoom)), Image.BILINEAR)
        layer = z.crop(((z.width - W) // 2, (z.height - H) // 2, (z.width - W) // 2 + W, (z.height - H) // 2 + H))
    f.alpha_composite(layer)
    if flash > 0:
        rrect(f, (0, 0, W, H), 0, C["white"], flash * 0.9)

def s_order(f, now, L):
    f.paste(C["leaf50"] + (255,), (0, 0, W, H))
    tap_t, place_t, done_t = word_time("n3", "Tap"), word_time("n3", "Place"), word_time("n3", "Done")
    beats = [("Tap.", tap_t, C["ink"]), ("Order.", place_t, C["ink"]), ("Done.", done_t, C["f800"])]
    for i, (w, bt, col) in enumerate(beats):
        p = out_back(prog(now, bt - 0.05, 0.35), 2.2)
        if p > 0:
            text(f, w, display(int(150 * (0.6 + 0.4 * p)), 800, 82), (170, 380 + i * 160), col, clamp(p), anchor="ls")
    if now < tap_t - 0.05:
        a = out_expo(prog(now, T["n3"], 0.5))
        text(f, "Every kitchen", display(110, 800, 82), (170, 470), C["ink"], a, anchor="ls")
        text(f, "near you.", display(110, 800, 82), (170, 585), C["f800"], a, anchor="ls")
    py = lerp(H + 500, H / 2, out_expo(prog(now, T["n3"] - 0.15, 0.7)))
    kitchen_from = tap_t - 0.35
    checkout_from = done_t - 0.95

    def screen(s, _u):
        if now < kitchen_from:
            k.screen_list(s, now - T["n3"] + 0.2)
        elif now < checkout_from:
            kk = now - kitchen_from
            adds = [0.35, 0.9]
            badge = sum(1 for t0 in adds if kk > t0 + 0.55)
            bump = max([math.exp(-8 * (kk - t0 - 0.55)) for t0 in adds if kk > t0 + 0.55] or [0])
            layer = Image.new("RGBA", s.size, C["leaf50"] + (255,))
            k.screen_kitchen(layer, kk, badge, bump)
            for t0 in adds:
                fp = prog(kk, t0, 0.55)
                if 0 < fp < 1:
                    e = in_out(fp)
                    x, y = lerp(s.width - 70, s.width - 52, e), lerp(395, 80, e) - math.sin(math.pi * e) * 120
                    paste_center(layer, scaled(k.DISHES[1], int(lerp(90, 30, e)), f"fly{int(lerp(90, 30, e))}"), x, y)
            slide = 1 - out_expo(clamp(kk / 0.4))
            s.alpha_composite(layer, (int(slide * s.width), 0))
        else:
            kk = now - checkout_from
            layer = Image.new("RGBA", s.size, C["leaf50"] + (255,))
            k.screen_checkout(layer, kk)
            slide = 1 - out_expo(clamp(kk / 0.4))
            s.alpha_composite(layer, (int(slide * s.width), 0))

    punch = 1 + 0.025 * sum(math.exp(-10 * max(0.0, now - bt)) for _, bt, _ in beats if now >= bt)
    k.phone(f, 1360, py, screen, now)
    if punch > 1.001:
        z = f.resize((int(W * punch), int(H * punch)), Image.BILINEAR)
        f.paste(z.crop(((z.width - W) // 2, (z.height - H) // 2, (z.width - W) // 2 + W, (z.height - H) // 2 + H)))
    caption(f, now, cx=620)

TRACK_STEPS = ["Accepted", "Cooking", "On the way", "Here!"]

def s_track(f, now, L):
    f.paste(C["leaf50"] + (255,), (0, 0, W, H))
    times = [word_time("n4", "Accepted"), word_time("n4", "Cooking"), word_time("n4", "On"), T["b3"]]
    a = out_expo(prog(now, T["n4"] - 0.1, 0.5))
    text(f, "Watch it", display(130, 800, 82), (170, 470), C["ink"], a, anchor="ls")
    text(f, "move.", display(130, 800, 82), (170, 600), C["f800"], a, anchor="ls")

    def screen(s, _u):
        k.app_bar(s)
        cur = sum(1 for t0 in times if now >= t0)
        head = ["Waiting for the kitchen", "The kitchen has it", "Your food is cooking", "On the way to you", "It's here. Enjoy!"][cur]
        text(s, head, display(36, 800, 84), (30, 200), C["ink"], anchor="ls")
        x0, y0, gap = 70, 290, 120
        rrect(s, (x0 - 3, y0, x0 + 3, y0 + gap * 3), 3, C["leaf100"])
        fill = sum(in_out(prog(now, t0 - 0.3, 0.3)) for t0 in times[1:])
        if fill > 0:
            rrect(s, (x0 - 3, y0, x0 + 3, y0 + gap * min(3, fill)), 3, C["f800"])
        for i, label in enumerate(TRACK_STEPS):
            y = y0 + i * gap
            on = prog(now, times[i], 0.25)
            ellipse(s, x0, y, 26, k.mix(C["white"], C["f800"] if i < 3 else C["b500"], on), outline=C["line"] if on < 0.5 else None, width=3)
            if on > 0:
                k.check(s, x0, y, 22, on, C["white"], width=5)
            text(s, label, body(28, 700 if on else 500), (x0 + 60, y + 10), C["ink"] if on else C["ink4"], anchor="ls")
        rrect(s, (24, 790, s.width - 24, 830), 20, C["leaf100"])
        text(s, "Simulated view, not live GPS", body(17, 600), (s.width / 2, 816), C["ink6"], anchor="ms")

    shake = math.sin(now * 60) * 10 * math.exp(-6 * max(0.0, now - T["b3"])) if now >= T["b3"] else 0
    k.phone(f, 1360 + shake, H / 2, screen, now)
    # Brenda can't hold it in
    p = out_back(prog(now, T["b3"], 0.4), 2.4)
    if p > 0:
        font, size = body(44, 800), 44
        msg = "KEVIN IT'S HERE 😭🔥"
        bw = rich_width(msg, font, size) + 70
        sc = max(p, 0.05)
        layer = Image.new("RGBA", (int(bw) + 4, 110), (0, 0, 0, 0))
        rrect(layer, (0, 0, bw, 104), 40, C["b500"])
        rich_text(layer, msg, font, size, 34, 70, C["white"])
        layer = layer.resize((max(2, int(layer.width * sc)), max(2, int(layer.height * sc))), Image.BILINEAR).rotate(-4, expand=True, resample=Image.BICUBIC)
        shadow(f, (900, 160, 900 + bw, 264), 40, blur=24, strength=0.3 * clamp(p))
        f.alpha_composite(layer, (int(1180 - layer.width / 2), int(215 - layer.height / 2)))
    caption(f, now, cx=620)

def s_cash(f, now, L):
    f.paste(C["f900"] + (255,), (0, 0, W, H))
    u = now - (T["n5"] - 0.2)
    p = out_expo(prog(u, 0.0, 0.8))
    paste_center(f, scaled(k.TOTE, 440, "tote440"), lerp(W + 300, 1180, p), 520, rotate=-4)
    nx = lerp(-300, 740, p)
    sh = math.sin(now * 3) * 4
    rrect(f, (nx - 170, 430 + sh, nx + 170, 610 + sh), 18, (226, 200, 120))
    rrect(f, (nx - 152, 448 + sh, nx + 152, 592 + sh), 12, None, outline=(150, 120, 50), width=4)
    text(f, "5,000", display(64, 800, 84), (nx, 544 + sh), (90, 70, 20), anchor="ms")
    text(f, "XAF", body(22, 800), (nx, 580 + sh), (90, 70, 20), anchor="ms")
    c = out_back(prog(now, word_time("n5", "cash"), 0.45))
    if c > 0:
        ellipse(f, W / 2 - 20, 250, 86 * c, C["leaf500"])
        k.check(f, W / 2 - 20, 250, 62 * c, prog(now, word_time("n5", "cash") + 0.15, 0.4), C["white"], width=16)
    caption(f, now, dark_bg=True)

def s_kitchens(f, now, L):
    f.paste(C["leaf50"] + (255,), (0, 0, W, H))
    rrect(f, (0, 0, W, 96), 0, C["f950"])
    paste_center(f, scaled(k.MARK, 74, "mk74"), 80, 48)
    text(f, "Mama Rose Kitchen", body(26, 700), (140, 58), C["leaf50"], anchor="ls")
    ellipse(f, W - 140, 48, 18, C["leaf500"])
    text(f, "Open", body(24, 700), (W - 105, 57), C["leaf50"], anchor="ls")
    cw, gap, top = 400, 30, 170
    x0 = (W - (cw * 4 + gap * 3)) / 2
    for i, name in enumerate(k.COLUMNS):
        x = x0 + i * (cw + gap)
        rrect(f, (x, top, x + cw, 880), 34, C["leaf100"])
        text(f, name, body(28, 800), (x + 28, top + 52), C["ink"], anchor="ls")
    busy_t = word_time("n6", "busy") - 0.9
    dishes = ["2× Ndolé", "1× Achu", "3× Soya", "1× Grilled fish", "2× Eru", "1× Koki", "2× Poulet DG"]
    tickets = []  # (n, appear_time, column)
    for n in range(7):
        t0 = T["n6"] + 0.3 + n * 0.45 if n < 2 else busy_t + (n - 2) * 0.16
        col = 0
        if n < 2 and now > t0 + 0.9:
            col = min(2, int((now - t0 - 0.9) / 0.7) + 1)  # the first two move across as the kitchen works
        tickets.append((n, t0, col))
    rows = {0: 0, 1: 0, 2: 0}
    for n, t0, col in tickets:
        p = out_back(prog(now, t0, 0.4))
        if p <= 0:
            continue
        row = rows[col]
        rows[col] += 1
        x = x0 + col * (cw + gap) + 18
        y = top + 86 + row * 118 - (1 - clamp(p)) * 80
        rrect(f, (x, y, x + cw - 36, y + 104), 22, C["white"], clamp(p), outline=C["b500"] if col == 0 else None, width=3)
        text(f, f"CD-{2490 + n}", body(22, 800), (x + 22, y + 40), C["ink"], clamp(p), anchor="ls")
        text(f, dishes[n], body(20, 500), (x + 22, y + 76), C["ink6"], clamp(p), anchor="ls")
    caption(f, now)

ROLL_MSGS = [
    ("Douala", "Douala est prêt 🔥"), ("Yaoundé", "Yaoundé is waiting 🙌"), ("Buea", "Buea, let's gooo 😍"),
    ("Limbe", "Limbe ready 🌊"), ("Kumba", "Kumba is hungry 😋"), ("Bamenda", "Bamenda can't wait 🔥"),
    ("Bafoussam", "Bafoussam est là 🙌"), ("Kribi", "Kribi: poisson braisé please 🐟"), ("Edéa", "Edéa, on attend 😍"),
    ("Bertoua", "Bertoua ready 🔥"), ("Ngaoundéré", "Ngaoundéré, finally 🙏"), ("Garoua", "Garoua is in 🙌"),
    ("Maroua", "Maroua, on est prêts 🔥"),
]

def s_roll(f, now, L):
    f.paste(C["f950"] + (255,), (0, 0, W, H))
    shown = sum(1 for i in range(13) if now >= T[f"c{i:02d}"])
    d = ImageDraw.Draw(f)
    pts = [k.geo(lat, lon) for _, lat, lon in k.CITIES]
    shake = 0.0
    for i in range(13):
        ti = T[f"c{i:02d}"]
        if now >= ti:
            shake += math.exp(-12 * (now - ti)) * 6
    ox = math.sin(now * 50) * shake
    for i in range(1, 13):
        lp = in_out(prog(now, T[f"c{i:02d}"] - 0.1, 0.3))
        if lp > 0:
            (x1, y1), (x2, y2) = pts[i - 1], pts[i]
            d.line((x1 + ox, y1, lerp(x1, x2, lp) + ox, lerp(y1, y2, lp)), fill=C["f700"] + (255,), width=3)
    for i, (name, lat, lon) in enumerate(k.CITIES):
        ti = T[f"c{i:02d}"]
        p = out_back(prog(now, ti, 0.4), 2.4)
        if p <= 0:
            continue
        x, y = pts[i]
        glow = math.exp(-3 * max(0.0, now - ti))
        ellipse(f, x + ox, y, 40 * glow + 10, C["b500"], 0.4 * glow)
        ellipse(f, x + ox, y, 11 * p, C["b500"])
        dx, dy, anchor = k.LABELS.get(name, (20, 10, "ls"))
        text(f, name, body(32 if i < 2 else 27, 700), (x + dx + ox, y + dy), C["leaf50"], clamp(p), anchor=anchor)
    # the group chat floods
    font, size = body(30, 700), 30
    feed_x, bottom = 1240, 960
    visible = [(i, m) for i, (_, m) in enumerate(ROLL_MSGS) if now >= T[f"c{i:02d}"]]
    for slot, (i, msg) in enumerate(reversed(visible)):
        if slot > 9:
            break
        ti = T[f"c{i:02d}"]
        p = out_back(prog(now, ti, 0.35), 2.0)
        y = bottom - slot * 82 - (1 - clamp(p)) * -40
        bw = rich_width(msg, font, size) + 48
        col = C["white"] if i % 2 else C["leaf500"]
        rrect(f, (feed_x, y - 62, feed_x + bw, y), 28, col, clamp(p) * (1 - slot * 0.07))
        rich_text(f, msg, font, size, feed_x + 24, y - 20, C["ink"], clamp(p) * (1 - slot * 0.07))
    text(f, f"{shown}", display(170, 800, 82), (170, 230), C["b500"], 1.0 if shown else 0, anchor="ls")
    text(f, "cities" if shown != 1 else "city", body(44, 700), (175, 290), C["leaf50"], 1.0 if shown else 0, anchor="ls")

FINALE_MSGS = ["Ready! 🔥", "On est prêts! 🙌", "Finally 😭", "Can't wait 😍", "🔥🔥🔥", "Let's go!", "On attend! 🙏", "Bring the ndolé 🤤", "We're ready! 🎉", "Allez! 🙌"]

_conf_rng = random.Random(11)
CONFETTI = [(_conf_rng.uniform(0, W), _conf_rng.uniform(-600, 0), _conf_rng.uniform(-80, 80), _conf_rng.uniform(250, 520),
             _conf_rng.choice([C["b500"], C["pepper"], C["leaf500"], C["leaf50"], C["tomato"]]), _conf_rng.uniform(0, 6.28), _conf_rng.uniform(8, 18))
            for _ in range(220)]
_bub_rng = random.Random(5)
BUBBLES = [((_bub_rng.uniform(60, 420) if i % 2 == 0 else _bub_rng.uniform(1380, 1580)), _bub_rng.uniform(0, 2.0), FINALE_MSGS[i % len(FINALE_MSGS)], _bub_rng.uniform(170, 290)) for i in range(18)]

def s_finale(f, now, L):
    u = now - (T["n7"] - 0.25)
    f.paste(C["f950"] + (255,), (0, 0, W, H))
    k.weave(f, clamp(u / 0.8))
    burst = T["r1"]
    v = now - burst
    if v >= 0:  # the crowd answers, behind the basket
        font, size = body(30, 700), 30
        for bx, delay, msg, speed in BUBBLES:
            if v < delay:
                continue
            w = v - delay
            y = H + 60 - w * speed
            if y < -80:
                continue
            a = clamp(w / 0.25) * clamp((y + 80) / 300)
            bw = rich_width(msg, font, size) + 44
            rrect(f, (bx, y - 58, bx + bw, y), 26, C["white"], a * 0.95)
            rich_text(f, msg, font, size, bx + 22, y - 18, C["ink"], a)
    k.basket_circle(f, W / 2, H / 2 - 20, 360, out_expo(prog(u, 0.3, 0.6)))
    drop = spring(prog(u, 0.45, 1.1), 5, 1.5)
    paste_center(f, scaled(k.MARK, 240, "mk240"), W / 2, lerp(-200, H / 2 - 140, drop), alpha=clamp(prog(u, 0.45, 0.1)), rotate=(1 - drop) * 18)
    k.wordmark(f, W / 2, H / 2 + 50, u, 0.6, size=124)
    text(f, "Cameroon, are you ready?", body(40, 700), (W / 2, H / 2 + 122), C["leaf50"], out_expo(prog(now, word_time("n7", "Cameroon") - 0.1, 0.5)), anchor="ms")
    cs = out_back(prog(now, END_CARD - 0.6, 0.5), 2.0)
    if cs > 0:
        shadow(f, (W / 2 - 240, H / 2 + 300, W / 2 + 240, H / 2 + 400), 50, blur=30, strength=0.4 * clamp(cs))
        rrect(f, (W / 2 - 240, H / 2 + 300, W / 2 + 240, H / 2 + 400), 50, C["b500"], clamp(cs))
        text(f, "Coming soon", display(int(64 * max(cs, 0.3)), 800, 84), (W / 2, H / 2 + 372), C["white"], clamp(cs), anchor="ms")
    if v >= 0:  # confetti in front of everything
        d = ImageDraw.Draw(f)
        for x, y0, vx, vy, col, ph, sz in CONFETTI:
            y = y0 + v * vy
            if y > H + 20:
                continue
            xx = x + vx * v + math.sin(v * 4 + ph) * 30
            ang = v * 6 + ph
            dx, dy = math.cos(ang) * sz, math.sin(ang) * sz * 0.45
            d.polygon([(xx - dx, y - dy), (xx + dy, y - dx * 0.4), (xx + dx, y + dy), (xx - dy, y + dx * 0.4)], fill=col + (255,))
    fade = prog(now, TOTAL - 0.5, 0.5)
    if fade > 0:
        rrect(f, (0, 0, W, H), 0, (0, 0, 0), fade)

SCENE_FN = {"chat": s_chat, "drop": s_drop, "order": s_order, "track": s_track, "cash": s_cash, "kitchens": s_kitchens, "roll": s_roll, "finale": s_finale}

def render_frame(now: float) -> Image.Image:
    name, start = SCENES[0]
    for n, s0 in SCENES:
        if now >= s0:
            name, start = n, s0
    idx = [n for n, _ in SCENES].index(name)
    end = SCENES[idx + 1][1] if idx + 1 < len(SCENES) else TOTAL
    f = k.new_frame(C["f950"])
    SCENE_FN[name](f, now, end - start)
    return f

# ---------------------------------------------------------------- audio v2
def build_audio() -> np.ndarray:
    n = int(SR * TOTAL)
    music, sfx, vo = np.zeros(n), np.zeros(n), np.zeros(n)
    rng_a = np.random.default_rng(3)

    def add(buf, sig, at, gain=1.0):
        i = int(at * SR)
        j = min(n, i + len(sig))
        if 0 <= i < n and j > i:
            buf[i:j] += sig[: j - i] * gain

    for cid, c in CLIPS.items():
        add(vo, k.read_wav(HERE / "vo2" / f"{cid}.wav"), T[cid], 1.0)

    def tone(freq, dur, decay, harm=(1.0,)):
        m = int(SR * dur)
        tt = np.arange(m) / SR
        return sum(a * np.sin(2 * np.pi * freq * (i + 1) * tt) for i, a in enumerate(harm)) * np.exp(-tt / decay)

    def noise(dur, decay, smooth=1):
        m = int(SR * dur)
        x = rng_a.normal(0, 1, m)
        if smooth > 1:
            x = np.convolve(x, np.ones(smooth) / smooth, mode="same")
        return x * np.exp(-np.arange(m) / SR / decay)

    kick = np.sin(2 * np.pi * np.cumsum(np.linspace(150, 42, int(SR * 0.3))) / SR) * k.env(int(SR * 0.3), 0.002, 0.11)
    clap = noise(0.18, 0.05, 3)
    hat = noise(0.05, 0.012)
    crash = noise(1.6, 0.5, 2)

    # chat: night lo-fi (soft keys + ticking hat)
    for i in range(int(DROP / 0.56)):
        add(music, hat, i * 0.56, 0.035)
    for i, f0 in enumerate([220.0, 261.63, 196.0, 246.94]):
        add(music, tone(f0, 3.2, 1.2, (1, 0.3, 0.1)), i * 3.0 + 0.3, 0.06)
    # riser into the drop
    rl = 0.9
    m = int(SR * rl)
    sweep = rng_a.normal(0, 1, m) * np.linspace(0, 1, m) ** 2
    add(sfx, sweep * 0.5, DROP - rl, 0.35)
    add(sfx, np.sin(2 * np.pi * np.cumsum(np.linspace(200, 900, m)) / SR) * np.linspace(0, 1, m) ** 2, DROP - rl, 0.08)
    # the drop
    add(music, kick, DROP, 1.0)
    add(music, crash, DROP, 0.22)

    # groove: 112 bpm from the drop to the end, with a stop before "We're ready!"
    bpm = 112
    beat = 60 / bpm
    chords = [(220.0, 277.18, 329.63), (185.0, 220.0, 277.18), (146.83, 185.0, 220.0), (164.81, 207.65, 246.94)]
    plucks = {fr: k.pluck(fr * 2, 0.45, 0.35) for c in chords for fr in c}
    stop_from, stop_to = T["r1"] - 0.55, T["r1"]
    t_ = DROP + beat
    i = 0
    while t_ < TOTAL - 0.8:
        bar = (i // 4) % 4
        b = i % 4
        chord = chords[bar]
        if not (stop_from <= t_ < stop_to):
            hot = t_ >= ROLL - 0.3
            add(music, kick, t_, 0.75 if b in (0, 2) else 0.4)
            if b in (1, 3):
                add(music, clap, t_, 0.28 if hot else 0.2)
            for s16 in range(4):
                add(music, hat, t_ + s16 * beat / 4, 0.06 if s16 % 2 else 0.03)
            bass = np.sin(2 * np.pi * (chord[0] / 2) * np.arange(int(SR * beat)) / SR) * k.env(int(SR * beat), 0.005, 0.22)
            add(music, bass, t_, 0.4)
            for e8, fr in enumerate((chord[1], chord[2])):
                add(music, plucks[fr], t_ + (e8 + 0.5) * beat / 2, 0.2)
            if hot and b == 3:  # extra percussion in the roll call and finale
                add(music, tone(196, 0.25, 0.08), t_ + beat / 2, 0.25)
        t_ += beat
        i += 1
    add(music, crash, T["r1"], 0.3)
    add(music, kick, T["r1"], 1.0)

    # sound effects
    pop = tone(880, 0.12, 0.03, (1, 0.4))
    for cid in ("b1", "k1", "b2", "k2"):
        add(sfx, pop, T[cid] + 0.02, 0.25)
    for w in ("Tap", "Place", "Done"):
        add(sfx, tone(660, 0.15, 0.05, (1, 0.5)), word_time("n3", w), 0.2)
    for i, w in enumerate(("Accepted", "Cooking", "On")):
        add(sfx, tone(1046.5 * 2 ** (i * 2 / 12), 0.6, 0.18, (1, 0.3)), word_time("n4", w), 0.2)
    add(sfx, tone(1318.5, 0.5, 0.2) , T["b3"], 0.3)  # ding-dong
    add(sfx, tone(1046.5, 0.8, 0.3), T["b3"] + 0.22, 0.3)
    add(sfx, tone(1568, 0.6, 0.2, (1, 0.5)), word_time("n5", "cash"), 0.25)
    for j in range(7):
        add(sfx, pop, T["n6"] + 0.3 + j * 0.3, 0.15)
    for i in range(13):
        add(sfx, tone(660 + i * 30, 0.15, 0.04), T[f"c{i:02d}"], 0.15)
    for j in range(14):
        add(sfx, pop, T["r1"] + j * 0.12, 0.12)

    level = np.convolve(np.abs(vo), np.ones(int(SR * 0.2)) / int(SR * 0.2), mode="same")
    duck = 1 - 0.5 * np.clip(level / 0.05, 0, 1)
    fade = np.ones(n)
    fo = int(SR * 1.0)
    fade[-fo:] = np.linspace(1, 0, fo)
    mixdown = vo * 1.05 + music * duck * 0.6 * fade + sfx * fade
    return mixdown / max(np.max(np.abs(mixdown)), 1e-6) * 0.89

def main():
    print("timeline:", {kk: round(v, 2) for kk, v in T.items() if not kk.startswith("c")}, "roll", round(ROLL, 2), "end card", round(END_CARD, 2))
    if END_CARD > TOTAL - 1.0:
        print("WARNING: timeline too long", END_CARD)
    if "--stills" in sys.argv:
        out = HERE / "stills2"
        out.mkdir(exist_ok=True)
        marks = {"chat": T["b2"] + 2.5, "drop1": DROP + 0.6, "drop2": T["n2"] + 2.5, "order": word_time("n3", "Place") + 0.4,
                 "track": T["b3"] + 0.7, "cash": T["n5"] + 2.3, "kitchens": T["n6"] + 3.6, "roll": T["c12"] + 0.5,
                 "finale1": T["n7"] + 2.6, "finale2": T["r2"] + 1.4}
        for i, (name, tt) in enumerate(marks.items()):
            render_frame(tt).convert("RGB").resize((960, 540), Image.LANCZOS).save(out / f"{i:02d}_{name}.png")
        return
    audio_path = HERE / "mix2.wav"
    k.write_wav(audio_path, build_audio())
    out = HERE / "cophinus-launch-mockup-v2.mp4"
    proc = subprocess.Popen(
        [imageio_ffmpeg.get_ffmpeg_exe(), "-y", "-loglevel", "error", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{W}x{H}", "-r", str(FPS), "-i", "-",
         "-i", str(audio_path), "-c:v", "libx264", "-preset", "medium", "-crf", "19", "-pix_fmt", "yuv420p",
         "-c:a", "aac", "-b:a", "192k", "-shortest", "-movflags", "+faststart", str(out)],
        stdin=subprocess.PIPE,
    )
    for i in range(int(TOTAL * FPS)):
        proc.stdin.write(render_frame(i / FPS).convert("RGB").tobytes())
        if i % 300 == 0:
            print(f"frame {i}", flush=True)
    proc.stdin.close()
    proc.wait()
    print("done:", out, round(out.stat().st_size / 1e6, 1), "MB")

if __name__ == "__main__":
    main()
