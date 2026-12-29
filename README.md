# ShopWave — E-commerce with Online Payment

> **Devloria Full Stack Internship · Project 7**
> A full-stack storefront and admin console with catalogue search, cart and wishlist, sandbox card / JazzCash / cash-on-delivery checkout, order tracking, verified reviews and sales analytics.

ShopWave is a role-based e-commerce platform built with **Next.js 16 (App Router), TypeScript, Node.js route handlers, PostgreSQL on Supabase and Prisma ORM**. Customers browse a public catalogue, save items, check out through a payment gateway seam, and follow their orders from payment to delivery. Admins manage products, orders, customers and reviews from a dedicated console with live KPIs and charts.

---

## Table of contents

1. [Feature highlights](#feature-highlights)
2. [Roles & permissions](#roles--permissions)
3. [Tech stack](#tech-stack)
4. [Project structure](#project-structure)
5. [Getting started](#getting-started)
6. [Database & seed data](#database--seed-data)
7. [Demo accounts & test payments](#demo-accounts--test-payments)
8. [Scripts](#scripts)
9. [Screens](#screens)
10. [Documentation](#documentation)
11. [Author](#author)

---

## Feature highlights

| Area | What ShopWave does |
| --- | --- |
| **Authentication** | Email + password sign-up and sign-in, bcrypt hashing (cost 12), signed HS256 JWT in an httpOnly `shopwave_session` cookie, 7-day sessions, route guards in `src/proxy.ts` plus server-side re-verification. |
| **Role-based access** | `ADMIN` and `CUSTOMER` roles; public registration always creates customers; `/admin` and `/api/admin/*` require the admin role re-checked from the database on each request; suspended accounts are blocked immediately. |
| **Storefront** | Hero, category tiles, trust strip, featured products, latest arrivals; all active products public. |
| **Catalogue** | Search by name/description/SKU, category filter, price range, minimum rating, featured and in-stock filters, five sort options, paginated grid (12 per page), shareable query URLs. |
| **Product detail** | Image gallery with thumbnails, price and compare-at price, stock state, full description, approved reviews with rating summary, related products, quantity stepper, Add to cart and wishlist toggle. |
| **Cart** | Persistent client cart in `localStorage` (`shopwave_cart_v1`) synced across the header badge, cards and cart page via `useSyncExternalStore`; quantity limits, removal and live totals. |
| **Wishlist** | Server-side per-customer bookmarks with idempotent add/remove, header badge and a dedicated wishlist page. |
| **Checkout & payments** | Shipping form with validation, saved-address option, three provider tabs — **Stripe** (sandbox card), **JazzCash** (sandbox wallet), **Cash on delivery** — and a deterministic `processSandboxPayment()` gateway seam. Server recomputes all prices, stock, shipping (free over Rs 10,000, else Rs 250) and totals. |
| **Order tracking** | Order history list and per-order tracking page with status badge, status-history timeline, line items, shipping snapshot, payment summary (provider, status, transaction id, last 4) and cancellation while still pending/processing. |
| **Verified reviews** | A customer can review only a delivered order line they own, once per product; new reviews start `PENDING` until an admin approves/rejects them; product `ratingAvg`/`ratingCount` are recomputed from approved reviews only. |
| **Admin dashboard** | KPI cards, revenue-trend area chart, orders-by-status donut, best-sellers bar chart, revenue-by-category donut, recent orders and pending-item badges — all computed from live data. |
| **Product management** | Create and edit products with generated unique slugs, SKU/category/price/stock/description/images validation, featured/active toggles, soft **archive** and restore without breaking order history. |
| **Order management** | Searchable, status-filtered orders table; detail dialog with items, address, payment and timeline; status transitions restricted to the legal state machine (`ORDER_TRANSITIONS`), with notes, lifecycle timestamps, COD payment capture on delivery, automatic refunds and stock restoration. |
| **Customer management** | Customer directory with order counts, editing name/phone, suspend/reactivate accounts (never hard-deleted, preserving financial history). |
| **Review moderation** | Pending/approved/rejected queue with ratings, customer, product and order number; approve/reject actions recalculate product ratings in the same request. |
| **Security** | Zod validation on every mutation, ownership checks on orders/payments/reviews, transactions for stock and status changes, conditional stock decrement to prevent overselling, password hashes never exposed. |

Access is enforced in `src/proxy.ts`, in protected server pages and again inside every API route handler.

---

## Roles & permissions

| Capability | Customer | Admin |
| --- | :---: | :---: |
| Browse catalogue, search, filter, product pages and reviews | ✅ | ✅ |
| Register / sign in | ✅ | ✅ |
| Client-side cart | ✅ | ✅ |
| Server-side wishlist | ✅ own | ✅ own |
| Checkout with Stripe / JazzCash / COD sandbox | ✅ | ✅ |
| View own order history and tracking | ✅ own only | ✅ own only (console lists all) |
| Cancel an order while `PENDING_PAYMENT` / `PAID` / `PROCESSING` | ✅ own | ✅ |
| Review a delivered purchase | ✅ own order lines | ✅ own order lines |
| Admin dashboard, KPIs and charts | ❌ | ✅ |
| Create / edit / archive / restore products | ❌ | ✅ |
| View all orders and change order status | ❌ | ✅ |
| View / edit / suspend customers | ❌ | ✅ |
| Approve or reject reviews | ❌ | ✅ |

---

## Tech stack

| Layer | Technology |
| --- | --- |
| Framework | Next.js 16.5 (App Router, Server Components, Route Handlers, Proxy) |
| Language | TypeScript 5 |
| Runtime | Node.js 20+ |
| Database | PostgreSQL (Supabase in production; bundled local PostgreSQL 19 cluster for offline demos) |
| ORM | Prisma 6.19 |
| Auth | JWT (`jose`) in httpOnly cookies + `bcryptjs` |
| Validation | Zod 4 |
| UI | Tailwind CSS 4, Radix primitives (Dialog, Dropdown Menu), Lucide icons, Sonner toasts |
| Charts | Recharts 3 |
| Payments | Deterministic sandbox gateway (`src/lib/payments.ts`) — Stripe-style cards, JazzCash mobile wallet, cash on delivery |
| Tooling | `tsx` (seed), `puppeteer-core` (screenshots), `marked` + `pdf-lib` (documentation PDF), `embedded-postgres` (local DB) |

---

## Project structure

```
07-ecommerce/
├─ prisma/
│  ├─ schema.prisma          # 11 models, 5 enums, dedicated `ecommerce` schema
│  └─ seed.ts                # 19 products, 5 categories, 6 users, 12 orders, 10 reviews
├─ scripts/
│  ├─ dev-db.mjs             # local PostgreSQL 19 cluster on :5433 (npm run db:local)
│  ├─ smoke-test.mjs         # 27-check HTTP smoke suite (npm run smoke)
│  ├─ capture-screenshots.mjs# 16 docs screenshots via puppeteer-core
│  └─ build-docs.mjs         # HTML + PDF report from Markdown
├─ src/
│  ├─ app/
│  │  ├─ (store)/            # storefront: home, products, product detail, cart,
│  │  │                      # checkout, wishlist, orders, order tracking
│  │  ├─ (admin)/admin/      # dashboard, products, orders, customers, reviews
│  │  ├─ api/                # auth, products, categories, wishlist, orders,
│  │  │                      # reviews, admin/{products,orders,customers,reviews}
│  │  ├─ login/, register/   # auth screens
│  │  └─ layout.tsx          # root layout, fonts, toaster
│  ├─ components/
│  │  ├─ dashboard/          # Recharts chart components
│  │  ├─ layout/             # store header/footer, admin shell
│  │  ├─ shared/             # status badge, star rating, page header, etc.
│  │  ├─ store/              # cart, checkout, gallery, product card/actions, reviews
│  │  └─ ui/                 # buttons, inputs, dialog, dropdown, table, etc.
│  ├─ lib/
│  │  ├─ auth.ts / jwt.ts    # sessions, bcrypt hashing, requireApiRole guards
│  │  ├─ db.ts               # Prisma client singleton + transaction() helper
│  │  ├─ api.ts              # JSON envelope + error mapping
│  │  ├─ validators.ts       # Zod schemas for every request body
│  │  ├─ payments.ts         # processSandboxPayment() gateway seam
│  │  ├─ order-status.ts     # ORDER_TRANSITIONS state machine
│  │  ├─ reviews.ts          # rating recalculation
│  │  ├─ cart.tsx            # localStorage cart store (useSyncExternalStore)
│  │  └─ constants, format, slug, utils
│  └─ proxy.ts               # Next.js 16 route protection (auth + admin gate)
├─ docs/
│  ├─ PROJECT_DOCUMENTATION.md / .html / ShopWave-Project-Documentation.pdf
│  ├─ ERD.md, API.md, TESTING.md, SCREENSHOTS.md
│  ├─ assets/                # architecture + ERD + order-state diagrams (Mermaid sources, SVG, PNG)
│  └─ screenshots/           # 16 captured PNGs (1440 px)
├─ .env.example
└─ README.md
```

---

## Getting started

### Prerequisites

- Node.js 20 or newer (tested on Node 22)
- npm 10+
- One of:
  - **Local PostgreSQL via the bundled `embedded-postgres` package** — no separate database install needed (recommended for offline demos and screenshots), or
  - A **Supabase** project for the hosted PostgreSQL database.

### 1. Install dependencies

```bash
npm install
```

`postinstall` runs `prisma generate` automatically. If you cloned without `.env`, the Prisma client is generated from the schema and does not need a live connection.

### 2. Configure environment variables

```bash
cp .env.example .env
```

Then set `JWT_SECRET` to a long random string:

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

Choose **one** database option:

#### Option A — Local PostgreSQL (zero-config)

Start the bundled cluster in its own terminal (it stays in the foreground and keeps the database alive):

```bash
npm run db:local
```

This boots PostgreSQL 19 from `embedded-postgres`, stores its data in `.pgdata/` (gitignored), and listens on `localhost:5433` with database `shopwave` and user/password `postgres`/`postgres`. Point both URLs in `.env` at it:

```env
DATABASE_URL="postgresql://postgres:postgres@localhost:5433/shopwave?schema=ecommerce"
DIRECT_URL="postgresql://postgres:postgres@localhost:5433/shopwave?schema=ecommerce"
```

> The cluster is persistent: once initialised in `.pgdata/`, later `npm run db:local` runs reuse the same data. Delete `.pgdata/` to start fresh, then run `npm run db:push` and `npm run db:seed` again.

#### Option B — Supabase

1. Create a Supabase project (or open the one approved for this internship).
2. In **Project Settings → Database**, copy the connection strings. ShopWave stores its tables in a dedicated `ecommerce` PostgreSQL schema, so keep `?schema=ecommerce` on both URLs. Use the **transaction pooler** (port 6543 or the `pooler.supabase.com` session pooler) for `DATABASE_URL`, and the direct/session connection for `DIRECT_URL` (Prisma's `directUrl`); append `sslmode=require`.
3. Paste them into `.env`:

```env
DATABASE_URL="postgresql://postgres.[PROJECT-REF]:[PASSWORD]@aws-0-[REGION].pooler.supabase.com:5432/postgres?connection_limit=5&pool_timeout=30&sslmode=require&schema=ecommerce"
DIRECT_URL="postgresql://postgres.[PROJECT-REF]:[PASSWORD]@aws-0-[REGION].pooler.supabase.com:5432/postgres?sslmode=require&schema=ecommerce"
```

Prisma reads `DATABASE_URL` at runtime and `DIRECT_URL` for schema operations (declared as `directUrl` in `prisma/schema.prisma`); setting both to the direct/session URL is also fine for a single-region dev project.

4. Create the schema, push, and seed:

```bash
npm run db:push
npm run db:seed
```

### 3. Run the app

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

> Keep `npm run db:local` running in another terminal while the app runs (Option A). The dev server defaults to port 3000.

### Production build

```bash
npm run build
npm start
```

Set `JWT_SECRET` (≥ 32 chars), `NEXT_PUBLIC_APP_URL` and `DATABASE_URL`/`DIRECT_URL` in the hosting environment (e.g., Vercel). The app does not require live Stripe/JazzCash keys for the sandbox flow.

---

## Database & seed data

- **Schema**: `public` is not used; everything lives in schema **`ecommerce`** (set by `?schema=ecommerce`), which lets the same Supabase project host other projects without table clashes.
- **Models**: `User`, `Address`, `Category`, `Product`, `ProductImage`, `Order`, `OrderItem`, `Payment`, `Review`, `WishlistItem`, `OrderStatusHistory` (11 models; enums `Role`, `OrderStatus`, `PaymentProvider`, `PaymentStatus`, `ReviewStatus`).
- **Migrations**: `prisma db push` for quick sync, or `npm run db:migrate` to generate versioned migration files locally.
- **Prisma Studio**: `npm run db:studio` to inspect data in the browser.

### Seeded demo data (`npm run db:seed`)

The seed clears the existing rows and inserts a realistic, deterministic dataset:

| Entity | Count | Notes |
| --- | --- | --- |
| Users | 6 | 1 admin (`Abdullah Zafar`) + 5 customers across Karachi, Lahore, Islamabad, Faisalabad and Multan |
| Saved addresses | 5+ | One default address per seeded customer |
| Categories | 5 | Electronics, Fashion, Home & Kitchen, Beauty, Sports & Fitness |
| Products | 19 | With SKUs, compare-at prices, stock, 1–2 Unsplash images each, featured flags, descriptions |
| Orders | 12 | `SW-2026-0001` … `SW-2026-0012`, spanning all statuses (`DELIVERED`, `SHIPPED`, `PROCESSING`, `PAID`, `PENDING_PAYMENT`, `CANCELLED`, `REFUNDED`) and all providers (`STRIPE`, `JAZZCASH`, `COD`) |
| Payments | 12 | One per order with transaction IDs, card last-4 and statuses matching the order flow |
| Order items & stock history | ≈ 20 lines | With price snapshots and full status timelines (including COD delivery capturing payment) |
| Reviews | 10 | Mix of `APPROVED`, `PENDING` and `REJECTED` across products, with product ratings computed from approved reviews |
| Wishlist items | 3 | Across seeded customers |

> `npm run smoke` adds two real orders and one wishlist add/remove cycle. Run `npm run db:seed` again afterwards to return to the clean demo state before screenshots or the demo video.

---

## Demo accounts & test payments

### Accounts

| Role | Name | Email | Password |
| --- | --- | --- | --- |
| **Admin** | Abdullah Zafar | `admin@shopwave.pk` | `Admin@123` |
| **Customer** | Ayesha Khan | `customer@shopwave.pk` | `Customer@123` |
| Customer | Bilal Ahmed | `bilal@example.com` | `Customer@123` |
| Customer | Sana Malik | `sana@example.com` | `Customer@123` |
| Customer | Hamza Sheikh | `hamza@example.com` | `Customer@123` |
| Customer | Zainab Ali | `zainab@example.com` | `Customer@123` |

You can also create a fresh customer from `/register`.

### Sandbox payment gateway

Checkout works without live gateway credentials. `processSandboxPayment()` in `src/lib/payments.ts` deterministically simulates the provider response; the rest of the application only understands the returned `PAID` / `PENDING` / `FAILED` status, so swapping in a real Stripe `PaymentIntent` or JazzCash hosted checkout is a single-seam change.

| Provider tab | Test input | Result |
| --- | --- | --- |
| **Stripe** (card) | `4242 4242 4242 4242` · expiry `12/29` · CVC `123` | Payment succeeds → order `PAID`, payment `PAID`, `pi_sandbox_…` transaction id, card last 4 stored |
| **Stripe** (card) | `4000 0000 0000 0002` · expiry `12/29` · CVC `123` | Declined (`402`) → **no order created**, stock and cart unchanged |
| **Stripe** (card) | Invalid Luhn number, past expiry, or non 3–4 digit CVC | Rejected (`402`) with a specific reason |
| **JazzCash** (wallet) | `03001234567` (any `03XXXXXXXXX` mobile) | Payment succeeds → order `PAID`, `jz_sandbox_…` transaction id |
| **JazzCash** (wallet) | Any number not matching `03XXXXXXXXX` | Rejected (`402`) |
| **Cash on delivery** | No payment details | Order created as `PROCESSING`, payment `PENDING`; payment is marked `PAID` when an admin marks the order `DELIVERED` |

Shipping is `Rs 250` flat, free when the subtotal is `Rs 10,000` or more. All totals are recomputed server-side from database prices — client values are display-only.

### Order lifecycle

```
PENDING_PAYMENT → PAID → PROCESSING → SHIPPED → DELIVERED → REFUNDED
       │             │         │           │
       └─────────────┴─────────┴───────────┴──────────► CANCELLED
```

- Customers can cancel while the order is `PENDING_PAYMENT`, `PAID` or `PROCESSING`. Paid orders become `REFUNDED` (sandbox refund); unpaid/COD orders become `CANCELLED`. Stock is returned in both cases.
- Admins may move an order only along edges in `ORDER_TRANSITIONS` (`src/lib/order-status.ts`); illegal jumps return `409` listing the allowed statuses. Every change appends an `OrderStatusHistory` row with the acting admin and note.

---

## Scripts

| Script | What it does |
| --- | --- |
| `npm run dev` | Start the Next.js development server on port 3000 |
| `npm run build` | Production build |
| `npm run start` | Serve the production build |
| `npm run lint` | ESLint (Next.js config) |
| `npm run typecheck` | TypeScript `tsc --noEmit` |
| `npm run db:local` | Start the bundled local PostgreSQL 19 cluster on `localhost:5433` (persistent `.pgdata/`) |
| `npm run db:generate` | Regenerate the Prisma client |
| `npm run db:push` | Push `prisma/schema.prisma` to the database (no migration files) |
| `npm run db:migrate` | Create/apply a development migration |
| `npm run db:seed` | Reset and seed demo data (users, catalogues, orders, reviews, wishlists) |
| `npm run db:studio` | Open Prisma Studio |
| `npm run smoke` | Run the 27-check HTTP smoke suite against a running server (`SMOKE_BASE_URL` overrides `http://localhost:3000`) |
| `npm run screenshots` | Capture the 16 documentation PNGs with `puppeteer-core` + Chrome/Edge (`SCREENSHOT_BASE_URL` optional) |
| `npm run docs:build` | Build `docs/PROJECT_DOCUMENTATION.html` and `docs/ShopWave-Project-Documentation.pdf` |

### Verification snapshot

| Check | Result |
| --- | --- |
| `npm run typecheck` | Pass |
| `npm run lint` | Pass |
| `npm run build` | Pass — 25 routes, all dynamic |
| `npm run smoke` | **27 passed, 0 failed** |
| `npm run screenshots` | 16 PNGs captured at 1440 px |
| `npm run docs:build` | HTML + PDF generated |

---

## Screens

Sixteen screens were captured at a 1440 px viewport; see [`docs/SCREENSHOTS.md`](docs/SCREENSHOTS.md) for the capture guide and the full index and [`docs/PROJECT_DOCUMENTATION.md`](docs/PROJECT_DOCUMENTATION.md) for the report with embedded figures. A 2–3 minute captioned [demo video (2:46, MP4)](https://github.com/AbdullahZafar9/shopwave-ecommerce/releases/download/v1.0.0/ShopWave-Demo.mp4) is hosted on the v1.0.0 GitHub release.

| Preview | Screen | What it shows |
| --- | --- | --- |
| ![Home](docs/screenshots/01-home.png) | **Home** — `/` | Hero, category cards, trust strip, featured products |
| ![Catalogue](docs/screenshots/02-catalogue-filters.png) | **Catalogue & filters** — `/products` | Search, filter rail, sorting, product grid and pagination |
| ![Product detail](docs/screenshots/03-product-detail.png) | **Product detail** — `/products/[slug]` | Gallery, pricing, stock, add-to-cart, wishlist, reviews |
| ![Cart](docs/screenshots/04-cart.png) | **Cart** — `/cart` | Line items, quantity controls, free-shipping summary |
| ![Checkout](docs/screenshots/05-checkout.png) | **Checkout** — `/checkout` | Shipping form, Stripe / JazzCash / COD tabs, order summary |
| ![Orders](docs/screenshots/06-orders.png) | **Orders** — `/orders` | Order history with status badges and totals |
| ![Order tracking](docs/screenshots/07-order-tracking.png) | **Order tracking** — `/orders/[id]` | Status timeline, items, shipping address, payment receipt |
| ![Admin dashboard](docs/screenshots/08-admin-dashboard.png) | **Admin dashboard** — `/admin` | KPIs, revenue trend, orders by status, best sellers, category revenue |
| ![Admin products](docs/screenshots/09-admin-products.png) | **Admin products** — `/admin/products` | Product CRUD, archive/restore, stock and visibility states |
| ![Admin orders](docs/screenshots/10-admin-orders.png) | **Admin orders** — `/admin/orders` | Status tabs, search, order list |
| ![Admin order detail](docs/screenshots/11-admin-order-detail.png) | **Admin order detail** — dialog | Items, address, payment, timeline and next-status control |
| ![Admin customers](docs/screenshots/12-admin-customers.png) | **Admin customers** — `/admin/customers` | Customer directory, edit and suspend/reactivate |
| ![Admin reviews](docs/screenshots/13-admin-reviews.png) | **Admin reviews** — `/admin/reviews` | Moderation tabs with approve/reject actions |

> Additional full-page variants: `03b-product-detail-full.png`, `07b-order-tracking-full.png`, `08b-admin-dashboard-full.png`. Rendered diagrams live in [`docs/assets/`](docs/assets): `architecture.png`, `erd-summary.png`, `erd.png`, `order-state.png`.

---

## Documentation

| Document | Description |
| --- | --- |
| [`docs/ShopWave-Project-Documentation.pdf`](docs/ShopWave-Project-Documentation.pdf) | Final report (cover, architecture, ERD, state machine and embedded screenshots) — built from `docs/PROJECT_DOCUMENTATION.md` |
| [`docs/PROJECT_DOCUMENTATION.md`](docs/PROJECT_DOCUMENTATION.md) | Master report source (15 sections: summary, background, tech, requirements, design, database, implementation, testing, deployment, traceability, challenges, future work, conclusion, references, appendices) |
| [`docs/ERD.md`](docs/ERD.md) | ERD, entity catalogue, 3NF normalisation, indexing, referential actions, enums and order/payment lifecycle |
| [`docs/API.md`](docs/API.md) | Full API reference: envelope, status codes, session cookie, every public/customer/admin endpoint, error examples and security notes |
| [`docs/TESTING.md`](docs/TESTING.md) | Test environment, accounts, payment data, manual matrix for every feature, security checks, automated smoke suite results and limitations |
| [`docs/SCREENSHOTS.md`](docs/SCREENSHOTS.md) | Capture setup, 16-shot index, core 6–8 submission set and composition rules |
| [Demo video (MP4, 2:46)](https://github.com/AbdullahZafar9/shopwave-ecommerce/releases/download/v1.0.0/ShopWave-Demo.mp4) | Silent captioned walkthrough — storefront, sandbox payments, order tracking and admin console — hosted on the v1.0.0 release |
| [`docs/assets/`](docs/assets) | Mermaid sources (`.mmd`), SVGs and PNGs for architecture, ERD and order state machine |

### Rebuilding the PDF

```bash
npm run docs:build
```

The script converts `docs/PROJECT_DOCUMENTATION.md` with `marked`, embeds `assets/*` and `screenshots/*` images as data URIs, renders the styled HTML with headless Chrome/Edge and stamps a page-numbered footer with `pdf-lib`. Outputs: `docs/PROJECT_DOCUMENTATION.html` and `docs/ShopWave-Project-Documentation.pdf`.

---

## Author

**Abdullah Zafar**
Devloria Full Stack Development Internship — Project 7 · December 2026

- Repository: `github.com/AbdullahZafar9/shopwave-ecommerce`
- Submission deadline: **12 January 2027**
