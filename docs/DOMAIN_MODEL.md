# Domain Model

Product: ChopDrop  
Version: V1  
Developed By: NexSolveX Team  
Client: [CLIENT NAME]  
Status: In Development  

## Current Status

Sprint 4 extends the persistent domain foundation with separated customer registration/login, customer account pages, protected checkout, and customer order persistence.

## Implemented Domain Files

- `ChopDrop-Backend/src/modules/users/user.types.ts`
- `ChopDrop-Backend/src/modules/auth/auth.types.ts`
- `ChopDrop-Backend/src/modules/auth/auth.crypto.ts`
- `ChopDrop-Backend/src/modules/auth/auth.service.ts`
- `ChopDrop-Backend/src/modules/audit/audit.service.ts`
- `ChopDrop-Backend/src/modules/customers/customer.repository.ts`
- `ChopDrop-Backend/src/modules/orders/order.repository.ts`
- `ChopDrop-Backend/src/modules/restaurants/restaurant.types.ts`
- `ChopDrop-Backend/src/modules/payments/payment.types.ts`
- `ChopDrop-Backend/src/modules/orders/order-status.ts`

## Implemented Core Entities

- User
- CustomerProfile
- VendorProfile
- Restaurant
- MenuCategory
- MenuItem
- Address
- Cart
- CartItem
- Order
- OrderItem
- OrderStatusHistory
- Payment
- OtpChallenge
- PendingCustomerRegistration
- AuthSession
- Notification
- AuditLog

## Actors

- `CUSTOMER`
- `VENDOR`
- `ADMIN`
- `SUPER_ADMIN`

## Vendor Statuses

- `PENDING`
- `APPROVED`
- `REJECTED`
- `SUSPENDED`

Authentication alone does not authorize vendor operations. Sprint 3 implements a reusable `requireApprovedVendor` guard, and Sprint 6 will apply it to operational vendor APIs.

## Authentication Rules

- Email is the identity key.
- Customer registration and customer login are separate flows.
- Registration stores pending customer details until OTP verification succeeds.
- New customer users are created only by successful registration OTP verification.
- Login OTP verification never creates a customer.
- Unknown login emails are rejected.
- Registration OTP challenges use `REGISTRATION_VERIFY`.
- Login OTP challenges use `LOGIN`.
- Registration and login OTP challenges cannot be used interchangeably.
- Suspended and deactivated accounts cannot authenticate or refresh sessions.
- Access tokens identify the user, but protected requests reload the user from PostgreSQL.
- Refresh tokens are opaque, hashed in `auth_sessions`, and rotated on refresh.
- Logout revokes the matching refresh session.

## Authorization Rules

- `requireRoles` gates role-specific APIs.
- `requireApprovedVendor` blocks non-vendors and vendors that are `PENDING`, `REJECTED`, or `SUSPENDED`.
- `requireRestaurantOwnership` blocks a vendor from accessing another vendor's restaurant resource.
- `requireSelfOrRoles` supports future customer/admin ownership checks.

## Restaurant Status

Restaurant platform status:

- `PENDING_REVIEW`
- `APPROVED`
- `REJECTED`
- `SUSPENDED`

Restaurant operational status:

- `OPEN`
- `CLOSED`

These are deliberately separate so a restaurant can be approved by ChopDrop while closed for ordering.

## Menu Rules

- A restaurant has many categories.
- A category has many menu items.
- Menu item prices are integer XAF values.
- Menu items can be unavailable or archived through `is_available` and `is_active`.
- Historical order items preserve names and prices even if the live menu changes later.

## Cart Rules

- Guest browsing and frontend guest cart are allowed.
- Placing an order requires an authenticated customer.
- One active persistent cart per customer remains available for later cart APIs.
- One cart belongs to one restaurant.
- Cart item quantity must be greater than zero.
- Backend checkout reloads authoritative prices from PostgreSQL.
- Frontend cart item IDs and quantities are the only accepted order item input.

## Order Rules

- Orders belong to one customer and one restaurant.
- Orders use either `DELIVERY` or `PICKUP`.
- Delivery orders require snapshotted delivery fields.
- Pickup orders have zero delivery fee.
- Totals are constrained by the database.
- Customer ownership is derived from the authenticated user, never from request body fields.
- Order creation recalculates subtotal, delivery fee, and total on the backend.
- Mixed-restaurant orders are rejected.
- Unavailable, inactive, closed, suspended, or unapproved menu items are rejected.
- Status transitions are modeled by `canTransitionOrder`.
- Initial order creation records `OrderStatusHistory`.
- Later vendor/admin status transitions must also create `OrderStatusHistory`.

## Payment Rules

- V1 supports only `CASH_ON_DELIVERY`.
- Payment status is separate from order status.
- Payment status can be `PENDING_COLLECTION`, `COLLECTED`, or `NOT_COLLECTED`.

## Tracking Boundary

V1 supports order-status tracking with a simulated map visualization. It does not model riders, live GPS, routing, dispatch, geofencing, or rider identity.
