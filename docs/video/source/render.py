"""
Cophinus launch film, mock-up. 60 s, 1920x1080, 30 fps.

Every frame is drawn here from the brand's own palette, type and assets, so
the film looks like the product. Audio: neural voiceover (voice.py) + a music
bed and sound effects synthesised below, so nothing needs licensing.

    venv/Scripts/python render.py            -> cophinus-launch-mockup.mp4
    venv/Scripts/python render.py --stills   -> one PNG per scene for review
"""
from __future__ import annotations

import json
import math
import pathlib
import subprocess
import sys
import wave

import imageio_ffmpeg
import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont

HERE = pathlib.Path(__file__).parent
REPO = pathlib.Path(r"C:\Users\George T. Barclay\OneDrive\Desktop\ChopDrop\ChopDrop-Frontend")
ASSETS = REPO / "src" / "assets"
FONTS = REPO / "node_modules" / "@fontsource-variable"

W, H, FPS, TOTAL = 1920, 1080, 30, 60.0
SR = 48000

# ---------------------------------------------------------------- palette
C = {
    "f950": (8, 43, 23), "f900": (12, 61, 33), "f800": (15, 77, 42), "f700": (20, 98, 53),
    "leaf500": (111, 182, 62), "leaf100": (228, 242, 216), "leaf50": (243, 248, 238),
    "b600": (184, 95, 18), "b500": (217, 119, 30), "pepper": (245, 183, 0),
    "tomato": (196, 42, 28), "ink": (22, 36, 27), "ink6": (78, 92, 82), "ink4": (130, 142, 133),
    "white": (255, 255, 255), "line": (214, 226, 205),
}

# ---------------------------------------------------------------- easing
def clamp(x, a=0.0, b=1.0):
    return a if x < a else b if x > b else x

def prog(u, start, dur):
    return clamp((u - start) / dur) if dur > 0 else float(u >= start)

def out_expo(x):
    return 1.0 if x >= 1 else 1 - 2 ** (-10 * x)

def in_expo(x):
    return 0.0 if x <= 0 else 2 ** (10 * x - 10)

def in_out(x):
    return 0.5 - 0.5 * math.cos(math.pi * clamp(x))

def out_back(x, s=1.7):
    x = clamp(x) - 1
    return 1 + (s + 1) * x ** 3 + s * x ** 2

def spring(x, damping=6.0, freq=2.2):
    """0 -> 1 with an overshoot that settles, like a dropped object."""
    if x <= 0:
        return 0.0
    return 1 - math.exp(-damping * x) * math.cos(2 * math.pi * freq * x)

def lerp(a, b, t):
    return a + (b - a) * t

def mix(c1, c2, t):
    return tuple(int(round(lerp(a, b, t))) for a, b in zip(c1, c2))

# ---------------------------------------------------------------- fonts
_font_cache: dict = {}

def display(size: int, wght: int = 800, wdth: int = 84) -> ImageFont.FreeTypeFont:
    key = ("d", size, wght, wdth)
    if key not in _font_cache:
        f = ImageFont.truetype(str(FONTS / "bricolage-grotesque/files/bricolage-grotesque-latin-standard-normal.woff2"), size)
        f.set_variation_by_axes([96, wght, wdth])
        _font_cache[key] = f
    return _font_cache[key]

def body(size: int, wght: int = 500) -> ImageFont.FreeTypeFont:
    key = ("b", size, wght)
    if key not in _font_cache:
        f = ImageFont.truetype(str(FONTS / "figtree/files/figtree-latin-wght-normal.woff2"), size)
        f.set_variation_by_axes([wght])
        _font_cache[key] = f
    return _font_cache[key]

# ---------------------------------------------------------------- images
def load_rgba(path) -> Image.Image:
    return Image.open(path).convert("RGBA")

MARK = load_rgba(ASSETS / "brand/cophinus-mark.webp")
TOTE = load_rgba(ASSETS / "images/cophinus-tote.webp")
PLATTER = load_rgba(ASSETS / "images/hero-platter.webp")

def circle_crop(img: Image.Image, cx, cy, r, size) -> Image.Image:
    box = (cx - r, cy - r, cx + r, cy + r)
    c = img.crop(box).resize((size, size), Image.LANCZOS)
    mask = Image.new("L", (size * 4, size * 4), 0)
    ImageDraw.Draw(mask).ellipse((0, 0, size * 4 - 1, size * 4 - 1), fill=255)
    c.putalpha(mask.resize((size, size), Image.LANCZOS))
    return c

DISHES = [  # stew bowl, ndolé greens, grilled fish, plantains (coords in the 1400x933 photo)
    circle_crop(PLATTER, 380, 340, 165, 230),
    circle_crop(PLATTER, 680, 470, 185, 230),
    circle_crop(PLATTER, 450, 650, 230, 230),
    circle_crop(PLATTER, 880, 585, 180, 230),
]
PLATE = circle_crop(PLATTER, 600, 470, 420, 460)

_scaled: dict = {}

def scaled(img: Image.Image, w: int, key: str) -> Image.Image:
    w = max(2, int(w))
    k = (key, w)
    if k not in _scaled:
        if len(_scaled) > 400:
            _scaled.clear()
        h = max(2, int(img.height * w / img.width))
        _scaled[k] = img.resize((w, h), Image.LANCZOS)
    return _scaled[k]

def paste_center(frame: Image.Image, img: Image.Image, cx, cy, alpha=1.0, rotate=0.0):
    if alpha <= 0.002:
        return
    if rotate:
        img = img.rotate(rotate, resample=Image.BICUBIC, expand=True)
    if alpha < 0.999:
        img = img.copy()
        a = img.getchannel("A").point(lambda v: int(v * alpha))
        img.putalpha(a)
    frame.alpha_composite(img, (int(cx - img.width / 2), int(cy - img.height / 2)))

# ---------------------------------------------------------------- drawing helpers
def text(frame, s, font, xy, fill, alpha=1.0, anchor="la"):
    if alpha <= 0.002 or not s:
        return
    d = ImageDraw.Draw(frame)
    l, t, r, b = d.textbbox(xy, s, font=font, anchor=anchor)
    l, t, r, b = math.floor(l), math.floor(t), math.ceil(r), math.ceil(b)
    layer = Image.new("RGBA", (r - l + 8, b - t + 8), (0, 0, 0, 0))
    ImageDraw.Draw(layer).text((xy[0] - l + 4, xy[1] - t + 4), s, font=font, fill=fill + (int(255 * alpha),), anchor=anchor)
    frame.alpha_composite(layer, (l - 4, t - 4))

def text_width(s, font):
    return font.getlength(s)

def rrect(frame, box, radius, fill, alpha=1.0, outline=None, width=0):
    if alpha <= 0.002:
        return
    l, t, r, b = [int(v) for v in box]
    if r - l < 2 or b - t < 2:
        return  # too small to see; also keeps Pillow from rejecting a zero-size box
    layer = Image.new("RGBA", (r - l, b - t), (0, 0, 0, 0))
    ImageDraw.Draw(layer).rounded_rectangle(
        (0, 0, r - l - 1, b - t - 1), radius=radius, fill=(fill + (int(255 * alpha),)) if fill else None,
        outline=(outline + (int(255 * alpha),)) if outline else None, width=width,
    )
    frame.alpha_composite(layer, (l, t))

def ellipse(frame, cx, cy, r, fill, alpha=1.0, outline=None, width=0):
    rrect(frame, (cx - r, cy - r, cx + r, cy + r), int(r), fill, alpha, outline, width)

_shadow_cache: dict = {}

def shadow(frame, box, radius, blur=40, strength=0.35, offset=(0, 24)):
    l, t, r, b = [int(v) for v in box]
    key = (r - l, b - t, radius, blur)
    if key not in _shadow_cache:
        pad = blur * 2
        s = Image.new("RGBA", (r - l + pad * 2, b - t + pad * 2), (0, 0, 0, 0))
        ImageDraw.Draw(s).rounded_rectangle((pad, pad, pad + r - l, pad + b - t), radius=radius, fill=(0, 20, 8, 255))
        _shadow_cache[key] = (s.filter(ImageFilter.GaussianBlur(blur)), pad)
    s, pad = _shadow_cache[key]
    s = s.copy()
    s.putalpha(s.getchannel("A").point(lambda v: int(v * strength)))
    frame.alpha_composite(s, (l - pad + offset[0], t - pad + offset[1]))

def new_frame(color) -> Image.Image:
    return Image.new("RGBA", (W, H), color + (255,))

# ---------------------------------------------------------------- the weave
ROWS, COLS = 7, 11
CELL_H = H / ROWS
COL_W = W / COLS

def _strip(w, h, color, vertical):
    a = np.zeros((h, w, 4), np.uint8)
    a[..., :3] = color
    a[..., 3] = 255
    n = w if vertical else h
    g = np.linspace(0, 1, n)
    shade = np.where(g < 0.3, 0.14 * (1 - g / 0.3), 0) - np.where(g > 0.7, 0.24 * (g - 0.7) / 0.3, 0)
    shade = shade[None, :, None] if vertical else shade[:, None, None]
    rgb = a[..., :3].astype(np.float32)
    rgb = np.where(shade > 0, rgb + (255 - rgb) * shade, rgb * (1 + shade))
    a[..., :3] = np.clip(rgb, 0, 255).astype(np.uint8)
    return Image.fromarray(a, "RGBA")

ROW_IMG = [_strip(W, math.ceil(CELL_H) + 1, C["b500"], False), _strip(W, math.ceil(CELL_H) + 1, C["b600"], False)]
CELL_IMG = [_strip(math.ceil(COL_W) + 1, math.ceil(CELL_H) + 1, C["f800"], True), _strip(math.ceil(COL_W) + 1, math.ceil(CELL_H) + 1, C["f700"], True)]

def weave(frame, build: float, leave: float = 0.0):
    """build 0->1 weaves the strips in; leave 0->1 pulls them back out."""
    for r in range(ROWS):
        y = int(r * CELL_H)
        if leave > 0:
            p = in_expo(clamp(leave * 1.25 - abs(r - (ROWS - 1) / 2) * 0.04))
            x = int((1 if r % 2 == 0 else -1) * p * W * 1.05)
            frame.alpha_composite(ROW_IMG[r % 2], (x, y))
        else:
            p = out_expo(clamp(build * 1.6 - r * 0.07))
            w = int(W * p)
            if w > 0:
                strip = ROW_IMG[r % 2].crop((0, 0, w, ROW_IMG[0].height)) if r % 2 == 0 else ROW_IMG[r % 2].crop((W - w, 0, W, ROW_IMG[0].height))
                frame.alpha_composite(strip, (0 if r % 2 == 0 else W - w, y))
    for c in range(COLS):
        x = int(c * COL_W)
        from_top = c % 2 == 0
        if leave > 0:
            p = in_expo(clamp(leave * 1.25 - abs(c - (COLS - 1) / 2) * 0.03))
            dy = int((-1 if from_top else 1) * p * H * 1.05)
            reveal = H
        else:
            p = out_expo(clamp(build * 1.6 - 0.35 - c * 0.05))
            dy = 0
            reveal = H * p
        for r in range(ROWS):
            if (r + c) % 2:
                continue  # the warp passes under this row
            y0 = r * CELL_H
            if from_top and y0 > reveal:
                continue
            if not from_top and y0 + CELL_H < H - reveal:
                continue
            frame.alpha_composite(CELL_IMG[c % 2], (x, int(y0) + dy))

def basket_circle(frame, cx, cy, radius, scale, alpha=1.0):
    if scale <= 0.01:
        return
    r = radius * scale
    ellipse(frame, cx, cy, r + 14 * scale, C["f950"], 0.35 * alpha)
    ellipse(frame, cx, cy, r, C["f950"], alpha)

def wordmark(frame, cx, cy, u, start, size=120, color=None):
    """'Cophinus' with each letter dropping in on a spring."""
    color = color or C["leaf50"]
    f = display(size, 800, 82)
    word = "Cophinus"
    total = text_width(word, f)
    x = cx - total / 2
    for i, ch in enumerate(word):
        p = spring(prog(u, start + i * 0.055, 0.9), 5.5, 1.6)
        a = clamp(prog(u, start + i * 0.055, 0.12))
        text(frame, ch, f, (x, cy - (1 - p) * 140), color, a, anchor="ls")
        x += text_width(ch, f)

# ---------------------------------------------------------------- icons (flat, drawn)
def car(frame, cx, cy, s, color, alpha):
    rrect(frame, (cx - 70 * s, cy - 22 * s, cx + 70 * s, cy + 22 * s), int(16 * s), color, alpha)
    rrect(frame, (cx - 40 * s, cy - 48 * s, cx + 36 * s, cy - 14 * s), int(14 * s), color, alpha)
    for wx in (-40, 40):
        ellipse(frame, cx + wx * s, cy + 24 * s, 15 * s, C["f950"], alpha)

def person(frame, cx, cy, s, color, alpha):
    ellipse(frame, cx, cy - 46 * s, 20 * s, color, alpha)
    rrect(frame, (cx - 26 * s, cy - 20 * s, cx + 26 * s, cy + 50 * s), int(22 * s), color, alpha)

def clock(frame, cx, cy, r, color, alpha, spin):
    ellipse(frame, cx, cy, r, None, alpha, outline=color, width=10)
    d = ImageDraw.Draw(frame)
    for ang, length, wdt in ((spin * 12, 0.75, 9), (spin, 0.5, 12)):
        a = math.radians(ang - 90)
        d.line((cx, cy, cx + math.cos(a) * r * length, cy + math.sin(a) * r * length), fill=color + (int(255 * alpha),), width=wdt)
    ellipse(frame, cx, cy, 10, color, alpha)

def check(frame, cx, cy, r, p, color, width=18):
    pts = [(-0.45, 0.02), (-0.12, 0.33), (0.5, -0.32)]
    pts = [(cx + x * r, cy + y * r) for x, y in pts]
    d = ImageDraw.Draw(frame)
    seg1 = math.dist(pts[0], pts[1])
    seg2 = math.dist(pts[1], pts[2])
    L = (seg1 + seg2) * p
    if L <= 0:
        return
    if L <= seg1:
        t = L / seg1
        d.line((pts[0], (lerp(pts[0][0], pts[1][0], t), lerp(pts[0][1], pts[1][1], t))), fill=color + (255,), width=width, joint="curve")
    else:
        t = (L - seg1) / seg2
        d.line((pts[0], pts[1], (lerp(pts[1][0], pts[2][0], t), lerp(pts[1][1], pts[2][1], t))), fill=color + (255,), width=width, joint="curve")

# ---------------------------------------------------------------- phone mock
PH_W, PH_H = 430, 880

def phone(frame, cx, cy, screen_fn, u, alpha=1.0):
    l, t = cx - PH_W / 2, cy - PH_H / 2
    shadow(frame, (l, t, l + PH_W, t + PH_H), 64, blur=50, strength=0.45 * alpha)
    rrect(frame, (l, t, l + PH_W, t + PH_H), 64, (14, 20, 16), alpha)
    sl, st, sw, sh = l + 16, t + 16, PH_W - 32, PH_H - 32
    screen = Image.new("RGBA", (int(sw), int(sh)), C["leaf50"] + (255,))
    screen_fn(screen, u)
    mask = Image.new("L", screen.size, 0)
    ImageDraw.Draw(mask).rounded_rectangle((0, 0, screen.width - 1, screen.height - 1), radius=50, fill=int(255 * alpha))
    screen.putalpha(mask)
    frame.alpha_composite(screen, (int(sl), int(st)))
    rrect(frame, (cx - 60, t + 26, cx + 60, t + 56), 15, (14, 20, 16), alpha)

def app_bar(s, title=None, badge=0, bump=0.0):
    rrect(s, (0, 0, s.width, 120), 0, C["leaf50"])
    paste_center(s, scaled(MARK, 64, "mk64"), 52, 82)
    text(s, title or "Cophinus", display(30, 800, 82), (92, 94), C["f800"], anchor="ls")
    bx, by = s.width - 52, 80
    ellipse(s, bx, by, 26 + 4 * bump, C["f800"])
    rrect(s, (bx - 10, by - 6, bx + 10, by + 10), 3, C["leaf50"])
    if badge:
        ellipse(s, bx + 20, by - 20, 15 + 5 * bump, C["pepper"])
        text(s, str(badge), body(18, 800), (bx + 20, by - 20), C["ink"], anchor="mm")

# ---------------------------------------------------------------- timeline
VO = json.loads((HERE / "vo" / "durations.json").read_text(encoding="utf-8"))
ORDER = [k for k, _ in VO["lines"]]
LEAD, TAIL = 0.45, 1.7
speech = sum(VO["durations"].values())
GAP = (TOTAL - LEAD - TAIL - speech) / (len(ORDER) - 1)
START, LEN = {}, {}
t = LEAD
for i, k in enumerate(ORDER):
    START[k] = t
    t += VO["durations"][k] + (GAP if i < len(ORDER) - 1 else 0)
for i, k in enumerate(ORDER):
    LEN[k] = (START[ORDER[i + 1]] if i + 1 < len(ORDER) else TOTAL) - START[k]
START["craving"] = 0.0  # picture starts at frame 0; the voice comes in at LEAD
LEN["craving"] = START["struggle"]

# ---------------------------------------------------------------- scenes
def s_craving(f, u, L):
    v = u - LEAD
    p_in = out_back(prog(u, 0.15, 0.9), 1.3)
    slide = in_out(prog(v, 2.2, 1.8))
    cx, cy = lerp(W / 2, 1520, slide), lerp(H / 2 - 10, 560, slide)
    scale = lerp(p_in, 0.55, slide)
    # the long road between you and the food
    if slide > 0:
        d = ImageDraw.Draw(f)
        x0 = 330
        x1 = lerp(x0, cx - 140, slide)
        dash = 34
        x = x0
        while x < x1:
            d.line((x, 560, min(x + dash * 0.55, x1), 560), fill=C["leaf100"] + (150,), width=8)
            x += dash
        ellipse(f, x0, 560, 26 * slide, C["b500"])
        ellipse(f, x0, 560, 10 * slide, C["leaf50"])
    if scale > 0.01:
        plate = scaled(PLATE, 460 * scale, "plate")
        paste_center(f, plate, cx, cy)
        for i in range(3):  # steam
            ph = (u * 0.7 + i * 0.33) % 1
            sx = cx - 70 + i * 70
            pts = [(sx + math.sin(ph * 6 + k * 0.8) * 12, cy - 250 * scale - ph * 120 - k * 18) for k in range(6)]
            ImageDraw.Draw(f).line(pts, fill=(255, 255, 255, int(110 * math.sin(math.pi * ph) * scale)), width=7, joint="curve")

def s_struggle(f, u, L):
    gray = prog(u, 0, 1.5)
    f.paste(mix(C["f950"], (34, 40, 37), gray) + (255,), (0, 0, W, H))
    col = mix(C["leaf100"], (150, 158, 154), gray)
    beats = [0.1, 1.15, 2.4]
    for i, b in enumerate(beats):
        p = out_back(prog(u, b, 0.55))
        a = clamp(prog(u, b, 0.2))
        x = 420 + i * 540
        if i == 0:
            jit = math.sin(u * 40) * 3 * (1 - gray * 0.5)
            for k in range(3):
                car(f, x - 150 + k * 150 + jit * (k - 1), 560, 0.85 * p, col, a)
        elif i == 1:
            for k in range(5):
                person(f, x - 180 + k * 90, 570 + (k % 2) * 6, 0.85 * p, col, a)
        else:
            clock(f, x, 550, 120 * p, col, a, spin=u * 900)
    out = in_expo(prog(u, L - 0.35, 0.35))
    if out > 0:
        rrect(f, (0, 0, W, H), 0, (0, 0, 0), out * 0.6)

def s_turn(f, u, L):
    weave(f, prog(u, 0.0, 1.25))
    p = out_expo(prog(u, 1.55, 0.7))
    if p > 0:
        bw = 1240
        x = lerp(-bw, (W - bw) / 2, p)
        shadow(f, (x, 430, x + bw, 650), 110, blur=40, strength=0.5)
        rrect(f, (x, 430, x + bw, 650), 110, C["f950"])
        text(f, "Coming to Cameroon.", display(110, 800, 82), (x + bw / 2, 578), C["leaf50"], anchor="ms")

def s_promise(f, u, L):
    weave(f, 1.0)
    band = in_expo(prog(u, 0.0, 0.4))
    if band < 1:
        bw = 1240
        x = lerp((W - bw) / 2, W + 40, band)
        rrect(f, (x, 430, x + bw, 650), 110, C["f950"])
        text(f, "Coming to Cameroon.", display(110, 800, 82), (x + bw / 2, 578), C["leaf50"], anchor="ms")
    basket_circle(f, W / 2, H / 2, 330, out_expo(prog(u, 0.15, 0.6)))
    drop = spring(prog(u, 0.3, 1.1), 5, 1.5)
    paste_center(f, scaled(MARK, 250, "mk250"), W / 2, lerp(-200, H / 2 - 95, drop), alpha=clamp(prog(u, 0.3, 0.1)), rotate=(1 - drop) * 18)
    wordmark(f, W / 2, H / 2 + 105, u, 0.55, size=124)
    text(f, "The market in one basket", body(36, 500), (W / 2, H / 2 + 170), C["leaf100"], out_expo(prog(u, 1.4, 0.6)), anchor="ms")

def s_market(f, u, L):
    f.paste(C["leaf50"] + (255,), (0, 0, W, H))
    if u < 0.9:
        layer = new_frame(C["leaf50"])
        weave(layer, 1.0, leave=prog(u, 0, 0.9))
        basket_circle(layer, W / 2, H / 2, 330, 1 - out_expo(prog(u, 0, 0.5)))
        f.alpha_composite(layer)
    bx, by = W / 2, 760
    lands = [0.55, 1.25, 1.95, 2.55]  # roughly on each dish the voice names
    wob = 0.0
    for i, land in enumerate(lands):
        p = in_expo(prog(u, land - 0.75, 0.75)) if u < land else 1
        if u < land:
            x = lerp(bx + (i - 1.5) * 260, bx + (i - 1.5) * 50, p)
            y = lerp(-160, by - 90, p)
            paste_center(f, scaled(DISHES[i], 230, f"d{i}"), x, y, rotate=(1 - p) * (40 if i % 2 else -40))
        else:
            k = u - land
            wob += math.exp(-6 * k) * math.sin(k * 26) * 7
    # dishes peeking out of the basket once landed
    for i, land in enumerate(lands):
        if u >= land:
            settle = out_back(prog(u, land, 0.4))
            paste_center(f, scaled(DISHES[i], 170, f"ds{i}"), bx + (i - 1.5) * 70, by - 110 - settle * 20 + (i % 2) * 18)
    paste_center(f, scaled(MARK, 520, "mk520"), bx, by, rotate=wob)
    # then the neighbourhood kitchens around it
    roofs = 8
    for i in range(roofs):
        p = out_back(prog(u, 3.3 + i * 0.12, 0.5))
        if p <= 0:
            continue
        ang = math.pi * (1.05 + i / (roofs - 1) * 0.9)
        rx, ry = bx + math.cos(ang) * 640, by - 120 + math.sin(ang) * 520
        d = ImageDraw.Draw(f)
        lp = clamp(prog(u, 3.4 + i * 0.12, 0.6))
        d.line((rx, ry, lerp(rx, bx, lp * 0.75), lerp(ry, by - 150, lp * 0.75)), fill=C["line"] + (255,), width=5)
        s = 1.0 * p
        rrect(f, (rx - 46 * s, ry - 10 * s, rx + 46 * s, ry + 50 * s), int(10 * s), C["f800"])
        ImageDraw.Draw(f).polygon([(rx - 62 * s, ry - 4 * s), (rx, ry - 54 * s), (rx + 62 * s, ry - 4 * s)], fill=C["b500"] + (255,))
        rrect(f, (rx - 12 * s, ry + 18 * s, rx + 12 * s, ry + 50 * s), int(4 * s), C["pepper"])

def screen_list(s, u):
    app_bar(s)
    text(s, "Kitchens near you", display(40, 800, 84), (30, 190), C["ink"], anchor="ls")
    names = [("Mama Rose Kitchen", "Bonamoussadi, 25 min"), ("Soya Palace", "Akwa, 20 min"), ("Akwa Traditional Foods", "Akwa, 30 min")]
    for i, (n, meta) in enumerate(names):
        y = 230 + i * 200
        a = out_expo(prog(u, 0.1 + i * 0.12, 0.5))
        shadow(s, (24, y + (1 - a) * 40, s.width - 24, y + 180 + (1 - a) * 40), 28, blur=18, strength=0.18 * a, offset=(0, 10))
        rrect(s, (24, y + (1 - a) * 40, s.width - 24, y + 180 + (1 - a) * 40), 28, C["white"], a)
        paste_center(s, scaled(DISHES[(i + 1) % 4], 130, f"thumb{i}"), 100, y + 90 + (1 - a) * 40, alpha=a)
        text(s, n, body(24, 800), (180, y + 82 + (1 - a) * 40), C["ink"], a, anchor="ls")
        text(s, meta, body(19, 500), (180, y + 114 + (1 - a) * 40), C["ink6"], a, anchor="ls")
    tap = prog(u, 1.35, 0.45)
    if 0 < tap < 1:
        ellipse(s, 220, 320, 30 + tap * 120, C["f800"], 0.25 * (1 - tap))

def screen_kitchen(s, u, badge, bump):
    paste_center(s, scaled(PLATE, 600, "plate600"), s.width / 2, 120)
    rrect(s, (0, 0, s.width, 300), 0, C["f950"], 0.35)
    text(s, "Mama Rose Kitchen", display(44, 800, 82), (30, 270), C["leaf50"], anchor="ls")
    items = [("Ndolé with plantain", "2,500 XAF"), ("Achu with yellow soup", "2,200 XAF"), ("Grilled fish", "3,000 XAF")]
    for i, (n, pr) in enumerate(items):
        y = 330 + i * 150
        rrect(s, (24, y, s.width - 24, y + 130), 24, C["white"])
        paste_center(s, scaled(DISHES[i if i < 2 else 2], 96, f"k{i}"), 84, y + 65)
        text(s, n, body(22, 800), (150, y + 58), C["ink"], anchor="ls")
        text(s, pr, display(26, 800, 84), (150, y + 94), C["f800"], anchor="ls")
        ellipse(s, s.width - 70, y + 65, 26, C["b500"])
        text(s, "+", body(34, 800), (s.width - 70, y + 64), C["white"], anchor="mm")
    app_bar(s, "", badge, bump)

def screen_checkout(s, u):
    app_bar(s, badge=2)
    text(s, "Your basket", display(44, 800, 84), (30, 200), C["ink"], anchor="ls")
    rrect(s, (24, 240, s.width - 24, 480), 28, C["white"])
    text(s, "2 × Ndolé", body(23, 700), (50, 300), C["ink"], anchor="ls")
    text(s, "5,000 XAF", body(23, 700), (s.width - 50, 300), C["ink"], anchor="rs")
    text(s, "Pickup", body(21, 500), (50, 350), C["ink6"], anchor="ls")
    text(s, "Free", body(21, 500), (s.width - 50, 350), C["ink6"], anchor="rs")
    text(s, "Pay in cash", body(23, 700), (50, 440), C["ink"], anchor="ls")
    text(s, "5,000 XAF", display(34, 800, 84), (s.width - 50, 442), C["f800"], anchor="rs")
    pressed = prog(u, 0.7, 0.15)
    done = out_expo(prog(u, 0.95, 0.5))
    y = 560
    rrect(s, (24, y, s.width - 24, y + 96), 26, mix(C["b500"], C["f800"], done))
    if done < 0.5:
        text(s, "Place order", body(28, 800), (s.width / 2, y + 60), C["white"], 1 - done * 2, anchor="ms")
    else:
        check(s, s.width / 2, y + 48, 40, prog(u, 1.1, 0.4), C["white"], width=10)
    if 0 < pressed < 1:
        ellipse(s, s.width / 2, y + 48, 40 + pressed * 160, C["white"], 0.3 * (1 - pressed))
    text(s, "Order placed. The kitchen has it.", body(22, 600), (s.width / 2, 720), C["f800"], done, anchor="ms")

def s_order(f, u, L):
    f.paste(C["leaf50"] + (255,), (0, 0, W, H))
    a = out_expo(prog(u, 0, 0.6))
    text(f, "Order in", display(120, 800, 82), (180, 470), C["ink"], a, anchor="ls")
    text(f, "seconds.", display(120, 800, 82), (180, 590), C["f800"], a, anchor="ls")
    py = lerp(H + 500, H / 2, out_expo(prog(u, 0, 0.8)))

    def screen(s, uu):
        if uu < 1.9:
            screen_list(s, uu)
        elif uu < 3.9:
            k = uu - 1.9
            adds = [0.6, 1.25]
            badge = sum(1 for t0 in adds if k > t0 + 0.55)
            bump = max([math.exp(-8 * (k - t0 - 0.55)) for t0 in adds if k > t0 + 0.55] or [0])
            layer = Image.new("RGBA", s.size, C["leaf50"] + (255,))
            screen_kitchen(layer, k, badge, bump)
            for t0 in adds:  # a dish flies to the basket
                fp = prog(k, t0, 0.55)
                if 0 < fp < 1:
                    e = in_out(fp)
                    x, y = lerp(s.width - 70, s.width - 52, e), lerp(395, 80, e) - math.sin(math.pi * e) * 120
                    paste_center(layer, scaled(DISHES[1], int(lerp(90, 30, e)), f"fly{int(lerp(90, 30, e))}"), x, y)
            slide = 1 - out_expo(clamp(k / 0.45))
            s.alpha_composite(layer, (int(slide * s.width), 0))
        else:
            k = uu - 3.9
            layer = Image.new("RGBA", s.size, C["leaf50"] + (255,))
            screen_checkout(layer, k)
            slide = 1 - out_expo(clamp(k / 0.45))
            s.alpha_composite(layer, (int(slide * s.width), 0))

    phone(f, 1320, py, screen, u)

STEPS = ["Accepted", "Cooking", "Ready", "On the way"]

def s_track(f, u, L):
    f.paste(C["leaf50"] + (255,), (0, 0, W, H))
    a = out_expo(prog(u, 0, 0.5))
    text(f, "Watch it", display(120, 800, 82), (180, 470), C["ink"], a, anchor="ls")
    text(f, "move.", display(120, 800, 82), (180, 590), C["f800"], a, anchor="ls")
    times = [1.35, 1.95, 2.55, 3.15]

    def screen(s, uu):
        app_bar(s, badge=0)
        current = sum(1 for t0 in times if uu >= t0)
        head = ["Waiting for the kitchen", "The kitchen has it", "Your food is cooking", "Packed and ready", "On the way to you"][current]
        text(s, head, display(36, 800, 84), (30, 200), C["ink"], anchor="ls")
        x0, y0, gap = 70, 290, 120
        rrect(s, (x0 - 3, y0, x0 + 3, y0 + gap * 3), 3, C["leaf100"])
        fill = 0.0
        for i, t0 in enumerate(times[1:], start=1):
            fill += in_out(prog(uu, t0 - 0.3, 0.3))
        if fill > 0:
            rrect(s, (x0 - 3, y0, x0 + 3, y0 + gap * min(3, fill)), 3, C["f800"])
        for i, label in enumerate(STEPS):
            y = y0 + i * gap
            on = prog(uu, times[i], 0.25)
            pop = out_back(on)
            ellipse(s, x0, y, 26, mix(C["white"], C["f800"], on), outline=C["line"] if on < 0.5 else None, width=3)
            if on > 0:
                check(s, x0, y, 22 * max(pop, 0.01), on, C["white"], width=5)
            text(s, label, body(28, 700 if on else 500), (x0 + 60, y + 10), C["ink"] if on else C["ink4"], anchor="ls")
        rrect(s, (24, 790, s.width - 24, 830), 20, C["leaf100"])
        text(s, "Simulated view, not live GPS", body(17, 600), (s.width / 2, 816), C["ink6"], anchor="ms")

    phone(f, 1320, H / 2, screen, u)

def s_cash(f, u, L):
    f.paste(C["f900"] + (255,), (0, 0, W, H))
    p = out_expo(prog(u, 0.0, 0.9))
    tote_x = lerp(W + 300, 1150, p)
    paste_center(f, scaled(TOTE, 420, "tote420"), tote_x, 560, rotate=-4)
    note_x = lerp(-300, 760, p)
    sh = math.sin(u * 3) * 4
    rrect(f, (note_x - 170, 470 + sh, note_x + 170, 650 + sh), 18, (226, 200, 120))
    rrect(f, (note_x - 152, 488 + sh, note_x + 152, 632 + sh), 12, None, outline=(150, 120, 50), width=4)
    text(f, "5,000", display(64, 800, 84), (note_x, 584 + sh), (90, 70, 20), anchor="ms")
    text(f, "XAF", body(22, 800), (note_x, 620 + sh), (90, 70, 20), anchor="ms")
    c = out_back(prog(u, 1.2, 0.5))
    if c > 0:
        ellipse(f, W / 2 - 15, 300, 86 * c, C["leaf500"])
        check(f, W / 2 - 15, 300, 62 * c, prog(u, 1.4, 0.5), C["white"], width=16)
    text(f, "Pay cash when it arrives.", display(84, 800, 84), (W / 2, 880), C["leaf50"], out_expo(prog(u, 1.0, 0.6)), anchor="ms")

COLUMNS = ["New", "Cooking", "Ready", "Handed over"]

def s_kitchens(f, u, L):
    f.paste(C["leaf50"] + (255,), (0, 0, W, H))
    rrect(f, (0, 0, W, 96), 0, C["f950"])
    paste_center(f, scaled(MARK, 74, "mk74"), 80, 48)
    text(f, "Mama Rose Kitchen", body(26, 700), (140, 58), C["leaf50"], anchor="ls")
    ellipse(f, W - 140, 48, 18, C["leaf500"])
    text(f, "Open", body(24, 700), (W - 105, 57), C["leaf50"], anchor="ls")
    text(f, "Sell on Cophinus.", display(92, 800, 82), (110, 220), C["ink"], out_expo(prog(u, 0, 0.6)), anchor="ls")
    cw, gap, top = 400, 30, 290
    x0 = (W - (cw * 4 + gap * 3)) / 2
    for i, name in enumerate(COLUMNS):
        x = x0 + i * (cw + gap)
        rrect(f, (x, top, x + cw, 1030), 34, C["leaf100"])
        text(f, name, body(28, 800), (x + 28, top + 52), C["ink"], anchor="ls")
    # one live ticket travelling across, plus a couple of quiet ones
    for (col, row, label) in [(1, 1, "CD-2481"), (2, 1, "CD-2477")]:
        x = x0 + col * (cw + gap) + 18
        y = top + 90 + row * 200
        rrect(f, (x, y, x + cw - 36, y + 170), 24, C["white"])
        text(f, label, body(24, 800), (x + 24, y + 44), C["ink"], anchor="ls")
        text(f, "1× Achu with yellow soup", body(20, 500), (x + 24, y + 84), C["ink6"], anchor="ls")
    moves = [1.0, 2.1, 3.2]
    col = 0.0
    for m in moves:
        col += out_expo(prog(u, m, 0.6))
    x = x0 + col * (cw + gap) + 18
    y = top + 90 + math.sin(math.pi * (col % 1)) * -30
    shadow(f, (x, y, x + cw - 36, y + 180), 24, blur=26, strength=0.28, offset=(0, 18))
    rrect(f, (x, y, x + cw - 36, y + 180), 24, C["white"], outline=C["b500"] if col < 0.5 else None, width=4)
    text(f, "CD-2493", body(26, 800), (x + 24, y + 46), C["ink"], anchor="ls")
    text(f, "2× Ndolé with plantain", body(20, 500), (x + 24, y + 86), C["ink6"], anchor="ls")
    labels = ["Accept", "Start cooking", "Food is ready", "Close order"]
    btn = labels[min(3, int(col + 0.5))]
    rrect(f, (x + 24, y + 110, x + cw - 60, y + 160), 16, C["b500"] if col < 0.5 else C["f800"])
    text(f, btn, body(22, 800), (x + (cw - 36) / 2, y + 143), C["white"], anchor="ms")
    for m in moves:  # a tap before each move
        tp = prog(u, m - 0.25, 0.3)
        if 0 < tp < 1:
            cx = x + (cw - 36) / 2
            ellipse(f, cx, y + 135, 20 + tp * 70, C["f800"], 0.25 * (1 - tp))

CITIES = [  # in the order they are spoken, with real coordinates
    ("Douala", 4.05, 9.70), ("Yaoundé", 3.87, 11.52), ("Buea", 4.16, 9.24), ("Limbe", 4.02, 9.21), ("Kumba", 4.64, 9.45),
    ("Bamenda", 5.96, 10.15), ("Bafoussam", 5.48, 10.42), ("Kribi", 2.94, 9.91), ("Edéa", 3.80, 10.13), ("Bertoua", 4.58, 13.68),
    ("Ngaoundéré", 7.32, 13.58), ("Garoua", 9.30, 13.40), ("Maroua", 10.59, 14.32),
]
# label offsets (dx, dy, anchor) so the crowded south-west stays readable
LABELS = {
    "Buea": (-20, -14, "rs"), "Limbe": (-20, 30, "rs"), "Kumba": (-20, 4, "rs"), "Douala": (20, -8, "ls"),
    "Edéa": (20, 30, "ls"), "Kribi": (20, 10, "ls"), "Bamenda": (-20, 4, "rs"), "Bafoussam": (20, 10, "ls"),
}

def geo(lat, lon):
    x = 260 + (lon - 8.9) / (14.6 - 8.9) * 900
    y = 1030 - (lat - 2.6) / (10.9 - 2.6) * 960
    return x, y

def s_cities(f, u, L):
    f.paste(C["f950"] + (255,), (0, 0, W, H))
    text(f, "From Douala", display(96, 800, 82), (1310, 470), C["leaf50"], out_expo(prog(u, 0, 0.6)), anchor="ls")
    text(f, "to Maroua.", display(96, 800, 82), (1310, 580), C["leaf500"], out_expo(prog(u, 0.1, 0.6)), anchor="ls")
    dur = VO["durations"]["cities"]
    times = [0.25 + i * (dur - 0.9) / (len(CITIES) - 1) for i in range(len(CITIES))]
    shown = sum(1 for t0 in times if u >= t0)
    text(f, f"{shown} cities", body(40, 700), (1310, 660), C["leaf100"], clamp(prog(u, 0.2, 0.4)), anchor="ls")
    d = ImageDraw.Draw(f)
    pts = [geo(lat, lon) for _, lat, lon in CITIES]
    for i in range(1, len(CITIES)):
        lp = in_out(prog(u, times[i] - 0.15, 0.35))
        if lp > 0:
            (x1, y1), (x2, y2) = pts[i - 1], pts[i]
            d.line((x1, y1, lerp(x1, x2, lp), lerp(y1, y2, lp)), fill=C["f700"] + (255,), width=3)
    for i, (name, lat, lon) in enumerate(CITIES):
        p = out_back(prog(u, times[i], 0.45), 2.2)
        if p <= 0:
            continue
        x, y = pts[i]
        glow = math.exp(-3 * max(0.0, u - times[i]))
        ellipse(f, x, y, 30 * glow + 10, C["b500"], 0.35 * glow)
        ellipse(f, x, y, 11 * p, C["b500"])
        dx, dy, anchor = LABELS.get(name, (20, 10, "ls"))
        font = body(32 if name in ("Douala", "Yaoundé") else 27, 700)
        text(f, name, font, (x + dx, y + dy), C["leaf50"], clamp(p), anchor=anchor)

def s_call(f, u, L):
    f.paste(C["f950"] + (255,), (0, 0, W, H))
    weave(f, prog(u, 0.0, 1.0))
    basket_circle(f, W / 2, H / 2, 360, out_expo(prog(u, 0.5, 0.6)))
    drop = spring(prog(u, 0.7, 1.1), 5, 1.5)
    paste_center(f, scaled(MARK, 250, "mk250"), W / 2, lerp(-200, H / 2 - 120, drop), alpha=clamp(prog(u, 0.7, 0.1)), rotate=(1 - drop) * 18)
    wordmark(f, W / 2, H / 2 + 80, u, 0.9, size=124)
    text(f, "Coming soon to Cameroon", body(38, 600), (W / 2, H / 2 + 150), C["leaf50"], out_expo(prog(u, 1.7, 0.6)), anchor="ms")
    text(f, "Are you ready?", body(30, 500), (W / 2, H / 2 + 205), C["leaf100"], out_expo(prog(u, 2.3, 0.6)), anchor="ms")
    fade = prog(u, L - 0.6, 0.6)
    if fade > 0:
        rrect(f, (0, 0, W, H), 0, (0, 0, 0), fade)

SCENES = {
    "craving": (s_craving, C["f950"]), "struggle": (s_struggle, C["f950"]), "turn": (s_turn, C["f950"]),
    "promise": (s_promise, C["f950"]), "market": (s_market, C["leaf50"]), "order": (s_order, C["leaf50"]),
    "track": (s_track, C["leaf50"]), "cash": (s_cash, C["f900"]), "kitchens": (s_kitchens, C["leaf50"]),
    "cities": (s_cities, C["f950"]), "call": (s_call, C["f950"]),
}

def render_frame(t: float) -> Image.Image:
    key = ORDER[0]
    for k in ORDER:
        if t >= START[k]:
            key = k
    fn, bg = SCENES[key]
    f = new_frame(bg)
    fn(f, t - START[key], LEN[key])
    return f

# ---------------------------------------------------------------- audio
def read_wav(path) -> np.ndarray:
    with wave.open(str(path)) as w:
        data = np.frombuffer(w.readframes(w.getnframes()), np.int16).astype(np.float32) / 32768
    return data

def env(n, attack, decay):
    t = np.arange(n) / SR
    return np.minimum(1, t / max(attack, 1e-4)) * np.exp(-t / decay)

def pluck(freq, dur, bright=0.5):
    n = int(SR * dur)
    period = max(2, int(SR / freq))
    rng = np.random.default_rng(int(freq * 10))
    buf = rng.uniform(-1, 1, period)
    out = np.zeros(n)
    for i in range(n):
        out[i] = buf[i % period]
        buf[i % period] = bright * buf[i % period] + (1 - bright) * 0.996 * 0.5 * (buf[i % period] + buf[(i + 1) % period])
    return out * 0.6

def build_audio() -> np.ndarray:
    n = int(SR * TOTAL)
    music = np.zeros(n)
    sfx = np.zeros(n)
    vo = np.zeros(n)
    rng = np.random.default_rng(7)

    def add(buf, sig, at, gain=1.0):
        i = int(at * SR)
        j = min(n, i + len(sig))
        if i < n and j > i:
            buf[i:j] += sig[: j - i] * gain

    # voiceover
    for k in ORDER:
        add(vo, read_wav(HERE / "vo" / f"{k}.wav"), START[k] + (LEAD if k == "craving" else 0.0))

    # music: 108 bpm, sparse until the turn, then a light makossa-style groove
    bpm = 108
    beat = 60 / bpm
    groove_from = START["turn"]
    chords = [(220.0, 277.18, 329.63), (185.0, 220.0, 277.18), (146.83, 185.0, 220.0), (164.81, 207.65, 246.94)]  # A F#m D E
    kick = np.sin(2 * np.pi * np.cumsum(np.linspace(140, 45, int(SR * 0.25))) / SR) * env(int(SR * 0.25), 0.002, 0.09)
    shaker_len = int(SR * 0.06)
    pad_t = np.arange(int(SR * beat * 4)) / SR
    plucks = {f: pluck(f * 2, 0.5, 0.35) for c in chords for f in c}
    bass = {c[0]: np.sin(2 * np.pi * (c[0] / 2) * np.arange(int(SR * beat)) / SR) * env(int(SR * beat), 0.005, 0.25) for c in chords}
    bar = 0
    t = 0.0
    while t < TOTAL - 1.0:
        chord = chords[bar % 4]
        grooving = t >= groove_from - 0.01
        pad = sum(np.sin(2 * np.pi * f * pad_t) for f in chord) / 3 * np.minimum(1, pad_t / 0.6) * np.exp(-pad_t / 3)
        add(music, pad, t, 0.10 if grooving else 0.16)
        for b in range(4):
            tb = t + b * beat
            if grooving:
                add(music, kick, tb, 0.55 if b in (0, 2) else 0.3)
                add(music, bass[chord[0]], tb, 0.35)
                for s16 in range(4):
                    sh = rng.uniform(-1, 1, shaker_len) * env(shaker_len, 0.001, 0.015)
                    add(music, sh, tb + s16 * beat / 4, 0.10 if s16 % 2 else 0.05)
                for e8, f in enumerate((chord[1], chord[2])):
                    add(music, plucks[f], tb + (e8 + 0.5) * beat / 2, 0.22)
            elif b % 2 == 0:
                sh = rng.uniform(-1, 1, shaker_len) * env(shaker_len, 0.001, 0.02)
                add(music, sh, tb, 0.05)
        t += beat * 4
        bar += 1

    # sound effects
    def whoosh(dur=0.9):
        m = int(SR * dur)
        noise = rng.normal(0, 1, m)
        k = np.ones(40) / 40
        noise = np.convolve(noise, k, mode="same")
        return noise * np.sin(np.pi * np.arange(m) / m) ** 2 * 0.9

    def tok():
        m = int(SR * 0.12)
        tt = np.arange(m) / SR
        return (np.sin(2 * np.pi * 820 * tt) + 0.5 * np.sin(2 * np.pi * 1640 * tt)) * np.exp(-tt / 0.025)

    def ding(f=1318.5):
        m = int(SR * 0.6)
        tt = np.arange(m) / SR
        return (np.sin(2 * np.pi * f * tt) + 0.3 * np.sin(2 * np.pi * f * 2.01 * tt)) * np.exp(-tt / 0.18)

    def blip(f):
        m = int(SR * 0.15)
        tt = np.arange(m) / SR
        return np.sin(2 * np.pi * f * tt) * np.exp(-tt / 0.04)

    add(sfx, whoosh(1.1), START["turn"], 0.35)
    for land in (0.55, 1.25, 1.95, 2.55):
        add(sfx, tok(), START["market"] + land, 0.5)
    add(sfx, whoosh(0.8), START["market"], 0.25)
    for i, t0 in enumerate((1.35, 1.95, 2.55, 3.15)):
        add(sfx, ding(1046.5 * 2 ** (i * 2 / 12)), START["track"] + t0, 0.22)
    add(sfx, ding(1568), START["cash"] + 1.4, 0.25)
    for m in (1.0, 2.1, 3.2):
        add(sfx, tok(), START["kitchens"] + m, 0.3)
    dur = VO["durations"]["cities"]
    for i in range(13):
        add(sfx, blip(660 + i * 25), START["cities"] + 0.25 + i * (dur - 0.9) / 12, 0.18)
    add(sfx, whoosh(1.0), START["call"], 0.35)
    for i, land in enumerate([0.55, 0.9]):
        add(sfx, tok(), START["call"] + land + 0.35, 0.4)

    # duck the music under the voice
    level = np.abs(vo)
    k = int(SR * 0.25)
    level = np.convolve(level, np.ones(k) / k, mode="same")
    duck = 1 - 0.55 * np.clip(level / 0.05, 0, 1)
    fade_out = np.ones(n)
    fo = int(SR * 1.2)
    fade_out[-fo:] = np.linspace(1, 0, fo)
    mixdown = vo * 1.0 + music * duck * 0.55 * fade_out + sfx * fade_out
    peak = np.max(np.abs(mixdown))
    mixdown = mixdown / max(peak, 1e-6) * 0.89
    return mixdown

def write_wav(path, data):
    stereo = np.repeat((np.clip(data, -1, 1) * 32767).astype(np.int16)[:, None], 2, axis=1)
    with wave.open(str(path), "wb") as w:
        w.setnchannels(2)
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes(stereo.tobytes())

# ---------------------------------------------------------------- main
def main():
    if "--stills" in sys.argv:
        out = HERE / "stills"
        out.mkdir(exist_ok=True)
        for k in ORDER:
            t0 = START[k] + LEN[k] * 0.7
            render_frame(t0).convert("RGB").resize((960, 540), Image.LANCZOS).save(out / f"{ORDER.index(k):02d}_{k}.png")
            print("still", k, round(t0, 2))
        return

    print("timeline:", {k: round(START[k], 2) for k in ORDER})
    audio_path = HERE / "mix.wav"
    write_wav(audio_path, build_audio())
    print("audio written")

    out = HERE / "cophinus-launch-mockup.mp4"
    ffmpeg = imageio_ffmpeg.get_ffmpeg_exe()
    proc = subprocess.Popen(
        [ffmpeg, "-y", "-loglevel", "error", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{W}x{H}", "-r", str(FPS), "-i", "-",
         "-i", str(audio_path), "-c:v", "libx264", "-preset", "medium", "-crf", "19", "-pix_fmt", "yuv420p",
         "-c:a", "aac", "-b:a", "192k", "-shortest", "-movflags", "+faststart", str(out)],
        stdin=subprocess.PIPE,
    )
    frames = int(TOTAL * FPS)
    for i in range(frames):
        proc.stdin.write(render_frame(i / FPS).convert("RGB").tobytes())
        if i % 150 == 0:
            print(f"frame {i}/{frames}", flush=True)
    proc.stdin.close()
    proc.wait()
    print("done:", out, round(out.stat().st_size / 1e6, 1), "MB")

if __name__ == "__main__":
    main()
