# Sprint R2 — Customer Journey Scenes + Order Cancellation

Status: Done · Date: 2026-11-30

## Delivered

### Backend

- `POST /api/v1/orders/:id/cancel` (customer, `PLACED` only). See `docs/API_CONTRACT.md`.
- `order-transition.service.ts`: the one place an order's status changes after it is placed.
  Scope-first lookup (out-of-scope orders are `404`), `SELECT … FOR UPDATE`, state-machine
  check (`409` on invalid moves), then timestamps, status history, COD payment state and audit
  log in the same transaction. R3 vendor/admin commands plug into this with a `restaurant` or
  `admin` scope.
- `shared/database/transaction.ts`: `withTransaction` (begin/commit/rollback/release).

### Frontend

- Restaurants listing, restaurant detail (parallax hero, sticky scroll-spy menu tabs, floating
  basket bar), food detail (animated quantity and price, fly-to-basket), cart, checkout and
  auth (split brand scene, animated sign-in/create tabs, OTP step with resend) rebuilt with the
  R1 kit.
- Order detail as a tracking scene: `OrderTracker` timeline and a simulated route map, clearly
  labelled "Simulated view, not live GPS".
- Two-step cancel ("Cancel order" → "Yes, cancel") shown only while the order is `PLACED`.
  A cancelled order shows the total struck through and drops pickup/cash instructions.

## Bugs found and fixed

- Refresh-token race: React StrictMode and several components called `/auth/refresh` in
  parallel. The server rotates refresh tokens, so the second call presented a spent token and
  logged the user out. Refresh is now single-flight on the client.
- Open redirect: `redirectTo=/\evil.com` passed the "starts with `/`, not `//`" check, and
  browsers treat `\` as `/`. Backslashes and control characters are now rejected.

## Verification

- Backend: typecheck, lint, 54/54 tests (5 new cancellation tests, including the concurrent
  cancel race).
- Frontend: typecheck, lint, build pass.
- Browser walk-through against the local API: food detail → add ×2 → cart → sign in (new
  test account, dev OTP) → checkout (pickup, fee dropped) → order placed → cancel → order shows
  "Order cancelled / Nothing to pay", `POST …/cancel` returned 200.
