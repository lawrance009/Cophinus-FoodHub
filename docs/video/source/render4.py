"""
Cophinus launch film v4. Built from the lessons of the four references:
a new beat every ~1 s, constant 3D motion with blur and depth, problems as
objects, a shatter, a light-burst reveal, the REAL app on a phone that flips in,
zoom-through transitions, payment scenes (MTN MoMo, card, cash at the door),
a live map ride, a "No calling. No waiting." rhythm, 13 cities, and a finale.

Audio: ElevenLabs voice/music/SFX files in ./el/ when present; otherwise a
synthesised placeholder so the picture can be reviewed before audio exists.

    venv/Scripts/python render4.py --stills | --preview | (full)
"""
from __future__ import annotations

import math
import pathlib
import random
import subprocess
import sys
import wave

import imageio_ffmpeg
import numpy as np
from PIL import Image, ImageChops, ImageDraw, ImageFilter

import render as k
from render import C, H, W, FPS, SR, body, clamp, display, ellipse, in_expo, in_out, lerp, out_back, out_expo, paste_center, prog, rrect, scaled, shadow, spring, text

HERE = k.HERE
SCREENS = HERE / "app_screens"
TOTAL = 60.0

# ================================================================ beat map (seconds)
B = {
    "feel": 0.0, "problems": 4.6, "shatter": 9.2, "lights": 10.4, "reveal": 12.0,
    "phone": 15.2, "find": 16.6, "tap": 18.6, "done": 20.6,
    "momo": 22.4, "card": 26.0, "cash": 29.6,
    "map": 33.2, "door": 39.0,
    "no": 41.0, "cities": 45.6, "ready": 50.4, "finale": 53.0,
}
ORDER = list(B)

# ================================================================ assets
def load(name):
    return Image.open(SCREENS / f"{name}.png").convert("RGBA")

SCR = {n: load(n) for n in ("home", "restaurants", "kitchen", "dish", "cart", "checkout", "tracking")}
SCR_FULL = {n: load(f"{n}_full") for n in ("kitchen", "restaurants")}
MTN = Image.open(HERE / "refs" / "mtn_logo.jpg").convert("RGBA")
LOGO = Image.open(k.ASSETS / "brand/cophinus-logo.webp").convert("RGBA")

# ================================================================ helpers
def find_coeffs(dst, src):
    """Perspective coefficients mapping output (dst) points back to source points."""
    m = []
    for (x, y), (u, v) in zip(dst, src):
        m.append([x, y, 1, 0, 0, 0, -u * x, -u * y])
        m.append([0, 0, 0, x, y, 1, -v * x, -v * y])
    a = np.array(m, dtype=np.float64)
    b = np.array(src, dtype=np.float64).reshape(8)
    return np.linalg.solve(a, b).tolist()

def warp3d(img, ry=0.0, rx=0.0, rz=0.0, scale=1.0, persp=1400.0):
    """Rotate a flat card in 3D (degrees) and return (image, offset) to paste centred."""
    w, h = img.size
    pts = np.array([[-w / 2, -h / 2, 0], [w / 2, -h / 2, 0], [w / 2, h / 2, 0], [-w / 2, h / 2, 0]], dtype=np.float64) * scale
    a, b, c = math.radians(rx), math.radians(ry), math.radians(rz)
    Rx = np.array([[1, 0, 0], [0, math.cos(a), -math.sin(a)], [0, math.sin(a), math.cos(a)]])
    Ry = np.array([[math.cos(b), 0, math.sin(b)], [0, 1, 0], [-math.sin(b), 0, math.cos(b)]])
    Rz = np.array([[math.cos(c), -math.sin(c), 0], [math.sin(c), math.cos(c), 0], [0, 0, 1]])
    p = pts @ (Rz @ Ry @ Rx).T
    f = persp / (persp + p[:, 2])
    proj = np.stack([p[:, 0] * f, p[:, 1] * f], axis=1)
    minx, miny = proj.min(axis=0)
    maxx, maxy = proj.max(axis=0)
    ow, oh = int(maxx - minx) + 2, int(maxy - miny) + 2
    if ow < 3 or oh < 3:
        return None, (0, 0)
    dst = [(x - minx, y - miny) for x, y in proj]
    src = [(0, 0), (w, 0), (w, h), (0, h)]
    out = img.transform((ow, oh), Image.PERSPECTIVE, find_coeffs(dst, src), Image.BICUBIC)
    return out, (minx, miny)

def paste3d(f, img, cx, cy, ry=0.0, rx=0.0, rz=0.0, scale=1.0, alpha=1.0, blur=0.0, motion=(0.0, 0.0)):
    out, (ox, oy) = warp3d(img, ry, rx, rz, scale)
    if out is None:
        return
    if blur > 0.3:
        out = out.filter(ImageFilter.GaussianBlur(blur))
    if abs(motion[0]) + abs(motion[1]) > 4:
        out = motion_blur(out, *motion)
    if alpha < 0.999:
        out.putalpha(out.getchannel("A").point(lambda v: int(v * alpha)))
    f.alpha_composite(out, (int(cx + ox), int(cy + oy)))

def motion_blur(img, dx, dy, n=6):
    """Directional blur: average n shifted copies along (dx, dy)."""
    pad = int(max(abs(dx), abs(dy))) + 2
    base = Image.new("RGBA", (img.width + pad * 2, img.height + pad * 2), (0, 0, 0, 0))
    acc = np.zeros((base.height, base.width, 4), np.float32)
    for i in range(n):
        t = i / (n - 1) - 0.5
        layer = base.copy()
        layer.alpha_composite(img, (int(pad + dx * t), int(pad + dy * t)))
        acc += np.asarray(layer, np.float32)
    out = Image.fromarray((acc / n).astype(np.uint8), "RGBA")
    return out.crop((pad, pad, pad + img.width, pad + img.height))

def kinetic(f, words, t0, now, y, size=96, color=None, accent=None, cx=W / 2, step=0.16):
    """Words fly in from the right with motion blur, one after another (ref 4 style)."""
    color = color or C["leaf50"]
    font = display(size, 800, 84)
    widths = [font.getlength(w + " ") for w in words]
    total = sum(widths) - font.getlength(" ")
    x = cx - total / 2
    for i, (w, wd) in enumerate(zip(words, widths)):
        p = prog(now, t0 + i * step, 0.45)
        if p <= 0:
            x += wd
            continue
        e = out_expo(p)
        dx = (1 - e) * 220
        col = accent if (accent and i == len(words) - 1) else color
        layer = Image.new("RGBA", (int(wd) + 40, int(size * 1.6)), (0, 0, 0, 0))
        text(layer, w, font, (10, int(size * 1.2)), col, anchor="ls")
        if p < 0.6:
            layer = motion_blur(layer, -(1 - e) * 120, 0)
        layer.putalpha(layer.getchannel("A").point(lambda v, a=clamp(p * 2.5): int(v * a)))
        f.alpha_composite(layer, (int(x + dx - 10), int(y - size * 1.2)))
        x += wd

def bokeh_bg(seed=1, warm=True):
    rng = random.Random(seed)
    img = Image.new("RGBA", (int(W * 1.2), int(H * 1.2)), C["f950"] + (255,))
    d = ImageDraw.Draw(img)
    for _ in range(70):
        x, y, r = rng.uniform(0, img.width), rng.uniform(0, img.height), rng.uniform(14, 70)
        col = rng.choice([(245, 183, 0), (217, 119, 30), (255, 236, 190), (111, 182, 62)] if warm else [(111, 182, 62), (20, 98, 53)])
        d.ellipse((x - r, y - r, x + r, y + r), fill=col + (rng.randint(30, 90),))
    return img.filter(ImageFilter.GaussianBlur(26))

BOKEH = bokeh_bg()

def bg_night(f, now, dim=0.35):
    ox = -int((now * 14) % (BOKEH.width - W))
    f.alpha_composite(BOKEH, (ox, -int(H * 0.1)))
    rrect(f, (0, 0, W, H), 0, (0, 0, 0), dim)

def flash(f, a, color=(255, 255, 255)):
    if a > 0.003:
        rrect(f, (0, 0, W, H), 0, color, clamp(a))

def rays(f, now, alpha, cx=W / 2, cy=H / 2, colors=None, n=22, spin=10):
    if alpha <= 0.01:
        return
    colors = colors or [C["pepper"], C["b500"], C["leaf500"], C["tomato"], C["leaf50"]]
    layer = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(layer)
    for i in range(n):
        a0 = math.radians(i * 360 / n + now * spin)
        a1 = a0 + math.radians(360 / n * 0.55)
        R = 1700
        d.polygon([(cx, cy), (cx + math.cos(a0) * R, cy + math.sin(a0) * R), (cx + math.cos(a1) * R, cy + math.sin(a1) * R)],
                  fill=colors[i % len(colors)] + (int(255 * alpha),))
    f.alpha_composite(layer.filter(ImageFilter.GaussianBlur(4)))

def shockwave(f, p, cx, cy, color=None, max_r=1100, width=26):
    if not 0 < p < 1:
        return
    r = out_expo(p) * max_r
    a = (1 - p) ** 1.5
    color = color or C["leaf50"]
    layer = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    ImageDraw.Draw(layer).ellipse((cx - r, cy - r, cx + r, cy + r), outline=color + (int(255 * a),), width=max(2, int(width * (1 - p))))
    f.alpha_composite(layer)

def tap(f, x, y, p):
    """A finger tap: a soft dot that presses, then a ripple."""
    if not 0 < p < 1:
        return
    ellipse(f, x, y, 26 * (1 - 0.3 * math.sin(math.pi * clamp(p * 2))), (255, 255, 255), 0.55 * (1 - p))
    ellipse(f, x, y, 30 + p * 90, None, (1 - p) * 0.8, outline=(255, 255, 255), width=4)

# ================================================================ phone with the real app
SCREEN_W, SCREEN_H = 404, 874
PH_W, PH_H = SCREEN_W + 32, SCREEN_H + 32

def phone_image(screen: Image.Image | None, back=False):
    ph = Image.new("RGBA", (PH_W, PH_H), (0, 0, 0, 0))
    rrect(ph, (0, 0, PH_W, PH_H), 66, (16, 22, 18))
    rrect(ph, (3, 3, PH_W - 3, PH_H - 3), 63, None, outline=(70, 80, 74), width=2)
    if back:
        rrect(ph, (6, 6, PH_W - 6, PH_H - 6), 60, (26, 36, 30))
        rrect(ph, (30, 30, 170, 190), 40, (14, 20, 16))
        for cx_, cy_ in ((70, 70), (130, 70), (70, 145)):
            ellipse(ph, cx_, cy_, 26, (40, 48, 44))
            ellipse(ph, cx_, cy_, 14, (8, 10, 9))
        paste_center(ph, scaled(LOGO, 150, "lg150"), PH_W / 2, PH_H / 2 + 60, alpha=0.9)
        return ph
    if screen is not None:
        s = screen.resize((SCREEN_W, SCREEN_H), Image.LANCZOS)
        mask = Image.new("L", s.size, 0)
        ImageDraw.Draw(mask).rounded_rectangle((0, 0, SCREEN_W - 1, SCREEN_H - 1), radius=52, fill=255)
        ph.paste(s, (16, 16), mask)
    rrect(ph, (PH_W / 2 - 62, 28, PH_W / 2 + 62, 60), 16, (8, 10, 9))
    return ph

_phone_cache: dict = {}

def phone_with(name, scroll=0.0):
    key = (name, round(scroll, 3))
    if key not in _phone_cache:
        if len(_phone_cache) > 60:
            _phone_cache.clear()
        if name in SCR_FULL and scroll > 0:
            full = SCR_FULL[name]
            view_h = int(full.width * SCREEN_H / SCREEN_W)
            y = int(clamp(scroll) * (full.height - view_h))
            scr = full.crop((0, y, full.width, y + view_h))
        else:
            scr = SCR[name]
        _phone_cache[key] = phone_image(scr)
    return _phone_cache[key]

PHONE_BACK = phone_image(None, back=True)

# ================================================================ scenes
def s_feel(f, now, L):
    bg_night(f, now, 0.45)
    kinetic(f, ["Everyone", "in", "Douala"], 0.35, now, 500, 110)
    kinetic(f, ["knows", "this", "feeling."], 1.15, now, 640, 110, accent=C["b500"])
    # the pills of pain, ref 2 style
    p = prog(now, 2.6, 0.5)
    if p > 0:
        icons = ["hungry", "far", "phone"]
        for i, ic in enumerate(icons):
            q = out_back(prog(now, 2.6 + i * 0.32, 0.4), 2.2)
            if q <= 0:
                continue
            x = W / 2 - 150 + i * 150
            ellipse(f, x, 830, 52 * q, C["leaf50"])
            draw_icon(f, ic, x, 830, q)
    out = prog(now, L - 0.25, 0.25)
    if out > 0:
        rrect(f, (0, 0, W, H), 0, (0, 0, 0), out)

def draw_icon(f, kind, x, y, s=1.0):
    ink = C["ink"]
    d = ImageDraw.Draw(f)
    if kind == "hungry":  # empty plate
        ellipse(f, x, y, 32 * s, None, outline=ink, width=5)
        ellipse(f, x, y, 18 * s, None, outline=ink, width=3)
    elif kind == "far":  # map pin
        ellipse(f, x, y - 8 * s, 18 * s, ink)
        d.polygon([(x - 14 * s, y), (x + 14 * s, y), (x, y + 28 * s)], fill=ink + (255,))
        ellipse(f, x, y - 8 * s, 7 * s, C["leaf50"])
    else:  # phone with a cross
        rrect(f, (x - 16 * s, y - 28 * s, x + 16 * s, y + 28 * s), int(6 * s), None, outline=ink, width=5)
        d.line((x - 8 * s, y - 8 * s, x + 8 * s, y + 8 * s), fill=C["tomato"] + (255,), width=5)
        d.line((x + 8 * s, y - 8 * s, x - 8 * s, y + 8 * s), fill=C["tomato"] + (255,), width=5)

PROBLEMS = [
    ("No restaurant online", "Search finds nothing", C["tomato"], "search"),
    ("Calls not answered", "Rings and rings", C["b600"], "phone"),
    ("Long ride across town", "50 minutes in traffic", C["f700"], "road"),
]

def problem_card(title, sub, color, kind):
    cw, ch = 760, 300
    card = Image.new("RGBA", (cw, ch), (0, 0, 0, 0))
    rrect(card, (0, 0, cw, ch), 48, color)
    # glossy highlight
    g = Image.new("RGBA", (cw, ch), (0, 0, 0, 0))
    ImageDraw.Draw(g).ellipse((-200, -260, cw + 100, 120), fill=(255, 255, 255, 46))
    mask = Image.new("L", (cw, ch), 0)
    ImageDraw.Draw(mask).rounded_rectangle((0, 0, cw - 1, ch - 1), radius=48, fill=255)
    card.paste(Image.alpha_composite(card, g), (0, 0), mask)
    ellipse(card, 120, ch / 2, 70, (255, 255, 255))
    d = ImageDraw.Draw(card)
    if kind == "search":
        ellipse(card, 112, ch / 2 - 8, 30, None, outline=color, width=10)
        d.line((132, ch / 2 + 12, 156, ch / 2 + 36), fill=color + (255,), width=12)
    elif kind == "phone":
        rrect(card, (96, ch / 2 - 40, 144, ch / 2 + 40), 10, None, outline=color, width=8)
        d.line((104, ch / 2 - 10, 136, ch / 2 + 22), fill=color + (255,), width=8)
        d.line((136, ch / 2 - 10, 104, ch / 2 + 22), fill=color + (255,), width=8)
    else:
        d.line((90, ch / 2 + 40, 120, ch / 2 - 40), fill=color + (255,), width=10)
        d.line((150, ch / 2 + 40, 130, ch / 2 - 40), fill=color + (255,), width=10)
        d.line((120, ch / 2 + 20, 122, ch / 2 + 32), fill=color + (255,), width=6)
    text(card, title, display(56, 800, 84), (230, ch / 2 + 6), C["white"], anchor="ls")
    text(card, sub, body(30, 600), (232, ch / 2 + 54), C["white"], 0.85, anchor="ls")
    return card

PROBLEM_CARDS = [problem_card(*p) for p in PROBLEMS]

def problems_frame(now):
    f = k.new_frame((12, 16, 14))
    bg_night(f, now, 0.55)
    u = now - B["problems"]
    for i, card in enumerate(PROBLEM_CARDS):
        t0 = 0.2 + i * 1.15
        p = prog(u, t0, 0.7)
        if p <= 0:
            continue
        e = out_expo(p)
        settled = i < 2 and u > t0 + 1.2
        depth = sum(1 for j in range(3) if j > i and u > 0.2 + j * 1.15 + 0.4)
        cx = lerp(W + 500, W / 2 - 160 + i * 160, e)
        cy = lerp(H / 2 + 300, H / 2 - 230 + i * 200, e)
        ry = lerp(-60, -14 + i * 6, e) + math.sin(now * 1.3 + i) * 4
        rx = lerp(30, 8, e) + math.cos(now * 1.1 + i) * 3
        rz = lerp(25, -6 + i * 5, e)
        blur = depth * 1.4
        motion = ((1 - e) * -260, 0) if p < 0.7 else (0, 0)
        paste3d(f, card, cx, cy, ry=ry, rx=rx, rz=rz, scale=1.0 - depth * 0.06, blur=blur, motion=motion,
                alpha=1.0 - depth * 0.15)
    return f

def s_problems(f, now, L):
    f.alpha_composite(problems_frame(now))

# --- the shatter: the problems frame breaks into shards that fly apart
_rng = random.Random(7)
SHARDS = []
_cx, _cy = W / 2 + 60, H / 2 - 40
_angles = sorted(_rng.uniform(0, 2 * math.pi) for _ in range(16))
_rings = [0, 120, 300, 600, 1300]
for ai in range(len(_angles)):
    a0, a1 = _angles[ai], _angles[(ai + 1) % len(_angles)] + (2 * math.pi if ai + 1 == len(_angles) else 0)
    for ri in range(len(_rings) - 1):
        r0, r1 = _rings[ri], _rings[ri + 1]
        jit = lambda r: r * _rng.uniform(0.85, 1.15)
        pts = [(_cx + math.cos(a0) * jit(r0), _cy + math.sin(a0) * jit(r0)), (_cx + math.cos(a0) * jit(r1), _cy + math.sin(a0) * jit(r1)),
               (_cx + math.cos(a1) * jit(r1), _cy + math.sin(a1) * jit(r1)), (_cx + math.cos(a1) * jit(r0), _cy + math.sin(a1) * jit(r0))]
        mid = ((a0 + a1) / 2, (r0 + r1) / 2)
        SHARDS.append((pts, mid, _rng.uniform(-40, 40), _rng.uniform(0.7, 1.4)))

_frozen = None

def s_shatter(f, now, L):
    global _frozen
    if _frozen is None:
        _frozen = problems_frame(B["shatter"] - 0.01)
    u = now - B["shatter"]
    crack = clamp(u / 0.18)
    fly = prog(u, 0.25, 0.95)
    f.paste((0, 0, 0, 255), (0, 0, W, H))
    if fly <= 0:
        f.alpha_composite(_frozen)
        d = ImageDraw.Draw(f)
        for pts, mid, _, _ in SHARDS:  # crack lines spreading from the impact point
            seg = [pts[0], pts[1]]
            if math.dist(seg[0], (_cx, _cy)) < crack * 900:
                d.line(seg, fill=(255, 255, 255, 200), width=2)
        flash(f, 0.4 * (1 - crack))
        return
    for pts, (ang, rad), rot, speed in SHARDS:
        mask = Image.new("L", (W, H), 0)
        ImageDraw.Draw(mask).polygon(pts, fill=255)
        bx = mask.getbbox()
        if not bx:
            continue
        piece = Image.new("RGBA", (bx[2] - bx[0], bx[3] - bx[1]), (0, 0, 0, 0))
        piece.paste(_frozen.crop(bx), (0, 0), mask.crop(bx))
        e = in_expo(fly) * speed
        dx = math.cos(ang) * (300 + rad) * e
        dy = math.sin(ang) * (300 + rad) * e + 600 * fly * fly
        sc = 1 + 0.6 * e
        piece = piece.rotate(rot * e, expand=True, resample=Image.BILINEAR).resize((max(2, int(piece.width * sc)), max(2, int(piece.height * sc))))
        piece.putalpha(piece.getchannel("A").point(lambda v, a=1 - fly: int(v * a)))
        f.alpha_composite(piece, (int((bx[0] + bx[2]) / 2 + dx - piece.width / 2), int((bx[1] + bx[3]) / 2 + dy - piece.height / 2)))

def s_lights(f, now, L):
    """Black. Small coloured lights orbit, then rush to the centre (ref 1)."""
    f.paste((0, 0, 0, 255), (0, 0, W, H))
    u = now - B["lights"]
    pull = in_expo(prog(u, L - 0.6, 0.6))
    cols = [C["b500"], C["leaf500"], C["pepper"], C["tomato"], C["leaf50"]]
    layer = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    for i in range(5):
        a = u * 3.2 + i * 2 * math.pi / 5
        r = 90 * (1 - pull)
        x, y = W / 2 + math.cos(a) * r, H / 2 + math.sin(a) * r
        ellipse(layer, x, y, 22, cols[i], 0.6)
        ellipse(layer, x, y, 9, cols[i])
    f.alpha_composite(layer.filter(ImageFilter.GaussianBlur(5)))
    f.alpha_composite(layer)
    text(f, "What if the whole market", display(64, 800, 84), (W / 2, 300), C["leaf50"], out_expo(prog(u, 0.05, 0.5)) * (1 - pull), anchor="ms")
    text(f, "came to you?", display(64, 800, 84), (W / 2, 380), C["b500"], out_expo(prog(u, 0.5, 0.5)) * (1 - pull), anchor="ms")
    flash(f, pull ** 3 * 0.8)

def s_reveal(f, now, L):
    u = now - B["reveal"]
    f.paste((250, 246, 236, 255), (0, 0, W, H))
    rays(f, now, 1.0, spin=14)
    glow = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    ImageDraw.Draw(glow).ellipse((W / 2 - 520, H / 2 - 520, W / 2 + 520, H / 2 + 520), fill=(255, 255, 255, 230))
    f.alpha_composite(glow.filter(ImageFilter.GaussianBlur(120)))
    s = spring(prog(u, 0.0, 1.0), 5, 1.4)
    paste3d(f, LOGO, W / 2, H / 2 - 60, ry=(1 - s) * 70, rz=(1 - s) * -12, scale=lerp(0.2, 0.85, s))
    text(f, "This is Cophinus.", display(84, 800, 84), (W / 2 + 3, H / 2 + 300 + 3), (0, 0, 0), 0.15 * out_expo(prog(u, 0.6, 0.5)), anchor="ms")
    text(f, "This is Cophinus.", display(84, 800, 84), (W / 2, H / 2 + 300), C["f800"], out_expo(prog(u, 0.6, 0.5)), anchor="ms")
    shockwave(f, prog(u, 0.0, 0.9), W / 2, H / 2, color=C["b500"], width=34)
    flash(f, 1 - clamp(u / 0.35))
    # whip out to the phone
    wp = in_expo(prog(u, L - 0.35, 0.35))
    if wp > 0:
        snap = f.copy()
        f.paste(motion_blur(snap, -wp * 400, 0, n=5), (0, 0))

def phone_scene_bg(f, now):
    f.paste(C["leaf50"] + (255,), (0, 0, W, H))
    g = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(g)
    d.ellipse((W / 2 - 700, H / 2 - 700, W / 2 + 700, H / 2 + 700), fill=C["leaf100"] + (255,))
    f.alpha_composite(g.filter(ImageFilter.GaussianBlur(160)))
    rng = random.Random(3)
    for i in range(14):  # floating squares (ref 4)
        x = (rng.uniform(0, W) + now * rng.uniform(-20, 20)) % W
        y = (rng.uniform(0, H) + now * rng.uniform(-15, 15)) % H
        s = rng.uniform(10, 26)
        rrect(f, (x, y, x + s, y + s), 4, rng.choice([C["leaf500"], C["b500"], C["f700"]]), 0.18)

def s_phone(f, now, L):
    """Phone flips from back to front, then the app does its thing."""
    phone_scene_bg(f, now)
    u = now - B["phone"]
    find_t, tap_t, done_t = B["find"] - B["phone"], B["tap"] - B["phone"], B["done"] - B["phone"]
    flip = in_out(prog(u, 0.1, 0.9))
    ry = lerp(180, 0, flip) + math.sin(now * 0.8) * 6
    tilt = math.cos(now * 0.7) * 4
    cx = W / 2 + 330
    cy = H / 2
    if u < find_t:
        img = PHONE_BACK if ry > 90 else phone_with("home")
        ry_eff = ry if ry <= 90 else ry - 180
        paste3d(f, img, cx, cy, ry=ry_eff, rx=tilt, scale=lerp(0.7, 1.0, flip))
    elif u < tap_t:  # zoom-through into the restaurants list, then scroll
        z = in_expo(prog(u, find_t - 0.0, 0.35))
        scrl = in_out(prog(u, find_t + 0.6, 1.0)) * 0.35
        img = phone_with("restaurants", scrl)
        paste3d(f, img, cx, cy, ry=-8 + math.sin(now) * 4, rx=tilt, scale=1.0 + 0.02 * (1 - z))
        tap(f, cx - 40, cy + 120, prog(u, tap_t - 0.5, 0.45))
    elif u < done_t:  # the kitchen, scrolling to the dish, then the add
        scrl = in_out(prog(u, tap_t + 0.2, 1.2)) * 0.18
        img = phone_with("kitchen", max(scrl, 0.0001))
        paste3d(f, img, cx, cy, ry=6 + math.sin(now) * 3, rx=tilt)
        tap(f, cx + 120, cy + 260, prog(u, done_t - 0.55, 0.45))
    else:
        paste3d(f, phone_with("cart"), cx, cy, ry=-4 + math.sin(now) * 3, rx=tilt)
    # the dish pops out of the phone at the viewer, then drops in the basket
    pop = prog(u, done_t - 0.25, 0.5)
    if pop > 0 and u < done_t + 1.4:
        e = out_back(pop, 1.3)
        drop = in_expo(prog(u, done_t + 0.8, 0.5))
        x = lerp(cx + 100, W / 2 - 360, e)
        y = lerp(cy + 200, H / 2 - 40, e) + drop * 260
        size = lerp(100, 460, e) * (1 - 0.7 * drop)
        shadow(f, (x - size / 2, y - size / 2, x + size / 2, y + size / 2), int(size / 2), blur=40, strength=0.35, offset=(20, 50))
        paste_center(f, scaled(k.DISHES[1], int(size), f"p4{int(size) // 4}"), x, y, rotate=-8 * e)
    bk = out_back(prog(u, done_t + 0.5, 0.4))
    if bk > 0:
        wob = math.sin((u - done_t - 1.3) * 22) * 8 * math.exp(-5 * max(0, u - done_t - 1.3)) if u > done_t + 1.3 else 0
        paste_center(f, scaled(k.MARK, int(300 * bk), f"m4{int(300 * bk)}"), W / 2 - 360, H / 2 + 260, rotate=wob)
    # left side: kinetic lines on the beat
    if u < find_t - 0.1:
        kinetic(f, ["Your", "city's", "kitchens."], 0.3, u, 520, 96, color=C["ink"], accent=C["f800"], cx=520)
    elif u < tap_t - 0.1:
        kinetic(f, ["Find", "your", "kitchen."], find_t, u, 520, 96, color=C["ink"], accent=C["f800"], cx=520)
    elif u < done_t - 0.3:
        kinetic(f, ["Tap", "your", "dish."], tap_t, u, 520, 96, color=C["ink"], accent=C["b500"], cx=520)
    else:
        kinetic(f, ["Done."], done_t, u, 300, 120, color=C["f800"], cx=520)

def momo_card():
    w, h = 820, 420
    card = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    rrect(card, (0, 0, w, h), 42, (255, 204, 0))
    lg = MTN.resize((int(MTN.width * (h - 60) / MTN.height), h - 60), Image.LANCZOS)
    m = Image.new("L", lg.size, 0)
    ImageDraw.Draw(m).rounded_rectangle((0, 0, lg.width - 1, lg.height - 1), radius=28, fill=255)
    card.paste(lg, ((w - lg.width) // 2, 30), m)
    return card

def bank_card():
    w, h = 640, 400
    card = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    arr = np.zeros((h, w, 4), np.uint8)
    gx = np.linspace(0, 1, w)[None, :]
    gy = np.linspace(0, 1, h)[:, None]
    t = (gx * 0.7 + gy * 0.3)
    c1, c2 = np.array(C["f950"]), np.array(C["f700"])
    arr[..., :3] = (c1 * (1 - t[..., None]) + c2 * t[..., None]).astype(np.uint8)
    arr[..., 3] = 255
    base = Image.fromarray(arr, "RGBA")
    mask = Image.new("L", (w, h), 0)
    ImageDraw.Draw(mask).rounded_rectangle((0, 0, w - 1, h - 1), radius=32, fill=255)
    card.paste(base, (0, 0), mask)
    g = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    ImageDraw.Draw(g).ellipse((-300, -400, w, 160), fill=(255, 255, 255, 30))
    card.alpha_composite(Image.composite(g, Image.new("RGBA", (w, h), (0, 0, 0, 0)), mask))
    rrect(card, (60, 120, 150, 190), 12, (214, 182, 92))  # chip
    for i in range(3):
        ImageDraw.Draw(card).line((60, 140 + i * 18, 150, 140 + i * 18), fill=(170, 140, 60, 255), width=2)
    for i in range(3):  # contactless
        r = 16 + i * 12
        ImageDraw.Draw(card).arc((190 - r, 155 - r, 190 + r, 155 + r), -45, 45, fill=(255, 255, 255, 230), width=5)
    text(card, "4512  ••••  ••••  2048", body(40, 700), (60, 280), (255, 255, 255), anchor="ls")
    text(card, "AMINA NJOYA", body(26, 700), (60, 340), (255, 255, 255), 0.85, anchor="ls")
    text(card, "DEBIT", display(44, 800, 84), (w - 50, 340), (255, 255, 255), anchor="rs")
    return card

MOMO_CARD = momo_card()
BANK_CARD = bank_card()

def s_momo(f, now, L):
    u = now - B["momo"]
    f.paste((255, 214, 10, 255), (0, 0, W, H))
    g = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    ImageDraw.Draw(g).ellipse((W / 2 - 800, H / 2 - 600, W / 2 + 800, H / 2 + 600), fill=(255, 236, 120, 255))
    f.alpha_composite(g.filter(ImageFilter.GaussianBlur(180)))
    p = out_expo(prog(u, 0.0, 0.6))
    paste3d(f, MOMO_CARD, lerp(-500, 560, p), H / 2 - 40, ry=lerp(-50, 12, p) + math.sin(now) * 4, rz=lerp(-20, -4, p), scale=0.9,
            motion=((1 - p) * 300, 0) if p < 0.8 else (0, 0))
    # the phone confirms
    pp = out_expo(prog(u, 0.4, 0.7))
    ph = phone_image(None)
    scr = Image.new("RGBA", (SCREEN_W, SCREEN_H), (255, 204, 0, 255))
    ok = out_back(prog(u, 1.6, 0.4), 2.0)
    ellipse(scr, SCREEN_W / 2, 360, 110 * max(ok, 0.01), C["f800"])
    if ok > 0:
        k.check(scr, SCREEN_W / 2, 360, 80 * ok, prog(u, 1.7, 0.4), C["white"], width=14)
    text(scr, "Payment received", display(40, 800, 84), (SCREEN_W / 2, 560), C["ink"], ok, anchor="ms")
    text(scr, "7,700 FCFA", display(56, 800, 84), (SCREEN_W / 2, 640), C["ink"], ok, anchor="ms")
    text(scr, "Mama Rose Kitchen", body(26, 600), (SCREEN_W / 2, 690), C["ink6"], ok, anchor="ms")
    mask = Image.new("L", scr.size, 0)
    ImageDraw.Draw(mask).rounded_rectangle((0, 0, SCREEN_W - 1, SCREEN_H - 1), radius=52, fill=255)
    ph.paste(scr, (16, 16), mask)
    paste3d(f, ph, lerp(W + 400, 1380, pp), H / 2 + 20, ry=lerp(40, -10, pp) + math.sin(now * 0.9) * 3, scale=0.92)
    kinetic(f, ["Pay", "with"], 0.3, u, 860, 78, color=C["ink"], cx=560, step=0.12)
    kinetic(f, ["MTN", "Mobile", "Money."], 0.6, u, 960, 78, color=C["ink"], cx=560, step=0.12)

def s_card(f, now, L):
    u = now - B["card"]
    f.paste((14, 20, 18, 255), (0, 0, W, H))
    rays(f, now, 0.08, colors=[C["f700"], C["f800"]], n=12, spin=6)
    ph = phone_with("checkout")
    paste3d(f, ph, 1300, H / 2, ry=-10 + math.sin(now) * 3, rx=4)
    # the card swoops in and taps the phone
    p = prog(u, 0.2, 0.9)
    e = out_expo(p)
    tapped = u > 1.25
    x = lerp(-400, 1060, e)
    y = lerp(H + 200, H / 2 - 20, e) + (math.sin(min(1, (u - 1.1) / 0.3) * math.pi) * 30 if 1.1 < u < 1.4 else 0)
    paste3d(f, BANK_CARD, x, y, ry=lerp(-60, 28, e), rx=lerp(40, 10, e), rz=lerp(-30, -12, e), scale=0.85,
            motion=((1 - e) * 240, (1 - e) * -200) if p < 0.7 else (0, 0))
    if tapped:  # NFC waves + approval
        for i in range(3):
            ph_ = ((u - 1.25) * 1.6 + i / 3) % 1
            ellipse(f, 1180, H / 2 - 20, 40 + ph_ * 220, None, (1 - ph_) * 0.6, outline=C["leaf500"], width=5)
        ok = out_back(prog(u, 1.5, 0.4), 2.0)
        ellipse(f, 1620, 330, 70 * max(ok, 0.01), C["leaf500"])
        if ok > 0:
            k.check(f, 1620, 330, 50 * ok, prog(u, 1.6, 0.4), C["white"], width=12)
    kinetic(f, ["Or", "your", "card."], 0.4, u, 900, 96, accent=C["leaf500"], cx=520)

def doorstep_bag(s=1.0):
    w, h = int(300 * s), int(320 * s)
    bag = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    rrect(bag, (0, 20 * s, w, h), int(30 * s), C["f800"])
    rrect(bag, (w * 0.12, 70 * s, w * 0.88, h - 40 * s), int(22 * s), C["b500"])
    paste_center(bag, scaled(k.MARK, int(w * 0.55), f"bagm{int(w * 0.55)}"), w / 2, h * 0.55)
    rrect(bag, (w * 0.3, 0, w * 0.7, 34 * s), int(14 * s), C["f950"])
    return bag

BAG = doorstep_bag(1.4)

def banknote(value="5 000"):
    w, h = 420, 210
    n = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    rrect(n, (0, 0, w, h), 14, (196, 160, 98))
    rrect(n, (12, 12, w - 12, h - 12), 10, None, outline=(120, 90, 40), width=3)
    ellipse(n, w * 0.72, h / 2, 62, (170, 132, 70))
    text(n, value, display(58, 800, 84), (40, 100), (70, 50, 18), anchor="ls")
    text(n, "FRANCS CFA", body(24, 800), (40, 150), (70, 50, 18), anchor="ls")
    return n

NOTE = banknote()

def s_cash(f, now, L):
    u = now - B["cash"]
    f.paste((30, 24, 18, 255), (0, 0, W, H))
    # a warm doorway
    g = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    ImageDraw.Draw(g).rectangle((W / 2 - 330, 60, W / 2 + 330, H), fill=(255, 196, 120, 200))
    f.alpha_composite(g.filter(ImageFilter.GaussianBlur(60)))
    rrect(f, (W / 2 - 300, 80, W / 2 + 300, H + 40), 10, None, outline=(90, 60, 30), width=24)
    # the bag arrives from the left, the cash from the right
    pb = out_expo(prog(u, 0.0, 0.7))
    paste3d(f, BAG, lerp(-300, W / 2 - 230, pb), H / 2 + 80, ry=lerp(-40, 14, pb), rz=lerp(-10, -3, pb), motion=((1 - pb) * 260, 0) if pb < 0.8 else (0, 0))
    for i in range(3):  # notes counted into the rider's hand
        pn = out_back(prog(u, 0.9 + i * 0.28, 0.4), 1.6)
        if pn <= 0:
            continue
        paste3d(f, NOTE, lerp(W + 300, W / 2 + 270 + i * 8, pn), H / 2 + 60 - i * 26, rz=lerp(30, -8 + i * 6, pn), ry=-18, scale=0.95)
    text(f, "Or cash at your door.", display(92, 800, 84), (W / 2, 1010), C["leaf50"], out_expo(prog(u, 0.5, 0.5)), anchor="ms")

# --- the live map
MAP = None

def build_map():
    m = Image.new("RGBA", (W, H), (14, 32, 22, 255))
    d = ImageDraw.Draw(m)
    rng = random.Random(9)
    d.polygon([(0, 0), (380, 0), (300, 300), (420, 620), (260, H), (0, H)], fill=(20, 58, 78, 255))  # the Wouri
    text(m, "Wouri", body(34, 600), (110, 520), (120, 170, 190), anchor="ls")
    for _ in range(70):  # streets
        x0, y0 = rng.uniform(300, W), rng.uniform(0, H)
        ang = rng.uniform(0, math.pi)
        ln = rng.uniform(200, 700)
        d.line((x0, y0, x0 + math.cos(ang) * ln, y0 + math.sin(ang) * ln), fill=(40, 70, 52, 255), width=rng.choice([3, 4, 6]))
    for y in (300, 640):
        d.line((380, y, W, y - 80), fill=(70, 100, 78, 255), width=12)
    for name, x, y in (("Bonamoussadi", 1500, 170), ("Akwa", 760, 760), ("Bonapriso", 640, 960), ("Deido", 980, 420), ("Makepe", 1660, 520), ("Bali", 1180, 900)):
        text(m, name, body(30, 700), (x, y), (150, 190, 160), anchor="ms")
    return m

ROUTE = [(1520, 230), (1440, 330), (1300, 380), (1160, 470), (1040, 520), (960, 620), (860, 700), (780, 720)]

def route_point(t):
    seg = [math.dist(ROUTE[i], ROUTE[i + 1]) for i in range(len(ROUTE) - 1)]
    total = sum(seg)
    d_ = t * total
    for i, L in enumerate(seg):
        if d_ <= L:
            a = d_ / L
            return (lerp(ROUTE[i][0], ROUTE[i + 1][0], a), lerp(ROUTE[i][1], ROUTE[i + 1][1], a)), i
        d_ -= L
    return ROUTE[-1], len(seg) - 1

def rider_icon(s=1.0):
    w, h = int(150 * s), int(120 * s)
    r = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    ellipse(r, 30 * s, 95 * s, 20 * s, (20, 20, 20))
    ellipse(r, 120 * s, 95 * s, 20 * s, (20, 20, 20))
    rrect(r, (30 * s, 70 * s, 125 * s, 92 * s), int(10 * s), C["leaf50"])
    rrect(r, (52 * s, 20 * s, 96 * s, 70 * s), int(12 * s), C["f800"])
    rrect(r, (58 * s, 28 * s, 90 * s, 62 * s), int(8 * s), C["b500"])
    paste_center(r, scaled(k.MARK, int(30 * s), f"rm{int(30 * s)}"), 74 * s, 45 * s)
    ellipse(r, 108 * s, 36 * s, 14 * s, C["leaf50"])
    return r

RIDER = rider_icon(1.0)

def s_map(f, now, L):
    global MAP
    if MAP is None:
        MAP = build_map()
    u = now - B["map"]
    zoom = lerp(1.25, 1.0, out_expo(prog(u, 0, 1.2)))
    ride = in_out(prog(u, 1.0, 4.6))
    (rx_, ry_), seg = route_point(ride)
    base = MAP.copy()
    d = ImageDraw.Draw(base)
    pts = ROUTE[: seg + 1] + [(rx_, ry_)]
    d.line(ROUTE, fill=(60, 90, 70, 255), width=10, joint="curve")
    if len(pts) > 1:
        d.line(pts, fill=C["b500"] + (255,), width=12, joint="curve")
    ellipse(base, *ROUTE[0], 22, C["leaf500"])
    ellipse(base, *ROUTE[-1], 22, C["pepper"])
    text(base, "Mama Rose Kitchen", body(28, 800), (ROUTE[0][0] + 34, ROUTE[0][1] + 10), C["leaf50"], anchor="ls")
    text(base, "You", body(32, 800), (ROUTE[-1][0] - 34, ROUTE[-1][1] + 10), C["pepper"], anchor="rs")
    pulse = (now * 1.5) % 1
    ellipse(base, rx_, ry_, 30 + pulse * 50, C["b500"], 0.4 * (1 - pulse))
    paste_center(base, RIDER, rx_, ry_ - 40)
    f.alpha_composite(k.zoom_crop(base, zoom, rx_, ry_) if hasattr(k, "zoom_crop") else zoom_crop(base, zoom, rx_, ry_))
    # ETA pill (ref 3)
    mins = max(0, int(round(lerp(14, 0, ride))))
    rrect(f, (80, 70, 520, 170), 50, (10, 14, 12), 0.92)
    ellipse(f, 140, 120, 18, C["leaf500"] if mins else C["pepper"])
    text(f, f"Arriving in {mins} min" if mins else "Your rider is here", body(34, 800), (175, 132), C["leaf50"], anchor="ls")
    # the phone shows the real tracking screen
    paste3d(f, phone_with("tracking"), 1620, H / 2 + 120, ry=-16, rx=4, scale=0.62)
    kinetic(f, ["Watch", "your", "food", "ride", "in."], 0.3, u, 1010, 72, cx=700, step=0.12)

def zoom_crop(img, scale, cx, cy):
    if scale <= 1.0001:
        return img
    w, h = W / scale, H / scale
    l = clamp(cx - w / 2, 0, W - w)
    t = clamp(cy - h / 2, 0, H - h)
    return img.crop((int(l), int(t), int(l + w), int(t + h))).resize((W, H), Image.BILINEAR)

def s_door(f, now, L):
    u = now - B["door"]
    s_map(f, now, L)
    rrect(f, (0, 0, W, H), 0, (0, 0, 0), 0.45 * out_expo(prog(u, 0, 0.3)))
    p = out_back(prog(u, 0.15, 0.45), 1.8)
    if p > 0:  # lock-screen style notification (ref 2 / 4)
        nw, nh = 900, 150
        y = lerp(-200, 220, p)
        rrect(f, (W / 2 - nw / 2, y, W / 2 + nw / 2, y + nh), 40, (245, 245, 240), 0.96)
        paste_center(f, scaled(k.MARK, 90, "mk90"), W / 2 - nw / 2 + 80, y + nh / 2)
        text(f, "Cophinus", body(28, 800), (W / 2 - nw / 2 + 150, y + 60), C["ink"], anchor="ls")
        text(f, "Your rider is at the door. Bon appétit!", body(32, 600), (W / 2 - nw / 2 + 150, y + 108), C["ink6"], anchor="ls")
    pb = out_back(prog(u, 0.7, 0.5))
    if pb > 0:
        paste3d(f, BAG, W / 2, H / 2 + 160, ry=lerp(-30, 6, pb), scale=lerp(0.4, 1.1, pb))

NO_LINES = [("No calling.", C["tomato"]), ("No waiting.", C["b500"]), ("No hungry nights.", C["f800"])]

def s_no(f, now, L):
    u = now - B["no"]
    f.paste(C["leaf50"] + (255,), (0, 0, W, H))
    idx = min(2, int(u / 1.45))
    t0 = idx * 1.45
    w_, col = NO_LINES[idx]
    first, rest = w_.split(" ", 1)
    font = display(150, 800, 82)
    wf = font.getlength(first + " ")
    wr = font.getlength(rest)
    x0 = W / 2 - (wf + wr) / 2
    text(f, first, font, (x0, H / 2 + 50), C["ink"], anchor="ls")
    p = prog(u, t0, 0.35)
    e = out_expo(p)
    layer = Image.new("RGBA", (int(wr) + 60, 220), (0, 0, 0, 0))
    text(layer, rest, font, (10, 180), col, anchor="ls")
    if p < 0.7:
        layer = motion_blur(layer, 0, -(1 - e) * 140)
    layer.putalpha(layer.getchannel("A").point(lambda v, a=clamp(p * 3): int(v * a)))
    f.alpha_composite(layer, (int(x0 + wf - 10), int(H / 2 + 50 - 180 + (1 - e) * 80)))

def s_cities(f, now, L):
    u = now - B["cities"]
    f.paste(C["f950"] + (255,), (0, 0, W, H))
    rays(f, now, 0.05, colors=[C["f700"]], n=10, spin=8)
    d = ImageDraw.Draw(f)
    pts = [k.geo(lat, lon) for _, lat, lon in k.CITIES]
    for i, (name, lat, lon) in enumerate(k.CITIES):
        ti = 0.2 + i * 0.22
        p = out_back(prog(u, ti, 0.3), 2.4)
        if p <= 0:
            continue
        x, y = pts[i]
        if i:
            d.line((pts[i - 1][0], pts[i - 1][1], x, y), fill=C["f700"] + (255,), width=3)
        glow = math.exp(-3 * max(0.0, u - ti))
        ellipse(f, x, y, 40 * glow + 10, C["b500"], 0.4 * glow)
        ellipse(f, x, y, 11 * p, C["b500"])
        dx, dy, anchor = k.LABELS.get(name, (20, 10, "ls"))
        text(f, name, body(27, 700), (x + dx, y + dy), C["leaf50"], clamp(p), anchor=anchor)
    kinetic(f, ["Thirteen", "cities."], 0.4, u, 470, 120, cx=1400)
    kinetic(f, ["One", "basket."], 1.6, u, 620, 120, accent=C["b500"], cx=1400)

def s_ready(f, now, L):
    u = now - B["ready"]
    f.paste((4, 8, 6, 255), (0, 0, W, H))
    p1 = out_expo(prog(u, 0.1, 0.6))
    text(f, "Cameroon...", display(190, 800, 82), (W / 2, 520), C["leaf50"], p1, anchor="ms")
    p2 = out_back(prog(u, 1.3, 0.35), 2.2)
    text(f, "are you ready?", display(int(120 * (0.8 + 0.2 * p2)), 800, 84), (W / 2, 690), C["b500"], clamp(p2), anchor="ms")

_cf = random.Random(11)
CONFETTI = [(_cf.uniform(0, W), _cf.uniform(-700, 0), _cf.uniform(-90, 90), _cf.uniform(260, 560),
             _cf.choice([C["b500"], C["pepper"], C["leaf500"], C["leaf50"], C["tomato"]]), _cf.uniform(0, 6.28), _cf.uniform(8, 18)) for _ in range(260)]

def s_finale(f, now, L):
    u = now - B["finale"]
    f.paste((250, 246, 236, 255), (0, 0, W, H))
    rays(f, now, 1.0, spin=16)
    glow = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    ImageDraw.Draw(glow).ellipse((W / 2 - 560, H / 2 - 600, W / 2 + 560, H / 2 + 520), fill=(255, 255, 255, 240))
    f.alpha_composite(glow.filter(ImageFilter.GaussianBlur(110)))
    s = spring(prog(u, 0.0, 1.0), 5, 1.4)
    paste3d(f, LOGO, W / 2, H / 2 - 110, ry=(1 - s) * -70, scale=lerp(0.2, 0.75, s))
    cs = out_back(prog(u, 0.8, 0.45), 2.0)
    if cs > 0:
        shadow(f, (W / 2 - 270, H / 2 + 280, W / 2 + 270, H / 2 + 380), 50, blur=30, strength=0.35 * clamp(cs))
        rrect(f, (W / 2 - 270, H / 2 + 280, W / 2 + 270, H / 2 + 380), 50, C["b500"], clamp(cs))
        text(f, "Coming soon", display(int(66 * max(cs, 0.3)), 800, 84), (W / 2, H / 2 + 352), C["white"], clamp(cs), anchor="ms")
    text(f, "Le marché dans un panier.", body(38, 700), (W / 2, H / 2 + 450), C["f800"], out_expo(prog(u, 1.8, 0.6)), anchor="ms")
    shockwave(f, prog(u, 0.0, 0.9), W / 2, H / 2, color=C["b500"], width=34)
    d = ImageDraw.Draw(f)
    for x, y0, vx, vy, col, ph, sz in CONFETTI:
        y = y0 + u * vy
        if y > H + 20 or y < -30:
            continue
        xx = x + vx * u + math.sin(u * 4 + ph) * 30
        ang = u * 6 + ph
        dx, dy = math.cos(ang) * sz, math.sin(ang) * sz * 0.45
        d.polygon([(xx - dx, y - dy), (xx + dy, y - dx * 0.4), (xx + dx, y + dy), (xx - dy, y + dx * 0.4)], fill=col + (255,))
    flash(f, 1 - clamp(u / 0.3))
    flash(f, prog(now, TOTAL - 0.6, 0.6), (0, 0, 0))

FN = {
    "feel": s_feel, "problems": s_problems, "shatter": s_shatter, "lights": s_lights, "reveal": s_reveal,
    "phone": s_phone, "find": s_phone, "tap": s_phone, "done": s_phone,
    "momo": s_momo, "card": s_card, "cash": s_cash, "map": s_map, "door": s_door,
    "no": s_no, "cities": s_cities, "ready": s_ready, "finale": s_finale,
}

def render_frame(now):
    name = ORDER[0]
    for n in ORDER:
        if now >= B[n]:
            name = n
    nxt = [B[n] for n in ORDER if B[n] > B[name]]
    end = min(nxt) if nxt else TOTAL
    f = k.new_frame(C["f950"])
    FN[name](f, now, end - B[name])
    return f

if __name__ == "__main__":
    out = HERE / "stills4"
    out.mkdir(exist_ok=True)
    for p_ in out.glob("*.png"):
        p_.unlink()
    marks = [("feel", 3.4), ("problems", 8.4), ("shatter", 9.6), ("lights", 11.3), ("reveal", 13.6), ("phone_flip", 15.7),
             ("find", 17.8), ("tap", 19.6), ("done", 21.2), ("momo", 24.6), ("card", 28.0), ("cash", 31.6), ("map", 36.5),
             ("door", 40.2), ("no", 43.3), ("cities", 48.5), ("ready", 52.2), ("finale", 56.0)]
    for i, (n, t) in enumerate(marks):
        render_frame(t).convert("RGB").resize((640, 360), Image.LANCZOS).save(out / f"{i:02d}_{n}.png")
        print("still", n)
