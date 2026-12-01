# Cophinus: How to Test Everything (Sprints R1–R3)

A step-by-step walk-through of every feature built so far, written so anyone on the team can
follow it on their own computer. Each part says **what to do** and **what you should see**.
If what you see is different, note the step number and send it back.

Time needed: about 45 minutes for the whole guide.

---

## Part 0: Start the app

You need PostgreSQL running (it already is on this computer) and two terminal windows.

**Terminal 1: the API (backend)**

```powershell
cd "C:\Users\George T. Barclay\OneDrive\Desktop\ChopDrop\ChopDrop-Backend"
npm run db:migrate
npm run dev:tsx
```

You should see `Applied migration 0005_vendor_application_review.sql` the first time (or
`Skipping…` lines after that), then the API listening on port **4000**.

**Terminal 2: the website (frontend)**

```powershell
cd "C:\Users\George T. Barclay\OneDrive\Desktop\ChopDrop\ChopDrop-Frontend"
npm run dev
```

Open **http://localhost:5173** in Chrome.

### About sign-in codes

Cophinus has no passwords. Every sign-in emails a 6-digit code. On this development setup,
the code is also shown on the screen in a small yellow box labelled **Dev code**, with a
**Fill it in** button. (That box never appears on the live site.) The code is also printed in
Terminal 1.

### Test accounts already in the database

| Who | Email | Signs in at |
|---|---|---|
| Customer | `amina.customer@chopdrop.test` (also `clarisse.`, `daniel.`…) | `/auth` |
| Vendor, Mama Rose Kitchen (Douala) | `mamarose.vendor@chopdrop.test` | `/staff/login` |
| Vendor, Soya Palace (Douala) | `soya.vendor@chopdrop.test` | `/staff/login` |
| Super admin | `superadmin@chopdrop.test` | `/staff/login` |

**Tip:** use one normal Chrome window for the customer and one **Incognito** window
(Ctrl+Shift+N) for the vendor or admin, so you can watch both sides at once.

---

## Part 1: The opening scene

1. Open **http://localhost:5173** in a fresh Incognito window.
2. **You should see**, over about 2.5 seconds: orange and green strips weave across the screen
   into a basket pattern → the Cophinus basket drops into a green circle → the letters of
   "Cophinus" drop in one by one → "The market in one basket" fades in → the strips slide away
   in alternating directions and the homepage is revealed.
3. Reload the page. **It should not play again.** It plays once per browser session.
4. Close the Incognito window, open a new one, load the site, and **click anywhere** while it
   plays. **It should skip straight to the homepage.** Pressing any key also skips it.
5. *Accessibility check (optional):* in Windows Settings → Accessibility → Visual effects, turn
   **Animation effects** off, then open a new Incognito window. The scene should not play at all.

## Part 2: The cleaner design

Check that the small coloured labels above headings are gone:

1. **Homepage hero:** the dish in the circle no longer has the yellow name/price tag or the
   white restaurant tag next to it.
2. **How it works** (top menu): the four steps have their icons and the drawn line, with no
   little yellow number badges.
3. **Restaurants list:** cards no longer carry an "Open now" pill. A closed kitchen shows
   "Closed right now" along the bottom of its photo, and the photo is greyed.
4. **Dish cards:** the price is plain green text, not in a yellow pill.
5. **Footer:** column titles (Eat / Sell / Cophinus) are cream, not yellow.

### Redesigned pages

6. **About** (top menu): "A basket for the whole market." with the tote photo, a dark
   "Why we are building it." section, then **"From Douala to Maroua."**, a wall of all 13
   cities in large type. Click any city: the restaurants list opens filtered to that city.
7. **Sell on Cophinus:** "Your kitchen, on every phone in the city." On the left, a four-step
   journey (Apply → Confirm your email → We review → Open your kitchen) whose line fills as
   you scroll. On the right, the form. **City** and **Neighbourhood** are now dropdowns, and
   the neighbourhood list changes when you pick a city. After the email code you get an
   "Application received" screen with a check mark.
8. **Your account** (sign in as a customer, then **My account**): "Hello, Amina." and a tab bar
   (**Overview · Orders · Profile · Addresses**) where the dark highlight slides between tabs.
   - *Overview:* recent orders with plain statuses ("Waiting for the kitchen", "Enjoy your
     meal"), a dark "Delivering to" card, and your details.
   - *Orders:* split into **On the go** and **Earlier**. Click any row to open the tracker.
   - *Profile:* **Save details** stays disabled until you change something.
   - *Addresses:* your default address is the dark card. **Remove** asks "Yes, remove it"
     before deleting. **Add an address** opens the form with city and neighbourhood dropdowns.
9. **404:** go to any made-up address, e.g. `http://localhost:5173/nothing-here`. You see
   "This basket is empty." with a bouncing basket.

## Part 3: Customer journey

1. Click **Restaurants** → open **Mama Rose Kitchen**.
   **See:** a large photo header that zooms slightly as you scroll; the kitchen name animates in
   word by word; sticky menu tabs that highlight the section you are reading.
2. Click a dish's **+** button. **See:** the dish photo flies into the basket in the header and
   the basket wobbles. A green bar "View basket" rises from the bottom.
3. Open a dish (click its name). On the dish page, press **+** twice.
   **See:** the number and the price on the orange button roll to the new values.
   Click **Add for …**. The photo flies to the basket.
4. Click the basket icon → **View basket**.
   **See:** your dishes, quantity buttons, a bin icon to remove a dish, and a summary card.
   The delivery fee shows as an *estimate*; pickup is free.
5. Click **Sign in to check out**.
6. On the sign-in page, choose **Create account**, fill in a name, a made-up email
   (e.g. `yourname+test1@example.com`) and a phone like `+237650000001`, then **Create account**.
   **See:** "Check your email", a countdown "Code expires in…", "Resend in…", and the Dev code box.
7. Click **Fill it in**, then **Verify and continue**. You land on **Checkout**.
8. Choose **I'll pick it up** (the delivery fee disappears) and **Place order**.
   **See:** the order page with the headline "Waiting for the kitchen", a progress line with
   five steps, and a map panel clearly marked **"Simulated view, not live GPS"**.

**Keep this tab open.** You will watch it change in Part 5.

## Part 4: Customer cancels an order

1. Place a **second** pickup order (repeat steps 2, 4 and 8 of Part 3).
2. On its order page, click **Cancel order** → **Yes, cancel**.
3. **See:** headline changes to "Order cancelled", total is struck through and labelled
   "Total (not charged)", the message "You cancelled this order. Nothing to pay.", and no
   "cash on pickup" instructions.
4. Refresh the page. It stays cancelled. The **Cancel order** button no longer appears.

*Rule being tested:* a customer can only cancel while the order is still waiting for the
kitchen. Once the kitchen accepts (Part 5), the button disappears and the server refuses.

## Part 5: Vendor runs the kitchen

Open an **Incognito** window.

1. Go to **http://localhost:5173/staff/login** (or click **Restaurant sign in** in the footer).
   **See:** a dark "Back of house." page.
2. Enter `mamarose.vendor@chopdrop.test` → **Email me a code** → **Fill it in** → **Sign in**.
   **See:** the **Orders** board for Mama Rose Kitchen with four columns:
   **New · Cooking · Ready · Handed over**, each with a count.
   *(The test database already contains older demo orders; your new one is at the bottom of
   **New**, "placed 2 min ago".)*
3. Find the order you placed in Part 3 (match the order number). The ticket shows the dishes,
   the customer's first name and phone (tap-to-call), any note, and the cash total.
4. Click **Accept**. **See:** the ticket glides into **Cooking**.
   *Switch to the customer tab:* the order page updates by itself within about 20 seconds; the progress
   line now shows **Kitchen confirmed** without you reloading.
5. Back in the vendor window, click **Start cooking** → **Food is ready** (it moves to **Ready**)
   → **Collected, cash received** (moves to **Handed over**) → **Close order**.
   It drops into **Finished in the last 24 hours** at the bottom.
6. Customer tab: all steps are complete (it updates by itself).

### Vendor rejects an order

7. As the customer, place another order at Mama Rose Kitchen.
8. As the vendor, wait up to 15 seconds without touching anything.
   **See:** a toast "New order CD-…" and the new ticket has an orange outline.
9. Click **Reject**. Type a reason (at least 3 characters), e.g. *Out of plantain tonight*
   → **Reject order**.
10. Customer tab: refresh. **See:** "The restaurant couldn't take this order. Nothing to pay."
    with the vendor's reason underneath.

### Vendor menu and open/closed switch

11. Click **Menu** in the dark bar. **See:** today's dishes grouped by category, each with a switch.
12. Switch one dish **off**. It greys out and is struck through.
    In the customer window, open Mama Rose Kitchen: that dish can no longer be added.
    Switch it back **on**.
13. In the dark bar, click the **Open** switch to close the kitchen. Toast: "You're closed…".
    Customer window: the restaurant shows "This kitchen is closed…". Switch it back to **Open**.

**Security checks (optional):**

- Sign in as `soya.vendor@chopdrop.test` instead. Mama Rose's orders do not appear on Soya
  Palace's board; each kitchen only sees its own orders.
- While signed in as a vendor, go to **http://localhost:5173/admin/vendors**. You are sent
  away, because vendors can't open the admin pages.

## Part 6: New restaurant applies, admin approves

**As the applicant** (customer window, signed out, or a new Incognito window):

1. Click **Sell on Cophinus**. Fill in the form with a made-up business, e.g. *Mboa Grill House*,
   your own test email, a phone like `+237677123456`, city and area.
2. Submit, then enter the email code (Dev code box) to **verify the email**.

**As the admin** (Incognito window):

3. Sign out of the vendor account (door icon, top right), then sign in at `/staff/login` with
   `superadmin@chopdrop.test`. You land on **New partners**.
4. Under **Waiting** you see your application with the business name, contact, email, phone,
   area and note.
   *(If an application's email was never verified, it says so and **Approve** is disabled.)*
5. Click **Approve**. Toast: "… approved. They can sign in now."
   **See:** the business appears under **Restaurants waiting to go live** with "0 dishes".
   The **Approved** tab now lists it.
6. Sign out. Sign in at `/staff/login` with **the applicant's email**.
   **See:** the new kitchen's empty board and the message "Cophinus is reviewing your
   restaurant…". Try the **Closed** switch: it refuses with "Your restaurant is still being
   reviewed…".
7. Sign back in as the super admin and click **Approve restaurant** for it.
8. Sign in as the new vendor again: the switch now opens the kitchen.

**Reject path:** submit a second application, then as admin click **Reject**, type a reason,
and **Reject application**. It moves to the **Rejected** tab with the reason shown.

> **Known gap:** there is no screen yet for a vendor to add dishes. A newly approved kitchen
> has an empty menu, so it can be opened but has nothing to sell. Menu editing is the next
> piece of work.

## Part 7: Phone size

In Chrome press **F12** → click the phone/tablet icon → choose a phone (e.g. iPhone 12).
Repeat Part 1, the dish page and the basket from Part 3, and the vendor board from Part 5.
Everything should fit without sideways scrolling; vendor columns stack one under another.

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

The backend suite has 68 tests, including 14 for staff sign-in, vendor operations and
admin review, and 5 for customer cancellation.

## What each rule protects (for reviewers)

| Rule | Where it is enforced | Test |
|---|---|---|
| Customers cancel only while `PLACED` | `order-transition.service.ts` + state machine | `customer-order-cancel.test.ts` |
| A kitchen only touches its own orders and dishes (others get 404) | Scope taken from the signed-in vendor | `staff-operations.test.ts` |
| Steps can't be skipped or done twice (409) | State machine under a row lock | `staff-operations.test.ts` |
| Rejecting needs a reason | Request validation + service | `staff-operations.test.ts` |
| Cash is marked collected on hand-over, not collected on cancel/reject | Same transaction as the status change | both test files |
| Staff sign-in never reveals whether an email is a staff account | Identical responses, generic errors | `staff-operations.test.ts` |
| Admin approval needs a verified applicant email and runs once | Row lock + checks in one transaction | `staff-operations.test.ts` |
| A new restaurant can't go public until an admin approves it | Vendor open switch checks platform status | `staff-operations.test.ts` |
