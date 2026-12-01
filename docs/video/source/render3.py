"""
Cophinus launch film v3: "The market in one basket".

ACT 1  The hunger      20:47, a phone slides in, search finds nothing, a call rings out.
ACT 2  The question    "Cameroon has some of the best food in the world. So why is it so hard to order?"
ACT 3  The reveal      riser, silence, IMPACT: the basket slams in, the weave bursts out, we dive INTO the basket.
ACT 4  The market      a 3D fly-through of real dishes; a dish pops out of the phone at the viewer;
                       three ways to pay fire out of the phone; kitchen-to-door line; a knock at the door.
ACT 5  Cameroon        thirteen cities called out by a crowd; "Cameroon. Are you ready?"; the crowd answers.

    venv/Scripts/python render3.py --stills | (no flag = full render)
"""
from __future__ import annotations

import json
import math
import random
import subprocess
import sys

import imageio_ffmpeg
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

import render as k
import render2 as r2
from render import C, H, W, FPS, SR, body, clamp, display, ellipse, in_expo, in_out, lerp, out_back, out_expo, paste_center, prog, rrect, scaled, shadow, spring, text

HERE = k.HERE
CLIPS = {c["id"]: c for c in json.loads((HERE / "vo3" / "clips.json").read_text(encoding="utf-8"))["clips"]}
END = {cid: c["end"] for cid, c in CLIPS.items()}

# ================================================================ timeline
T: dict[str, float] = {}
T["n01"] = 2.6
T["n02"] = T["n01"] + END["n01"] + 0.55
T["n03"] = T["n02"] + END["n02"] + 0.6
RING = T["n03"] + END["n03"] + 1.6           # the call that nobody answers
T["n04"] = RING + 2.2
T["n05"] = T["n04"] + END["n04"] + 0.9
T["n06"] = T["n05"] + END["n05"] + 0.45
RISER = T["n06"] + END["n06"] + 0.25
IMPACT = RISER + 1.5 + 0.4                     # 1.5 s riser, 0.4 s of silence, then the hit
T["n07"] = IMPACT + 0.45
T["n08"] = T["n07"] + END["n07"] + 0.55
DIVE = T["n08"] + END["n08"] + 0.35
INSIDE = DIVE + 1.15
T["n09"] = INSIDE + 0.15
T["n10"] = T["n09"] + END["n09"] + 0.7
T["n11"] = T["n10"] + END["n10"] + 1.6
T["n12"] = T["n11"] + END["n11"] + 0.7
KNOCK = T["n12"] + END["n12"] + 1.3
T["n13"] = KNOCK + 0.9
T["n14"] = T["n13"] + END["n13"] + 0.8
T["n15"] = T["n14"] + END["n14"] + 0.7
ROLL = T["n15"] + END["n15"] + 0.35
STEP = 0.56
for i in range(13):
    T[f"c{i:02d}"] = ROLL + i * STEP
T["n16"] = T["c12"] + END["c12"] + 1.0
T["n17"] = T["n16"] + END["n16"] + 0.6
BURST = T["n17"] + END["n17"] + 0.45
for j, off in enumerate([0.0, 0.07, 0.12, 0.2, 0.28, 0.5]):
    T[f"r{j}"] = BURST + off
T["n18"] = BURST + 2.6
TOTAL = round(T["n18"] + END["n18"] + 2.6, 2)

SCENES = [
    ("hunger", 0.0), ("question", T["n05"] - 0.35), ("reveal", IMPACT), ("inside", INSIDE - 0.05),
    ("order", T["n10"] - 0.45), ("pay", T["n11"] - 0.4), ("track", T["n12"] - 0.35), ("kitchens", T["n14"] - 0.35),
    ("cities", T["n15"] - 0.3), ("ready", T["n16"] - 0.35), ("finale", BURST),
]

def wt(cid, word, nth=0):
    hits = [w for w in CLIPS[cid]["words"] if w["w"].split()[0].lower().strip(".,!?") == word.lower()]
    return T[cid] + hits[nth]["t"]

# ================================================================ shared visuals
def caption(f, now, ids, cx=W / 2, y=985):
    """Word-synced kinetic caption: short phrases, the spoken word lights up."""
    for cid in ids:
        if not (T[cid] - 0.05 <= now <= T[cid] + END[cid] + 0.3):
            continue
        rel = now - T[cid]
        words = CLIPS[cid]["words"]
        tokens = CLIPS[cid]["text"].split()
        groups, cur = [], []
        for i, w in enumerate(words):
            cur.append((w, tokens[i] if i < len(tokens) else w["w"]))
            if cur[-1][1][-1] in ".,!?" or len(cur) >= 4:
                groups.append(cur)
                cur = []
        if cur:
            groups.append(cur)
        for gi, g in enumerate(groups):
            g_end = groups[gi + 1][0][0]["t"] if gi + 1 < len(groups) else END[cid] + 0.3
            if g[0][0]["t"] - 0.05 <= rel < g_end:
                font = display(60, 800, 86)
                widths = [font.getlength(tok + " ") for _, tok in g]
                total = sum(widths) - font.getlength(" ")
                x = cx - total / 2
                pop = out_back(clamp((rel - g[0][0]["t"] + 0.05) / 0.22))
                for (w, tok), wd in zip(g, widths):
                    on = w["t"] <= rel
                    hot = on and rel < w["t"] + max(w["d"], 0.22)
                    text(f, tok, font, (x + 3, y - (1 - pop) * 16 + 4), (0, 0, 0), 0.35 if on else 0.15, anchor="ls")
                    text(f, tok, font, (x, y - (1 - pop) * 16), C["b500"] if hot else C["leaf50"], 1.0 if on else 0.35, anchor="ls")
                    x += wd
                return

def zoom_crop(img: Image.Image, scale: float, cx: float, cy: float) -> Image.Image:
    """Camera zoom: crop around (cx, cy) and scale back to full frame."""
    if scale <= 1.0001:
        return img
    w, h = W / scale, H / scale
    l = clamp(cx - w / 2, 0, W - w)
    t = clamp(cy - h / 2, 0, H - h)
    return img.crop((int(l), int(t), int(l + w), int(t + h))).resize((W, H), Image.BILINEAR)

def vignette(strength=0.65):
    y, x = np.ogrid[:H, :W]
    d = np.sqrt(((x - W / 2) / (W / 2)) ** 2 + ((y - H / 2) / (H / 2)) ** 2)
    a = np.clip((d - 0.55) / 0.9, 0, 1) ** 1.6 * 255 * strength
    v = np.zeros((H, W, 4), np.uint8)
    v[..., 3] = a.astype(np.uint8)
    return Image.fromarray(v, "RGBA")

VIGNETTE = vignette()
WEAVE_FULL = k.new_frame(C["f950"])
k.weave(WEAVE_FULL, 1.0)

def radial_weave(f, p, cx=W / 2, cy=H / 2):
    """The weave bursts outward from (cx, cy)."""
    if p <= 0:
        return
    r = out_expo(clamp(p)) * math.hypot(W, H)
    mask = Image.new("L", (W, H), 0)
    ImageDraw.Draw(mask).ellipse((cx - r, cy - r, cx + r, cy + r), fill=255)
    f.paste(WEAVE_FULL, (0, 0), mask)

def shockwave(f, p, cx, cy, color=None, max_r=1100, width=26):
    if not 0 < p < 1:
        return
    r = out_expo(p) * max_r
    a = (1 - p) ** 1.5
    color = color or C["leaf50"]
    layer = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    ImageDraw.Draw(layer).ellipse((cx - r, cy - r, cx + r, cy + r), outline=color + (int(255 * a),), width=max(2, int(width * (1 - p))))
    f.alpha_composite(layer)

_spark_rng = random.Random(3)
SPARKS = [(_spark_rng.uniform(0, 6.283), _spark_rng.uniform(260, 900), _spark_rng.choice([C["pepper"], C["b500"], C["leaf50"], C["leaf500"]]), _spark_rng.uniform(4, 10)) for _ in range(60)]

def sparks(f, p, cx, cy, spread=1.0):
    if not 0 < p < 1:
        return
    d = ImageDraw.Draw(f)
    for ang, speed, col, size in SPARKS:
        r = out_expo(p) * speed * 0.6 * spread
        x, y = cx + math.cos(ang) * r, cy + math.sin(ang) * r + p * p * 120
        s = size * (1 - p)
        if s > 0.6:
            d.ellipse((x - s, y - s, x + s, y + s), fill=col + (int(255 * (1 - p)),))

def flash(f, a, color=(255, 255, 255)):
    if a > 0.003:
        rrect(f, (0, 0, W, H), 0, color, clamp(a))

def motion_phone(f, cx, cy, screen_fn, now, vy=0.0):
    """Phone with motion-blur ghosts while it moves fast."""
    if abs(vy) > 40:
        ghost = k.new_frame((0, 0, 0))
        ghost = Image.new("RGBA", (W, H), (0, 0, 0, 0))
        for g in range(1, 4):
            rrect(ghost, (cx - k.PH_W / 2, cy - k.PH_H / 2 + vy * g * 0.012, cx + k.PH_W / 2, cy + k.PH_H / 2 + vy * g * 0.012), 64, (14, 20, 16), 0.18)
        f.alpha_composite(ghost)
    k.phone(f, cx, cy, screen_fn, now)

# ================================================================ ACT 1: the hunger
def screen_search(s, now):
    s.paste((248, 250, 246, 255), (0, 0, s.width, s.height))
    rrect(s, (24, 90, s.width - 24, 160), 35, C["white"], outline=C["line"], width=3)
    query = "food near me"
    t0 = T["n03"] + 0.4
    n = int(clamp((now - t0) / 1.0) * len(query))
    caret = "|" if int(now * 2.5) % 2 == 0 else ""
    text(s, query[:n] + caret if n < len(query) or now < t0 + 1.3 else query, body(30, 600), (60, 136), C["ink"], anchor="ls")
    searched = now > t0 + 1.25
    if searched:
        p = out_expo(prog(now, t0 + 1.25, 0.4))
        for i in range(3):
            y = 210 + i * 150
            rrect(s, (24, y, s.width - 24, y + 120), 22, (236, 238, 234), p)
            rrect(s, (48, y + 28, 48 + 260 - i * 40, y + 48), 8, (214, 218, 212), p)
            rrect(s, (48, y + 66, 48 + 180 + i * 30, y + 82), 8, (224, 228, 220), p)
        text(s, "No restaurants found nearby", body(26, 700), (s.width / 2, 700), C["ink6"], p, anchor="ms")
        text(s, "Try calling instead?", body(22, 500), (s.width / 2, 740), C["ink4"], p, anchor="ms")

def screen_call(s, now):
    s.paste((20, 28, 24, 255), (0, 0, s.width, s.height))
    ellipse(s, s.width / 2, 260, 92, C["f700"])
    text(s, "MR", display(70, 800, 90), (s.width / 2, 286), C["leaf50"], anchor="ms")
    text(s, "Restaurant", body(36, 700), (s.width / 2, 420), C["leaf50"], anchor="ms")
    failed = now >= RING + 1.95
    status = "No answer" if failed else "Calling" + "." * (1 + int(now * 3) % 3)
    text(s, status, body(28, 600), (s.width / 2, 470), C["tomato"] if failed else C["leaf100"], anchor="ms")
    for i in range(3):  # ripples while it rings
        if not failed:
            ph = ((now - RING) * 0.9 + i / 3) % 1
            ellipse(s, s.width / 2, 260, 92 + ph * 90, None, (1 - ph) * 0.6, outline=C["leaf500"], width=3)
    ellipse(s, s.width / 2, 700, 46, C["tomato"])
    rrect(s, (s.width / 2 - 24, 690, s.width / 2 + 24, 710), 8, C["white"])

def s_hunger(f, now, L):
    r2.night(f, now * 0.6)

    rrect(f, (0, 0, W, H), 0, (0, 0, 0), 0.35)
    # time, ticking in
    clock_a = out_expo(prog(now, 0.3, 0.8))
    text(f, "20:47", display(230, 800, 82), (1080, 500), C["leaf50"], clock_a, anchor="ls")
    text(f, "Douala", body(52, 600), (1090, 580), C["leaf100"], out_expo(prog(now, 0.9, 0.7)) * 0.9, anchor="ls")
    # phone slides in fast, with motion blur
    p = prog(now, 1.3, 0.9)
    e = out_expo(p)
    py = lerp(H + 520, H / 2 + 10, e)
    vy = (1 - p) * 1400 if p < 1 else 0

    def screen(s, _u):
        if now < RING:
            screen_search(s, now)
        else:
            screen_call(s, now)

    shake = math.sin(now * 40) * 4 * math.exp(-4 * max(0.0, now - (RING + 1.95))) if now > RING + 1.95 else 0
    motion_phone(f, 640 + shake, py, screen, now, vy)
    # leaving: the phone drops away for the question
    f.alpha_composite(VIGNETTE)
    caption(f, now, ["n01", "n02", "n03", "n04"], cx=1300, y=860)

# ================================================================ ACT 2: the question
def s_question(f, now, L):
    f.paste((6, 14, 9, 255), (0, 0, W, H))
    push = 1 + 0.06 * clamp((now - T["n05"]) / 6)
    layer = Image.new("RGBA", (W, H), (6, 14, 9, 255))
    a1 = out_expo(prog(now, T["n05"] - 0.1, 0.8))
    fade1 = 1 - prog(now, T["n06"] - 0.25, 0.3)
    big = display(104, 800, 84)
    text(layer, "Cameroon has some of", big, (W / 2, 470), C["leaf50"], a1 * fade1, anchor="ms")
    text(layer, "the best food in the world.", big, (W / 2, 590), C["leaf50"], a1 * fade1, anchor="ms")
    if now >= T["n06"] - 0.1:
        for i, (wd, col) in enumerate([("So why is it", C["leaf50"]), ("still so hard", C["leaf50"]), ("to order?", C["b500"])]):
            p = out_back(prog(now, T["n06"] - 0.1 + i * 0.32, 0.4), 2.0)
            text(layer, wd, display(int(130 * (0.8 + 0.2 * p)), 800, 82), (W / 2, 410 + i * 140), col, clamp(p), anchor="ms")
    # the riser: shake, pull in, then the lights go out
    rp = prog(now, RISER, 1.5)
    if rp > 0:
        push *= 1 + 0.08 * rp * rp
    layer = zoom_crop(layer, push, W / 2, H / 2)
    sh = math.sin(now * 80) * 10 * rp ** 2
    f.alpha_composite(layer, (int(sh), 0))
    if now >= RISER + 1.5:  # the silence before the hit
        flash(f, 1.0, (0, 0, 0))

# ================================================================ ACT 3: the reveal and the dive
BASKET_CX, BASKET_CY = W / 2, H / 2 - 95

def reveal_frame(now):
    f = k.new_frame(C["f950"])
    u = now - IMPACT
    radial_weave(f, prog(u, 0.0, 0.9), W / 2, H / 2)
    k.basket_circle(f, W / 2, H / 2, 350, out_back(prog(u, 0.05, 0.5), 1.4))
    s = lerp(3.2, 1.0, out_expo(prog(u, 0.0, 0.45)))
    paste_center(f, scaled(k.MARK, int(250 * s), f"mkr{int(250 * s)}"), BASKET_CX, BASKET_CY, alpha=clamp(prog(u, 0, 0.08)))
    text(f, "Introducing", body(34, 600), (W / 2, H / 2 + 20), C["leaf100"], out_expo(prog(now, T["n07"], 0.4)), anchor="ms")
    k.wordmark(f, W / 2, H / 2 + 120, now, wt("n07", "Cophinus") - 0.05, size=132)
    tag_a = out_expo(prog(now, wt("n08", "whole") - 0.1, 0.5))
    text(f, "The whole market. In one basket.", body(36, 600), (W / 2, H / 2 + 190), C["leaf50"], tag_a, anchor="ms")
    shockwave(f, prog(u, 0.0, 0.9), W / 2, H / 2, width=30)
    shockwave(f, prog(u, 0.12, 1.1), W / 2, H / 2, color=C["b500"], width=18)
    sparks(f, prog(u, 0.0, 1.0), W / 2, H / 2, 1.4)
    return f

def s_reveal(f, now, L):
    u = now - IMPACT
    frame = reveal_frame(now)
    flash(frame, 1 - clamp(u / 0.25))
    shake = math.exp(-7 * u) * 18
    if now >= DIVE:  # into the basket
        p = in_expo(prog(now, DIVE, 1.1))
        scale = math.exp(lerp(0, math.log(40), p))
        frames = [zoom_crop(frame, scale * m, BASKET_CX, BASKET_CY + 30) for m in (1.0, 0.94, 0.88)]
        frame = Image.blend(Image.blend(frames[0], frames[1], 0.35), frames[2], 0.25)
        if p > 0.55:
            frame = Image.blend(frame, inside_frame(now, 0.0), clamp((p - 0.55) / 0.45))
    f.alpha_composite(frame, (int(math.sin(now * 60) * shake), int(math.cos(now * 50) * shake)))

# ================================================================ ACT 4: inside the market
_rng3 = random.Random(21)
DEPTH_ITEMS = []
for i in range(46):
    kind = i % 7
    DEPTH_ITEMS.append({
        "x": _rng3.uniform(-1.6, 1.6), "y": _rng3.uniform(-0.95, 0.95), "z0": _rng3.uniform(0.6, 6.0),
        "img": kind if kind < 4 else None, "plate": kind == 4,
        "color": [C["pepper"], C["b500"], C["leaf500"]][i % 3], "spin": _rng3.uniform(-40, 40),
    })
GLOW = Image.new("RGBA", (W, H), (0, 0, 0, 0))
_g = ImageDraw.Draw(GLOW)
for r_, a_ in ((700, 40), (480, 60), (300, 70)):
    _g.ellipse((W / 2 - r_, H / 2 - r_, W / 2 + r_, H / 2 + r_), fill=C["b600"] + (a_,))
GLOW = GLOW.filter(ImageFilter.GaussianBlur(120))

def inside_frame(now, dim=0.0, speed=1.0):
    f = k.new_frame(C["f950"])
    f.alpha_composite(GLOW)
    t_ = (now - INSIDE) * speed
    items = []
    for it in DEPTH_ITEMS:
        z = (it["z0"] - t_ * 0.9) % 6.0 + 0.25
        items.append((z, it))
    for z, it in sorted(items, key=lambda zi: -zi[0]):
        sx = W / 2 + it["x"] / z * W * 0.42
        sy = H / 2 + it["y"] / z * H * 0.55
        fade = clamp((6.2 - z) / 1.8) * clamp((z - 0.3) / 0.35)
        if fade <= 0.02:
            continue
        size = 340 / z
        if size > 1400 or sx < -size or sx > W + size or sy < -size or sy > H + size:
            continue
        if it["img"] is not None:
            paste_center(f, scaled(k.DISHES[it["img"]], int(size), f"dz{it['img']}_{int(size) // 6}"), sx, sy, alpha=fade, rotate=it["spin"] * 0)
        elif it["plate"]:
            paste_center(f, scaled(k.PLATE, int(size * 1.3), f"pz{int(size) // 6}"), sx, sy, alpha=fade)
        else:
            ellipse(f, sx, sy, size * 0.08, it["color"], fade * 0.9)
    f.alpha_composite(VIGNETTE)
    if dim > 0:
        rrect(f, (0, 0, W, H), 0, (0, 0, 0), dim)
    return f

def s_inside(f, now, L):
    frame = inside_frame(now)
    words = [("Every kitchen", wt("n09", "kitchen") - 0.35), ("Every dish", wt("n09", "dish") - 0.3), ("One place.", wt("n09", "One") - 0.05)]
    for i, (w, t0) in enumerate(words):
        nxt = words[i + 1][1] if i + 1 < len(words) else T["n10"] - 0.4
        if t0 <= now < nxt:
            p = out_back(prog(now, t0, 0.35), 1.8)
            size = int(150 * (0.85 + 0.15 * p))
            text(frame, w, display(size, 800, 82), (W / 2 + 5, H / 2 + 60), (0, 0, 0), 0.4 * clamp(p), anchor="ms")
            text(frame, w, display(size, 800, 82), (W / 2, H / 2 + 54), C["leaf50"] if i < 2 else C["b500"], clamp(p), anchor="ms")
    if now < wt("n09", "kitchen") - 0.35:
        text(frame, "Step inside.", display(120, 800, 82), (W / 2, H / 2 + 50), C["leaf50"], out_expo(prog(now, T["n09"], 0.5)), anchor="ms")
    f.alpha_composite(frame)

POP_T = None

def s_order(f, now, L):
    f.alpha_composite(inside_frame(now, dim=0.45, speed=0.4))
    fill_t = wt("n10", "Fill") - 0.15
    kitchen_from = wt("n10", "kitchen") - 0.2
    px, py = W / 2 + 330, H / 2
    enter = out_expo(prog(now, T["n10"] - 0.45, 0.7))
    py = lerp(H + 520, py, enter)

    def screen(s, _u):
        if now < kitchen_from:
            k.screen_list(s, now - T["n10"] + 0.5)
        else:
            layer = Image.new("RGBA", s.size, C["leaf50"] + (255,))
            badge = 1 if now > fill_t + 1.35 else 0
            bump = math.exp(-8 * (now - fill_t - 1.35)) if badge else 0
            k.screen_kitchen(layer, now - kitchen_from, badge, bump)
            slide = 1 - out_expo(clamp((now - kitchen_from) / 0.4))
            s.alpha_composite(layer, (int(slide * s.width), 0))

    k.phone(f, px, py, screen, now)
    # THE POP-OUT: the dish leaves the screen and comes at the viewer
    src_x, src_y = px - k.PH_W / 2 + 16 + 84, py - k.PH_H / 2 + 16 + 330 + 65
    p = prog(now, fill_t, 0.55)
    hold_end = fill_t + 1.0
    if p > 0 and now < hold_end + 0.6:
        e = out_back(p, 1.3)
        if now < hold_end:
            x, y = lerp(src_x, W / 2 - 420, e), lerp(src_y, H / 2 - 20, e)
            size = lerp(96, 620, e)
            rot = lerp(0, -10, e)
        else:  # into the basket
            q = in_expo(prog(now, hold_end, 0.5))
            bx, by = W / 2 - 420, H / 2 + 300
            x, y = lerp(W / 2 - 420, bx, q), lerp(H / 2 - 20, by - 60, q) - math.sin(math.pi * q) * 80
            size = lerp(620, 120, q)
            rot = lerp(-10, -30, q)
        dish = scaled(k.DISHES[0], int(size), f"pop{int(size) // 4}")
        shadow(f, (x - size / 2, y - size / 2, x + size / 2, y + size / 2), int(size / 2), blur=50, strength=0.45, offset=(30, 60))
        paste_center(f, dish, x, y, rotate=rot)
        sparks(f, prog(now, fill_t + 0.1, 0.8), lerp(src_x, W / 2 - 420, 0.6), lerp(src_y, H / 2 - 20, 0.6), 1.0)
    bk = out_back(prog(now, hold_end - 0.3, 0.4))
    if bk > 0:
        k_ = now - (hold_end + 0.5)
        wob = math.exp(-6 * k_) * math.sin(k_ * 24) * 8 if k_ > 0 else 0
        paste_center(f, scaled(k.MARK, int(320 * bk), f"mko{int(320 * bk)}"), W / 2 - 420, H / 2 + 300, rotate=wob)
    caption(f, now, ["n10"], cx=W / 2 - 420, y=180)

PAY_CARDS = [
    ("Mobile Money", "MTN MoMo, Orange Money", C["b500"], "momo"),
    ("Card", "Visa, Mastercard", C["f700"], "card"),
    ("Cash on delivery", "Pay when it arrives", C["leaf500"], "cash"),
]

def pay_icon(f, kind, cx, cy, s=1.0):
    white = C["white"]
    if kind == "momo":
        rrect(f, (cx - 26 * s, cy - 44 * s, cx + 26 * s, cy + 44 * s), int(10 * s), None, outline=white, width=6)
        for i in range(3):
            r = (22 + i * 16) * s
            ImageDraw.Draw(f).arc((cx + 18 * s - r, cy - 40 * s - r, cx + 18 * s + r, cy - 40 * s + r), -70, 10, fill=white + (255,), width=5)
    elif kind == "card":
        rrect(f, (cx - 56 * s, cy - 36 * s, cx + 56 * s, cy + 36 * s), int(10 * s), None, outline=white, width=6)
        rrect(f, (cx - 56 * s, cy - 18 * s, cx + 56 * s, cy - 6 * s), 0, white)
        rrect(f, (cx - 40 * s, cy + 10 * s, cx - 10 * s, cy + 22 * s), 3, white)
    else:
        rrect(f, (cx - 58 * s, cy - 34 * s, cx + 58 * s, cy + 34 * s), int(8 * s), None, outline=white, width=6)
        ellipse(f, cx, cy, 16 * s, None, outline=white, width=6)

def s_pay(f, now, L):
    f.alpha_composite(inside_frame(now, dim=0.55, speed=0.3))
    px, py = W / 2 + 430, H / 2

    def screen(s, _u):
        k.app_bar(s, badge=1)
        text(s, "How do you want", display(38, 800, 84), (30, 200), C["ink"], anchor="ls")
        text(s, "to pay?", display(38, 800, 84), (30, 246), C["ink"], anchor="ls")
        for i, (name, sub, col, kind) in enumerate(PAY_CARDS):
            y = 300 + i * 130
            on = now >= wt("n11", ["Mobile", "Card", "cash"][i])
            rrect(s, (24, y, s.width - 24, y + 110), 24, C["white"], outline=col if on else C["line"], width=4 if on else 2)
            ellipse(s, 74, y + 55, 28, col)
            text(s, name, body(24, 800), (120, y + 50), C["ink"], anchor="ls")
            text(s, sub, body(18, 500), (120, y + 80), C["ink6"], anchor="ls")

    k.phone(f, px, py, screen, now)
    targets = [(560, 250, -5), (560, 540, 0), (560, 830, 5)]
    words = ["Mobile", "Card", "cash"]
    for i, (name, sub, col, kind) in enumerate(PAY_CARDS):
        t0 = wt("n11", words[i]) - 0.25
        p = prog(now, t0, 0.45)
        if p <= 0:
            continue
        e = out_back(p, 1.6)
        tx, ty, rot = targets[i]
        x, y = lerp(px - 100, tx, e), lerp(py - 200 + i * 130, ty, e)
        cw, ch = 640, 220
        card = Image.new("RGBA", (cw, ch), (0, 0, 0, 0))
        rrect(card, (0, 0, cw, ch), 36, col)
        pay_icon(card, kind, 110, ch / 2, 1.0)
        text(card, name, display(54, 800, 84), (210, 112), C["white"], anchor="ls")
        text(card, sub, body(26, 600), (212, 156), C["white"], 0.85, anchor="ls")
        sc = lerp(0.3, 1.0, e)
        card = card.resize((max(2, int(cw * sc)), max(2, int(ch * sc))), Image.BILINEAR).rotate(rot * e, expand=True, resample=Image.BICUBIC)
        shadow(f, (x - cw * sc / 2, y - ch * sc / 2, x + cw * sc / 2, y + ch * sc / 2), 36, blur=30, strength=0.4, offset=(0, 26))
        f.alpha_composite(card, (int(x - card.width / 2), int(y - card.height / 2)))
        shockwave(f, prog(now, t0 + 0.32, 0.5), x, y, color=col, max_r=360, width=10)
    text(f, "Pay your way.", display(84, 800, 84), (560, 110), C["leaf50"], out_expo(prog(now, T["n11"], 0.5)), anchor="ms")

STATIONS = ["Accepted", "Cooking", "On the way", "At your door"]

def station_icon(f, i, cx, cy, col):
    w = col
    if i == 0:
        k.check(f, cx, cy, 30, 1.0, w, width=9)
    elif i == 1:
        rrect(f, (cx - 30, cy - 10, cx + 30, cy + 26), 10, w)
        rrect(f, (cx - 40, cy - 16, cx + 40, cy - 8), 4, w)
        for j in range(3):
            ImageDraw.Draw(f).line((cx - 14 + j * 14, cy - 24, cx - 10 + j * 14, cy - 40), fill=w + (255,), width=4)
    elif i == 2:
        ellipse(f, cx - 26, cy + 18, 12, None, outline=w, width=5)
        ellipse(f, cx + 26, cy + 18, 12, None, outline=w, width=5)
        rrect(f, (cx - 22, cy - 8, cx + 22, cy + 12), 6, w)
        rrect(f, (cx + 6, cy - 26, cx + 30, cy - 8), 6, w)
    else:
        ImageDraw.Draw(f).polygon([(cx - 36, cy - 2), (cx, cy - 34), (cx + 36, cy - 2)], fill=w + (255,))
        rrect(f, (cx - 26, cy - 4, cx + 26, cy + 30), 4, w)

def s_track(f, now, L):
    f.paste(C["f950"] + (255,), (0, 0, W, H))
    f.alpha_composite(GLOW)
    x0, x1, y = 300, 1620, 470
    times = [T["n12"] + 0.25, T["n12"] + 0.95, T["n12"] + 1.75, KNOCK]
    rrect(f, (x0, y - 5, x1, y + 5), 5, C["f800"])
    head = 0.0
    for i in range(1, 4):
        head += in_out(prog(now, times[i] - 0.55, 0.55))
    hx = lerp(x0, x1, head / 3)
    rrect(f, (x0, y - 5, hx, y + 5), 5, C["b500"])
    ellipse(f, hx, y, 26, C["pepper"], 0.35)
    ellipse(f, hx, y, 12, C["pepper"])
    for i, label in enumerate(STATIONS):
        cx = lerp(x0, x1, i / 3)
        on = prog(now, times[i], 0.25)
        pop = out_back(on, 2.2)
        r = 64 * (1 + 0.15 * (pop if on < 1 else 0))
        ellipse(f, cx, y, r + 10, C["b500"] if on else C["f800"], 0.25 * on)
        ellipse(f, cx, y, r, C["b500"] if on > 0.5 else C["f800"])
        knock_shake = 0
        if i == 3 and now >= KNOCK:
            knock_shake = math.sin((now - KNOCK) * 70) * 8 * math.exp(-5 * (now - KNOCK))
        station_icon(f, i, cx + knock_shake, y, C["white"] if on > 0.5 else C["leaf100"])
        text(f, label, body(34, 700), (cx, y + 120), C["leaf50"] if on else C["ink4"], anchor="ms")
        shockwave(f, prog(now, times[i], 0.6), cx, y, color=C["b500"], max_r=240, width=8)
    text(f, "From the kitchen to your door.", display(70, 800, 84), (W / 2, 220), C["leaf50"], out_expo(prog(now, T["n12"], 0.5)) * (1 - prog(now, KNOCK + 0.4, 0.3)), anchor="ms")
    # arrival
    if now >= KNOCK + 0.4:
        a = out_expo(prog(now, KNOCK + 0.4, 0.7))
        rrect(f, (0, 0, W, H), 0, C["f950"], a * 0.85)
        tote = scaled(k.TOTE, 520, "tote520")
        paste_center(f, tote, W / 2 + 380, lerp(H + 300, H / 2 + 40, a), rotate=-3)
        for j in range(4):
            ph = (now * 0.8 + j * 0.25) % 1
            sx = W / 2 + 280 + j * 60
            pts = [(sx + math.sin(ph * 6 + q * 0.8) * 14, H / 2 - 260 - ph * 140 - q * 20) for q in range(6)]
            ImageDraw.Draw(f).line(pts, fill=(255, 255, 255, int(120 * math.sin(math.pi * ph) * a)), width=7, joint="curve")
        for i, (w, col) in enumerate([("Hot.", C["b500"]), ("Fresh.", C["leaf500"]), ("Right on time.", C["leaf50"])]):
            t0 = wt("n13", w.split()[0].strip(".")) - 0.08
            p = out_back(prog(now, t0, 0.35), 2.0)
            text(f, w, display(int(120 * (0.8 + 0.2 * p)), 800, 82), (180, 400 + i * 150), col, clamp(p), anchor="ls")

def s_kitchens(f, now, L):
    f.paste(C["leaf50"] + (255,), (0, 0, W, H))
    rrect(f, (0, 0, W, 96), 0, C["f950"])
    paste_center(f, scaled(k.MARK, 74, "mk74"), 80, 48)
    text(f, "Your kitchen", body(26, 700), (140, 58), C["leaf50"], anchor="ls")
    ellipse(f, W - 140, 48, 18, C["leaf500"])
    text(f, "Open", body(24, 700), (W - 105, 57), C["leaf50"], anchor="ls")
    cw, gap, top = 400, 30, 160
    x0 = (W - (cw * 4 + gap * 3)) / 2
    for i, name in enumerate(k.COLUMNS):
        x = x0 + i * (cw + gap)
        rrect(f, (x, top, x + cw, 860), 34, C["leaf100"])
        text(f, name, body(28, 800), (x + 28, top + 52), C["ink"], anchor="ls")
    pour = wt("n14", "thousand") - 0.1
    dishes = ["2x Ndolé", "1x Achu", "3x Soya", "1x Grilled fish", "2x Eru", "1x Koki", "2x Poulet DG", "1x Mbongo"]
    for n in range(8):
        t0 = T["n14"] + 0.2 if n == 0 else pour + (n - 1) * 0.12
        p = out_back(prog(now, t0, 0.35))
        if p <= 0:
            continue
        col = n % 3 if n > 4 else 0
        row = [0, 0, 0]
        x = x0 + col * (cw + gap) + 18
        y = top + 86 + (n if n <= 4 else (n - 5)) * 118 - (1 - clamp(p)) * 90
        if n > 4:
            x = x0 + (n - 4) * (cw + gap) + 18
            y = top + 86 - (1 - clamp(p)) * 90
        rrect(f, (x, y, x + cw - 36, y + 104), 22, C["white"], clamp(p), outline=C["b500"] if n <= 4 else None, width=3)
        text(f, f"New order {2490 + n}", body(22, 800), (x + 22, y + 40), C["ink"], clamp(p), anchor="ls")
        text(f, dishes[n], body(20, 500), (x + 22, y + 76), C["ink6"], clamp(p), anchor="ls")
    caption(f, now, ["n14"], y=990)

def s_cities(f, now, L):
    f.paste(C["f950"] + (255,), (0, 0, W, H))
    f.alpha_composite(GLOW)
    shown = sum(1 for i in range(13) if now >= T[f"c{i:02d}"])
    d = ImageDraw.Draw(f)
    pts = [k.geo(lat, lon) for _, lat, lon in k.CITIES]
    for i in range(1, 13):
        lp = in_out(prog(now, T[f"c{i:02d}"] - 0.1, 0.3))
        if lp > 0:
            (xa, ya), (xb, yb) = pts[i - 1], pts[i]
            d.line((xa, ya, lerp(xa, xb, lp), lerp(ya, yb, lp)), fill=C["f700"] + (255,), width=3)
    current = None
    for i, (name, lat, lon) in enumerate(k.CITIES):
        ti = T[f"c{i:02d}"]
        p = out_back(prog(now, ti, 0.35), 2.4)
        if p <= 0:
            continue
        current = (name, ti)
        x, y = pts[i]
        glow = math.exp(-3 * max(0.0, now - ti))
        ellipse(f, x, y, 46 * glow + 10, C["b500"], 0.4 * glow)
        ellipse(f, x, y, 11 * p, C["b500"])
        dx, dy, anchor = k.LABELS.get(name, (20, 10, "ls"))
        text(f, name, body(27, 700), (x + dx, y + dy), C["leaf50"], clamp(p) * 0.9, anchor=anchor)
        shockwave(f, prog(now, ti, 0.5), x, y, color=C["b500"], max_r=120, width=5)
    if current:  # the city being called, huge
        name, ti = current
        p = out_back(prog(now, ti, 0.25), 2.5)
        text(f, name, display(int(160 * (0.75 + 0.25 * p)), 800, 82), (1380, 600), C["leaf50"], clamp(p), anchor="ms")
    text(f, f"{shown}" if shown else "13", display(120, 800, 82), (1380, 330), C["b500"], out_expo(prog(now, T["n15"], 0.4)), anchor="ms")
    text(f, "cities" if shown != 1 else "city", body(40, 700), (1380, 385), C["leaf100"], out_expo(prog(now, T["n15"], 0.4)), anchor="ms")
    if now < ROLL:
        text(f, "Coming to thirteen cities.", display(80, 800, 84), (W / 2, 160), C["leaf50"], out_expo(prog(now, T["n15"], 0.4)) * (1 - prog(now, ROLL - 0.1, 0.2)), anchor="ms")

def s_ready(f, now, L):
    f.paste((4, 10, 6, 255), (0, 0, W, H))
    push = 1 + 0.05 * clamp((now - T["n16"]) / 3)
    layer = Image.new("RGBA", (W, H), (4, 10, 6, 255))
    p1 = out_expo(prog(now, T["n16"] - 0.05, 0.6))
    text(layer, "Cameroon.", display(200, 800, 82), (W / 2, 520), C["leaf50"], p1, anchor="ms")
    p2 = out_back(prog(now, T["n17"] - 0.05, 0.35), 2.2)
    text(layer, "Are you ready?", display(int(110 * (0.8 + 0.2 * p2)), 800, 84), (W / 2, 680), C["b500"], clamp(p2), anchor="ms")
    f.alpha_composite(zoom_crop(layer, push, W / 2, H / 2))

_cf = random.Random(11)
CONFETTI = [(_cf.uniform(0, W), _cf.uniform(-700, 0), _cf.uniform(-90, 90), _cf.uniform(260, 560),
             _cf.choice([C["b500"], C["pepper"], C["leaf500"], C["leaf50"], C["tomato"]]), _cf.uniform(0, 6.28), _cf.uniform(8, 18)) for _ in range(260)]

def rays(f, now, alpha):
    layer = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(layer)
    for i in range(18):
        a0 = math.radians(i * 20 + now * 12)
        a1 = a0 + math.radians(8)
        R = 1500
        d.polygon([(W / 2, H / 2), (W / 2 + math.cos(a0) * R, H / 2 + math.sin(a0) * R), (W / 2 + math.cos(a1) * R, H / 2 + math.sin(a1) * R)], fill=C["pepper"] + (int(40 * alpha),))
    f.alpha_composite(layer.filter(ImageFilter.GaussianBlur(6)))

def s_finale(f, now, L):
    u = now - BURST
    f.paste(C["f950"] + (255,), (0, 0, W, H))
    radial_weave(f, prog(u, 0.0, 0.8))
    rays(f, now, out_expo(prog(u, 0.2, 1.0)))
    k.basket_circle(f, W / 2, H / 2 - 30, 360, out_back(prog(u, 0.05, 0.5), 1.4))
    s = lerp(3.0, 1.0, out_expo(prog(u, 0.0, 0.45)))
    paste_center(f, scaled(k.MARK, int(240 * s), f"mkf{int(240 * s)}"), W / 2, H / 2 - 150, alpha=clamp(prog(u, 0, 0.08)))
    k.wordmark(f, W / 2, H / 2 + 40, u, 0.15, size=130)
    text(f, "Le marché dans un panier.", body(34, 600), (W / 2, H / 2 + 105), C["leaf100"], out_expo(prog(now, T["n18"] + 0.6, 0.6)), anchor="ms")
    cs = out_back(prog(u, 0.9, 0.5), 2.0)
    if cs > 0:
        shadow(f, (W / 2 - 250, H / 2 + 300, W / 2 + 250, H / 2 + 400), 50, blur=30, strength=0.4 * clamp(cs))
        rrect(f, (W / 2 - 250, H / 2 + 300, W / 2 + 250, H / 2 + 400), 50, C["b500"], clamp(cs))
        text(f, "Coming soon", display(int(66 * max(cs, 0.3)), 800, 84), (W / 2, H / 2 + 373), C["white"], clamp(cs), anchor="ms")
    shockwave(f, prog(u, 0.0, 0.9), W / 2, H / 2, width=34)
    shockwave(f, prog(u, 0.15, 1.1), W / 2, H / 2, color=C["b500"], width=20)
    sparks(f, prog(u, 0.0, 1.1), W / 2, H / 2, 1.6)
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
    shake = math.exp(-7 * u) * 16
    if shake > 0.5:
        f.paste(f.copy(), (int(math.sin(now * 60) * shake), 0))
    flash(f, prog(now, TOTAL - 0.7, 0.7), (0, 0, 0))

FN = {"hunger": s_hunger, "question": s_question, "reveal": s_reveal, "inside": s_inside, "order": s_order, "pay": s_pay,
      "track": s_track, "kitchens": s_kitchens, "cities": s_cities, "ready": s_ready, "finale": s_finale}

def render_frame(now: float) -> Image.Image:
    name, start = SCENES[0]
    for n, s0 in SCENES:
        if now >= s0:
            name, start = n, s0
    i = [n for n, _ in SCENES].index(name)
    end = SCENES[i + 1][1] if i + 1 < len(SCENES) else TOTAL
    f = k.new_frame(C["f950"])
    FN[name](f, now, end - start)
    return f

# ================================================================ sound design (stereo)
def build_audio():
    n = int(SR * TOTAL)
    L_, R_ = np.zeros(n), np.zeros(n)
    music = np.zeros(n)
    vo = np.zeros(n)
    rng = np.random.default_rng(9)

    def add(sig, at, gain=1.0, pan=0.0, buf=None):
        i = int(at * SR)
        j = min(n, i + len(sig))
        if i < 0 or i >= n or j <= i:
            return
        s = sig[: j - i] * gain
        if buf is not None:
            buf[i:j] += s
            return
        if isinstance(pan, tuple):  # pan sweep
            pp = np.linspace(pan[0], pan[1], j - i)
        else:
            pp = pan
        L_[i:j] += s * np.sqrt((1 - pp) / 2)
        R_[i:j] += s * np.sqrt((1 + pp) / 2)

    tt = lambda d: np.arange(int(SR * d)) / SR

    def lowpass(x, k_):
        return np.convolve(x, np.ones(k_) / k_, mode="same")

    def impact(size=1.0):
        d = 2.4
        t_ = tt(d)
        sub = np.sin(2 * np.pi * np.cumsum(np.linspace(90, 32, len(t_))) / SR) * np.exp(-t_ / 0.7)
        click = rng.normal(0, 1, len(t_)) * np.exp(-t_ / 0.02)
        tail = lowpass(rng.normal(0, 1, len(t_)), 30) * np.exp(-t_ / 0.9) * 0.6
        return (sub * 1.0 + click * 0.5 + tail) * size

    def whoosh(d=0.8):
        t_ = tt(d)
        x = rng.normal(0, 1, len(t_))
        x = lowpass(x, 12) - lowpass(x, 120)
        return x * np.sin(np.pi * t_ / d) ** 2 * 2.2

    def riser(d=1.5):
        t_ = tt(d)
        ramp = (t_ / d) ** 2.2
        tone = np.sin(2 * np.pi * np.cumsum(np.linspace(180, 1400, len(t_))) / SR)
        trem = 0.5 + 0.5 * np.sin(2 * np.pi * np.cumsum(np.linspace(4, 22, len(t_))) / SR)
        x = rng.normal(0, 1, len(t_))
        return (tone * 0.35 * trem + (lowpass(x, 6) - lowpass(x, 60)) * 1.2) * ramp

    def tone(f0, d, decay, harm=(1.0,)):
        t_ = tt(d)
        return sum(a * np.sin(2 * np.pi * f0 * (i + 1) * t_) for i, a in enumerate(harm)) * np.exp(-t_ / decay)

    def thump(f0=55, d=0.25):
        t_ = tt(d)
        return np.sin(2 * np.pi * f0 * t_) * np.exp(-t_ / 0.07)

    def knock():
        t_ = tt(0.18)
        return (np.sin(2 * np.pi * 190 * t_) * np.exp(-t_ / 0.03) + lowpass(rng.normal(0, 1, len(t_)), 4) * np.exp(-t_ / 0.01)) * 0.9

    def applause(d):
        t_ = tt(d)
        x = np.zeros(len(t_))
        for _ in range(int(d * 900)):
            i = rng.integers(0, len(t_) - 800)
            m = 700
            x[i:i + m] += rng.normal(0, 1, m) * np.exp(-np.arange(m) / 90)
        x = lowpass(x, 3)
        envl = np.minimum(1, t_ / 0.2) * np.exp(-np.maximum(0, t_ - d * 0.5) / (d * 0.3))
        return x * envl * 0.12

    # ---- voices
    for cid, c in CLIPS.items():
        if cid in T:
            wav = k.read_wav(HERE / "vo3" / f"{cid}.wav")
            pan = 0.0
            if cid.startswith("c"):
                pan = [-0.45, 0.45, 0.0][int(cid[1:]) % 3]
            if cid.startswith("r"):
                pan = [-0.6, 0.5, -0.25, 0.3, 0.0, 0.65][int(cid[1:])]
            add(wav, T[cid], 1.0 if cid.startswith("n") else 0.85, pan)
            add(wav, T[cid], 1.0, buf=vo)

    # ---- ACT 1: night, heartbeat, clock, typing, the call
    for i in range(int(RISER / 0.5)):
        add(tone(4200, 0.03, 0.004), i * 0.5 + 0.3, 0.12, 0.3)  # clock
    hb = 60 / 72
    for i in range(int((RISER - 0.5) / hb)):
        add(thump(52), 0.5 + i * hb, 0.5)
        add(thump(48), 0.5 + i * hb + 0.22, 0.35)
    drone = np.sin(2 * np.pi * 55 * tt(RISER + 1.5)) * 0.5 + np.sin(2 * np.pi * 82.4 * tt(RISER + 1.5)) * 0.3
    drone *= np.minimum(1, tt(RISER + 1.5) / 3)
    add(drone, 0.0, 0.18, buf=music)
    add(whoosh(0.7), 1.3, 0.35, (0.0, 0.0))  # phone slides in
    t0 = T["n03"] + 0.4
    for i in range(12):
        add(tone(2400, 0.025, 0.005), t0 + i * 0.085, 0.15, 0.2)
    for r_ in range(2):  # ringback, 425 Hz
        seg = np.sin(2 * np.pi * 425 * tt(0.9)) * np.minimum(1, tt(0.9) / 0.02)
        add(seg, RING + 0.1 + r_ * 1.05, 0.12)
    for i, f0 in enumerate((1800, 1400, 950)):  # no answer
        add(tone(f0, 0.22, 0.2), RING + 2.0 + i * 0.25, 0.1)
    # ---- ACT 2: the question, riser, silence
    add(riser(1.5), RISER, 0.55)
    # ---- ACT 3: IMPACT
    add(impact(1.2), IMPACT, 0.9)
    add(whoosh(1.0), IMPACT + 0.02, 0.4, (-0.8, 0.8))
    add(tone(1568, 1.2, 0.5, (1, 0.4, 0.2)), IMPACT + 0.05, 0.12)
    add(riser(1.0) * np.linspace(0.3, 1, int(SR * 1.0)), DIVE, 0.4)
    add(whoosh(1.3), DIVE + 0.1, 0.6, (0.6, -0.6))
    add(impact(0.6), INSIDE, 0.5)
    # ---- groove from INSIDE to the ready moment
    bpm = 118
    beat = 60 / bpm
    kick = np.sin(2 * np.pi * np.cumsum(np.linspace(160, 45, int(SR * 0.28))) / SR) * k.env(int(SR * 0.28), 0.002, 0.1)
    hat = lowpass(rng.normal(0, 1, int(SR * 0.06)), 1) * np.exp(-tt(0.06) / 0.015)
    ohat = rng.normal(0, 1, int(SR * 0.2)) * np.exp(-tt(0.2) / 0.06)
    clap = lowpass(rng.normal(0, 1, int(SR * 0.2)), 3) * np.exp(-tt(0.2) / 0.05)
    chords = [(220.0, 277.18, 329.63), (185.0, 220.0, 277.18), (146.83, 185.0, 220.0), (164.81, 207.65, 246.94)]
    plucks = {fr: k.pluck(fr * 2, 0.4, 0.3) for c in chords for fr in c}

    def log_drum(f0):
        t_ = tt(0.45)
        ph = 2 * np.pi * np.cumsum(f0 * (1 + 0.6 * np.exp(-t_ / 0.03))) / SR
        return np.tanh(np.sin(ph) * 2.2) * np.exp(-t_ / 0.22)

    groove_end = T["n16"] - 0.2
    tcur = INSIDE
    i = 0
    while tcur < groove_end:
        bar = (i // 4) % 4
        b = i % 4
        ch = chords[bar]
        hot = tcur >= ROLL - 0.2
        add(kick, tcur, 0.8, buf=music)
        add(ohat, tcur + beat / 2, 0.08, buf=music)
        for s16 in range(4):
            add(hat, tcur + s16 * beat / 4, 0.05 if s16 % 2 else 0.025, buf=music)
        if b in (1, 3) and (hot or i % 8 >= 4):
            add(clap, tcur, 0.22, buf=music)
        if b in (0, 2):
            add(log_drum(ch[0] / 2), tcur + (0.75 * beat if b == 2 else 0), 0.42, buf=music)
        if b == 3:
            add(log_drum(ch[0] / 2 * 1.5), tcur + beat / 2, 0.3, buf=music)
        for e8, fr in enumerate((ch[1], ch[2])):
            add(plucks[fr], tcur + (e8 + 0.5) * beat / 2, 0.16, buf=music)
        if hot and b == 3:
            add(tone(196, 0.25, 0.08), tcur + beat * 0.75, 0.25, buf=music)
            add(tone(147, 0.25, 0.08), tcur + beat * 0.875, 0.25, buf=music)
        tcur += beat
        i += 1
    # ---- ACT 4 effects
    fill_t = wt("n10", "Fill") - 0.15
    add(whoosh(0.6), fill_t, 0.5, (0.4, -0.5))
    for j, f0 in enumerate((1318.5, 1568, 2093)):
        add(tone(f0, 0.5, 0.15), fill_t + 0.1 + j * 0.06, 0.08, -0.3)
    add(knock(), fill_t + 1.5, 0.5, -0.4)
    for w in ("Mobile", "Card", "cash"):
        add(impact(0.35), wt("n11", w) + 0.05, 0.5)
        add(whoosh(0.4), wt("n11", w) - 0.25, 0.3, (0.5, -0.4))
    for j, t_ in enumerate([T["n12"] + 0.25, T["n12"] + 0.95, T["n12"] + 1.75]):
        add(tone(1046.5 * 2 ** (j * 2 / 12), 0.6, 0.2, (1, 0.3)), t_, 0.18, -0.5 + j * 0.4)
    add(knock(), KNOCK, 0.9, 0.5)
    add(knock(), KNOCK + 0.24, 0.9, 0.5)
    add(tone(1318.5, 0.9, 0.35, (1, 0.3)), KNOCK + 0.55, 0.15)
    for j in range(8):
        add(tone(880, 0.12, 0.03, (1, 0.4)), wt("n14", "thousand") - 0.1 + j * 0.12, 0.12, -0.6 + j * 0.17)
    for c_ in range(13):
        add(tone(660 + c_ * 30, 0.15, 0.04), T[f"c{c_:02d}"], 0.12)
        add(impact(0.15), T[f"c{c_:02d}"], 0.35)
    # ---- the ready moment: everything drops away to a heartbeat
    for j in range(4):
        add(thump(52), T["n16"] - 0.3 + j * 0.62, 0.6)
    add(riser(1.0), BURST - 1.0, 0.35)
    # ---- BURST
    add(impact(1.3), BURST, 1.0)
    add(applause(5.0), BURST + 0.05, 1.0)
    add(applause(5.0), BURST + 0.15, 0.9, 0.5)
    tcur = BURST
    i = 0
    while tcur < TOTAL - 1.5:  # finale groove
        add(kick, tcur, 0.8, buf=music)
        add(ohat, tcur + beat / 2, 0.08, buf=music)
        if i % 2:
            add(clap, tcur, 0.24, buf=music)
        if i % 4 == 0:
            add(log_drum(110), tcur, 0.42, buf=music)
        tcur += beat
        i += 1
    add(impact(0.9), TOTAL - 1.6, 0.6)

    # ---- mix: duck music under the narrator
    lvl = np.convolve(np.abs(vo), np.ones(int(SR * 0.2)) / int(SR * 0.2), mode="same")
    duck = 1 - 0.5 * np.clip(lvl / 0.05, 0, 1)
    silence = np.ones(n)
    a, b = int((RISER + 1.5) * SR), int(IMPACT * SR)
    silence[a:b] = 0.0
    fade = np.ones(n)
    fo = int(SR * 1.2)
    fade[-fo:] = np.linspace(1, 0, fo)
    mus = music * duck * 0.55
    L = (L_ + mus) * fade * silence + 0  # silence also mutes effects for the held breath
    R = (R_ + mus) * fade * silence
    # voices must survive the silence window too (none are scheduled there)
    peak = max(np.max(np.abs(L)), np.max(np.abs(R)), 1e-6)
    return np.stack([L, R], axis=1) / peak * 0.89

def write_stereo(path, data):
    import wave as _w
    pcm = (np.clip(data, -1, 1) * 32767).astype(np.int16)
    with _w.open(str(path), "wb") as w:
        w.setnchannels(2)
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes(pcm.tobytes())

def main():
    print("TOTAL", TOTAL, "impact", round(IMPACT, 2), "inside", round(INSIDE, 2), "roll", round(ROLL, 2), "burst", round(BURST, 2))
    if "--stills" in sys.argv:
        out = HERE / "stills3"
        out.mkdir(exist_ok=True)
        for p_ in out.glob("*.png"):
            p_.unlink()
        marks = [("search", T["n03"] + 2.2), ("call", RING + 2.3), ("question", T["n06"] + 1.2), ("impact", IMPACT + 0.35),
                 ("logo", T["n08"] + 1.4), ("dive", DIVE + 0.75), ("inside", wt("n09", "dish") + 0.2),
                 ("popout", wt("n10", "Fill") + 0.5), ("pay", T["n11"] + END["n11"] + 0.3), ("track", T["n12"] + 1.9),
                 ("arrival", T["n13"] + 1.8), ("kitchens", T["n14"] + 2.8), ("cities", T["c07"] + 0.15),
                 ("ready", T["n17"] + 0.5), ("finale", BURST + 1.8), ("end", T["n18"] + 2.0)]
        for i, (name, tt_) in enumerate(marks):
            render_frame(tt_).convert("RGB").resize((960, 540), Image.LANCZOS).save(out / f"{i:02d}_{name}.png")
        return
    audio = HERE / "mix3.wav"
    write_stereo(audio, build_audio())
    out = HERE / "cophinus-launch-v3.mp4"
    proc = subprocess.Popen(
        [imageio_ffmpeg.get_ffmpeg_exe(), "-y", "-loglevel", "error", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{W}x{H}", "-r", str(FPS), "-i", "-",
         "-i", str(audio), "-c:v", "libx264", "-preset", "medium", "-crf", "18", "-pix_fmt", "yuv420p",
         "-c:a", "aac", "-b:a", "224k", "-shortest", "-movflags", "+faststart", str(out)],
        stdin=subprocess.PIPE,
    )
    frames = int(TOTAL * FPS)
    for i in range(frames):
        proc.stdin.write(render_frame(i / FPS).convert("RGB").tobytes())
        if i % 300 == 0:
            print(f"frame {i}/{frames}", flush=True)
    proc.stdin.close()
    proc.wait()
    print("done:", out, round(out.stat().st_size / 1e6, 1), "MB")

if __name__ == "__main__":
    main()
