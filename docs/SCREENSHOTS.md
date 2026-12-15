# ShopWave — Screenshot Checklist

> Project 7 · E-commerce with Online Payment
> Sixteen captured screens (1440 px viewport) across the storefront, checkout, order tracking and admin console, plus the rendered ERD, architecture and order-state diagrams.

---

## 1. Capture setup

| Item | Value |
| --- | --- |
| Tool | `puppeteer-core` driving local Google Chrome (headless) — or Microsoft Edge |
| Viewport | **1440 × 980**, `deviceScaleFactor: 1` |
| Output directory | `docs/screenshots/` (PNG) |
| Data set | Seeded database (`npm run db:seed`) so names, totals and order counts are deterministic |
| Accounts | Customer `customer@shopwave.pk / Customer@123` for storefront shots; Admin `admin@shopwave.pk / Admin@123` for console shots |
| Cart used for bag/checkout shots | First two catalogue products seeded into `localStorage` (`shopwave_cart_v1`) by the capture script |
| Diagram sources | `docs/assets/*.mmd` (Mermaid) rendered to SVG/PNG; `architecture.svg` is hand-composed and rendered at 2× to `architecture.png` |

### Re-capture everything

```bash
# Terminal 1 — local PostgreSQL cluster (if not already running)
npm run db:local

# Terminal 2 — app on http://localhost:3000
npm run dev

# Terminal 3 — reset demo data (optional), then capture all 16 PNGs
npm run db:seed
npm run screenshots
```

`scripts/capture-screenshots.mjs` signs in as the customer through `POST /api/auth/login` (cookie lands in the browser context), clicks the catalogue **Filters** button so the filter rail is expanded, seeds a two-item cart, captures each route, then switches to the admin account (logout via API + admin login) and captures the full admin console. The order-tracking shot is taken from the most recent order listed on `/orders`.

### Manual capture alternative

If you prefer capturing by hand, run the app, sign in with the test account, open each route in §2 and capture a **1440 × 980** viewport (full-page for the `*b-*` variants). Use Chrome DevTools → *Capture screenshot* / *Capture full size screenshot* and save with the exact filenames in §2 so the documentation build can embed them.

---

## 2. Shot-by-shot guide

| # | File | Route / state | Signed in as | What it shows | Used in report |
| --- | --- | --- | --- | --- | --- |
| 1 | `01-home.png` | `/` | Customer | Hero ("Everyday essentials, thoughtfully chosen."), navigation with cart/wishlist badges, category cards, trust strip, featured products | Yes — storefront overview |
| 2 | `02-catalogue-filters.png` | `/products` with filter rail open | Customer | Catalogue grid with product cards (image, category, price, rating), search, sort selector, filters panel (category, price range, rating, availability), pagination | Yes — catalogue & filters |
| 3 | `03-product-detail.png` | `/products/velocity-running-shoes` | Customer | Product detail above the fold: gallery, name, rating summary, price, stock status, short description, quantity stepper, Add to cart, wishlist button, delivery/returns trust points | Yes — product page |
| 4 | `03b-product-detail-full.png` | same, full-page | Customer | Full-length product page including description, specifications, reviews list and related products | No (reference) |
| 5 | `04-cart.png` | `/cart` | Customer (2 seeded items) | Shopping bag: line items with images, quantity controls, remove, order summary (subtotal, shipping, total) and checkout call-to-action | Yes (appendix) |
| 6 | `05-checkout.png` | `/checkout` | Customer | Checkout: shipping address form, saved-address option, payment method tabs (**Stripe card**, **JazzCash wallet**, **Cash on delivery**), test-card guidance, order summary with totals | Yes — checkout & payment |
| 7 | `06-orders.png` | `/orders` | Customer | Order history list: order numbers (`SW-2026-…`), dates, status badges, item counts, totals, tracking links, cancel availability | No (appendix) |
| 8 | `07-order-tracking.png` | `/orders/[id]` (most recent order) | Customer | Order tracking above the fold: order number, status badge, timeline of status history, line items, shipping address, payment summary | Yes — tracking |
| 9 | `07b-order-tracking-full.png` | same, full-page | Customer | Full tracking page including every timeline entry, totals breakdown and order actions | No (reference) |
| 10 | `08-admin-dashboard.png` | `/admin` | Admin | KPI cards (revenue, orders, customers, products), Revenue trend area chart, Orders by status donut, sidebar with pending-order/review badges, recent orders table | Yes — admin dashboard |
| 11 | `08b-admin-dashboard-full.png` | same, full-page | Admin | Full dashboard including Best sellers bar chart, Revenue by category donut and the complete recent orders / low-stock panels | No (reference) |
| 12 | `09-admin-products.png` | `/admin/products` | Admin | Product management table: name/SKU, category, price, stock, rating, featured/active/archived state, search, Create product button, edit/archive/restore row actions | Yes (appendix) or supporting |
| 13 | `10-admin-orders.png` | `/admin/orders` | Admin | Orders management: status filter tabs with counts, search, order rows with customer, status badge, total, item count, "View" action | No (reference) |
| 14 | `11-admin-order-detail.png` | `/admin/orders` with detail dialog open | Admin | Order detail dialog: line items, shipping address, payment summary, status timeline, and the "Update status" control limited to allowed transitions with optional note | Yes — fulfilment / order management |
| 15 | `12-admin-customers.png` | `/admin/customers` | Admin | Customer directory: names, emails, phone, role, active/suspended status, join date, order count, edit and suspend/reactivate actions | Yes — customers |
| 16 | `13-admin-reviews.png` | `/admin/reviews` | Admin | Review moderation queue with rating stars, title, comment, customer, product, order number, status filter tabs and Approve / Reject actions | No (reference) |

### Diagrams and assets (not screenshots)

| File | Description |
| --- | --- |
| `assets/erd-summary.png` | Summary ERD — 11 entities with key columns and crow's-foot relationships (source `assets/erd-summary.mmd`) |
| `assets/erd.png` | Full column-level ERD (source `assets/erd.mmd`) |
| `assets/architecture.png` | System architecture: React client, Next.js server layers (proxy, server components, route handlers, payment seam), Prisma + PostgreSQL/Supabase, sandbox gateway (source `assets/architecture.svg`) |
| `assets/order-state.png` | Order state machine `PENDING_PAYMENT → PAID → PROCESSING → SHIPPED → DELIVERED`, with `CANCELLED` and `REFUNDED` branches (source `assets/order-state.mmd`) |

---

## 3. Core 6–8 screenshot submission set

The internship brief asks for **ERD + 6–8 screenshots**. The recommended submission package is:

1. `assets/erd-summary.png` — ERD
2. `screenshots/01-home.png` — storefront home
3. `screenshots/02-catalogue-filters.png` — catalogue with search, filters and sorting
4. `screenshots/03-product-detail.png` — product detail with gallery, variants/quantity and reviews
5. `screenshots/05-checkout.png` — checkout with Stripe/JazzCash/COD payment options
6. `screenshots/07-order-tracking.png` — order tracking with timeline
7. `screenshots/08-admin-dashboard.png` — admin dashboard with KPIs and charts
8. `screenshots/11-admin-order-detail.png` — admin order management with status transitions

Supporting extras (attach if the form allows more files, or reference in the GitHub repo): `04-cart.png`, `06-orders.png`, `09-admin-products.png`, `10-admin-orders.png`, `12-admin-customers.png`, `13-admin-reviews.png`.

---

## 4. Composition rules

- Capture at **1440 px width** so the desktop grid (4-column product cards, 2-column checkout, sidebar + content admin layout) renders as designed. Below the `lg` (1024 px) breakpoint the layout switches to mobile/tablet patterns.
- Wait for fonts and network images to settle (≈ 1.2 s after `load`) before capturing — the capture script does this via `document.fonts.ready` plus a delay.
- Use the seeded accounts and data. The first order shown on `/orders` is the most recent, which the script uses for the tracking shot.
- Avoid open browser chrome, DevTools, cursor overlays or toasts unless the shot is specifically demonstrating feedback.
- Keep the same browser zoom (100%) and a clean, logged-in demo session. Signing in via the login API avoids the redirect-navigation race that can happen when clicking the form.
- Full-page `*b-*` variants exist for context in the written report; prefer viewport shots for slides, forms and screenshot uploads (text stays legible).
- Re-run `npm run db:seed` before capturing if you have placed test orders, so order counts, badges and KPIs are clean.

---

## 5. Where the screenshots are used

| Location | Contents |
| --- | --- |
| `docs/PROJECT_DOCUMENTATION.md` / `.html` / `ShopWave-Project-Documentation.pdf` | Architecture diagram, ERD summary, order state machine, eight core screenshots (home, catalogue, product, cart, checkout, tracking, admin dashboard, admin order detail, customers) |
| `README.md` | Links to the docs + a screenshot gallery table |
| `docs/SCREENSHOTS.md` | This index and capture guide |
| `docs/DEMO_SCRIPT.md` | Timed walkthrough referencing the same routes/states |
| `docs/assets/` | Mermaid sources and rendered diagrams |
| `docs/screenshots/` | All 16 captured PNGs |

---

## 6. Automation notes

- `npm run screenshots` reads `SCREENSHOT_BASE_URL` (default `http://localhost:3000`), so it can point at a preview deployment.
- The browser executable is auto-detected: Chrome at `C:/Program Files/Google/Chrome/Application/chrome.exe`, falling back to Edge at `C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe`.
- The script uses `deviceScaleFactor: 1`. For retina-quality slides, change it to `2` (file sizes roughly quadruple) or open the site on a 1440-wide HiDPI display and capture manually.
- The script leaves the seeded database untouched apart from the browser-side `localStorage` cart; it creates no orders. (`npm run smoke` does create two orders — re-seed after running it.)
- The capture script's `login()` helper calls `fetch("/api/auth/login")` inside the page instead of clicking the login form. This is deliberate: the client-side login performs a `router.push` + `router.refresh`, which can race with `page.goto(..., { waitUntil: "load" })` in headless mode.
