# Sprint R1 — Brand, Scene System, Homepage

Status: Done · Date: 2026-11-30

## Design decisions

| Axis | Choice | Why |
|---|---|---|
| Palette | Forest `#0f4d2a`, leaf `#6fb63e`, basket `#d9771e`, pepper `#f5b700`, tomato `#c42a1c` on leaf-tint `#f3f8ee` | Every colour is sampled from the client's logo; the cool leaf ground makes warm food photos pop. |
| Type | Bricolage Grotesque (display, `wdth` axis at 82–88) + Figtree (text) | Bricolage has a hand-cut, market-sign energy; Figtree stays legible on small Android screens. |
| Signature | "Chop & Drop" hero: real dishes drop into the basket mark | The brand promise as motion. It's the only looping animation, so it stays special. |
| Ornament | Toghu band, a pattern after Cameroonian toghu embroidery | Used only at scene seams (hero → content, content → footer). |
| Motion | Shared kit: `Reveal`, `Stagger`, `PageTransition`, `Magnetic`, `CountUp`, `Marquee`, fly-to-cart | One timing curve (expo-out) so the app feels like one film. `MotionConfig reducedMotion="user"` + CSS fallback. |

## Delivered

- Rebranded all user-facing text and emails to Cophinus.
- Images: 6.1 MB of PNG replaced by 0.33 MB of WebP. Seeded Unsplash photos are now requested at 800px wide.
- Three-layer tokens: primitives, semantic roles, and legacy aliases so un-migrated pages keep working.
- Tailwind colours wrapped in `color-mix()` so opacity modifiers (`bg-forest-950/45`) work with CSS variables.
- New header (transparent at the top, glass once scrolled, animated nav underline, basket that wobbles when a dish lands).
- Cart drawer (`Sheet`): Escape/backdrop to close, scroll lock, animated list.
- Homepage scenes: hero, city ticker, category plates, dishes, kitchens, scroll-drawn "how it works" line, parallax vendor scene.
- Accessibility: skip link, visible focus ring, labelled icon buttons, `role="search"`, live quantity updates.

## Bugs found and fixed along the way

- Tailwind resolved `content` globs from `process.cwd()`, so starting the dev server from the repo root generated no
  new classes. Fixed with `content.relative: true` and an explicit PostCSS config path.
- Framer Motion owns the `transform` property, so Tailwind's `-translate-x-1/2` on a `motion.*` element is silently
  overwritten. Centring now lives on plain wrapper elements.

## Verification

Frontend typecheck, lint and build pass. Checked visually at 1440×900 and 375×812. Fly-to-cart, drawer and badge were
tested by clicking.
