# Database Design

Product: ChopDrop  
Version: V1  
Developed By: NexSolveX Team  
Client: [CLIENT NAME]  
Status: In Development  
Database: PostgreSQL  

## Current Status

Sprint 2 implemented the initial PostgreSQL domain foundation in `ChopDrop-Backend/database/migrations/0001_initial_domain.sql`.

Sprint 4 adds the customer registration flow migration in `ChopDrop-Backend/database/migrations/0002_customer_registration_flow.sql`.

The database has:

- PostgreSQL extensions: `pgcrypto`, `citext`.
- Domain enums.
- Core V1 tables.
- Pending customer registration persistence.
- Ownership and integrity constraints.
- Lookup indexes for discovery and operations.
- Updated-at triggers.
- Migration tracking through `schema_migrations`.
- Seed tracking through `seed_history`.
- Demo data in `ChopDrop-Backend/database/seeds/0001_demo_data.sql`.

## Commands

```bash
cd ChopDrop-Backend
npm run db:migrate
npm run db:seed
```

The default scripts compile TypeScript first and then run the compiled migration or seed runner.

## Extensions

- `pgcrypto`: UUID generation through `gen_random_uuid()`.
- `citext`: case-insensitive email fields.

## Enums

- `user_role`: `CUSTOMER`, `VENDOR`, `ADMIN`, `SUPER_ADMIN`
- `account_status`: `ACTIVE`, `SUSPENDED`, `DEACTIVATED`
- `vendor_status`: `PENDING`, `APPROVED`, `REJECTED`, `SUSPENDED`
- `restaurant_platform_status`: `PENDING_REVIEW`, `APPROVED`, `REJECTED`, `SUSPENDED`
- `restaurant_operational_status`: `OPEN`, `CLOSED`
- `cart_status`: `ACTIVE`, `CHECKED_OUT`, `ABANDONED`
- `fulfillment_type`: `DELIVERY`, `PICKUP`
- `order_status`: `PLACED`, `ACCEPTED`, `PREPARING`, `READY_FOR_DELIVERY`, `OUT_FOR_DELIVERY`, `DELIVERED`, `READY_FOR_PICKUP`, `PICKED_UP`, `COMPLETED`, `REJECTED`, `CANCELLED`
- `payment_method`: `CASH_ON_DELIVERY`
- `payment_status`: `PENDING_COLLECTION`, `COLLECTED`, `NOT_COLLECTED`
- `otp_purpose`: `LOGIN`, `REGISTRATION_VERIFY`, `ADMIN_LOGIN`, `VENDOR_APPLICATION`
- `notification_channel`: `EMAIL`, `IN_APP`, `SMS`
- `notification_status`: `PENDING`, `SENT`, `FAILED`, `READ`

## Core Tables

- `users`: authentication identity, role, account status, verified email.
- `customer_profiles`: customer first name, last name, display name, and phone.
- `vendor_profiles`: vendor application and approval status.
- `restaurants`: one V1 restaurant per vendor, with separate platform and operational status.
- `menu_categories`: restaurant-owned categories.
- `menu_items`: restaurant-owned items with integer XAF prices, availability, and archive flags.
- `addresses`: customer delivery addresses.
- `carts`: one active cart per customer.
- `cart_items`: cart item quantities.
- `orders`: order header, fulfillment type, current status, totals, and delivery snapshot fields.
- `order_items`: immutable item snapshots from checkout.
- `order_status_history`: audit trail for order transitions.
- `payments`: Cash on Delivery payment state separate from order state.
- `otp_challenges`: hashed OTP challenge persistence with attempts, expiry, consumption, and invalidation.
- `pending_customer_registrations`: customer registration details linked to a registration OTP challenge before account creation.
- `auth_sessions`: hashed refresh-session persistence with expiry, revocation, and last-used tracking.
- `notifications`: future notification records.
- `audit_logs`: admin/platform audit trail.

## Key Constraints

- `users.email` is unique and case-insensitive.
- Customer registration cannot create a `users` row until the registration OTP is verified.
- `customer_profiles.first_name`, `customer_profiles.last_name`, and `customer_profiles.phone` are required.
- `vendor_profiles.user_id` is unique.
- `restaurants.vendor_profile_id` is unique, enforcing one restaurant per vendor in V1.
- `menu_items.currency` must be `XAF`.
- `menu_items.price_xaf` must be non-negative.
- `cart_items.quantity` must be positive.
- A partial unique index enforces one active cart per customer.
- A partial unique index enforces one default address per customer.
- Order totals must equal `subtotal_xaf + delivery_fee_xaf`.
- Pickup orders must have zero delivery fee.
- Delivery orders require delivery snapshot fields.
- Order item line totals must equal `unit_price_xaf * quantity`.
- Payment status `COLLECTED` requires `collected_at`.
- Pending customer registration email is unique while pending.
- Pending customer registration OTP challenge IDs are unique.

## Indexes

Important indexes include:

- `idx_carts_one_active_per_customer`
- `idx_restaurants_city_area`
- `idx_restaurants_platform_operational`
- `idx_menu_items_restaurant_active`
- `idx_orders_customer_created`
- `idx_orders_restaurant_status`
- `idx_order_status_history_order_created`
- `idx_auth_sessions_user_active`
- `idx_pending_customer_registrations_challenge`
- `idx_audit_logs_entity_created`

## ERD

```mermaid
erDiagram
  users ||--o| customer_profiles : has
  users ||--o| vendor_profiles : has
  vendor_profiles ||--|| restaurants : owns
  restaurants ||--o{ menu_categories : has
  restaurants ||--o{ menu_items : offers
  menu_categories ||--o{ menu_items : groups
  customer_profiles ||--o{ addresses : saves
  customer_profiles ||--o{ carts : owns
  carts ||--o{ cart_items : contains
  menu_items ||--o{ cart_items : selected
  customer_profiles ||--o{ orders : places
  restaurants ||--o{ orders : receives
  orders ||--o{ order_items : snapshots
  menu_items ||--o{ order_items : references
  orders ||--o{ order_status_history : records
  orders ||--|| payments : has
  otp_challenges ||--o| pending_customer_registrations : verifies
  users ||--o{ auth_sessions : owns
  users ||--o{ notifications : receives
  users ||--o{ audit_logs : acts
```

## Demo Data

Sprint 2 seed data includes:

- 1 super admin.
- 10 customers.
- 10 vendors.
- 10 restaurants across Douala, Yaounde, Buea, Bamenda, Bafoussam, and Garoua.
- 8 menu categories per restaurant.
- 50 menu items.
- 6 customer addresses.
- 2 carts.
- 18 historical/demo orders.
- COD payments.
- Order status history.
- Admin audit records for approved vendors.

Sprint 3 test runs also create synthetic OTP, user, auth session, and audit records while proving the authentication flow.

Sprint 4 test runs create pending registrations, verified customer profiles, customer addresses, customer orders, COD payments, and customer order status history.

The master target mentioned about 10 restaurants and 5 vendors, but V1 also requires one vendor per restaurant. Sprint 2 uses 10 vendors for 10 restaurants to preserve the ownership rule.

## Transaction Boundaries

The migration runner applies each migration inside a transaction and records success in `schema_migrations`.

The seed runner applies each seed inside a transaction and records success in `seed_history`.

If a migration or seed fails, its transaction rolls back.

## Data Integrity Principles

- Money is stored as integer XAF values.
- Historical order item names, prices, quantities, and line totals are snapshotted.
- Delivery address details are snapshotted on the order.
- Mutable menu and address changes must not rewrite historical order truth.
- Payment state remains separate from order state.
- Live rider/GPS data is not modeled in V1.
- OTP and refresh tokens are stored only as HMAC hashes.
- Login OTP requests do not create users.
- Registration OTP verification is the only public customer-account creation path.
- Protected requests reload account state from PostgreSQL instead of trusting token claims alone.
