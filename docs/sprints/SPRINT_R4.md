# Sprint R4: Ready to Trade

Status: In progress. Started: 2026-12-01.

Goal: close every V1 gap so a real kitchen can join, build its menu, take orders and get
paid (cash or Mobile Money), while admins can see and govern the whole platform, and the
backend is ready to run as several instances behind a load balancer.

Built one step at a time. Each step ends with tests passing and a "How to test it" section
for the client before the next step starts.

## Client direction carried into this sprint

- Build in small steps and explain how to test each one.
- OTP codes stay visible on screen in development (`EMAIL_DELIVERY_MODE=console`). Real
  email delivery is switched on with SMTP settings before launch; no code change needed.
- Two payment methods only: **Cash on Delivery** and **Mobile Money (manual)**. The customer
  enters their MoMo number and pays by MoMo; nobody's money moves through Cophinus code.
  No payment-provider API integration until the client has learned payment security and
  approves it (V2).
- The platform must scale: caching, a load balancer in front of several API instances, and
  rate limiting that still works when there is more than one instance.

## Starting point (end of R3)

| Area | State |
|---|---|
| Customer sign-up, sign-in, profile, addresses | Done |
| Browse, cart, checkout (COD), order tracking, cancel | Done |
| Vendor application, admin approve/reject | Done |
| Vendor order board, open/close, dish on/off | Done |
| Vendor menu editor | **Missing**: a newly approved kitchen has an empty menu and no way to fill it |
| Dish photos | **Missing**: photos exist only in seed data |
| Mobile Money | **Missing**: only `CASH_ON_DELIVERY` exists in the database |
| Applicant emails | **Missing**: applicants are not told they were approved or rejected |
| Admin oversight | **Missing**: no view of all orders, customers or the audit log |
| Scale | One global in-memory rate limit; no caching, no proxy awareness, no LB setup |

## Steps

### Step 1: Vendor menu editor
- API (`/vendor/menu`, restaurant always taken from the vendor's token):
  - sections: create, rename, reorder, remove (only when empty);
  - dishes: create, edit name / description / price / section, remove (soft delete, so
    past orders keep their history).
- Every write is validated, scoped to the vendor's own restaurant, and audited.
- `/vendor/menu` page: add/edit dish drawer, add/rename/remove sections, availability switch kept.
- Tests: create/edit/remove, other kitchen's dish or section → 404, bad price → 400,
  removing a section that still has dishes → 409, removed dish disappears from the public menu.

### Step 2: Dish photos
- Upload endpoint for vendors (JPEG/PNG/WebP only, size limit, type checked from the file
  bytes rather than the name, re-encoded to WebP).
- A storage interface: local disk in development, S3-compatible object storage in production
  (local disk does not work behind a load balancer, because each instance has its own disk).
- Photo picker in the dish drawer.

### Step 3: Mobile Money (manual) + Cash on Delivery
- Migration: payment method `MOBILE_MONEY` with the network (MTN / Orange) and the customer's
  MoMo number, payment states for "waiting for confirmation" / "confirmed" / "not received".
- Checkout: choose Cash on Delivery or Mobile Money; Mobile Money asks for the network and
  number (validated Cameroon MTN/Orange formats) and shows who to pay and the order reference.
- The kitchen confirms "payment received" (or "not received") before cooking; audited.
- **Decision needed before this step:** who receives the MoMo payment, the restaurant's own
  MoMo number or a Cophinus number? This changes the checkout screen and the vendor settings.

### Step 4: Applicant and order emails
- Email the applicant on approval (how to sign in) and on rejection (with the reason).
- Uses the existing email service, so in development the email is printed in the backend log.

### Step 5: Admin oversight
- Admin pages for all orders (filter by status, restaurant, date), customers (suspend /
  reactivate), and the audit log (filter by actor, action, date). Read-only except suspend.
- Tests: only ADMIN / SUPER_ADMIN can reach them; suspended users are signed out.

### Step 6: Scale: caching, rate limiting, load balancer
- `trust proxy` set correctly so client IPs are real behind the load balancer.
- Rate limits per route (strict on OTP and sign-in, looser on browsing), backed by a shared
  store (Redis) when `REDIS_URL` is set so all instances count together; in-memory otherwise.
- Caching for public browsing (restaurants, menus, categories): short-lived cache in Redis or
  memory, `Cache-Control` / `ETag` headers, and cache cleared when a vendor edits the menu.
- Graceful shutdown and a readiness check the load balancer can use.
- `docker-compose` with Nginx load balancing 2 API instances + PostgreSQL + Redis, and
  `docs/ARCHITECTURE.md` updated with the scaled design.

### Step 7: Launch readiness
- Full regression test pass, updated `docs/TESTING_GUIDE.md`, `[CLIENT NAME]` placeholders
  resolved, changelog entry.

## Out of scope (unchanged)

Payment-provider APIs (MTN MoMo API, Orange Money API), riders, live GPS, multi-restaurant
carts, reviews and promotions.

## Progress

| Step | Status |
|---|---|
| 1. Vendor menu editor | Done: API, page, 9 tests, browser-checked |
| 2. Dish photos | Done: API, storage interface, photo picker, 5 tests, browser-checked |
| 3. Mobile Money + COD | Paused: waiting for client answers (see docs/CLIENT_DECISIONS.md, section 1) |
| 4. Applicant emails | Done: approve, reject and restaurant-live emails, admin sees delivery status, tests |
| 5. Admin oversight | Done: API, 8 tests, redesigned admin room (Today dial, Orders tickets, Customers, Record), browser-checked |
| 6. Scale | Done: shared rate limits, public cache, trust proxy, graceful drain, Docker + Nginx setup, 8 tests. Docker setup not yet run (no Docker on the dev machine) |
| 7. Launch readiness | Not started |

## How to test

### Step 1: Vendor menu editor
1. Start the app (backend on :4000, frontend on :5173).
2. Open http://localhost:5173/staff/login and sign in with `mamarose.vendor@chopdrop.test`.
   In development the code appears on screen ("Dev code"); press **Fill it in**, then **Sign in**.
3. Click **Menu** in the top bar.
4. Add a dish: click **Add a dish to Grills**, enter a name, price `1500`, a description,
   then **Add to menu**. It appears under Grills.
5. Check the price rule: try price `20`; the form refuses it (minimum 50 XAF).
6. Check customers see it: open http://localhost:5173/restaurants/mama-rose-kitchen in another
   tab; the dish is under Grills.
7. Edit it: click the dish, change the price to `1800`, **Save changes**. Refresh the customer tab.
8. Sections: **New section** → "Specials"; use the arrows to move it up and down; the pencil
   renames it; the bin removes it (greyed out while the section still has dishes).
9. Remove the dish: open it → **Remove dish** → **Yes, remove**. It disappears from the
   customer page too.
10. Empty menu (new kitchen): approve a new vendor application as `superadmin@chopdrop.test`
    at `/admin/vendors`, sign in as that vendor, open **Menu**: you get "Start your menu"
    with suggested section names.
11. Automated: `npm test` in `ChopDrop-Backend` (77 tests, including 9 for the menu editor).

### Step 2: Dish photos
1. Sign in as `mamarose.vendor@chopdrop.test` at http://localhost:5173/staff/login and open **Menu**.
2. Click any dish. At the bottom of the drawer, click **Add photo** (or the current photo) and pick
   a JPEG, PNG or WebP from your computer. A preview appears with "New photo. It is saved when you press Save."
3. Press **Save changes**. The photo shows in the dish list.
4. Open http://localhost:5173/restaurants/mama-rose-kitchen: customers see the new photo.
5. New dish with a photo: **Add dish**, fill in name and price, pick a photo, **Add to menu**.
6. Remove a photo: open the dish → **Remove photo** → **Save changes**. The placeholder image comes back.
7. Wrong files are refused: try a PDF or a file over 5 MB; you get a clear message and nothing is saved.
8. In development, photos are saved in `ChopDrop-Backend/uploads/` (not committed to git).
9. Automated: `npm test` in `ChopDrop-Backend` (83 tests, including 5 for dish photos).

### Step 4: Partner emails
1. Apply as a new restaurant at http://localhost:5173/vendor/apply with an email you can read,
   and verify it with the code.
2. Sign in at http://localhost:5173/staff/login as `superadmin@chopdrop.test` and open **Vendors**.
3. **Approve** the application. The message says the email was sent (or, in development, that it is in
   the backend log). The email explains how to sign in and build the menu.
4. Apply again with another email and **Reject** it with a reason; the email includes that reason.
5. Under "Restaurants waiting to go live", **Approve restaurant**; the vendor gets a "you are live,
   switch to Open" email.
6. Real emails need `EMAIL_DELIVERY_MODE=smtp` and the SMTP settings in `ChopDrop-Backend/.env`.
   In development (`console`) nothing is sent; each email is logged with its template name.
7. If SMTP is down, the approval or rejection still saves and the admin sees a warning to
   contact the person directly.
8. Automated: `npm test` in `ChopDrop-Backend` (86 tests).

### Step 5: Admin oversight
1. Run `npm run db:migrate:tsx` in `ChopDrop-Backend` once (adds migration 0006).
2. Sign in at http://localhost:5173/staff/login as `superadmin@chopdrop.test`. You land on **Today**.
3. **Today:** each bead on the ring is one of today's orders, placed at the time it came in. Point at a
   bead: the centre shows that order. Click it: the Orders room opens with its ticket.
4. **Orders:** search an order number, filter by stage or dates, click any line to print its ticket on
   the right. Press `/` anywhere to jump to the finder in the top bar.
5. **Customers:** click a customer, **Suspend account**, write a reason, **Suspend and sign out**. If
   that customer is signed in elsewhere, their next action fails and they are signed out. **Reactivate
   account** restores them.
6. **Record:** the suspension and reactivation appear at the top as sentences. Filter by what
   happened, who did it, or dates. "This account's record" shows only that person's history.
7. Check the guard: an admin cannot suspend their own account.
8. Automated: `npm test` in `ChopDrop-Backend` (94 tests).

### Step 6: Scale
1. Cache: open http://localhost:4000/api/v1/restaurants/mama-rose-kitchen twice. In the browser's
   developer tools (Network tab) the second answer has `X-Cache: HIT`.
2. As the Mama Rose vendor, switch a dish off on **Menu**. Reload the restaurant page: the dish is off
   at once (`X-Cache: MISS`), not 30 seconds later.
3. Sign-in limit: on the customer sign-in page, press "send code" for the same email 9 times in a
   row. Every press counts, including the ones the 60-second resend wait turns away, so the 9th is
   refused with "Too many attempts for this email. Wait 15 minutes, then try again." A different email
   from the same computer still works.
4. Load balancer (needs Docker Desktop): follow "Try the scaled setup on one machine" in
   `docs/DEPLOYMENT.md`, then `docker compose stop api1` and keep using the site.
5. Automated: `npm test` in `ChopDrop-Backend` (102 tests).
