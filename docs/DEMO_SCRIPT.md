# ShopWave — Demo Video Script

> Project 7 · E-commerce with Online Payment
> Target length: **2:30 – 3:00** · Recording: 1440 × 980 browser window at 100% zoom (or 1920 × 1080 full-screen browser), 1080p, voice-over + screen capture.

---

## 1. Pre-flight checklist

Complete this 10 minutes before recording.

### Environment

- [ ] Local DB running: `npm run db:local` (terminal 1). If using Supabase, ensure `.env` points at the live project instead.
- [ ] Dev server running: `npm run dev` (terminal 2) → confirm `http://localhost:3000` loads.
- [ ] **Reset demo data** so counts and numbers are clean: `npm run db:seed` (terminal 3). Re-run `npm run smoke` only if you want a fresh proof run, then **re-seed** so the two smoke orders do not appear in the recording.
- [ ] Confirm `.env` has `JWT_SECRET` set and sandbox payment envs are blank/default (`PAYMENT_PROVIDER="sandbox"`).

### Browser

- [ ] Use a clean Chrome/Edge window at **1440 px wide or wider**, 100% zoom, bookmarks bar hidden, only one tab open.
- [ ] Close DevTools, notifications, Slack/WhatsApp popups and any other tabs.
- [ ] Sign out of any existing session and clear the cart: open DevTools console once and run `localStorage.removeItem("shopwave_cart_v1")`, or use an Incognito/clean profile window. (Close DevTools before recording.)
- [ ] Prepare a notes file (second monitor or phone) with the test inputs and accounts below so you are not typing from memory.

### Test inputs cheat sheet

| Item | Value |
| --- | --- |
| Customer login | `customer@shopwave.pk` / `Customer@123` |
| Admin login | `admin@shopwave.pk` / `Admin@123` |
| Successful card | `4242 4242 4242 4242` · `12/29` · `123` |
| Declined card | `4000 0000 0000 0002` · `12/29` · `123` |
| JazzCash mobile | `03001234567` |
| Demo search term | `watch` (or `speaker`, `shoes`) |
| Demo catalogue category | `Electronics` (or any visible category chip) |

### Recording tool

- [ ] OBS Studio (display capture + mic), Loom, or Windows Xbox Game Bar (Win + G) — test a 10-second clip with audio before the full take.
- [ ] Mic check: record 5 seconds, play back, confirm no clipping or fan noise.
- [ ] Hide the desktop/taskbar icons or use a maximized browser window with F11-like full-screen feel (keep the URL bar visible so routes are readable in the video).

### Dry run

- [ ] Walk the script once without recording. Confirm each click target is where you expect it (button labels can shift slightly with test data).
- [ ] Have a fallback: `docs/DEMO_SCRIPT.md` §5 (backup plan), plus screenshots in `docs/screenshots/` if a live action misbehaves.

---

## 2. Timed script

Total: ≈ **2 min 45 s**. Times are cumulative targets; brackets `[ ]` describe on-screen actions.

| Time | Section | On screen | Spoken narration |
| --- | --- | --- | --- |
| 0:00 – 0:12 | **Opening** | Home page `/` (hero, categories, featured products, latest arrivals) — slow scroll | "Hi, I'm Abdullah Zafar. This is ShopWave, my Project 7 e-commerce application with online payments, built with Next.js 16, Node.js, Supabase PostgreSQL and Prisma. It has a storefront for customers and an admin control room for the business." |
| 0:12 – 0:28 | **Storefront & catalogue** | Navigate to `/products`; open **Filters**; search `watch`; pick a category; change sort; clear search to show the full grid and pagination | "Customers land on a storefront with a product catalogue, categories and featured items. Here on the catalogue I can search by name or SKU, filter by category, price range and rating, and sort by price or top rated. The catalogue is public, so visitors can browse before creating an account." |
| 0:28 – 0:42 | **Product detail** | Open a product (`/products/[slug]`); hover gallery; scroll briefly to show description, reviews and related products; click **Add to cart** | "Each product page has a gallery, pricing, live stock status, customer reviews, related items and delivery information. Let me add this product to the cart — the header badge updates instantly." |
| 0:42 – 0:52 | **Wishlist & cart** | Click a heart to add to wishlist (badge ticks); open `/wishlist` briefly; go to `/cart`; show quantity stepper and order summary | "I can also save products to my server-side wishlist, and manage my bag from the cart page — quantity steppers, item removal, and an order summary with a flat two hundred and fifty rupee delivery fee that becomes free over ten thousand rupees." |
| 0:52 – 1:12 | **Checkout — declined card** | Go to `/checkout`; show shipping form, payment tabs (**Stripe**, **JazzCash**, **Cash on delivery**); select Stripe; enter shipping details; enter declined card `4000 0000 0000 0002`, `12/29`, `123`; click **Place order**; show declined toast/error | "Checkout verifies the customer, collects a shipping address and offers three payment options: card through Stripe, JazzCash wallet, or cash on delivery. The app ships with a deterministic sandbox gateway so the flow works without live credentials. First, let me try the declined test card… and as expected, the issuer declines it, no order is created, and my cart is untouched." |
| 1:12 – 1:28 | **Checkout — successful payment** | Replace card with `4242 4242 4242 4242`; click **Place order**; redirect to `/orders/[id]`; show status **PAID** and toast | "Now the successful test card. The server reloads the products, recalculates every total and the delivery fee, checks stock, captures payment, and creates the order, payment record, line items and the first status-history entries inside a single database transaction. I'm taken straight to my order tracking page showing the paid status." |
| 1:28 – 1:44 | **Order tracking & history** | Scroll `/orders/[id]` (timeline, items, shipping address, payment summary); navigate to `/orders`; click the seeded pending/paid order to show cancellation (optional) — or point to an existing COD order in the list | "Every order gets an order number, a payment receipt with the gateway transaction ID and last four digits, and a status timeline. From the orders page I can open any purchase, and where it's still pending or processing, cancel it — which releases the stock and issues a sandbox refund if I'd already paid." |
| 1:44 – 2:02 | **Admin dashboard** | Sign out; sign in as `admin@shopwave.pk / Admin@123`; land on `/admin`; scroll to show KPI cards, revenue trend area chart, orders-by-status donut, best sellers bars, revenue-by-category donut, recent orders | "Admins get a separate console. The dashboard summarises revenue, orders, customers and products, with charts for revenue trends, orders by status, best sellers and revenue by category — all computed from the live database." |
| 2:02 – 2:20 | **Admin — products & orders** | Go to `/admin/products`; search or show table; open the **Archive** action (or note the Agenda: create/edit/archive/restore) — quick; then `/admin/orders`; click **View** on an order; show the order detail dialog; open the **Update status** select to show only allowed next statuses (e.g., Processing → Shipped) | "Under Products, the admin can create, edit, archive or restore items; archiving hides a product from the store but keeps past orders intact. Under Orders I can open any order, see its items, shipping address, payment summary and timeline, and advance its status. Only valid transitions are offered — for example Processing can move to Shipped, Cancelled or Refunded — and moving to Shipped stamps the shipping time and adds an audit-trail entry." |
| 2:20 – 2:34 | **Admin — customers & reviews** | `/admin/customers`: point at edit/suspend; `/admin/reviews`: show the moderation tabs, click **Approve** on a pending review (if present); mention the product page rating updates | "Customers can be edited or suspended, which immediately blocks their sign-in. Reviews are verified purchases — a customer can only review an item from a delivered order — and they stay pending until an admin approves or rejects them. Approval publishes the review on the product page and recalculates the product's average rating." |
| 2:34 – 2:50 | **Close** | Return to `/admin` dashboard (or home page) and show ending card / repo URL | "Under the hood, ShopWave uses JWT sessions in httpOnly cookies, role-based route protection in Next.js Proxy, server-side validation with Zod, and transactional Prisma writes for orders, stock and payments. The repository includes the full ERD, API reference, testing guide, documentation PDF and sixteen screenshots. Thank you for watching." |

---

## 3. Full narration script (clean copy)

> Read at a relaxed pace. The bracketed stage directions match §2; do not read them aloud.

Hi, I'm Abdullah Zafar. This is ShopWave, my Project 7 e-commerce application with online payments, built with Next.js 16, Node.js, Supabase PostgreSQL and Prisma. It has a storefront for customers and an admin control room for the business.

Customers land on a storefront with a product catalogue, categories and featured items. Here on the catalogue I can search by name or SKU, filter by category, price range and rating, and sort by price or top rated. The catalogue is public, so visitors can browse before creating an account.

Each product page has a gallery, pricing, live stock status, customer reviews, related items and delivery information. Let me add this product to the cart — the header badge updates instantly.

I can also save products to my server-side wishlist, and manage my bag from the cart page — quantity steppers, item removal, and an order summary with a flat two hundred and fifty rupee delivery fee that becomes free over ten thousand rupees.

Checkout verifies the customer, collects a shipping address and offers three payment options: card through Stripe, JazzCash wallet, or cash on delivery. The app ships with a deterministic sandbox gateway so the flow works without live credentials. First, let me try the declined test card… and as expected, the issuer declines it, no order is created, and my cart is untouched.

Now the successful test card. The server reloads the products, recalculates every total and the delivery fee, checks stock, captures payment, and creates the order, payment record, line items and the first status-history entries inside a single database transaction. I'm taken straight to my order tracking page showing the paid status.

Every order gets an order number, a payment receipt with the gateway transaction ID and last four digits, and a status timeline. From the orders page I can open any purchase, and where it's still pending or processing, cancel it — which releases the stock and issues a sandbox refund if I'd already paid.

Admins get a separate console. The dashboard summarises revenue, orders, customers and products, with charts for revenue trends, orders by status, best sellers and revenue by category — all computed from the live database.

Under Products, the admin can create, edit, archive or restore items; archiving hides a product from the store but keeps past orders intact. Under Orders I can open any order, see its items, shipping address, payment summary and timeline, and advance its status. Only valid transitions are offered — for example Processing can move to Shipped, Cancelled or Refunded — and moving to Shipped stamps the shipping time and adds an audit-trail entry.

Customers can be edited or suspended, which immediately blocks their sign-in. Reviews are verified purchases — a customer can only review an item from a delivered order — and they stay pending until an admin approves or rejects them. Approval publishes the review on the product page and recalculates the product's average rating.

Under the hood, ShopWave uses JWT sessions in httpOnly cookies, role-based route protection in Next.js Proxy, server-side validation with Zod, and transactional Prisma writes for orders, stock and payments. The repository includes the full ERD, API reference, testing guide, documentation PDF and sixteen screenshots. Thank you for watching.

---

## 4. Editing notes

- **Keep it moving:** trim dead air while pages load; 2–3 seconds of loading time can be cut with a clean jump cut. Do not speed up spoken audio.
- **Mouse visibility:** move the cursor smoothly to each click target, pause briefly, then click. If your recorder supports click highlighting, enable a subtle highlight — otherwise zooming is optional; the 1440 px layout is readable at 1080p.
- **Zoom to callouts (optional):** for the payment tabs, the order timeline, the status select and the chart tooltips, a 1.3×–1.5× crop-in for 2–3 seconds makes them much easier to read on a phone.
- **Captions:** add lower-third labels for each section — *Storefront & catalogue*, *Payment success & decline*, *Order tracking*, *Admin dashboard*, *Fulfilment & moderation*. Keep the repo link and your name on the title and end cards.
- **End card (3–4 s):** "ShopWave — Project 7 · E-commerce with Online Payment · github.com/AbdullahZafar9/shopwave-ecommerce · Abdullah Zafar".
- **Audio:** normalize loudness to about −16 LUFS; keep the mic track separate from the screen capture in OBS so you can retake narration without re-recording the screen.
- **Retakes:** if a click misses, pause 2 seconds, reset state and continue; the mistake is easy to cut in editing. If a payment unexpectedly succeeds with the decline card, stop and check that the number is exactly `4000 0000 0000 0002`.
- **Do not show secrets:** never open `.env`, terminal output with tokens, or DevTools while showing cookies/local storage.
- **Export:** MP4 (H.264), 1920 × 1080, 30 fps, AAC audio. Check file size is acceptable for the submission portal (a 3-minute 1080p screen recording is usually 30–120 MB; compress to under the portal limit if needed).
- **Verify the export:** watch the final file start to finish once — audio synced, no cut-off sentences, no browser popups, no personal notifications.

---

## 5. Backup plan

| Risk during recording | Mitigation |
| --- | --- |
| Local DB / dev server not running | Start `npm run db:local` and `npm run dev`; if the DB cluster was reset, run `npx prisma db push --skip-generate && npm run db:seed` and wait for `/` to load before recording. |
| Customer already has a cart or orders from earlier tests | Clear `localStorage` (`shopwave_cart_v1`) or use a clean browser profile; `npm run db:seed` resets orders/reviews/wishlists. |
| No unapproved review left for the moderation step | Either skip the Approve click and just describe the moderation tabs (narration still works), or seed-reset and approve the first pending review. |
| The order you open is not in a status with a valid forward transition | Use an order in `PAID` or `PROCESSING` for the status demo (e.g., `SW-2026-0007` Processing or `SW-2026-0008` Paid in the seeded set); do not try to move a `DELIVERED` order except to `REFUNDED`. |
| Payment tab does not show card fields | Ensure **Stripe** tab is selected; card fields appear only for Stripe (JazzCash shows a mobile field, COD shows a note). |
| Admin session appears already signed in / login redirects | Sign out first from the account menu, or open `/api/auth/logout`, then sign in with the admin account. |
| A page loads slowly on camera | Wait for the spinner to finish before speaking; or cut the waiting in editing. Pre-warm pages by visiting them once before recording (then re-seed if needed — visiting does not change data). |
| Mic or notification interruption | Pause 3 seconds, repeat the sentence, cut in editing. Turn on Focus Assist / Do Not Disturb before starting. |
| Live demo fails despite rehearsal | Fall back to narrating over the captured screenshots in `docs/screenshots/` in a simple slide sequence with the same script timings. |

---

## 6. Submission package

| Deliverable | Where it lives | Notes |
| --- | --- | --- |
| GitHub repository link | `https://github.com/AbdullahZafar9/shopwave-ecommerce` (push the `07-ecommerce` project) | Public repo with README, `.env.example`, seed, docs |
| ERD | `docs/assets/erd-summary.png` (and full `docs/assets/erd.png`; described in `docs/ERD.md`) | Submitting with the 6–8 screenshots |
| Screenshots (6–8 core) | `docs/screenshots/` — see `docs/SCREENSHOTS.md` §3 for the chosen eight | 1440 px viewport; extra 16 available |
| Documentation PDF | `docs/ShopWave-Project-Documentation.pdf` (built from `docs/PROJECT_DOCUMENTATION.md` via `npm run docs:build`) | Also includes architecture, ERD, state machine and embedded screenshots |
| Demo video (2–3 min) | Record using this script; export MP4 1080p | Upload link (Google Drive/YouTube unlisted/Loom) or file as the portal requires |
| Submission | Add all links/files to the assignment and click **Turn In** | **Deadline: 12 January 2027** — submit before the deadline; Project 6 video is due earlier (23 December 2026) |

### Final checks before pressing record

- [ ] Database seeded, cart empty, signed out.
- [ ] Test inputs visible on your second screen.
- [ ] Recording resolution 1080p, mic level tested.
- [ ] Script timings rehearsed at least once end-to-end.
