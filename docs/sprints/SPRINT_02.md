# Sprint 2 Completion Report

Product: ChopDrop  
Version: V1  
Developed By: NexSolveX Team  
Client: [CLIENT NAME]  
Status: In Development  
Architecture: Modular Monolith  
Frontend: React + TypeScript  
Backend: Node.js + Express + TypeScript  
Database: PostgreSQL  
Approval Status: APPROVED  

## Sprint Goal

Build the persistent domain foundation for ChopDrop V1.

## Scope

Sprint 2 only:

- PostgreSQL schema.
- Migrations.
- Constraints.
- Indexes.
- Enums.
- Seed architecture.
- Demo data.
- Domain mapping.
- ERD.
- Order state-machine foundation.
- Payment states.
- Database tests.
- Database documentation.

## Completed Work

- Created the initial PostgreSQL domain migration.
- Added migration tracking through `schema_migrations`.
- Added seed tracking through `seed_history`.
- Added seed data for Cameroon demo marketplace flows.
- Added TypeScript domain constants for users, restaurants, payments, and orders.
- Added the `canTransitionOrder` state-machine helper.
- Added database schema tests.
- Added seed-volume tests.
- Added order state-machine tests.
- Updated documentation for database design, domain model, architecture, order state machine, testing, project overview, README, and changelog.
- Repaired `.env.example` so it does not contain a real local password.
- Updated default DB scripts to use compiled JavaScript for better Windows reliability.

## Architecture Implemented

Backend domain foundation:

```text
database/
  migrations/
    0001_initial_domain.sql
  seeds/
    0001_demo_data.sql

src/
  modules/
    orders/
      order-status.ts
    payments/
      payment.types.ts
    restaurants/
      restaurant.types.ts
    users/
      user.types.ts
  shared/database/scripts/
    migrate.ts
    seed.ts
    sql-files.ts
```

## Files Created

- `ChopDrop-Backend/database/migrations/0001_initial_domain.sql`
- `ChopDrop-Backend/database/seeds/0001_demo_data.sql`
- `ChopDrop-Backend/src/modules/orders/order-status.ts`
- `ChopDrop-Backend/src/modules/payments/payment.types.ts`
- `ChopDrop-Backend/src/modules/restaurants/restaurant.types.ts`
- `ChopDrop-Backend/src/modules/users/user.types.ts`
- `ChopDrop-Backend/src/shared/database/scripts/migrate.ts`
- `ChopDrop-Backend/src/shared/database/scripts/seed.ts`
- `ChopDrop-Backend/src/shared/database/scripts/sql-files.ts`
- `ChopDrop-Backend/tests/database-schema.test.ts`
- `ChopDrop-Backend/tests/order-status.test.ts`
- `docs/screenshots/sprint-02/README.md`
- `docs/sprints/SPRINT_02.md`

## Files Modified

- `ChopDrop-Backend/.env.example`
- `ChopDrop-Backend/package.json`
- `ChopDrop-Backend/src/server.ts`
- `ChopDrop-Backend/src/index.ts`
- `ChopDrop-Backend/tests/health.test.ts`
- `README.md`
- `docs/ARCHITECTURE.md`
- `docs/CHANGELOG.md`
- `docs/DATABASE_DESIGN.md`
- `docs/DOMAIN_MODEL.md`
- `docs/ORDER_STATE_MACHINE.md`
- `docs/PROJECT_OVERVIEW.md`
- `docs/TESTING.md`

## Database Changes

Created extensions:

- `pgcrypto`
- `citext`

Created enum types:

- `user_role`
- `account_status`
- `vendor_status`
- `restaurant_platform_status`
- `restaurant_operational_status`
- `cart_status`
- `fulfillment_type`
- `order_status`
- `payment_method`
- `payment_status`
- `otp_purpose`
- `notification_channel`
- `notification_status`

Created tables:

- `users`
- `customer_profiles`
- `vendor_profiles`
- `restaurants`
- `menu_categories`
- `menu_items`
- `addresses`
- `carts`
- `cart_items`
- `orders`
- `order_items`
- `order_status_history`
- `payments`
- `otp_challenges`
- `auth_sessions`
- `notifications`
- `audit_logs`
- `schema_migrations`
- `seed_history`

Created indexes for:

- Customer active cart uniqueness.
- Customer default address uniqueness.
- Restaurant city/area discovery.
- Restaurant platform/operational lookup.
- Menu category and item lookup.
- Customer order history.
- Restaurant order operations.
- Order status history.
- Payment status lookup.
- OTP active challenge lookup.
- Active auth sessions.
- Notification lookup.
- Audit lookup.

Created triggers:

- `updated_at` maintenance for mutable tables.

## Seed Data

Applied `0001_demo_data.sql`.

Current database counts:

- Users: 21
- Customers: 10
- Vendors: 10
- Restaurants: 10
- Menu categories: 80
- Menu items: 50
- Orders: 18
- Payments: 18
- Order status history records: 35

## API Changes

No new API endpoints were added in Sprint 2.

The existing readiness endpoint now confirms the configured PostgreSQL database is reachable.

## Security Changes

- Added database tables required for future OTP challenges and refresh sessions.
- Added audit log table foundation.
- Kept `.env` local and ignored.
- Removed real-looking password from `.env.example`.
- Added constraints that prevent invalid money, delivery, cart, payment, and ownership states.

Authentication, RBAC, ownership middleware, session rotation, OTP hashing, and admin bootstrap remain Sprint 3 or later work.

## UI Changes

No UI product work was implemented in Sprint 2.

## Tests Executed

Backend:

```text
npm.cmd run db:migrate
npm.cmd run db:seed
npm.cmd run typecheck
npm.cmd run lint
npm.cmd run build
npm.cmd test
```

## Test Results

- Migration: passed.
- Seed: passed.
- Migration idempotency check: passed, skipped already-applied migration.
- Seed idempotency check: passed, skipped already-applied seed.
- Typecheck: passed.
- Lint: passed.
- Build: passed.
- Tests: passed, 10 tests.

Test coverage included:

- Core table existence.
- Required enum values.
- Ownership and lookup indexes.
- Demo seed volume checks.
- Health endpoint.
- Readiness endpoint with PostgreSQL.
- Vendor delivery flow transitions.
- Vendor pickup flow transitions.
- Invalid order state jumps.
- Customer cancellation only from `PLACED`.

## Screenshots

No screenshots were captured in Sprint 2 because this sprint was database and domain focused. The evidence folder exists at `docs/screenshots/sprint-02/`.

## Documentation Updated

- `README.md`
- `docs/PROJECT_OVERVIEW.md`
- `docs/ARCHITECTURE.md`
- `docs/DATABASE_DESIGN.md`
- `docs/DOMAIN_MODEL.md`
- `docs/ORDER_STATE_MACHINE.md`
- `docs/TESTING.md`
- `docs/CHANGELOG.md`
- `docs/screenshots/sprint-02/README.md`

## Bugs / Issues Found

- Initial seed failed on a UUID/text comparison in cart item demo data. Fixed by casting the seeded customer profile ID to UUID.
- Database row-count probe initially failed due to PowerShell quoting, not database behavior.
- Node test runner still requires elevated execution in this sandbox because it spawns test processes.

## Known Limitations

- No public restaurant API is implemented yet.
- No authentication flow is implemented yet.
- No real order creation API is implemented yet.
- No vendor or admin APIs are implemented yet.
- The order state machine exists as a domain helper, but API command integration is later work.
- There is no rollback/down migration yet.
- The seed uses remote image URLs as placeholders for later UI demo data.

## Technical Debt

- Decide whether to keep direct SQL plus `pg` as the long-term query layer or approve an ORM/query builder before deeper service implementation.
- Add down-migration strategy before production release.
- Add deeper database tests for individual constraints once checkout/order APIs exist.
- Replace placeholder client name once provided.

## Assumptions Made

- Local database name is `ChopDrop_DB`.
- Local development may use the `postgres` role, but production should use a least-privilege app role.
- 10 vendors were seeded for 10 restaurants to preserve the V1 rule that one vendor owns one restaurant.
- Direct SQL migrations are acceptable for Sprint 2 unless the project owner approves a different persistence tool.

## Review Decisions

- Confirm whether direct SQL migrations should remain the official database approach.
- Confirm whether to create a least-privilege `chopdrop_app` role before later security sprints.
- Confirm the real client name for documentation.

## Decisions Requiring Human Review

- Approve Sprint 2 and authorize Sprint 3.
- Decide whether Git should be initialized in this workspace.
- Decide whether a down-migration convention is required immediately or before release.

## Suggested Git Commit

```text
feat(database): implement Sprint 2 domain schema and seed data
```

## Proposed Next Sprint

Sprint 3 - Authentication & Security.

# STOP.

Sprint 2 is complete and ready for review. Would you like me to continue to Sprint 3, or would you like to review or modify this sprint first?
