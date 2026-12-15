# ShopWave — Testing Guide

> Project 7 · E-commerce with Online Payment
> Static analysis, an automated HTTP smoke suite, and a manual test matrix covering the storefront, payment flows, order tracking and admin console.

---

## 1. Test environment

| Item | Value |
| --- | --- |
| Application | ShopWave (`07-ecommerce`) |
| Framework | Next.js 16.5.0 (App Router), React 19.3.1, TypeScript 5 |
| Runtime | Node.js 22.23.2, npm 10.9.8 |
| Database | PostgreSQL 19 (local cluster via `embedded-postgres` on `localhost:5433`, `schema=ecommerce`); production target Supabase Postgres with pooled + direct URLs |
| ORM | Prisma 6.19.0 |
| Browser for UI checks | Google Chrome (headless via `puppeteer-core` for screenshot capture) |
| Base URL | `http://localhost:3000` |
| Test data | `npm run db:seed` — 19 products, 5 categories, 6 users, 12 orders, 10 reviews, 3 wishlists, saved addresses |

### Starting the test stack

```bash
# Terminal 1 — local PostgreSQL cluster (skip if using Supabase)
npm run db:local

# Terminal 2 — development server
npm run dev

# Terminal 3 — automated smoke suite
npm run smoke
```

If the database is empty: `npx prisma db push --skip-generate` then `npm run db:seed`.

---

## 2. Test accounts

| Role | Name | Email | Password | Notes |
| --- | --- | --- | --- | --- |
| Admin | Abdullah Zafar | `admin@shopwave.pk` | `Admin@123` | Full access to `/admin` and `/api/admin/*` |
| Customer | Ayesha Khan | `customer@shopwave.pk` | `Customer@123` | Primary demo buyer (Karachi); delivered orders available for reviews |
| Customer | Bilal Ahmed | `bilal@example.com` | `Customer@123` | Buyer with orders and wishlist items (Lahore) |
| Customer | Sana Malik | `sana@example.com` | `Customer@123` | Buyer with orders (Islamabad) |
| Customer | Hamza Sheikh | `hamza@example.com` | `Customer@123` | Buyer (Faisalabad) |
| Customer | Zainab Ali | `zainab@example.com` | `Customer@123` | Buyer (Multan) |

> The public `/register` form creates new `CUSTOMER` accounts with a bcrypt-hashed password and signs them in immediately.

### Sandbox payment data

| Scenario | Provider | Test input | Expected result |
| --- | --- | --- | --- |
| Successful card | `STRIPE` | `4242 4242 4242 4242`, `12/29`, `123` (any future `MM/YY` or `MM/YYYY`) | `201`, order `PAID`, payment `PAID` |
| Declined card | `STRIPE` | `4000 0000 0000 0002`, `12/29`, `123` | `402`, no order created, stock unchanged |
| Invalid card data | `STRIPE` | failing Luhn / past expiry / CVC not 3–4 digits | `402` with specific reason |
| Missing card | `STRIPE` | `provider: "STRIPE"` without `card` | `422` validation error |
| Wallet success | `JAZZCASH` | valid mobile `03XXXXXXXXX` (e.g. `03001234567`) | `201`, order `PAID`, `jz_sandbox_…` transaction id |
| Invalid wallet | `JAZZCASH` | mobile not matching `03XXXXXXXXX` | `402` with "Enter a valid JazzCash mobile number (03XXXXXXXXX)." |
| Cash on delivery | `COD` | no card / mobile | `201`, order `PROCESSING`, payment `PENDING`; payment marked `PAID` when the admin marks it `DELIVERED` |

Shipping rule: `subtotal ≥ Rs 10,000` → free delivery; otherwise `Rs 250`. Orders are numbered `SW-<year>-<0000>`.

---

## 3. Authentication & session tests

| # | Test | Steps | Expected |
| --- | --- | --- | --- |
| A1 | Register a new customer | Submit `/register` with valid name, email, password ≥ 8 chars | Redirect to home/storefront; signed-in header; user created as `CUSTOMER`; `POST /api/auth/register` returns `201` |
| A2 | Register duplicate email | Register again with an existing email | Inline error/toast; API `409` "already exists" |
| A3 | Register validation | Short password, invalid email, empty name | Field errors; API `422` with Zod details |
| A4 | Login — customer | `customer@shopwave.pk` / `Customer@123` | `200`, `shopwave_session` cookie, redirect to storefront or `?next=` path |
| A5 | Login — admin | `admin@shopwave.pk` / `Admin@123` | `200`, admin lands on `/admin` dashboard; "Admin console" link visible in account menu |
| A6 | Login — wrong password | Wrong password for a known email | `401` "Invalid email or password."; no cookie |
| A7 | Login — deactivated account | Admin suspends a customer, then that customer tries to sign in | `401` with the same generic message |
| A8 | Session probe | `GET /api/auth/me` with cookie | `200` with `{ id, name, email, role }`; without cookie `401` |
| A9 | Logout | Click sign out (or `POST /api/auth/logout`) | Cookie cleared, redirected home, header shows "Sign in" |
| A10 | Route guard — guest | Visit `/checkout`, `/orders`, `/wishlist`, `/admin` while signed out | Redirected to `/login?next=…` |
| A11 | Route guard — customer on admin | Signed in as customer, open `/admin` or `/admin/products` | Redirected away from admin (not rendered) |
| A12 | Customer on admin API | `POST /api/admin/products` with customer cookie | `403` |
| A13 | Redirect signed-in users from auth pages | Visit `/login` or `/register` while signed in | Redirected to storefront/admin |

---

## 4. Storefront tests

| # | Test | Steps | Expected |
| --- | --- | --- | --- |
| S1 | Home page | Open `/` | Hero headline "Everyday essentials, thoughtfully chosen.", category cards, trust strip, featured products, latest arrivals, footer |
| S2 | Catalogue listing | Open `/products` | Product grid with active products, prices in PKR, ratings, category labels, pagination (12 per page) |
| S3 | Search | Type a product name/SKU in the catalogue search | Matching products listed; non-matching query shows an empty state |
| S4 | Category filter | Choose "Electronics" (or another category) | Only that category's active products, URL query reflected |
| S5 | Price / rating filters and sorting | Apply sort options: newest, price low→high, price high→low, top rated, name A–Z | Order changes accordingly |
| S6 | Pagination | Move to page 2 | Next page of results; controls update |
| S7 | Product detail | Open `/products/[slug]` | Gallery (multiple images), name, price/compare-at price, stock state, description, rating summary, reviews, related products, Add to cart, wishlist button |
| S8 | Add to cart | Click "Add to cart" on a card/detail page | Success toast, header cart badge increments, item persisted in `localStorage` (`shopwave_cart_v1`) |
| S9 | Cart page | Open `/cart` | Line items with images, unit price, quantity steppers, remove buttons, subtotal, shipping line (free over Rs 10,000 else Rs 250), total |
| S10 | Quantity / stock limit | Increase quantity beyond available stock | Stepper capped at stock / toast, totals update |
| S11 | Persistence | Reload the page after adding items | Cart survives; badge and cart page match |
| S12 | Archived / missing product | Open a product URL that does not exist or is archived | `notFound()` page; archived product absent from catalogue |

---

## 5. Wishlist tests (signed in)

| # | Test | Steps | Expected |
| --- | --- | --- | --- |
| W1 | Add to wishlist from card | Click the heart on a product card | `POST /api/wishlist` `201`, heart filled, header wishlist badge increments, toast shown |
| W2 | Add from product detail | Click "Save to wishlist" / heart on `/products/[slug]` | Same as W1 |
| W3 | Idempotent add | Add the same product twice | API returns success (`200`/`201`) without creating a duplicate; no duplicate on `/wishlist` |
| W4 | Wishlist page | Open `/wishlist` | Saved products listed with price, rating, remove control, link to product and add-to-cart |
| W5 | Remove | Click remove on the wishlist page | `DELETE /api/wishlist?productId=…` `200`, item disappears, badge decrements |
| W6 | Guest wishlist | Guest clicks the heart | Prompted to sign in; redirected/asked to log in |
| W7 | Persistence | Reload and log in again | Wishlist items persist server-side per user |

---

## 6. Checkout & payment tests

| # | Test | Steps | Expected |
| --- | --- | --- | --- |
| C1 | Checkout page load | Open `/checkout` as customer with items in cart | Order summary, shipping form, provider tabs (`Stripe`, `JazzCash`, `Cash on delivery`), test-card hint |
| C2 | Empty cart | Open `/checkout` with an empty cart | Friendly empty state with link to catalogue; cannot submit |
| C3 | Validation errors | Submit with blank name / bad phone / short address / missing city | Inline field errors; API would return `422` |
| C4 | COD order | Select "Cash on delivery", fill shipping, place order | `201`, redirect to `/orders/[id]`; order `PROCESSING`, payment `PENDING`, success toast |
| C5 | Stripe success | Select "Stripe", enter `4242 4242 4242 4242`, `12/29`, `123` | `201`, order `PAID`, payment `PAID` with `pi_sandbox_…` transaction id and `cardLast4: 4242`; stock decremented; cart cleared |
| C6 | Stripe decline | Enter `4000 0000 0000 0002`, valid expiry/CVC | Error toast/message "Your card was declined by the issuer. Try the 4242 test card."; **no order created**; stock unchanged; cart intact |
| C7 | Stripe validation | Non-Luhn number, past expiry, or CVC "12" | `402` with the specific gateway message; no order created |
| C8 | Missing card details | Switch to Stripe and submit without card fields | Client blocks / API `422` "Card details are required for card payments." |
| C9 | JazzCash success | Select "JazzCash", enter `03001234567` | `201`, order `PAID`, payment `PAID`, `jz_sandbox_…` transaction id |
| C10 | JazzCash invalid number | Enter `12345` / non-`03` number | `402` "Enter a valid JazzCash mobile number (03XXXXXXXXX)." |
| C11 | Free shipping threshold | Cart subtotal ≥ Rs 10,000 | Summary shows shipping Rs 0 / "Free"; below threshold shows Rs 250 |
| C12 | Server-side price authority | (Automated) Send manipulated totals in the body | Server ignores them and uses database prices; totals in the created order match server math |
| C13 | Stock race / oversell guard | (Automated/DB) Request quantity above current stock | `409` "Only N units of … left in stock."; no stock decrement, no partial order |
| C14 | Save address | Tick "Save this address" and place an order | A new `addresses` row is created (deduplicated by line1 + city) |
| C15 | Clear cart after order | After a successful order | Cart badge resets to 0 and the cart page is empty |

---

## 7. Order history & tracking tests

| # | Test | Steps | Expected |
| --- | --- | --- | --- |
| O1 | Orders list | Open `/orders` | Orders newest first, with order number, date, status badge, item count, total, link to tracking |
| O2 | Order tracking detail | Open `/orders/[id]` | Order number, status badge, items with image/quantity/line total, shipping address, payment summary (provider, status, transaction id, last 4), timeline of status history (newest/top or chronological consistently) |
| O3 | Ownership isolation | Signed in as customer A, open customer B's `/orders/[id]` | Not rendered / redirected (admin API `GET /api/orders/[id]` returns `403` for other users) |
| O4 | Cancel unpaid/COD order | On a `PROCESSING` COD order click "Cancel order" | Confirm dialog; `POST /api/orders/[id]/cancel` `200`; status `CANCELLED`; payment `FAILED`; stock incremented; timeline entry added |
| O5 | Cancel paid order | On a `PAID`/`PROCESSING` card order click "Cancel order" | Status becomes `REFUNDED`, payment `REFUNDED`, stock restored, timeline entry added |
| O6 | Cancel disallowed | Try to cancel a `SHIPPED`/`DELIVERED`/`CANCELLED` order | Button hidden; API returns `409` "This order can no longer be cancelled." |
| O7 | Cancel visibility | Open a delivered or cancelled order | Cancel action not shown |
| O8 | Pending payment settlement | Signed in as owner of a `PENDING_PAYMENT` online order (`SW-2026-0009`), complete payment | `POST /api/orders/[id]/pay` `200` → `PAID`; or `402` with failure reason and payment marked `FAILED` while order stays `PENDING_PAYMENT` |
| O9 | Timeline after admin updates | Admin changes status, customer refreshes tracking | New status, timestamp, admin name/note visible in timeline |
| O10 | Payment summaries per provider | Compare Stripe, JazzCash, COD orders | Provider label, status and (where captured) transaction id shown correctly; COD stays `PENDING` until delivered |

---

## 8. Reviews tests

| # | Test | Steps | Expected |
| --- | --- | --- | --- |
| R1 | Review eligibility | On a `DELIVERED` order containing an unreviewed item, open the product/order | "Write a review" form available (rating stars, title, comment) |
| R2 | Not delivered | Order is `PAID`/`PROCESSING`/`SHIPPED` | API `409` "Reviews open once your order is delivered."; no form / disabled |
| R3 | Review validation | Submit without rating/title or with comment < 10 chars | Field errors; API `422` |
| R4 | Submit review | Submit a 1–5 rating, title, comment | `201`, `{ id, status: "PENDING" }`; toast; item shows as reviewed |
| R5 | Duplicate review | Try to review the same product again | `409` "You have already reviewed this product." |
| R6 | Other customer's order | (Automated) Review an `orderItem` belonging to another user | `403` "You can only review products you bought." |
| R7 | Pending moderation hidden | View the product page before approval | Review not listed publicly; rating unchanged |
| R8 | Approval publishes | Admin approves the review | Review appears on the product page; `ratingAvg`/`ratingCount` recomputed from approved reviews only |
| R9 | Rejection | Admin rejects the review | Review stays hidden; rating recomputed |

---

## 9. Admin console tests

### 9.1 Access and navigation

| # | Test | Expected |
| --- | --- | --- |
| AD1 | Admin shell | Sidebar with Dashboard, Products, Orders, Customers, Reviews; pending-order and pending-review badges; account dropdown with "View storefront" and "Sign out"; mobile drawer via hamburger |
| AD2 | Customer blocked | Customer visiting any `/admin/*` URL is redirected; `/api/admin/*` returns `403` |
| AD3 | Guest blocked | Guest visiting `/admin/*` is redirected to `/api/auth/login` |

### 9.2 Dashboard

| # | Test | Expected |
| --- | --- | --- |
| AD4 | KPI cards | Revenue, orders, customers, products (or equivalent summary) match seeded data |
| AD5 | Revenue trend chart | 6-month area chart renders with month labels and tooltip |
| AD6 | Orders by status chart | Donut/pie segments reflect `ORDER_STATUSES` counts |
| AD7 | Best sellers chart | Horizontal bars for top products by units/revenue |
| AD8 | Revenue by category chart | Donut/pie segments by category revenue |
| AD9 | Empty data safety | With no orders/reviews (fresh DB), charts and lists render zero/empty states without crashing |

### 9.3 Products

| # | Test | Expected |
| --- | --- | --- |
| AP1 | Product table | Lists name/SKU, category, price, stock, rating, status (Active/Featured/Draft/Archived) with search |
| AP2 | Create product | Dialog with name, SKU, category, price, compare-at price, stock, description, image URLs, featured/active toggles; `POST /api/admin/products` `201`; new row appears; slug generated |
| AP3 | Create validation | Invalid price/stock, missing category/image, description < 10 chars | Field errors; API `422` |
| AP4 | Duplicate SKU | Create with an existing SKU | `409` conflict message |
| AP5 | Edit product | Change price/stock/description/images | `PATCH` `200`; storefront reflects active changes |
| AP6 | Archive product | Click Archive and confirm | `DELETE` `200` `{ archived: true }`; status shows Archived; product disappears from storefront catalogue; past orders still display it |
| AP7 | Restore product | Click Restore on an archived product | `PATCH { isActive: true }` `200`; product visible in storefront again |
| AP8 | Low-stock highlighting | Product with low/zero stock | Stock badge visually flagged; cannot be added to cart |

### 9.4 Orders

| # | Test | Expected |
| --- | --- | --- |
| AO1 | Orders table | Order number, customer name/email, date, status badge, total, item count; search by order number/customer and status filter tabs with counts |
| AO2 | Order detail dialog | Clicking a row opens dialog with items, prices, quantities, shipping address, payment summary, status timeline and "Update status" control |
| AO3 | Status transitions offered | Only `nextStatuses(order.status)` appear as options in the update select |
| AO4 | Valid transition | Choose a valid next status, optional note, confirm | `PATCH /api/admin/orders/[id]` `200`; badge and timeline update; toast; stock restored if `CANCELLED`/`REFUNDED` |
| AO5 | COD delivery captures payment | Mark a `SHIPPED` COD order `DELIVERED` | Order `DELIVERED`, payment `PAID` with `paidAt` |
| AO6 | Refund a delivered order | Mark `DELIVERED` → `REFUNDED` | Payment `REFUNDED`; stock restored; status badge updates |
| AO7 | Illegal transition (API) | (Automated) PATCH `PROCESSING` from `DELIVERED` | `409` with allowed statuses list |
| AO8 | Terminal states | Cancelled/Refunded orders | Only same status allowed; no further transitions offered |

### 9.5 Customers

| # | Test | Expected |
| --- | --- | --- |
| AC1 | Customers table | Name, email, phone, role, status, orders count, lifetime spend or join date, edit action |
| AC2 | Edit customer | Change name/phone | `PATCH` `200`; toast; row updates |
| AC3 | Suspend customer | Toggle active off | `200`; status shows Suspended; that customer can no longer sign in (`401`) |
| AC4 | Reactivate customer | Toggle active on | `200`; customer can sign in again |
| AC5 | Customer cannot self-escalate | No UI/API path for customers to change roles or access this page | `/admin/customers` hidden and `/api/admin/customers/[id]` returns `403` |

### 9.6 Reviews

| # | Test | Expected |
| --- | --- | --- |
| AR1 | Review moderation list | Pending / Approved / Rejected tabs or filters; each review shows rating, title, comment, customer, product, order number, date |
| AR2 | Approve review | Click Approve | `PATCH /api/admin/reviews/[id]` `{ status: "APPROVED" }` `200`; review appears on product page; rating updated |
| AR3 | Reject review | Click Reject | `200`; review hidden from product page; rating recomputed |
| AR4 | Validation (API) | (Automated) Invalid status value | `422` validation error |

---

## 10. Cross-cutting tests

| # | Test | Expected |
| --- | --- | --- |
| X1 | Empty states | Empty cart, wishlist, orders, search results, admin tables | Clear illustration/icon + message + call-to-action link; no broken layout |
| X2 | Loading states | Navigate between storefront/admin pages | Route-level `loading.tsx` or skeletons where applicable; buttons show pending state/submit disabled during requests |
| X3 | Toasts | Successful and failed mutations | `sonner` toasts render consistently, error messages from API surfaced |
| X4 | 404 page | Visit `/products/does-not-exist` or `/random` | Styled not-found page with link home |
| X5 | Responsive layout | Narrow viewport (mobile) | Header collapses to mobile menu, grids stack, admin sidebar becomes drawer, tables scroll or stack |
| X6 | Currency & dates | Inspect prices and dates | Prices formatted as `Rs 7,800` (PKR, no decimals); dates readable (e.g. `12 Jan 2026` / relative time) |
| X7 | Keyboard / focus | Tab through dialog, form, mobile menu | Focus visible, Escape closes Radix dialogs/dropdowns, buttons have accessible names |
| X8 | Console/network health | Browse storefront and admin with DevTools open | No uncaught errors, no failed image requests (broken images), API responses wrapped correctly |
| X9 | Archived/deleted resilience | Archive a product that is in an order | Order details and best-seller aggregations still render using snapshot fields |
| X10 | Image fallback | Product with a broken/missing image | `PLACEHOLDER_IMAGE` inline SVG shown instead of a broken icon |

---

## 11. Security validation

| # | Check | Expected | Result |
| --- | --- | --- | --- |
| V1 | Protected page redirect (guest) | `/checkout`, `/orders`, `/wishlist`, `/admin` → redirect to `/login` | Pass (manual) |
| V2 | Admin page guard (customer) | `/admin` with customer cookie → redirect away | Pass (manual) |
| V3 | Admin API role check (customer) | `POST /api/admin/products` → `403` | Pass (manual/API, matrix A12) |
| V4 | Unauthenticated API | `/api/orders`, `/api/wishlist`, `/api/auth/me` → `401` | Pass (manual/API) |
| V5 | IDOR — read another's order | `GET /api/orders/[id]` for another customer → `403` | Pass (manual/API) |
| V6 | IDOR — cancel/pay another's order | `POST /api/orders/[id]/cancel` or `/pay` → `403` | Pass (manual/API) |
| V7 | IDOR — review another's order item | `POST /api/reviews` with foreign `orderItemId` → `403` | Pass (manual/API) |
| V8 | Review gating | Order not `DELIVERED` → `409`; duplicate review → `409` | Pass (manual/API) |
| V9 | Price tampering | Server ignores client totals and recomputes from DB | Pass (code review of `POST /api/orders`; smoke checks 19–20 confirm the paid order is created) |
| V10 | Stock tampering / oversell | Request > stock → `409`, no negative stock | Pass (code review of conditional decrement + manual C13) |
| V11 | Illegal status transition | PATCH illegal edge → `409` with allowed list | Pass (code review of `canTransition` + manual AO7) |
| V12 | Suspended account | Deactivated user login → `401`; existing cookie rejected on next API call (`401`) and protected page (`307` → `/login`); reactivation restores access | Pass (manual/API) |
| V13 | Password hashing | DB stores bcrypt hashes (cost 12); no endpoint returns `passwordHash` | Pass (code review) |
| V14 | Duplicate unique values | Duplicate email/SKU/slug/review/wishlist → `409` or idempotent success | Pass (code review of `P2002` mapping + manual) |
| V15 | Validation | Invalid bodies → `422` with Zod details | Pass (smoke checks 15 & 27 + manual) |
| V16 | Payment failure leaves no order | Declined card → `402`, order count unchanged, stock unchanged | Pass (smoke check 14 + code review) |

> "Pass" reflects review of the route handlers plus the executed checks in §12–13. The automated smoke suite directly asserts the validation, declined-payment and admin-API checks; page redirects, IDOR ownership checks, account suspension, stock races and review gating are verified through the manual matrix and by inspecting the ownership predicates (the current smoke script does not simulate a second customer or a guest redirect).

---

## 12. Automated smoke suite

`scripts/smoke-test.mjs` (`npm run smoke`) boots against the running dev server and walks the real HTTP surface with a cookie jar: it signs in as a customer via `POST /api/auth/login`, visits public pages, exercises the wishlist, submits declined and successful checkouts, cancels an order, opens order tracking, then signs in as the admin and loads every admin page.

Checks performed (27 total, in execution order):

1. Customer login — `POST /api/auth/login (customer@shopwave.pk)` returns `200`
2. `GET /` returns the storefront and contains "ShopWave"
3. `GET /products` lists products
4. `GET /api/products?limit=3` returns JSON with at least one item
5. `GET /products/[slug]` renders the first product's name
6. `GET /api/categories` returns at least one category
7. `GET /api/auth/me` returns the signed-in customer email
8. Bad password is rejected with `401`
9. Customer page `GET /orders` returns `200`
10. Customer page `GET /wishlist` returns `200`
11. Customer page `GET /checkout` returns `200`
12. `POST /api/wishlist` succeeds (`200`/`201`)
13. `DELETE /api/wishlist` succeeds (`200`)
14. Declined Stripe test card returns `402`
15. Stripe payload without card details returns `422`
16. COD order is created (`201`)
17. Order tracking page renders and includes the COD order number
18. `POST /api/orders/[id]/cancel` returns `200`
19. Successful Stripe test card creates a paid order (`201`)
20. That order's status is `PAID`
21. Admin login — `POST /api/auth/login (admin@shopwave.pk)` returns `200`
22. Admin page `GET /admin` returns `200`
23. Admin page `GET /admin/products` returns `200`
24. Admin page `GET /admin/orders` returns `200`
25. Admin page `GET /admin/customers` returns `200`
26. Admin page `GET /admin/reviews` returns `200`
27. Admin API validates payloads (`422`) — a malformed `POST /api/admin/products` body is rejected after authorization passes

> The suite prints each check as `PASS`/`FAIL` and a final tally. Running it creates two real orders (a cancelled COD order and a paid Stripe order) and one wishlist add/remove cycle. Run `npm run db:seed` afterwards to restore the pristine demo data set before taking screenshots or recording the demo.

**What the smoke suite does not assert** (covered by the manual matrix and API checks in §11 instead): guest redirects from protected pages, redirecting a signed-in customer away from `/admin`, `403` responses for cross-customer access (IDOR), account suspension behaviour, review gating, and stock-race conflicts. These are one-off `curl`/fetch requests or UI steps described in the manual matrix and the 5-minute checklist in §15.

### Result of the executed run

```
Executed: 15 December 2026
Command:  npm run smoke   (dev server on http://localhost:3000, local PostgreSQL cluster on :5433)
Result:   27 passed, 0 failed
```

Covers: public storefront pages and catalogue APIs, customer and admin logins, `me`, bad-password rejection, customer pages (`/orders`, `/wishlist`, `/checkout`), wishlist add/remove, declined-card `402`, missing-card `422`, COD order `201`, tracking page rendering, customer cancellation `200`, successful Stripe order `201` with `PAID` status, all five admin pages returning `200` for the admin session, and admin API payload validation `422`.

---

## 13. Static verification and production build

| Check | Command | Result |
| --- | --- | --- |
| TypeScript strict check | `npm run typecheck` | Pass — 0 errors |
| ESLint (Next.js config) | `npm run lint` | Pass — 0 errors, 0 warnings |
| Production build | `npm run build` | Pass — 25 routes compiled; all app pages dynamic (`ƒ`) |
| Prisma schema sync | `npx prisma db push --skip-generate` | Pass — schema in sync with PostgreSQL |
| Seed | `npm run db:seed` | Pass — demo data loaded |
| Screenshot capture | `npm run screenshots` | Pass — 16 PNGs at 1440 px width |
| Docs build | `npm run docs:build` | Pass — HTML + PDF generated |

### Route inventory from `next build`

| Route group | Paths |
| --- | --- |
| Auth | `/login`, `/register` |
| Storefront | `/`, `/products`, `/products/[slug]`, `/cart`, `/checkout`, `/wishlist`, `/orders`, `/orders/[id]` |
| Admin | `/admin`, `/admin/products`, `/admin/orders`, `/admin/customers`, `/admin/reviews` |
| API | `/api/auth/{register,login,logout,me}`, `/api/products`, `/api/categories`, `/api/wishlist`, `/api/orders`, `/api/orders/[id]`, `/api/orders/[id]/pay`, `/api/orders/[id]/cancel`, `/api/reviews`, `/api/admin/products`, `/api/admin/products/[id]`, `/api/admin/orders/[id]`, `/api/admin/customers/[id]`, `/api/admin/reviews/[id]` |

---

## 14. Known constraints and out-of-scope items

| Topic | Status / explanation |
| --- | --- |
| Live Stripe / JazzCash credentials | Deliberately not used. Payments run through a deterministic sandbox gateway (`processSandboxPayment` in `src/lib/payments.ts`). Card numbers are validated locally (Luhn, expiry, CVC) and never persisted. A real Stripe PaymentIntent or JazzCash hosted-checkout call drops into the same seam. |
| Webhooks / partial refunds | Not implemented. Refunds are full-value and simulated inside the order state machine. |
| Product image uploads | Products reference image URLs (seeded with Unsplash photography and inline fallback SVG); no binary upload/storage bucket. |
| Inventory reservations | Stock is decremented when the order is created in a transaction; there is no timed hold for unpaid orders. The seeded pending order already has its stock reserved and releases it on cancellation. |
| Multi-currency / tax | Single currency (`PKR`) and no tax line; totals are subtotal + flat shipping. |
| Coupons / discounts | Checkout always writes `orders.discount = 0`; there is no coupon code UI or engine yet. The seeded historical order `SW-2026-0008` carries a Rs 500 discount to exercise the stored column in order summaries. |
| Email notifications | SMTP environment variables are scaffolded in `.env.example`; transactional email sending is not wired to an email provider in this version. Toast feedback and order tracking replace it. |
| Guest checkout | Checkout requires an account so orders, tracking, wishlist and verified reviews can attach to a user. Guests can browse, search and fill a cart freely. |
| Supabase project availability | The originally provisioned Supabase project became unreachable (DNS `ENOTFOUND`). The app targets the same PostgreSQL/Supabase connection format and a local PostgreSQL 19 cluster (`npm run db:local`) is used as the development fallback; pointing `.env` at a live Supabase project requires only updating the two connection strings and running `npm run db:push && npm run db:seed`. |
| Automated browser E2E (Playwright) | UI flows were exercised manually and through the HTTP smoke suite; `puppeteer-core` is used for deterministic screenshot capture. A browser-driven E2E suite is a future enhancement. |
| Rate limiting / bot protection | Not implemented at the app layer; recommend adding at the edge (e.g., Vercel Firewall / Upstash rate limit) before a public launch. |

---

## 15. Regression smoke checklist (5 minutes, manual)

Use this before any demo or submission:

1. `npm run db:local` (if using local DB) and `npm run dev`; confirm `/` loads with hero and product cards.
2. Sign in as `customer@shopwave.pk` / `Customer@123`.
3. `/products`: search "watch", filter by a category, change sort → results update.
4. Open a product, add to cart → badge increments; add to wishlist → wishlist badge increments.
5. Try Stripe with `4000 0000 0000 0002` → declined message, no order created, cart intact.
6. Retry with `4242 4242 4242 4242`, `12/29`, `123` → redirect to order tracking showing `PAID` and timeline.
7. Cancel a `PROCESSING` COD order (or the seeded `SW-2026-0009` pending flow) → status updates, stock returns, history row appended.
8. `/orders` shows the new order; `/orders/[id]` shows items, address, payment, timeline.
9. Sign out; sign in as `admin@shopwave.pk` / `Admin@123`.
10. `/admin` dashboard shows KPIs and 4 charts; `/admin/products` archive + restore a product; `/admin/orders` advance an order and inspect the dialog; `/admin/customers` edit/suspend a customer; `/admin/reviews` approve a pending review and see it on the product page.
11. `npm run smoke` → expect 27 passed, 0 failed.
12. Reset demo data with `npm run db:seed` if needed.
