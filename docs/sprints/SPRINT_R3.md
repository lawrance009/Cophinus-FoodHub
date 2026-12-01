# Sprint R3: Vendor & Admin Operations, Clean-up, Opening Scene

Status: Done. Date: 2026-11-30.

## Client direction carried into this sprint

- "Clean, like a movie": no decorative labels or yellow tags above headings.
- An opening animation on first load that is the brand's own.
- Plan the launch video (see `docs/video/LAUNCH_VIDEO_PLAN.md`).
- A step-by-step testing guide (see `docs/TESTING_GUIDE.md`).

## Delivered

### Design clean-up
Removed every eyebrow/pill label above headings (vendor apply "For Restaurants", About, account
pages, cart, auth, 404), the hero's floating dish and restaurant tags, the yellow step numbers in
How it works, the yellow price pills on dish cards, the "Open now" pills on restaurant cards (a
closed kitchen now says so plainly on its photo), and the yellow footer headings. Status is
still shown where it matters, as plain sentences.

### Opening scene: "The basket opens" (`components/brand/OpeningScene.tsx`)
Orange weft and green warp strips weave the screen into a basket (the warp is masked so it
truly passes over and under), the mark drops into a basket-mouth circle, the name drops in
letter by letter, then the strips unweave like a market stall opening. About 2.6 s, once per
browser session, skippable with any key or click, and it never mounts under reduced motion.
The warp reveal uses `clip-path`, not scaling, so the over/under mask stays aligned while it moves.
Dev-only `?hold-opening` freezes the woven frame for design review.

### Backend
- **Staff sign-in** `POST /auth/staff/otp/request|verify` for VENDOR, ADMIN and SUPER_ADMIN.
  The response is identical for unknown, customer and staff emails, and inside the resend
  cooldown; every verify failure is one generic `401 STAFF_SIGN_IN_FAILED`. It uses the
  existing `ADMIN_LOGIN` OTP purpose, so customer and staff codes never mix.
- **Vendor operations** (`/vendor`, approved vendors only, restaurant taken from the token):
  order board, eight explicit commands (`accept`, `reject`, `start-preparing`, `mark-ready`,
  `dispatch`, `mark-delivered`, `mark-picked-up`, `complete`), open/close, menu availability.
  Every command goes through the R2 `transitionOrder` service (row lock, state machine,
  history, cash state, audit). `mark-ready` resolves to delivery or pickup from the order.
- **Admin review** (`/admin`, ADMIN and SUPER_ADMIN): list, approve and reject vendor
  applications; list and approve restaurants. Approval creates the user, an approved vendor
  profile and a CLOSED, PENDING_REVIEW restaurant in one locked transaction. Approval needs a
  verified applicant email; a restaurant can't open until an admin approves it.
- Migration `0005_vendor_application_review.sql`: review columns and a "rejection needs a
  reason" constraint.

### Frontend
- `/staff/login` "Back of house" partner sign-in.
- `/vendor/orders`: the kitchen board. Tickets glide between New, Cooking, Ready and Handed
  over (shared layout animation), it refreshes every 15 s and on window focus, and new arrivals
  get a toast and an outline. Reject asks for a reason inline. Finished orders from the last
  24 h are listed below.
- `/vendor/menu`: dishes by category with optimistic on/off switches.
- `/admin/vendors`: restaurants waiting to go live, plus Waiting / Approved / Rejected
  applications with inline approve and reject.
- The customer order page now shows the kitchen's rejection reason.
- The header's account link sends partners to their workspace, not customer pages.

## Verification
- Backend: typecheck, lint, 68/68 tests (14 new in `staff-operations.test.ts`). The tests clean
  up the vendors and applications they create.
- Frontend: typecheck, lint and build pass.
- Browser: the opening scene captured frame by frame (weave, drop, unweave, homepage);
  partner sign-in → vendor board → accept (ticket moved to Cooking) → reject with a reason;
  admin sign-in → approve a verified application → new vendor signs in and is blocked from
  opening until the restaurant is approved.

## Known gaps (next sprint candidates)
- No menu editor: newly approved kitchens start with an empty menu.
- Applicants are not emailed when approved or rejected.
- No admin view of all orders, customers or the audit log yet (routes reserved in `routes.ts`).
