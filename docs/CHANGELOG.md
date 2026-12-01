# Changelog

Product: ChopDrop  
Version: V1  
Developed By: NexSolveX Team  
Client: [CLIENT NAME]  
Status: In Development

## 0.1.0 - Sprint 1 Foundation

- Established frontend and backend project structure.
- Added Express API foundation with health and readiness endpoints.
- Added PostgreSQL connection pool architecture.
- Added config validation, security middleware, request IDs, structured logging, standardized errors, and response envelopes.
- Added React/Vite/Tailwind frontend foundation with approved ChopDrop design tokens.
- Added documentation structure and initial product, roadmap, architecture, API, security, database, auth, testing, deployment, and state-machine docs.

## 0.2.0 - Sprint 2 Database and Domain

- Added initial PostgreSQL domain migration with core V1 tables, enums, constraints, indexes, and triggers.
- Added migration and seed runners.
- Added realistic Cameroon demo data for customers, vendors, restaurants, menu categories, menu items, carts, orders, COD payments, order history, and audit logs.
- Added TypeScript domain constants for roles, statuses, fulfillment, payments, and order transitions.
- Added order state-machine tests.
- Added database schema, enum, index, and seed-volume tests.
- Updated database, domain, architecture, testing, and order state-machine documentation.

## 0.3.0 - Sprint 3 Authentication and Security

- Added passwordless Email OTP request and verification endpoints.
- Added OTP hashing, expiry, resend cooldown, three-attempt invalidation, and single-use consumption.
- Added account creation/login through OTP for customer-first onboarding.
- Added short-lived HMAC-signed access tokens.
- Added HttpOnly refresh cookie handling, hashed refresh sessions, refresh rotation, and logout revocation.
- Added authenticated `/auth/me`.
- Added RBAC, vendor approval, self-or-role, and restaurant ownership middleware helpers.
- Added controlled super-admin bootstrap script with audit logging.
- Added minimal frontend `/auth` proof page.
- Added authentication, token, session, suspended account, role, vendor approval, and ownership tests.
- Updated authentication, security, API, architecture, domain, testing, and README documentation.

## 0.4.0 - Sprint 4 Customer Registration, Checkout, and Orders

- Split customer registration from customer login.
- Added pending customer registration persistence and `REGISTRATION_VERIFY` OTP purpose.
- Added verified customer account creation with required first name, last name, email, and phone.
- Changed customer login so unknown emails are rejected and never auto-create users.
- Added SMTP OTP email delivery with console delivery for local test runs.
- Added customer dashboard, profile, address, checkout, order list, and order detail frontend flows.
- Added protected order creation and customer order APIs.
- Added backend price recalculation, ownership derivation from the authenticated customer, COD payment creation, and initial order status history.
- Added Sonner toast notifications for auth and customer workflows.
- Added tests for registration, login, OTP misuse, suspended accounts, protected checkout, order totals, and customer order ownership.
- Updated authentication, security, API, domain, database, testing, and README documentation.

## Unreleased - Sprint 5 Vendor Onboarding

- Added public vendor application submission with server-side validation and PostgreSQL persistence.
- Kept submitted applications pending review; application submission does not create a user or grant vendor access.
- Connected the vendor application form to the API and stopped storing applicant contact details in browser local storage.
- Added schema and API validation tests for normalization and rejection of client-supplied role/status fields.

## Unreleased - Sprint R2 Customer Journey Scenes and Order Cancellation

- Added `POST /api/v1/orders/:id/cancel` for customers, limited to `PLACED` orders, with row lock, status history, COD payment marked not collected, and audit log in one transaction.
- Added a shared `transitionOrder` service and `withTransaction` helper that Sprint R3 vendor/admin commands will reuse.
- Added cancellation tests: happy path, other customer's order (404), already accepted (409), concurrent cancels (one wins), and client-chosen status rejected.
- Rebuilt restaurants, restaurant detail, food detail, cart, checkout, auth, and order detail screens with the Cophinus design and motion kit.
- Order detail is now a tracking scene with an animated status timeline and a simulated route map labelled as not live GPS.
- Added a two-step cancel control on order detail and a "Resend code" action on the OTP step.
- Fixed parallel refresh-token requests logging users out (refresh is now single-flight).
- Hardened the post-login redirect check against backslash and control-character open-redirect tricks.

## Unreleased - Sprint R3 Vendor and Admin Operations

- Added partner (vendor/admin) email-code sign-in that never reveals whether an email is a staff account.
- Added the vendor order board with explicit kitchen commands, open/closed switch and dish availability, all scoped to the vendor's own restaurant.
- Added admin review of vendor applications (approve creates vendor, profile and a closed restaurant pending review in one transaction) and restaurant approval.
- Added migration 0005 for application review fields.
- Added 14 tests for staff sign-in, role isolation, cross-restaurant 404s, invalid transitions (409) and admin review.
- Added the "basket opens" opening scene, shown once per session and skippable.
- Removed decorative labels and yellow tags across the site for a cleaner, cinematic look.
- Customers now see the kitchen's reason when an order is rejected.

## Unreleased - Sprint R4 Ready to Trade

### Step 1: Vendor menu editor
- Vendors can add, rename, reorder and remove menu sections, and add, edit (name, description, price, section) and remove dishes from `/vendor/menu`.
- New API routes under `/api/v1/vendor/menu` (sections and items), all scoped to the vendor's own restaurant, run in a transaction that locks the restaurant row, and audited (price changes record old and new price).
- Removing a dish or section is a soft delete; a section can only be removed once it is empty.
- The frontend now shows the API's specific validation message (for example the price limits) instead of a generic one.
- Fixed: the opening scene left page scrolling locked on the first visit of each browser session.
- 9 new tests in `tests/vendor-menu.test.ts` (77 backend tests in total).

### Step 2: Dish photos
- Vendors can add, change and remove a dish photo from the dish drawer on `/vendor/menu`, with a preview before saving.
- New routes `PUT` and `DELETE /api/v1/vendor/menu/items/:id/photo`. The file type is checked from its bytes; every photo is re-encoded to WebP (max 1200 px), which also strips camera metadata such as GPS location.
- Storage interface: local disk in development (served at `/uploads`), S3-compatible object storage required in production so several API instances can share photos.
- Too-large request bodies now return `413 PAYLOAD_TOO_LARGE` instead of a 500 error.
- 5 new tests in `tests/vendor-dish-photo.test.ts` (83 backend tests in total).

### Step 4: Partner emails
- Applicants get an email when approved (how to sign in, then build their menu) or rejected (with the admin's reason).
- Vendors get an email when their restaurant is approved and visible to customers, reminding them to switch to Open.
- Emails are sent after the decision is saved. If sending fails the decision stands, the API returns `emailStatus: "FAILED"`, and the admin screen asks the admin to contact the person directly.
- New setting `APP_PUBLIC_URL` for the links in emails.
- Everything the admin or applicant typed is escaped in the HTML email.
- 3 new template tests and email-status checks on the review routes (86 backend tests in total).

### Step 5: Admin oversight and the new admin room
- Admins can see every order (filter by stage, kitchen, dates or search), open any order as its kitchen ticket, browse customers, and read the full record of changes.
- Admins can suspend and reactivate accounts with a written reason. Suspension signs the person out on every device at once; a suspended kitchen is closed automatically. Nobody can suspend themselves, and only a super admin can suspend another admin.
- New API routes: `GET /admin/orders`, `GET /admin/orders/:id`, `GET /admin/customers`, `POST /admin/users/:id/suspend`, `POST /admin/users/:id/reactivate`, `GET /admin/audit-logs`, `GET /admin/audit-logs/actions`, with cursor paging. Migration 0006 adds the indexes these lists need.
- Redesigned admin workspace ("the night market"): a dark forest room with a top rail instead of a sidebar, a finder (press `/`), and five rooms: Today, Orders, Customers, Partners and Record.
- Today opens on the day dial: a woven 24-hour ring where every order today is a bead placed at the minute it came in, on the ring of its current stage. Pointing at a bead shows the order; choosing it opens its ticket.
- Orders open as paper kitchen tickets with torn edges: dishes, totals, payment, customer, address and each status change with its time.
- The Record turns the audit log into plain sentences ("superadmin suspended a customer account: ...") on a single thread, grouped by day.
- Admins now land on Today after signing in.
- 8 new backend tests (94 in total).

### Step 6: Ready to scale
- The API can run as several identical instances behind a load balancer.
- `TRUST_PROXY` makes client IPs correct behind the load balancer.
- Rate limits per route: the general limit, plus a strict limit per IP and email on every route that sends or checks an email code. With `REDIS_URL` all instances share the counters.
- Public browsing answers are cached (30 seconds, shared in Redis) and cleared the moment a kitchen changes its menu, a dish, a photo or its open status, or an admin approves or suspends a kitchen. Browsers get `Cache-Control` and ETags.
- Graceful shutdown: readiness turns red first, in-flight requests finish, then connections close. Readiness also checks Redis.
- `deploy/`: Dockerfiles, Nginx load balancer config and a docker-compose setup with 2 API instances, PostgreSQL, Redis, MinIO photo storage and Mailpit for emails. `docs/DEPLOYMENT.md` rewritten; `docs/ARCHITECTURE.md` shows the scaled design.
- 8 new tests (102 backend tests in total).

