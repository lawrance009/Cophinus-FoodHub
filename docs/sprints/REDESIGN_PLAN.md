# Cophinus Redesign Plan — Sprints R1 to R3

Product: Cophinus (codebase name: ChopDrop)
Prepared: 2026-11-30
Baseline commit: `99cf53e`

The original Sprints 1–5 built the foundation. The "R" sprints below rebuild the
experience on top of it and finish the operational side of the marketplace.

## Health Check (done before R1)

| Check | Result |
|---|---|
| Backend typecheck / build | Pass |
| Backend lint | 2 errors in `tests/vendor-application.test.ts` → **fixed** |
| Backend tests | 48/49 → 49/49 after fixing double HTML-escaping in the welcome email |
| Frontend typecheck / lint / build | Pass |
| PostgreSQL 18 | Running; migrations 0003–0004 were never applied → **applied** |
| API smoke test | `/health`, `/readiness`, discovery endpoints all return seeded data |

Findings carried into the sprints:

1. User-facing brand is **Cophinus** (client logo) while code and docs say ChopDrop.
2. Hero/brand PNGs are 0.9–2.6 MB each, which is too heavy for 3G/4G users in Cameroon.
3. **Only customers can log in.** Vendors and admins exist in the seed but have no login path.
4. No customer cancellation endpoint, no vendor order commands, no admin review.
5. The design uses generic Inter with colours hardcoded per component; there is no motion system.

## Design Direction — "Every screen is a scene"

- **Palette from the logo:** forest green (brand), leaf green, woven-basket orange,
  pepper yellow, tomato red, on a warm cream "market cloth" background.
- **Type:** an expressive display face for headlines plus a clean, legible text face.
- **Motion:** one shared motion kit (reveal, stagger, page transitions, springs,
  fly-to-cart, count-up, marquee). Everything respects `prefers-reduced-motion`.
- **Performance budget:** WebP images, lazy loading, and no animation library besides
  Framer Motion, which is already installed.

## Sprint R1 — Brand, Scene System, Homepage

Goal: a design system and motion kit every later screen is built from, proven on the homepage.

- Rebrand all user-facing text to Cophinus (title, meta, logo, footer, emails).
- Convert heavy PNGs to optimized WebP.
- Design tokens (CSS variables + Tailwind theme), fonts, base styles.
- Motion kit: `Reveal`, `Stagger`, `PageTransition`, `Magnetic`, `CountUp`, `Marquee`.
- UI kit: `Button`, `Badge`, `Card`, `Skeleton`, `Sheet` (drawer).
- New header (sticky glass, animated cart badge) and footer.
- Homepage rebuilt as a sequence of scenes.
- Slide-in cart drawer with a fly-to-cart animation.

Done when: typecheck, lint and build pass, the homepage is visually verified in a
browser at desktop and mobile sizes, and reduced motion is respected.

## Sprint R2 — Customer Journey Scenes + Order Cancellation

Goal: every customer screen feels like part of the same film; customers can cancel safely.

- Restaurants listing with animated filters, restaurant detail with sticky category
  tabs, food detail, cart, checkout and auth restyled with the kit.
- Order detail as a tracking scene: animated status timeline + simulated map route
  (clearly labelled as simulated; no live GPS claim).
- **Backend:** `POST /orders/:id/cancel`. Customer-owned, `PLACED` only, row lock,
  status history, payment marked not collected, audit log, all in one transaction.
- Tests for ownership, wrong state (409) and the happy path.

## Sprint R3 — Vendor & Admin Operations

Goal: the other two sides of the marketplace work end to end, built to a security-engineer standard.

- **Staff login:** OTP login for VENDOR / ADMIN / SUPER_ADMIN that does not reveal
  whether an account exists.
- **Admin review:** list vendor applications, then approve or reject with a reason.
  Approval creates the vendor user, vendor profile and a restaurant pending review in
  one transaction. It requires a verified applicant email and is audited.
- **Vendor operations:** explicit order commands (accept, reject, start preparing,
  mark ready, dispatch, mark delivered, mark picked up, complete). The
  state machine is enforced server-side with `SELECT … FOR UPDATE`, history rows, COD
  collected on hand-over, and an audit log. Vendors can open/close the restaurant and
  toggle menu-item availability.
- **Frontend:** staff login, vendor order board (animated columns, auto-refresh),
  admin application review queue.
- Tests: role isolation, cross-restaurant access blocked, invalid transitions → 409.

## Out of Scope (unchanged V1 boundaries)

Riders, live GPS, mobile money, multi-restaurant carts, reviews and promotions.
