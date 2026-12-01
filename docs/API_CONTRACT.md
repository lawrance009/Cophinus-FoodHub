# API Contract

Product: ChopDrop  
Version: V1  
Developed By: NexSolveX Team  
Client: [CLIENT NAME]  
Status: In Development

## Response Envelope

Success:

```json
{
  "success": true,
  "data": {}
}
```

Error:

```json
{
  "success": false,
  "error": {
    "code": "ERROR_CODE",
    "message": "Human-readable message"
  }
}
```

## Implemented Endpoints

### GET /api/v1/health

- Purpose: confirms the backend process is alive.
- Actor: public infrastructure check.
- Authentication: none.
- Authorization: none.
- Ownership: none.
- Success Status: `200`.
- Response: service status, API version, environment, and uptime.
- Errors: unexpected server failure.
- Domain Action: none.
- Security Notes: no secrets are returned.

### GET /api/v1/readiness

- Purpose: confirms dependencies required to serve traffic are available.
- Actor: public infrastructure check.
- Authentication: none.
- Authorization: none.
- Ownership: none.
- Success Status: `200` when PostgreSQL is reachable.
- Error Status: `503` when PostgreSQL is missing or unavailable.
- Response: database readiness metadata.
- Domain Action: performs a lightweight PostgreSQL `select 1`.
- Security Notes: reports readiness without exposing credentials or connection strings.

### POST /api/v1/vendor-applications

- Purpose: submits a restaurant vendor application and requests an email verification code.
- Actor: prospective vendor.
- Authentication: none.
- Authorization: none; submissions remain pending and do not create a user or vendor account.
- Request:

```json
{
  "businessName": "Mama Rose Kitchen",
  "contactName": "Amina Rose",
  "email": "amina@example.com",
  "phone": "+237670123456",
  "city": "Douala",
  "area": "Bonamoussadi",
  "note": "Local Cameroonian meals"
}
```

- Success Status: `202`.
- Response: normalized email, OTP purpose, expiry, resend cooldown, delivery metadata, and development OTP outside production only.
- Errors: `422` validation failure, `429` resend cooldown or global API rate limit, or `500` unexpected server failure.
- Domain Action: stores a `PENDING` application in `vendor_applications`, then requests an OTP using the `VENDOR_APPLICATION` purpose.
- Security Notes: the strict schema rejects extra fields, including caller-supplied role or approval status. Email verification is separate from admin approval and creates no user, session, or vendor capability.

### POST /api/v1/vendor-applications/verify-email

- Purpose: verifies control of the email submitted with a pending vendor application.
- Actor: prospective vendor with the application email inbox.
- Authentication: none; requires an active `VENDOR_APPLICATION` OTP challenge.
- Authorization: none; this verifies email ownership only and does not approve the business.
- Request:

```json
{
  "email": "amina@example.com",
  "otp": "123456"
}
```

- Success Status: `200`.
- Response: email verification confirmation and `PENDING` application status; no access token or session.
- Errors: `401` missing, expired, invalid, used, or invalidated OTP; `404` pending application not found; `422` validation failure; `429` global API rate limit.
- Domain Action: consumes the purpose-bound OTP and sets `vendor_applications.email_verified_at` in one transaction.
- Security Notes: a vendor-application OTP cannot authenticate a user or grant vendor access. Admin approval and account capability activation remain separate operations.

### POST /api/v1/auth/register

- Purpose: starts customer registration with a passwordless Email OTP challenge.
- Actor: public customer.
- Authentication: none.
- Authorization: none.
- Ownership: none.
- Request:

```json
{
  "firstName": "Amina",
  "lastName": "Ngono",
  "email": "amina.customer@chopdrop.test",
  "phone": "+237650000001"
}
```

- Success Status: `202`.
- Response: normalized email, purpose, expiry timestamp, resend timestamp, delivery metadata, and `developmentOtp` outside production only.
- Errors: `409` email already belongs to a user, `422` validation failure, `429` resend cooldown or global rate limit.
- Domain Action: stores or replaces a pending customer registration, invalidates previous active registration challenge for the same email, and stores a hashed OTP.
- Security Notes: production never returns or logs the OTP.

### POST /api/v1/auth/register/verify

- Purpose: verifies a registration OTP, creates the customer account, creates the customer profile, and creates an authenticated session.
- Actor: public customer with a valid registration OTP.
- Authentication: registration OTP challenge.
- Authorization: email must not already belong to a user.
- Ownership: pending registration must belong to the email and challenge.
- Request:

```json
{
  "email": "amina.customer@chopdrop.test",
  "otp": "123456"
}
```

- Success Status: `201`.
- Response: bearer access token, access expiry, refresh-session expiry, authenticated user snapshot, and profile completion flag.
- Errors: `401` missing, expired, invalid, used, or invalidated OTP; `404` pending registration missing; `409` account already exists; `422` validation failure.
- Domain Action: consumes the registration challenge, creates a `CUSTOMER` user, creates `customer_profiles`, deletes the pending registration, stores a hashed refresh token, and writes audit logs.
- Security Notes: the account does not exist until OTP verification succeeds.

### POST /api/v1/auth/login/otp/request

- Purpose: starts a passwordless Email OTP login challenge for an existing customer.
- Actor: registered customer.
- Authentication: none.
- Authorization: account must exist, be verified, be active, and have a customer profile.
- Ownership: email identifies the customer account.
- Request:

```json
{
  "email": "amina.customer@chopdrop.test"
}
```

- Success Status: `202`.
- Response: normalized email, purpose, expiry timestamp, resend timestamp, delivery metadata, and `developmentOtp` outside production only.
- Errors: `404` customer account not found, `403` inactive account, `422` validation failure, `429` resend cooldown or global rate limit.
- Domain Action: invalidates previous active login challenge for the same email and stores a hashed new OTP.
- Security Notes: this route never creates a user.

### POST /api/v1/auth/login/otp/verify

- Purpose: verifies a login OTP and creates an authenticated session.
- Actor: registered customer with a valid login OTP.
- Authentication: login OTP challenge.
- Authorization: account must be active.
- Ownership: email identifies the customer account.
- Request:

```json
{
  "email": "amina.customer@chopdrop.test",
  "otp": "123456"
}
```

- Success Status: `200`.
- Response: bearer access token, access expiry, refresh-session expiry, authenticated user snapshot, and profile completion flag.
- Errors: `401` missing, expired, invalid, used, or invalidated OTP; `403` inactive account; `422` validation failure.
- Domain Action: consumes the challenge, stores a hashed refresh token in `auth_sessions`, and writes an audit log.
- Security Notes: refresh token is returned only through an HttpOnly cookie.

### POST /api/v1/auth/request-otp

- Purpose: compatibility alias for `POST /api/v1/auth/login/otp/request`.
- Actor: registered customer.
- Security Notes: this route is login-only and never creates a user.

### POST /api/v1/auth/verify-otp

- Purpose: compatibility alias for `POST /api/v1/auth/login/otp/verify`.
- Actor: registered customer with a valid login OTP.
- Security Notes: this route accepts only `LOGIN` OTP challenges.

### POST /api/v1/auth/refresh

- Purpose: rotates a valid refresh session and issues a new access token.
- Actor: authenticated browser session.
- Authentication: HttpOnly refresh cookie.
- Authorization: account must be active.
- Ownership: refresh session must belong to the authenticated user in PostgreSQL.
- Request: no JSON body.
- Success Status: `200`.
- Response: bearer access token, access expiry, refresh-session expiry, user snapshot, and profile completion flag.
- Errors: `401` missing, invalid, revoked, or expired refresh session; `403` inactive account.
- Domain Action: revokes the previous refresh session, creates a new one, and writes an audit log.
- Security Notes: refresh token rotation prevents reuse of the stale cookie.

### GET /api/v1/auth/me

- Purpose: returns the current authenticated user.
- Actor: authenticated user.
- Authentication: bearer access token.
- Authorization: account must be active.
- Ownership: token subject must resolve to an active database user.
- Success Status: `200`.
- Response: authenticated user snapshot and profile completion flag.
- Errors: `401` missing, invalid, or expired access token; `403` inactive account.
- Domain Action: reloads the user from PostgreSQL on every protected request.
- Security Notes: token claims are not trusted without database account lookup.

### POST /api/v1/auth/logout

- Purpose: revokes the current refresh session.
- Actor: authenticated browser session where a refresh cookie may exist.
- Authentication: HttpOnly refresh cookie if present.
- Authorization: none.
- Ownership: refresh session is looked up by hashed cookie value.
- Request: no JSON body.
- Success Status: `200`.
- Response: `{ "loggedOut": true }`.
- Errors: unexpected server failure.
- Domain Action: revokes the matching refresh session and clears the refresh cookie.
- Security Notes: endpoint is idempotent when no refresh cookie exists.

### GET /api/v1/locations

- Purpose: returns supported city and area metadata for discovery filters.
- Actor: public visitor.
- Authentication: none.
- Success Status: `200`.

### GET /api/v1/categories

- Purpose: returns public food/category discovery tiles.
- Actor: public visitor.
- Authentication: none.
- Query: optional `limit`.
- Success Status: `200`.

### GET /api/v1/featured-meals

- Purpose: returns featured public menu items.
- Actor: public visitor.
- Authentication: none.
- Query: optional `limit`.
- Success Status: `200`.
- Security Notes: only active/available items from approved/open restaurants are returned.

### GET /api/v1/restaurants

- Purpose: lists public restaurants with optional location and text search filters.
- Actor: public visitor.
- Authentication: none.
- Query: optional `city`, `area`, and `search`.
- Success Status: `200`.
- Security Notes: only approved/open public restaurants are returned.

### GET /api/v1/restaurants/:slug

- Purpose: returns one public restaurant with menu categories and items.
- Actor: public visitor.
- Authentication: none.
- Success Status: `200`.
- Errors: `404` restaurant not found.

### GET /api/v1/food/:id

- Purpose: returns one public food/menu item detail.
- Actor: public visitor.
- Authentication: none.
- Success Status: `200`.
- Errors: `404` food item not found.

### GET /api/v1/customers/me/dashboard

- Purpose: returns the authenticated customer's profile, saved addresses, recent orders, active-order count, and favorite-restaurant placeholder.
- Actor: authenticated customer.
- Authentication: bearer access token.
- Authorization: `CUSTOMER` role.
- Ownership: data is derived from the authenticated user only.
- Success Status: `200`.
- Errors: `401` missing or invalid token, `403` wrong role or inactive account, `404` missing customer profile.

### GET /api/v1/customers/me/profile

- Purpose: returns the authenticated customer's profile.
- Actor: authenticated customer.
- Authentication: bearer access token.
- Authorization: `CUSTOMER` role.
- Ownership: profile belongs to the authenticated user.
- Success Status: `200`.
- Errors: `401`, `403`, `404`.

### PUT /api/v1/customers/me/profile

- Purpose: updates the authenticated customer's first name, last name, full name, and phone.
- Actor: authenticated customer.
- Authentication: bearer access token.
- Authorization: `CUSTOMER` role.
- Ownership: profile belongs to the authenticated user.
- Success Status: `200`.
- Security Notes: users cannot update another customer's profile.

### GET /api/v1/customers/me/addresses

- Purpose: lists saved delivery addresses for the authenticated customer.
- Actor: authenticated customer.
- Authentication: bearer access token.
- Authorization: `CUSTOMER` role.
- Ownership: addresses belong to the authenticated user.
- Success Status: `200`.

### POST /api/v1/customers/me/addresses

- Purpose: creates a saved delivery address for the authenticated customer.
- Actor: authenticated customer.
- Authentication: bearer access token.
- Authorization: `CUSTOMER` role.
- Ownership: customer profile is derived from the authenticated user.
- Success Status: `201`.

### PATCH /api/v1/customers/me/addresses/:id/default

- Purpose: marks one saved delivery address as the default address.
- Actor: authenticated customer.
- Authentication: bearer access token.
- Authorization: `CUSTOMER` role.
- Ownership: address must belong to the authenticated user.
- Success Status: `200`.

### DELETE /api/v1/customers/me/addresses/:id

- Purpose: deletes one saved delivery address.
- Actor: authenticated customer.
- Authentication: bearer access token.
- Authorization: `CUSTOMER` role.
- Ownership: address must belong to the authenticated user.
- Success Status: `200`.

### GET /api/v1/orders

- Purpose: lists orders for the authenticated customer.
- Actor: authenticated customer.
- Authentication: bearer access token.
- Authorization: `CUSTOMER` role.
- Ownership: orders are filtered by the authenticated customer's profile.
- Success Status: `200`.

### POST /api/v1/orders

- Purpose: creates an order from customer cart items sent by the frontend.
- Actor: authenticated customer.
- Authentication: bearer access token.
- Authorization: `CUSTOMER` role.
- Ownership: customer profile is derived from the authenticated user, not from request body fields.
- Request:

```json
{
  "fulfillmentType": "DELIVERY",
  "addressId": "4f99001c-9300-40e9-96ee-5f39282650b4",
  "customerNote": "Please call when nearby.",
  "items": [
    {
      "menuItemId": "68a0c804-2515-4725-ae1f-8ff4a62b4786",
      "quantity": 2
    }
  ]
}
```

- Success Status: `201`.
- Response: order header, immutable item snapshots, payment record, status history, and delivery snapshot when applicable.
- Errors: `400` empty cart, mixed restaurants, unavailable items, or missing delivery address; `401`; `403`; `404` missing customer profile; `422` validation failure.
- Domain Action: reloads menu items from PostgreSQL, recalculates subtotal/delivery fee/total, inserts order snapshots, creates COD payment, and records initial order status history.
- Security Notes: frontend prices, totals, customer IDs, restaurant IDs, and payment state are ignored.

### GET /api/v1/orders/:id

- Purpose: returns one customer order.
- Actor: authenticated customer.
- Authentication: bearer access token.
- Authorization: `CUSTOMER` role.
- Ownership: order must belong to the authenticated customer's profile.
- Success Status: `200`.
- Errors: `401`, `403`, `404`.

### POST /api/v1/orders/:id/cancel

- Purpose: customer cancels their own order before the kitchen accepts it.
- Actor: authenticated customer.
- Authentication: bearer access token.
- Authorization: `CUSTOMER` role.
- Request Body: `{ "reason"?: string (max 300) }`. Unknown fields are rejected, so a client cannot choose the target status.
- Ownership: the order is loaded only through the caller's customer profile; anyone else's order returns `404`, never `403`.
- Success Status: `200`, with the updated order (same shape as `GET /api/v1/orders/:id`).
- Errors: `401`, `403`, `404 ORDER_NOT_FOUND`, `409 ORDER_TRANSITION_NOT_ALLOWED` (status is no longer `PLACED`), `422` validation failure.
- Domain Action: in one transaction, locks the order row (`SELECT ... FOR UPDATE`), checks the state machine, sets `CANCELLED` with `cancelled_at` and reason, writes a status-history row, marks the COD payment `NOT_COLLECTED`, and records an `ORDER_CANCELLED` audit log.
- Concurrency: two simultaneous cancels (or a cancel racing a vendor accept) are serialised by the row lock; exactly one succeeds and the other gets `409`.

## Staff Sign-in (Sprint R3)

### POST /api/v1/auth/staff/otp/request

- Body: `{ "email": string }`.
- Success: always `202` with `{ email, expiresInMinutes, resendAfterSeconds }` (plus `developmentOtp` outside production when a code was really issued).
- Only ACTIVE, email-verified VENDOR / ADMIN / SUPER_ADMIN accounts receive a code. Unknown emails, customers and requests inside the resend cooldown get the same response, so the endpoint cannot be used to enumerate staff.

### POST /api/v1/auth/staff/otp/verify

- Body: `{ "email": string, "otp": "6 digits" }`.
- Success: `200`, same session shape as customer login, refresh cookie set, `AUTH_STAFF_LOGIN` audit log.
- Errors: any failure is `401 STAFF_SIGN_IN_FAILED`. Wrong codes still count toward the attempt limit.

## Vendor Operations (Sprint R3)

All routes require a bearer token for an APPROVED vendor. The restaurant is always the vendor's own, taken from the token; anything outside it returns `404`.

| Method and path | Body | Notes |
|---|---|---|
| `GET /api/v1/vendor/restaurant` | none | Name, platform status, open/closed. |
| `PATCH /api/v1/vendor/restaurant/status` | `{ operationalStatus: "OPEN" \| "CLOSED" }` | `409 RESTAURANT_NOT_APPROVED` when opening a restaurant still under review. Audited. |
| `GET /api/v1/vendor/orders` | none | Active orders plus those finished in the last 24 h, oldest first, with items and customer contact. |
| `POST /api/v1/vendor/orders/:id/{command}` | `{}` (reject: `{ reason }`, 3–300 chars) | Commands: `accept`, `reject`, `start-preparing`, `mark-ready`, `dispatch`, `mark-delivered`, `mark-picked-up`, `complete`. Uses the shared transition service: row lock, state machine (`409 ORDER_TRANSITION_NOT_ALLOWED`), history, cash state (collected on delivered/picked up, not collected on reject), audit. `mark-ready` becomes `READY_FOR_DELIVERY` or `READY_FOR_PICKUP` by fulfilment type. Extra body fields are `422`. |
| `GET /api/v1/vendor/menu` | none | `{ sections: [{ id, name, sortOrder, dishCount }], items: [{ id, name, description, priceXaf, imageUrl, isAvailable, sectionId, categoryName }] }`. Removed dishes and sections are left out. |
| `PATCH /api/v1/vendor/menu/items/:id/availability` | `{ isAvailable: boolean }` | `404` for dishes on another menu. Audited. |

### Menu editor (Sprint R4 step 1)

Same guard as above (approved vendor; restaurant from the token). Every write locks the
restaurant row, is audited, and treats another kitchen's section or dish as `404`. Unknown
body fields are rejected (`422`). Removals are soft: the row is marked inactive, so past
orders keep their history and the dish leaves the public menu and checkout at once.

| Route | Body | Notes |
|---|---|---|
| `POST /api/v1/vendor/menu/sections` | `{ name }` (2–120 chars) | `201 { section }`. `409 MENU_SECTION_EXISTS` for a duplicate name (case-insensitive). Re-creating a removed section's name brings it back. |
| `PATCH /api/v1/vendor/menu/sections/:id` | `{ name }` | Rename. Same duplicate rule. |
| `PUT /api/v1/vendor/menu/sections/order` | `{ sectionIds: uuid[] }` | Must list every active section exactly once, else `409 MENU_SECTIONS_CHANGED`. |
| `DELETE /api/v1/vendor/menu/sections/:id` | none | `204`. `409 MENU_SECTION_NOT_EMPTY` while it still has dishes. |
| `POST /api/v1/vendor/menu/items` | `{ sectionId, name, description?, priceXaf, isAvailable? }` | `201 { item }`. Price: whole XAF, 50 to 1,000,000. Description up to 500 chars. |
| `PATCH /api/v1/vendor/menu/items/:id` | any of `{ sectionId, name, description, priceXaf }` | The slug is kept on rename so shared links keep working. Price changes are audited with from/to. |
| `DELETE /api/v1/vendor/menu/items/:id` | none | `204`. Soft delete; also switches the dish off. |

### Dish photos (Sprint R4 step 2)

| Route | Body | Notes |
|---|---|---|
| `PUT /api/v1/vendor/menu/items/:id/photo` | the image bytes, `Content-Type: image/jpeg`, `image/png` or `image/webp` | `200 { item: { id, imageUrl } }`. Max 5 MB (`413 PAYLOAD_TOO_LARGE`). The format is checked by decoding the bytes, not the header (`415 UNSUPPORTED_IMAGE`); under 200×200 px is `422 IMAGE_TOO_SMALL`. Stored as WebP, max 1200 px, metadata (including GPS) removed, new random file name each time; the replaced file is deleted. Audited. |
| `DELETE /api/v1/vendor/menu/items/:id/photo` | none | `204`. Clears the photo and deletes the stored file. Audited. |

## Admin Review (Sprint R3)

Since Sprint R4 step 4, the approve, reject and restaurant-approve responses also include
`emailStatus`: `SENT` (emailed), `LOGGED` (development console mode, printed in the backend log) or
`FAILED` (the decision is saved but the email did not go out).

All routes require ADMIN or SUPER_ADMIN.

| Method and path | Body | Notes |
|---|---|---|
| `GET /api/v1/admin/vendor-applications?status=PENDING\|APPROVED\|REJECTED` | none | Defaults to `PENDING`. |
| `POST /api/v1/admin/vendor-applications/:id/approve` | `{}` | One locked transaction: creates the VENDOR user (email verified), an APPROVED vendor profile, a CLOSED + PENDING_REVIEW restaurant, marks the application APPROVED, writes an audit log. `409` if already reviewed, if the applicant email is unverified, or if the email already has an account. |
| `POST /api/v1/admin/vendor-applications/:id/reject` | `{ reason }` (3–500 chars) | `409` if already reviewed. Audited. |
| `GET /api/v1/admin/restaurants/pending` | none | Restaurants with `PENDING_REVIEW`. |
| `POST /api/v1/admin/restaurants/:id/approve` | `{}` | `PENDING_REVIEW` → `APPROVED`. The vendor still decides when to open. Audited. |

## Admin Oversight (Sprint R4 step 5)

All routes need an `ADMIN` or `SUPER_ADMIN` token. Lists return `{ items, nextCursor }`, newest first;
pass `nextCursor` back as `cursor` for the next page. `limit` is 1 to 100 (default 30). Dates
(`from`, `to`) are `YYYY-MM-DD` Cameroon days and are inclusive. Search text is matched literally.

| Route | Query or body | Notes |
|---|---|---|
| `GET /api/v1/admin/orders` | `status`, `restaurantId`, `from`, `to`, `q` (order number, customer email or name, kitchen name), `cursor`, `limit` | Items: `{ id, orderNumber, status, fulfillmentType, totalXaf, paymentMethod, paymentStatus, restaurant, customer, deliveryArea, placedAt }`. |
| `GET /api/v1/admin/orders/:id` | none | `{ order }` with `items`, `history`, `delivery`, `subtotalXaf`, `deliveryFeeXaf`, `rejectionReason`. `404 ORDER_NOT_FOUND`. |
| `GET /api/v1/admin/customers` | `status` (`ACTIVE`, `SUSPENDED`, `DEACTIVATED`), `q` (email, name, phone), `cursor`, `limit` | Items: `{ userId, name, email, phone, status, orders, spentXaf, lastOrderAt, joinedAt }`. Spent excludes rejected and cancelled orders. |
| `POST /api/v1/admin/users/:id/suspend` | `{ reason }` (3 to 500 chars) | Revokes every session; the next request with an old access token gets `403 ACCOUNT_NOT_ACTIVE`. A suspended vendor's open kitchen is closed. `409 CANNOT_SUSPEND_SELF`, `409 ACCOUNT_ALREADY_SUSPENDED`, `403` when an admin targets another admin (super admins only). Audited with the reason. |
| `POST /api/v1/admin/users/:id/reactivate` | none | `409 ACCOUNT_ALREADY_ACTIVE`. Audited. |
| `GET /api/v1/admin/audit-logs` | `action`, `entityId`, `actor` (user id or part of an email), `from`, `to`, `cursor`, `limit` | Items: `{ id, action, entityType, entityId, actor: { userId, email, role }, metadata, ipAddress, at }`. `400 INVALID_CURSOR` for a damaged cursor. |
| `GET /api/v1/admin/audit-logs/actions` | none | `{ actions: string[] }`, every action name in the log, for the filter. |

## Remaining Planned Route Families

- `/api/v1/cart`
- `/api/v1/admin` orders, customers and audit log views

Remaining route families are not implemented yet.
