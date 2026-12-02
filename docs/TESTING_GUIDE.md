# Cophinus V1: How to Test Everything

A step-by-step walk-through of the whole system as a **customer**, a **kitchen (vendor)** and an
**admin**, covering everything built up to Sprint R4 step 6. Each step says **what to do** and
**what you should see**. If what you see is different, write down the step number (for example
"B7") and what happened.

Time needed: about 1 hour 15 minutes for the whole guide, or 20 to 30 minutes per role.

Not in this guide yet: Mobile Money (waiting for the client's decisions, see
`docs/CLIENT_DECISIONS.md`) and the Docker load-balancer setup (see `docs/DEPLOYMENT.md`).

---

## Part 0: Start everything

You need PostgreSQL running (it already is on this computer) and two terminal windows.

**Terminal 1: the API (backend)**

```powershell
cd "C:\Users\George T. Barclay\OneDrive\Desktop\ChopDrop\ChopDrop-Backend"
npm run db:migrate:tsx
npm run dev:tsx
```

The first time, you see `Applied migration 0006_admin_oversight_indexes.sql` (later runs say
`Skipping…`), then the API starts on port **4000**.

**Terminal 2: the website (frontend)**

```powershell
cd "C:\Users\George T. Barclay\OneDrive\Desktop\ChopDrop\ChopDrop-Frontend"
npm run dev
```

Open **http://localhost:5173** in Chrome.

### Sign-in codes

Cophinus has no passwords. Every sign-in sends a 6-digit code by email. In development the code
also appears on the screen in a small yellow **Dev code** box with a **Fill it in** button, and
it is printed in Terminal 1. (The box never appears on the live site.) Emails such as "you are
approved" are not sent in development; Terminal 1 logs a line naming each one instead.

### Test accounts already in the database

| Role | Email | Sign in at |
|---|---|---|
| Customer | `amina.customer@chopdrop.test` (also `clarisse.`, `daniel.`, `esther.`…) | http://localhost:5173/auth |
| Kitchen: Mama Rose Kitchen, Douala | `mamarose.vendor@chopdrop.test` | http://localhost:5173/staff/login |
| Kitchen: Soya Palace, Douala | `soya.vendor@chopdrop.test` | http://localhost:5173/staff/login |
| Super admin | `superadmin@chopdrop.test` | http://localhost:5173/staff/login |

### Use three windows

You will watch the customer, the kitchen and the admin react to each other, so open:

- **Window 1, Customer:** a normal Chrome window.
- **Window 2, Kitchen:** an Incognito window (Ctrl+Shift+N).
- **Window 3, Admin:** a second Chrome profile, or Microsoft Edge.

(Two Incognito windows share one sign-in, so the kitchen and the admin need different browsers
or profiles.)

---

## Part A: Customer

### A1. First visit

1. In Window 1 open **http://localhost:5173**.
   **See:** the opening scene: strips weave into a basket, the Cophinus name drops in, then the
   homepage appears. Click anywhere to skip it.
2. Reload the page. **See:** the scene does not play again (once per browser session).
3. Scroll the homepage: the hero with a dish, **How it works**, the cities, and the footer.

### A2. Find food

1. In the homepage search, pick **Douala** and an area, type *ndolé*, press **Find food**.
   **See:** the restaurants list, filtered.
2. Click **Restaurants** in the top menu, then a city. **See:** only that city's kitchens. A
   closed kitchen is greyed with "Closed right now".
3. Open **Mama Rose Kitchen**. **See:** a big photo header, the name animating in, and menu
   tabs that stay at the top and highlight the section you are reading.
4. Click a dish name. **See:** the dish page with its photo, price and description.

### A3. Basket

1. On the dish page press **+** twice. **See:** the quantity and the price on the button
   change. Click **Add for …**. **See:** the photo flies into the basket icon.
2. Back on the restaurant, press **+** on another dish. **See:** the green "View basket" bar
   rises from the bottom.
3. Open the basket. Change a quantity, then remove a dish with the bin icon.
   **See:** the totals update immediately.

### A4. Create an account

1. In the basket click **Sign in to check out**.
2. Choose **Create account**. Enter a name, an email you make up (for example
   `tester1@example.com`) and a phone such as `+237650000001`. Press **Create account**.
   **See:** "Check your email", a countdown, and the yellow **Dev code** box.
3. Wrong-code check: type `000000` and verify. **See:** a clear error. After 3 wrong codes the
   code stops working and you must request a new one.
4. Press **Fill it in**, then **Verify and continue**. **See:** you land on **Checkout**.

### A5. Place a delivery order

1. Choose **Deliver to me**. **See:** "500 XAF delivery fee" added to the total.
2. Add a delivery address (city and neighbourhood are dropdowns; the neighbourhoods change when
   you pick a city).
3. Press **Place order**.
   **See:** the order page: "Waiting for the kitchen", a progress line, and a map marked
   **"Simulated view, not live GPS"**.
4. **Keep this tab open.** You will watch it move in Part B.

### A6. Place a pickup order and cancel it

1. Add a dish from Mama Rose Kitchen again, check out with **I'll pick it up** (no delivery
   fee), and place the order.
2. On its page click **Cancel order**, then **Yes, cancel**.
   **See:** "Order cancelled", the total struck through as "not charged", no payment
   instructions.
3. Refresh. It stays cancelled and the **Cancel order** button is gone.

*Rule:* a customer can only cancel while the order waits for the kitchen. After the kitchen
accepts, the button disappears and the server refuses.

### A7. Your account

1. Click **My account**. **See:** "Hello, …", tabs **Overview · Orders · Profile · Addresses**.
2. **Orders:** split into **On the go** and **Earlier**; click a row to open its tracker.
3. **Profile:** **Save details** stays disabled until you change something. Change your phone
   and save.
4. **Addresses:** add a second address, make it the default (it becomes the dark card), then
   remove one (**Remove** asks to confirm).
5. Sign out (door icon), then sign in again on **Sign in** with the same email.
   **See:** a code, then back in your account. Signing in with an email that has no account is
   refused; it never creates one.

---

## Part B: Kitchen (vendor)

### B1. Sign in

1. In Window 2 open **http://localhost:5173/staff/login** (or **Restaurant sign in** in the
   footer). **See:** the dark "Back of house." page.
2. Enter `mamarose.vendor@chopdrop.test`, press **Email me a code**, then **Fill it in**, then
   **Sign in**.
   **See:** the **Orders** board with tabs **New · Preparing · Ready · Out · Done** and a count
   on each. (The demo data already holds older orders.)

### B2. Run an order from start to finish

1. In **New**, find the delivery order from A5 (match the order number). Open it.
   **See:** the dishes, the customer's first name and phone, the address and the total.
2. Press **Accept order**. **See:** it moves to **Preparing**.
   *Window 1:* within about 20 seconds the customer's page shows the kitchen has confirmed,
   without reloading.
3. Press **Start preparing**, then **Mark as ready**, then **Hand to rider**, then
   **Delivered, cash received**, then **Close order**.
   **See:** the order moves through **Ready**, **Out** and finally **Done**. Each press shows a
   toast with the order number.
4. *Window 1:* every step on the progress line is complete.

### B3. Reject an order

1. *Window 1:* as the customer, place another order at Mama Rose Kitchen.
2. *Window 2:* wait up to 15 seconds without touching anything.
   **See:** a toast "New order CD-…" and a dot on the new order.
3. Open it, press **Reject**, type a reason such as *Out of plantain tonight*, then
   **Reject order**. (**Reject order** stays disabled until the reason has 3 characters.)
4. *Window 1:* refresh. **See:** the kitchen couldn't take the order, nothing to pay, and the
   reason underneath.

### B4. Build the menu

1. Click **Menu** in the dark bar. **See:** "Your menu", dishes grouped in sections, each with
   an on/off switch.
2. **New section** → type *Specials* → **Add section**. Use the arrows to move it up and down,
   and the pencil to rename it.
3. **Add a dish to Specials:** name *Poulet DG*, price `4500`, a description, then
   **Add to menu**.
4. Price rule: try price `20`. **See:** refused (minimum 50 XAF).
5. Click the dish, change the price to `5000`, **Save changes**.
6. *Window 1:* open Mama Rose Kitchen. **See:** *Poulet DG* at 5,000 XAF straight away. (The
   menu is cached for speed, but any kitchen change clears the cache at once.)
7. Try to remove the *Specials* section while it has a dish. **See:** the bin is greyed out.

### B5. Dish photos

1. Click *Poulet DG*. At the bottom of the drawer click **Add photo** and choose a JPEG, PNG or
   WebP from your computer.
   **See:** a preview and "New photo. It is saved when you press Save."
2. Press **Save changes**. **See:** the photo in your dish list.
3. *Window 1:* refresh Mama Rose Kitchen. **See:** the new photo.
4. Wrong files: try a PDF, or a photo over 5 MB. **See:** a clear message; nothing is saved.
5. Open the dish, **Remove photo**, **Save changes**. **See:** the placeholder image returns.
6. Clean up: open the dish, **Remove dish**, **Yes, remove**, then remove the empty *Specials*
   section.

### B6. Switch a dish off, close the kitchen

1. Switch any dish **off**. **See:** it greys out.
   *Window 1:* refresh the restaurant. That dish can no longer be added. Switch it back **on**.
2. Click the **Open** switch in the dark bar. **See:** "You're closed. Customers can't order
   for now."
   *Window 1:* the restaurant shows it is closed and you cannot order.
3. Switch back to **Open**.

### B7. A kitchen only sees its own orders

1. Sign out and sign in as `soya.vendor@chopdrop.test`.
   **See:** Soya Palace's board. None of Mama Rose's orders or dishes are there.
2. Go to **http://localhost:5173/admin/dashboard**. **See:** you are sent away; kitchens can't
   open admin pages.

---

## Part C: A new kitchen joins (applicant, admin and kitchen together)

1. *Window 2:* sign out. Open **Sell on Cophinus** in the top menu.
2. Fill in the form for a made-up kitchen, e.g. *Mboa Grill House*, with an email you make up
   (for example `mboa@example.com`), phone `+237677123456`, a city and a neighbourhood. Submit.
3. Enter the email code (**Fill it in**). **See:** "Application received".
4. *Window 3:* sign in at **/staff/login** as `superadmin@chopdrop.test`. **See:** you land on
   **Today**, and **Partners** in the top bar has an orange count.
5. Click **Partners**. Under **Waiting**, find *Mboa Grill House*. Press **Approve**.
   **See:** a message that it is approved; in development it adds that the email is in the
   backend log. *Terminal 1:* a log line for `VENDOR_APPROVED`.
   **See:** *Mboa Grill House* appears under **Kitchens ready to go live** with 0 dishes.
6. *Window 2:* sign in at **/staff/login** with `mboa@example.com`.
   **See:** an empty kitchen and a message that Cophinus is reviewing it. The **Open** switch
   refuses: the kitchen isn't live yet.
7. Click **Menu**. **See:** "Start your menu" with suggested section names. Create *Grills*, add
   two dishes with prices, and add a photo to one.
8. *Window 3:* refresh **Partners**. **See:** *Mboa Grill House* with 2 dishes. Press
   **Approve restaurant**. *Terminal 1:* a log line for `VENDOR_RESTAURANT_LIVE`.
9. *Window 2:* switch to **Open**. **See:** "You're open."
10. *Window 1:* find *Mboa Grill House* under Restaurants in its city, order a dish, and see it
    appear on the new kitchen's board in Window 2.

**Rejection:** submit a second application, verify the email, then as admin press **Reject**,
type a reason and **Reject application**. **See:** it moves to the **Rejected** tab with the
reason. *Terminal 1:* a log line for `VENDOR_REJECTED`.

---

## Part D: Admin

Everything here is in Window 3, signed in as `superadmin@chopdrop.test`.

### D1. Today (the day dial)

1. Click **Today**. **See:** today's date, and a large ring with four woven bands. Each bead is
   one order placed today: its position is the time it was placed (midnight at the top, noon
   at the bottom) and its band is its stage (inner: rejected or cancelled; then waiting; in the
   kitchen; outer: done). Bigger beads are bigger orders. A yellow hand shows the time now.
2. Point at a bead. **See:** the centre swaps from the day's totals to that order: stage,
   amount, kitchen, order number and time.
3. Click a bead. **See:** the **Orders** room opens with that order's ticket.
4. Back on **Today**, the right side shows **Needs you** (late orders, kitchens waiting to join
   or go live), **Two weeks** (orders per day, today in yellow) and **Busiest kitchens**.
   Click a **Needs you** item: it opens the right room.

### D2. Orders

1. Click **Orders**. **See:** every order, newest first, grouped by day.
2. Type an order number from Part A into **Find** and press Enter. **See:** only that order.
3. Click it. **See:** a paper ticket with torn edges: the dishes, food total, delivery fee,
   total, payment, the customer (their email links to Customers), the address, and every step
   with its time and who did it.
4. Try **Stage** = *Rejected*, then a **From** and **To** date. **Clear filters** resets them.
5. Press **/** on the keyboard anywhere. **See:** the cursor jumps to the finder in the top bar.
   Type part of a kitchen name and press Enter.
6. Scroll to the bottom and press **Show older orders** (when there are more).

### D3. Customers: suspend and reactivate

1. Click **Customers**. Search for the email you created in A4.
2. Click the customer. **See:** their orders count, total spent, joined date and last order.
3. Make sure the customer is still signed in on Window 1. Press **Suspend account**, type a
   reason such as *Testing suspension*, then **Suspend and sign out**.
   **See:** "… is suspended and signed out everywhere." and a red "Suspended" label.
4. *Window 1:* click anything that loads data (for example **My account**). **See:** an
   "Account is not active" message: the server refuses every request at once. Reload the page.
   **See:** the customer is signed out (all their sessions were ended). Trying to sign in again
   is refused.
5. *Window 3:* press **Reactivate account**. *Window 1:* sign in again; it works.
6. Click **See their record**. **See:** the Record room showing only this account's history.

### D4. Record (who changed what)

1. Click **Record**. **See:** entries written as sentences on one thread, newest first, grouped
   by day, for example "superadmin suspended a customer account: "Testing suspension"" and
   "mamarose.vendor changed a dish price from 4,500 XAF to 5,000 XAF".
2. Use **What happened** to show only one kind of entry (for example *Suspended an account*),
   **Who did it** (type `mamarose`), and the dates.
3. On an order entry, click **open the order**. **See:** its ticket in Orders.

### D5. Partners

Already covered in Part C: approve, reject and put kitchens live. Check that the **Partners**
count in the top bar goes down after each decision.

### D6. Admin safety checks

1. Try to suspend your own admin account: there is no way to reach it from the screens, and
   the server refuses it anyway (covered by an automated test).
2. Sign out of the admin, sign in as a customer in Window 3, then go to
   **http://localhost:5173/admin/orders**. **See:** you are sent away.

---

## Part E: Protection and speed checks

1. **Too many code requests:** on the customer **Sign in** page, type an email that has no
   account, for example `limit-test@example.com`, and press **Email me a code** 9 times. **See:**
   the first 8 say there is no account with that email; the 9th says "Too many attempts for this
   email. Wait 15 minutes, then try again." A different email still works straight away.
2. **Fast menus:** in Chrome press **F12**, open the **Network** tab, open a restaurant page
   twice. Click the `mama-rose-kitchen` request. **See:** `X-Cache: MISS` the first time and
   `X-Cache: HIT` the second. After any kitchen change (B4) the next one is `MISS` again.
3. **Health:** open http://localhost:4000/api/v1/readiness. **See:** `"status":"ready"`.

## Part F: Phone size

In Chrome press **F12**, click the phone icon, and choose a phone (for example iPhone 12). Repeat:
the homepage, a restaurant and a dish (A2), the basket and checkout (A3 to A5), the kitchen board
and menu (B1, B4), and the admin **Today** room (D1).
**See:** nothing runs off the side of the screen; the admin room tabs scroll sideways.

---

## Automated checks (for developers)

```powershell
cd "C:\Users\George T. Barclay\OneDrive\Desktop\ChopDrop\ChopDrop-Backend"
npm run typecheck; npm run lint; npm test
```

```powershell
cd "C:\Users\George T. Barclay\OneDrive\Desktop\ChopDrop\ChopDrop-Frontend"
npm run typecheck; npm run lint; npm run build
```

The backend suite has 102 tests: sign-in and codes, orders and cancellation, kitchen
operations, the menu editor, dish photos, partner emails, admin oversight, rate limits and the
cache.

## Results sheet

Copy this table into an email or a document and fill it in as you go.

| Part | Pass / Fail | Notes (step number and what happened) |
|---|---|---|
| 0 Start | | |
| A Customer | | |
| B Kitchen | | |
| C New kitchen | | |
| D Admin | | |
| E Protection and speed | | |
| F Phone size | | |

## What each rule protects (for reviewers)

| Rule | Where it is enforced | Test file |
|---|---|---|
| Customers cancel only while the order waits for the kitchen | Order state machine | `customer-order-cancel.test.ts` |
| A kitchen only touches its own orders, dishes and photos (others get "not found") | Restaurant taken from the signed-in vendor | `staff-operations.test.ts`, `vendor-menu.test.ts`, `vendor-dish-photo.test.ts` |
| Steps can't be skipped or done twice | State machine under a row lock | `staff-operations.test.ts` |
| Prices are recalculated by the server, never taken from the browser | Order service | `customer-orders.test.ts` |
| Photos are checked by their contents and re-encoded, removing hidden data | Image processing | `vendor-dish-photo.test.ts` |
| Admin approval needs a verified applicant email and runs once | Row lock and checks in one transaction | `staff-operations.test.ts` |
| A new kitchen can't go public until an admin approves it | Open switch checks the kitchen's status | `staff-operations.test.ts` |
| Suspension signs the person out everywhere and closes a suspended kitchen | Session revocation and status check on every request | `admin-oversight.test.ts` |
| Only admins reach admin pages and data | Role check on every admin route | `admin-oversight.test.ts` |
| Code requests are limited per email | Rate limiter shared in Redis | `scale.test.ts` |
| Customers see kitchen changes at once despite caching | Cache cleared on every change | `scale.test.ts` |
