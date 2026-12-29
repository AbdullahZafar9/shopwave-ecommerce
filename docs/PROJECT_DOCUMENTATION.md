# ShopWave — E-commerce with Online Payment

**Project Report**

| | |
| --- | --- |
| **Programme** | Devloria Full Stack Development Internship |
| **Project** | 7 — E-commerce with Online Payment |
| **Author** | Abdullah Zafar |
| **Stack** | Next.js 16 · TypeScript · Node.js · PostgreSQL (Supabase) · Prisma |
| **Repository** | `github.com/AbdullahZafar9/shopwave-ecommerce` |
| **Date** | December 2026 |

---

## Table of contents

1. [Executive summary](#1-executive-summary)
2. [Introduction](#2-introduction)
3. [Technology background](#3-technology-background)
4. [Requirements](#4-requirements)
5. [System design](#5-system-design)
6. [Database design](#6-database-design)
7. [Implementation](#7-implementation)
8. [Testing and validation](#8-testing-and-validation)
9. [Deployment and operations](#9-deployment-and-operations)
10. [Results and requirement traceability](#10-results-and-requirement-traceability)
11. [Challenges and lessons learned](#11-challenges-and-lessons-learned)
12. [Future work](#12-future-work)
13. [Conclusion](#13-conclusion)
14. [References](#14-references)
15. [Appendices](#15-appendices)

---

## 1. Executive summary

ShopWave is a full-stack e-commerce platform built for a fictional Pakistani online store of the same name. It combines a public, conversion-focused **storefront** with a dedicated **admin control room**, joined by a transactional order and payment engine. Customers can search and filter a catalogue of nineteen seeded products, inspect product galleries and verified reviews, save items to a server-side wishlist, manage a persistent cart, check out with a card, a JazzCash mobile wallet or cash on delivery, and follow each order from payment through dispatch to delivery on a tracking page with a full status timeline.

The system has two roles — **Customer** and **Admin** — each with its own surface and its own guard rails. Customers hold accounts secured with bcrypt-hashed passwords and signed JWT session cookies; admins manage the catalogue, fulfilment queue, customer directory and review moderation from `/admin`, protected by a Next.js 16 Proxy gate and re-verified inside every API handler. Browsing the catalogue is public so visitors can explore before registering.

Payments are handled through a **deterministic sandbox gateway** (`processSandboxPayment()` in `src/lib/payments.ts`) that validates real card mechanics (digit count, Luhn checksum, expiry date, CVC format) and produces predictable outcomes: the test card `4242 4242 4242 4242` succeeds, `4000 0000 0000 0002` is declined by the issuer, a valid `03XXXXXXXXX` mobile number succeeds as a JazzCash wallet payment, and cash on delivery creates an order with payment pending until the admin marks it delivered. The function is the single seam where a production Stripe `PaymentIntent` or JazzCash hosted-checkout call would be inserted; the order engine only consumes the returned status. Card numbers and CVCs are never stored — only a generated transaction ID, the last four digits and the outcome.

The data layer is PostgreSQL accessed through Prisma 6.19 with eleven models stored in a dedicated `ecommerce` schema: users, saved addresses, categories, products, product images, orders, order items, payments, reviews, wishlist items and an append-only order status history. Checkout, cancellation, status transitions, stock adjustments, refunds and review moderation all run inside database transactions with server-side recomputation of every price, line total, shipping fee and grand total. Stock is decremented with conditional updates (`stock >= quantity`) so concurrent checkouts cannot oversell, and the order state machine (`ORDER_TRANSITIONS`) rejects illegal jumps with a `409` listing the permitted next statuses.

The application was verified in three layers: static checks (`npm run typecheck`, `npm run lint`, a 25-route production `npm run build`), an automated 27-check HTTP smoke suite (`npm run smoke`, **27 passed / 0 failed**) that walks the real storefront, auth, wishlist, payment decline/success, cancellation, tracking and admin console, and a structured manual matrix covering UI flows, edge cases and security isolation. Sixteen screenshots were captured at a 1440 px viewport, and this report is produced from Markdown through a repeatable `npm run docs:build` pipeline that embeds diagrams and screenshots and renders the final PDF with headless Chrome and `pdf-lib`.

**Key facts at a glance**

| Dimension | Value |
| --- | --- |
| Roles | Customer, Admin (public guest browsing of the storefront) |
| Core modules | Storefront, catalogue, cart, wishlist, checkout with 3 payment providers, order tracking, verified reviews, admin console (dashboard, products, orders, customers, reviews) |
| Data model | 11 Prisma models, 5 PostgreSQL enums, `ecommerce` schema, 3NF with documented snapshots |
| Payment modes | Stripe-style card sandbox, JazzCash wallet sandbox, cash on delivery |
| Order statuses | `PENDING_PAYMENT`, `PAID`, `PROCESSING`, `SHIPPED`, `DELIVERED`, `CANCELLED`, `REFUNDED` |
| Local database | Bundled PostgreSQL 19 via `embedded-postgres` on `localhost:5433` (`npm run db:local`) |
| Hosted database target | Supabase PostgreSQL (pooled `DATABASE_URL` + direct `DIRECT_URL`, `schema=ecommerce`) |
| Verification | Typecheck, lint, production build (25 routes), 27-check smoke suite, manual matrix, 16 screenshots |
| Source size | ≈ 11,600 lines of TypeScript/TSX, Prisma, scripts and CSS |
| Report build | `npm run docs:build` → styled HTML + `ShopWave-Project-Documentation.pdf` |

---

## 2. Introduction

### 2.1 Background

Small and mid-sized retailers in Pakistan increasingly sell through social media inboxes and spreadsheets. That works for a handful of orders but breaks down quickly: stock is oversold because two people sell the last unit, payment confirmation depends on screenshots sent over chat, customers repeatedly ask "where is my order?", product information is inconsistent, and the owner has no reliable view of revenue, best sellers or pending work. The internship brief for Project 7 — *E-commerce with Online Payment* — asks for exactly the system that replaces those ad-hoc tools: a catalogue with search and filters, cart and wishlist, a checkout tied to a payment gateway (Stripe or JazzCash sandbox), order tracking and history, product reviews, and an admin dashboard for products, orders and users.

ShopWave was built as a complete, realistic answer to that brief. Rather than a single-role demo, it separates the **customer experience** (browse → save → buy → track → review) from the **operations experience** (catalogue management → fulfilment → customer care → moderation → analytics) and connects them through one consistent PostgreSQL data model and one order/payment state machine.

### 2.2 Problem statement

The store needs a web application that:

1. Lets visitors discover products through fast search, category/price/rating/availability filters and sorting, without requiring an account to browse.
2. Lets registered customers keep a persistent cart and wishlist, check out with accurate server-computed totals, and pay through a gateway flow that behaves like a real provider — including failure handling.
3. Gives every customer a trustworthy record of what they bought, what they paid, what they paid with, and exactly where their order is in fulfilment, while allowing cancellation only while it is still operationally safe.
4. Collects product feedback that is tied to real purchases and cannot be spammed or self-published, and reflects approved ratings in the catalogue.
5. Gives the store owner a role-protected console to manage products (including safe archiving instead of destructive deletes), advance orders through a controlled lifecycle, look after customers (including suspending abusive accounts), moderate reviews and see live business metrics.

### 2.3 Objectives

| ID | Objective | Success measure |
| --- | --- | --- |
| O1 | Public storefront with searchable, filterable, sortable and paginated catalogue | `/products` supports `q`, category, price range, rating, featured, in-stock, five sorts and 12-per-page pagination |
| O2 | Persistent client cart and server-side wishlist | Cart survives reloads (`localStorage`, `shopwave_cart_v1`); wishlist add/remove is idempotent and stored per user |
| O3 | Secure account system with customer/admin roles | bcrypt (cost 12) passwords, HS256 JWT in an httpOnly `shopwave_session` cookie, Proxy route guards, API role checks against the database |
| O4 | Checkout with real gateway-style payment semantics | Sandbox supports Stripe-style cards, JazzCash wallet and COD; success returns `201`, declines return `402` with no order created; totals recomputed server-side |
| O5 | Order tracking, history and safe cancellation | `/orders` + `/orders/[id]` timeline; cancellation allowed only in `PENDING_PAYMENT`, `PAID`, `PROCESSING`; refunds/stock release handled transactionally |
| O6 | Verified product reviews with moderation | Only delivered order lines can be reviewed, once per product per customer; new reviews `PENDING`; approved reviews update `ratingAvg`/`ratingCount` |
| O7 | Admin console for products, orders, customers, reviews and analytics | `/admin` KPI cards + 4 charts; products CRUD + archive/restore; orders table + detail dialog + legal status transitions; customer edit/suspend; review moderation |
| O8 | Production-quality engineering evidence | Typecheck, lint, production build, 27-check smoke suite, 16 screenshots, complete documentation PDF, ERD and API reference |

### 2.4 Scope

**In scope**

- Public storefront: home page (hero, categories, trust strip, featured and latest products), catalogue with search/filters/sort/pagination, product detail with gallery, reviews and related items.
- Authentication: customer registration, login, logout, session probe; seeded admin; role-based access control; account suspension.
- Customer shopping: `localStorage` cart with live badge counts, server-side wishlist, checkout (shipping form, saved address option, Stripe sandbox / JazzCash sandbox / COD tabs), order history, order tracking timeline, cancellation and (for seeded pending orders) settlement of a pending online payment.
- Payments: deterministic sandbox gateway with card validation (length, Luhn, expiry, CVC), JazzCash mobile validation and cash-on-delivery pending flow; full/partial failure semantics; audit fields (`transactionId`, `cardLast4`, `failureReason`, `paidAt`).
- Orders: server-authoritative pricing, flat Rs 250 shipping free over Rs 10,000, race-safe stock decrement, order number generation (`SW-<year>-<0000>`), transactional status transitions, COD payment capture on delivery, refunds and stock restoration.
- Reviews: verified-purchase reviews, one per customer per product, moderation queue, rating recalculation.
- Admin console: dashboard with KPIs and four charts, product management (create, edit, archive, restore), orders management (search, status tabs, detail dialog, timeline, next-status control), customer directory (edit, suspend/reactivate), review moderation.
- Database: PostgreSQL in the `ecommerce` schema, Prisma models/enums/indexes/constraints, idempotent seed script.
- Quality and documentation: TypeScript strict checks, ESLint, production build, HTTP smoke suite, deterministic screenshot capture, ERD/architecture/state diagrams, API reference, testing guide and PDF report.

**Out of scope for this version**

- Live Stripe or JazzCash credentials, webhooks, 3-D Secure/OTP and real money movement (the sandbox sits behind a single documented seam).
- Binary file uploads for product images (image URLs are used, with an inline SVG fallback).
- Email/SMS delivery (SMTP variables are scaffolded in `.env.example`), multi-currency, tax calculation, coupons (checkout always writes `discount = 0`; one seeded historical order carries a Rs 500 discount to demonstrate the column), guest checkout, timed stock reservations, partial refunds, and browser-driven Playwright E2E (UI flows were exercised manually and via the HTTP smoke suite; `puppeteer-core` is used for screenshot capture).

---

## 3. Technology background

### 3.1 Why Next.js 16 and Node.js

ShopWave uses the **Next.js 16 App Router** with React 19 and TypeScript 5 on a Node.js runtime. This single framework covers the whole product:

- **Server Components** render catalogue, product, cart summary, checkout, orders and admin pages with direct Prisma reads — no separate REST calls for page data, no loading spinners on first paint, and sensitive queries stay on the server.
- **Client Components** are used only where interactivity demands it: the cart store, checkout form, product gallery and actions, wishlist toggles, order cancellation buttons and admin dialogs/charts.
- **Route Handlers** (`src/app/api/**/route.ts`) expose a clean JSON API for mutations and for the smoke suite, with a consistent `{ data }` / `{ error, details }` envelope.
- **Server-side route protection** lives in `src/proxy.ts` (Next.js 16's renamed middleware/Proxy convention). It verifies the JWT session cookie and enforces the public allow-list, redirecting guests away from `/checkout`, `/orders`, `/wishlist` and `/admin`, redirecting signed-in users away from `/login` and `/register`, and requiring the `ADMIN` role for `/admin` and `/api/admin`.
- Next.js 16's request APIs are asynchronous (`await cookies()`, `await params`, `await searchParams`), which the codebase follows throughout. `next build` compiles the app to 25 routes and the project builds cleanly on Node 22.

Node.js is the natural runtime for the route handlers: it supports `node:crypto`, bcrypt and Prisma natively, allows shared TypeScript modules between server and client (validators, constants, order-state helpers), and deploys without extra infrastructure on platforms such as Vercel.

### 3.2 Why PostgreSQL on Supabase

The chosen stack for the internship projects is Supabase, which provides managed PostgreSQL, connection pooling and a web dashboard. E-commerce is a textbook relational workload:

- **Referential integrity** matters — an order item must always point at an order, a payment at an order, a review at a delivered order item. Foreign keys, unique constraints and enums (rather than loose JSON documents) prevent orphaned or contradictory records.
- **Transactions** are essential. Placing an order touches product stock, orders, order items, payments and status history; if the last line fails the stock check, every earlier write must roll back. PostgreSQL gives strong ACID guarantees that Prisma exposes through interactive transactions.
- **Aggregations** drive the admin dashboard (revenue by month, orders by status, best sellers, revenue by category, customer order counts, pending badges) and are naturally expressed in SQL/Prisma group-bys and joins.
- **Schema isolation**: ShopWave keeps all of its tables in a dedicated `ecommerce` PostgreSQL schema via `?schema=ecommerce`, so it can share one Supabase project with the other internship projects (for example Project 6's fleet tables) without name collisions. Prisma applies the schema parameter both for migrations/pushes and at runtime.

The originally provisioned Supabase project for this internship became unreachable during development (DNS `ENOTFOUND`), so the repository also ships a **zero-config local PostgreSQL 19 fallback** using the `embedded-postgres` dev dependency (`npm run db:local`). It boots a persistent cluster in `.pgdata/` on port 5433 with the same database name and `ecommerce` schema. The application code, Prisma schema and environment contract are identical in both modes: switching to Supabase is a matter of replacing `DATABASE_URL` and `DIRECT_URL` in `.env`. This satisfies the approved Supabase/PostgreSQL requirement while keeping the project fully demonstrable offline.

### 3.3 Why Prisma

Prisma 6.19 is the ORM layer between the Next.js server and PostgreSQL:

- **Type-safe data access**: the generated client from `prisma/schema.prisma` gives autocompletion and compile-time checks for every model, relation, `select`, `include` and `where` clause, which catches mistakes such as misspelled status values or missing relations at build time.
- **Single source of truth for the schema**: eleven models and five enums, with indexes (`@@index`), unique constraints (`@unique`, `@@unique`) and referential actions declared in one readable file. `npx prisma db push` synchronises it to the database; `prisma db seed` runs the TypeScript seed via `tsx`.
- **Interactive transactions** with an explicit timeout wrapper (`transaction()` in `src/lib/db.ts`, 20-second budget) so multi-step order, cancellation, status-change and moderation writes are atomic.
- **Pooled + direct connections**: the datasource declares `url = env("DATABASE_URL")` and `directUrl = env("DIRECT_URL")`, matching Supabase's pooler topology for serverless-style runtimes while migrations use the direct connection.
- **Developer tooling**: Prisma Studio (`npm run db:studio`) for inspecting records, structured error codes (`P2002`, `P2025`, `P2003`) mapped to meaningful HTTP responses in `handleApiError()`, and retry-on-transient-error logic in the client wrapper.

### 3.4 Supporting libraries

| Library | Version | Role in ShopWave |
| --- | --- | --- |
| React | 19.3 | UI runtime for Server and Client Components |
| Tailwind CSS | 4.3 | Utility-first styling, custom violet/slate design tokens |
| Radix UI (`@radix-ui/react-dialog`, `react-dropdown-menu`, `react-slot`) | latest | Accessible dialog and dropdown primitives for admin shells, status updates, product forms and menu navigation |
| `class-variance-authority`, `clsx`, `tailwind-merge` | latest | Typed component variants and safe conditional class composition (`cn()`), e.g. buttons, badges |
| `lucide-react` | 1.87 | Consistent outline icon set (cart, heart, package, chart, shield, etc.) |
| `recharts` | 3.11 | Admin dashboard charts: revenue-trend area chart, orders-by-status donut, best-sellers bar chart, revenue-by-category donut |
| `sonner` | 2.x | Toast notifications for cart, wishlist, checkout, review, admin and error feedback |
| `date-fns` | 4.x | Readable date formatting and relative times for orders, reviews and dashboards |
| `zod` | 4.6 | Runtime request-body validation with precise, field-level `422` issue lists; shared schemas in `src/lib/validators.ts` |
| `jose` | 6.x | HS256 JWT signing/verification for the `shopwave_session` cookie |
| `bcryptjs` | 3.x | Password hashing (cost 12) and constant-style comparison via `bcrypt.compare` |
| `marked` | 18.x | Markdown → HTML conversion for this report (`scripts/build-docs.mjs`) |
| `pdf-lib` | 1.x | Adds the page-numbered footer and document metadata to the Chrome-rendered PDF |
| `tsx` | 4.x | Runs the TypeScript Prisma seed script (`prisma/seed.ts`) |
| `embedded-postgres` | 19 beta | Dev dependency that boots a local PostgreSQL 19 cluster for `npm run db:local` |
| `puppeteer-core` | 26.x | Drives locally installed Chrome/Edge to capture the 16 documentation screenshots at a fixed 1440 px viewport |

## 4. Requirements

### 4.1 Stakeholders and personas

| Persona | Description | Primary goals | Surface |
| --- | --- | --- | --- |
| **Guest visitor** | Someone who has not created an account yet | Discover products, search and filter, read reviews and prices, add items to a cart, then decide to register at checkout | Storefront (public pages) |
| **Customer** | Registered shopper (e.g., Ayesha Khan in Karachi) | Keep a wishlist, check out with a preferred payment method, know where an order is, cancel while still possible, review delivered purchases | Storefront + account |
| **Admin / store owner** | Runs the store (seeded Abdullah Zafar account) | Keep the catalogue accurate, move orders through fulfilment, capture COD payments, handle refunds, look after customers, moderate reviews, monitor revenue and best sellers | `/admin` console |
| **Instructor / evaluator** | Devloria supervisor reviewing Project 7 | Confirm all brief requirements are demonstrably implemented, secure, documented and reproducible | README, docs PDF, demo video, live app |

### 4.2 Functional requirements

| ID | Requirement | Implementation | Evidence |
| --- | --- | --- | --- |
| FR-01 | Visitors can register and sign in with email and password | `POST /api/auth/register`, `POST /api/auth/login`, bcrypt hashing, JWT cookie | Smoke: login `200`, bad password `401`; screenshots via authenticated capture |
| FR-02 | Roles separate customers from administrators | `Role` enum, Proxy admin gate, `requireApiRole(["ADMIN"])` reloading the account from the DB | Smoke checks 21–27 (admin session reaches admin pages and API validation); manual A11–A13 and V2–V3 (customer redirected from `/admin`, `403` on admin APIs) |
| FR-03 | Public catalogue with search, filters, sorting and pagination | `/products` Server Component reading `searchParams`: `q` across name/description/SKU/category, category slug, min/max price, rating, featured, in-stock, 5 sort options, 12 per page | `docs/screenshots/02-catalogue-filters.png`; `GET /api/products` |
| FR-04 | Rich product detail page | Gallery with thumbnails, compare-at pricing, stock status, description, approved reviews, rating summary, related products | `docs/screenshots/03-product-detail.png`, `03b-product-detail-full.png` |
| FR-05 | Persistent cart with live totals | `localStorage` store `shopwave_cart_v1` via `useSyncExternalStore`, quantity steppers capped at stock, remove, subtotal/shipping/total summary | `docs/screenshots/04-cart.png`; header badge |
| FR-06 | Server-side wishlist | `GET/POST/DELETE /api/wishlist`, composite unique `(userId, productId)`, wishlist page and header count | Smoke checks 12–13; `/wishlist` screenshot index |
| FR-07 | Checkout with online payment gateway (sandbox) | Checkout form + three provider tabs; `POST /api/orders` runs `processSandboxPayment()` for Stripe cards and JazzCash mobile, plus COD | Smoke checks 14–16 and 19–20; `docs/screenshots/05-checkout.png` |
| FR-08 | Declined payments are handled safely | Declined test card returns `402` with gateway message and **no order/stock change** | Smoke check 14; manual matrix C6–C7 |
| FR-09 | Server-authoritative pricing and stock | Products reloaded in the order handler; line totals, shipping (Rs 250, free ≥ Rs 10,000) and total computed server-side; conditional stock decrement in a transaction | `src/app/api/orders/route.ts` (code review); smoke checks 19–20; manual C12–C13 |
| FR-10 | Order history and tracking | `/orders` list; `/orders/[id]` with timeline from `OrderStatusHistory`, line items, address snapshot, payment summary | `docs/screenshots/06-orders.png`, `07-order-tracking.png`; smoke check 17 |
| FR-11 | Customers can cancel eligible orders | `POST /api/orders/[id]/cancel` for `PENDING_PAYMENT`/`PAID`/`PROCESSING`; paid → `REFUNDED`, unpaid → `CANCELLED`; stock returned | Smoke check 18; manual O4–O7 |
| FR-12 | Pending online orders can be settled | `POST /api/orders/[id]/pay` re-runs sandbox gateway for the order's provider, updates payment/order/history | Seeded `SW-2026-0009`; manual O8 |
| FR-13 | Verified product reviews | `POST /api/reviews` requires delivered order line owned by caller, one review per product per customer, starts `PENDING` | Manual R1–R6; API returns `403/409` accordingly |
| FR-14 | Review moderation affects catalogue ratings | Admin approve/reject via `PATCH /api/admin/reviews/[id]`; `recalculateProductRating()` recomputes `ratingAvg`/`ratingCount` from `APPROVED` reviews only | `docs/screenshots/13-admin-reviews.png`; product page |
| FR-15 | Admin dashboard with KPIs and charts | `/admin`: revenue/orders/customers/products KPIs, revenue-trend area chart, orders-by-status donut, best-sellers bar chart, revenue-by-category donut, recent orders | `docs/screenshots/08-admin-dashboard.png`, `08b-admin-dashboard-full.png` |
| FR-16 | Admin product management | `POST /api/admin/products`, `PATCH/DELETE /api/admin/products/[id]`; create/edit validation, unique SKU, generated slug, archive (soft delete) and restore | `docs/screenshots/09-admin-products.png`; manual AP1–AP8 |
| FR-17 | Admin order management with controlled lifecycle | `/admin/orders` search + status tabs; detail dialog; `PATCH /api/admin/orders/[id]` enforces `ORDER_TRANSITIONS`, stamps timestamps, captures COD payment on delivery, refunds, restores stock, appends history | `docs/screenshots/10-admin-orders.png`, `11-admin-order-detail.png`; manual AO1–AO8 |
| FR-18 | Admin customer management | `/admin/customers`; `PATCH /api/admin/customers/[id]` edits name/phone and suspends/reactivates; suspension blocks login and existing sessions | `docs/screenshots/12-admin-customers.png`; manual AC1–AC5 |
| FR-19 | Demo data and reproducible setup | `prisma/seed.ts`: 19 products, 5 categories, 6 users, 12 orders across all statuses/providers, 10 reviews, wishlists, addresses | `npm run db:seed`; README |
| FR-20 | Documentation and submission assets | README, ERD, API reference, testing guide, screenshot index, 15-section report, PDF, 16 screenshots, diagrams, demo video | `docs/`; `npm run docs:build` |

### 4.3 Non-functional requirements

| Category | Requirement | How ShopWave addresses it |
| --- | --- | --- |
| **Security** | Protect accounts, payments and administrative operations | bcrypt cost 12; HS256 JWT (≥ 32-char secret) in httpOnly, SameSite=Lax cookie, `secure` in production; Proxy + page + API guards; `requireApiRole()` reloads the user and role from the database on every API call; ownership checks on orders, payments and reviews; Zod validation on all mutations; Prisma parameterised queries; no card/CVC storage; role escalation impossible via public register |
| **Data integrity** | No overselling, no orphaned records, auditable totals | Foreign keys with explicit actions; unique constraints (email, slug, SKU, order number, one payment per order, one review per order item, one review per product per user, one wishlist row per user/product); enums; server-side totals; conditional stock decrement; `prisma.$transaction` for every multi-table write; append-only status history |
| **Performance & scalability** | Fast catalogue and admin queries | Indexes on foreign keys, status, featured/active flags, `placedAt`, `(productId, status)`, `(orderId, createdAt)`; paginated catalogue (12/page, server-rendered); Prisma client singleton with transient-error retry; Supabase pooler URL parameters |
| **Usability** | Clear, polished, forgiving interactions | Consistent violet/slate visual language; toasts for every mutation; inline Zod error messages; empty states; loading feedback; sensible redirects (`?next=`); test-card hints on checkout |
| **Accessibility** | Keyboard and screen-reader friendly | Semantic HTML and landmarks; labels tied to inputs; accessible Radix Dialog/Dropdown primitives (focus trap, Escape to close, ARIA roles); visible focus styles; descriptive button text and alt text; colour is never the only status signal (badges pair text + colour) |
| **Reliability** | Predictable failures and recoverable state | Uniform error envelope with correct status codes (`401/402/403/404/409/422`); sandbox gateway deterministic; failed payments leave no orphan orders; seed script idempotent (clears then recreates); local DB fallback removes single-point dependency on a hosted project |
| **Maintainability** | Easy to read, extend and verify | Strict TypeScript; feature-grouped route folders; central `lib` modules (validators, constants, order-status, payments, auth, reviews, format); small reusable UI primitives; typed Prisma client; scripts for smoke, screenshots and docs |
| **Portability / deployability** | Runs locally and on managed hosting | Node 20+; `.env.example`; zero-config local Postgres option; Supabase/RDS-compatible Postgres URLs; standard `next build` / `next start`; Vercel-ready |

### 4.4 Assumptions and constraints

1. **Single vendor, single currency.** ShopWave is a single-store marketplace in Pakistani Rupees (PKR, whole rupees stored as integers); there is no multi-vendor split, tax engine or currency conversion.
2. **Sandbox payments.** The brief explicitly allows a sandbox gateway. No live credentials are required or stored; the sandbox follows Stripe's documented test-card behaviours (`4242…` success, `4000…0002` decline) and a JazzCash mobile-number rule (`03XXXXXXXXX`). A real provider replaces one function.
3. **Delivered sandbox card numbers are demo data.** They are public test numbers from payment-provider documentation; real card numbers must never be entered into a sandbox and are not persisted by ShopWave regardless.
4. **Accounts required to buy.** Guests may browse, search and build a cart, but checkout, wishlist, orders, reviews and the admin console require a signed-in session. This keeps ownership and audit trails unambiguous.
5. **Hosted Supabase availability.** The provisioned Supabase project was unreachable (`ENOTFOUND`). The app uses the same PostgreSQL + `schema=ecommerce` contract against a bundled local PostgreSQL 19 cluster for development/demo; switching back to Supabase involves only `.env` changes and re-running push + seed.
6. **Images are URLs.** Products reference Unsplash and inline fallback images rather than uploaded binaries; an `onError`/placeholder mechanism prevents broken layouts.
7. **Order number format.** Numbers follow `SW-<year>-<sequence>` (e.g., `SW-2026-0001`), collision-checked inside the transaction.
8. **Deadline.** Submission is due **12 January 2027**; the deliverable package (GitHub link, ERD, 6–8 screenshots, 2–3 minute demo video, documentation PDF) must be added to the assignment and turned in before then.

---

## 5. System design

### 5.1 Architecture

ShopWave is a layered monolith deployed as a single Next.js 16 application. The diagram below shows the client components, the server-side layers (Proxy, Server Components, Route Handlers and the payment seam), the data layer (Prisma + PostgreSQL in the `ecommerce` schema) and the external services (sandbox gateway, optional email scaffold).

![ShopWave system architecture](assets/architecture.png)

*Figure 1 — ShopWave system architecture: React 19 client surfaces, Next.js 16 server layers (proxy, server components, route handlers, payment seam), Prisma/PostgreSQL data layer and external payment seam.*

**Request flows**

1. **Page load.** A browser request hits `src/proxy.ts`, which verifies the `shopwave_session` JWT when present and applies the public allow-list. Public pages (home, catalogue, product detail) render for everyone; protected pages (`/checkout`, `/orders`, `/orders/[id]`, `/wishlist`, `/admin/*`) require a session and admin pages additionally require the `ADMIN` role. Signed-in users visiting `/login` or `/register` are redirected to the storefront. Server Components then load data through Prisma and, for account surfaces, re-verify the user with `getCurrentUser()` (which rejects deactivated accounts) before returning HTML.
2. **Client mutations.** Interactive components call `/api/*` route handlers with `fetch` and JSON. Handlers validate the body with Zod (`parseBody`), authorise with `requireApiRole()` (which reloads the account row, checks `isActive` and the current role), apply ownership and business rules, write through Prisma — using `transaction()` for multi-table operations — and return `{ data }` or a mapped error from `handleApiError()`.
3. **Payment capture.** `POST /api/orders` (and `POST /api/orders/[id]/pay`) computes the authoritative total and calls `processSandboxPayment({ provider, amount, card, jazzcashMobile })`. Only a `PAID` result proceeds to order creation or settlement; `COD` returns `PENDING`. The gateway is intentionally the only place that knows provider-specific rules, so replacing the sandbox with a live Stripe PaymentIntent or JazzCash hosted-checkout redirect does not change the order engine.
4. **Admin mutations.** Admin dialogs and forms call `/api/admin/*`, which require the `ADMIN` role, enforce the order state machine, recalculate ratings, restore stock and append audit entries atomically, then return a small JSON result so the client can update its table and toast.

**Design principles applied**

- **Server as the source of truth.** Prices, stock, shipping, totals, order status, payment status, stock restoration and ratings are all computed or validated on the server. Client state is a convenience layer.
- **Defence in depth.** The Proxy is the first gate; protected Server Components re-check the session and active flag; API handlers re-check role and ownership. Hiding a button in the UI is never the only control.
- **One error contract.** Every API failure maps cleanly through `handleApiError()`: Zod → `422` with issues, Prisma `P2002` → `409`, `P2025` → `404`, `P2003` → `400`, everything else logged and returned as a generic `500`.
- **Atomic business events.** Placing an order, cancelling, advancing status, refunding and moderating a review each happen inside a single transaction so partial state cannot exist.
- **Snapshot history.** Orders copy their shipping address, line items copy name/SKU/image/unit price, and payments copy amount and receipt metadata, so later catalogue or profile edits never rewrite history.

### 5.2 Module breakdown

| Layer / module | Location | Responsibility |
| --- | --- | --- |
| Route protection | `src/proxy.ts` | JWT verification, public allow-list, auth redirects, `/admin` + `/api/admin` role gate |
| Auth library | `src/lib/auth.ts`, `src/lib/jwt.ts` | Password hashing/verification (bcrypt cost 12), `shopwave_session` cookie creation/clearing (HS256, 7 days, httpOnly, SameSite=Lax, secure in prod), `getSession`, `getCurrentUser`, `requireApiRole` (reloads account, checks active + role) |
| Database client | `src/lib/db.ts` | Prisma singleton, retry on transient connection errors, `transaction()` helper with 20-second interactive timeout |
| API helpers | `src/lib/api.ts` | `jsonOk`, `jsonError`, `parseBody`, `handleApiError` mapping Zod/Prisma errors |
| Validators | `src/lib/validators.ts` | Zod schemas for auth, products, categories, orders (with `superRefine` for provider-specific requirements), statuses, reviews, moderation, customers, wishlist, addresses |
| Payment seam | `src/lib/payments.ts` | `processSandboxPayment()` — COD pending; JazzCash mobile regex + success id; Stripe card digit count, decline card, Luhn, expiry, CVC; generates transaction ids and last four |
| Order state machine | `src/lib/order-status.ts` | `ORDER_TRANSITIONS`, `canTransition()`, `nextStatuses()` used by both API and admin UI |
| Reviews | `src/lib/reviews.ts` | `recalculateProductRating()` — recompute `ratingAvg` (2 decimals) and `ratingCount` from `APPROVED` reviews |
| Cart store | `src/lib/cart.tsx` | `localStorage`-persisted cart (`shopwave_cart_v1`), `useSyncExternalStore`, add/update/remove/clear, badge count, totals helpers |
| Constants & formatting | `src/lib/constants.ts`, `format.ts`, `slug.ts`, `utils.ts` | Order statuses, providers, PKR formatting, shipping fee (250) and free threshold (10,000), test cards, placeholder SVG image, date formatting, slug generation, `cn()` |
| Storefront routes | `src/app/(store)/*` | Home, catalogue, product detail, cart, checkout, wishlist, orders, order tracking; shared header/footer with cart/wishlist badges and account menu |
| Auth screens | `src/app/login`, `src/app/register` | Customer sign-in and registration forms with demo hints and validation feedback |
| Admin routes | `src/app/(admin)/admin/*` | Layout + shell (sidebar/badges), dashboard, products, orders, customers, reviews pages and client tables/dialogs |
| API routes | `src/app/api/**` | 17 route handlers covering auth, catalogue, wishlist, orders, reviews and admin operations |
| Shared UI | `src/components/ui/*`, `shared/*` | Buttons, inputs, textarea, select, label, card, badge, table, dialog, dropdown menu, avatar, separator, skeleton, toaster, status badge, star rating, form field, page header, empty state |
| Dashboard charts | `src/components/dashboard/dashboard-charts.tsx` | Recharts client components for the four admin charts |
| Store components | `src/components/store/*` | Product card/gallery/actions, sort select, cart view, checkout form, wishlist grid, review form, order actions |
| Layout components | `src/components/layout/*` | Store header (mobile nav, search entry points, cart/wishlist badges, account dropdown), store footer, admin shell |
| Database schema & seed | `prisma/schema.prisma`, `prisma/seed.ts` | 11 models + 5 enums; deterministic demo data |
| Tooling scripts | `scripts/dev-db.mjs`, `smoke-test.mjs`, `capture-screenshots.mjs`, `build-docs.mjs` | Local PostgreSQL cluster, 27-check HTTP smoke suite, 16 screenshot captures, docs HTML/PDF build |

### 5.3 Navigation and route protection

| Route | Access | Notes |
| --- | --- | --- |
| `/` | Public | Home: hero, categories, trust strip, featured/latest products |
| `/products` | Public | Catalogue: search, filters, sort, pagination (Server Component, shareable query string) |
| `/products/[slug]` | Public | Product detail; `notFound()` if missing or archived |
| `/cart` | Public | Client-side cart page reading `localStorage` |
| `/login`, `/register` | Guests only | Signed-in users redirected away by the Proxy |
| `/checkout` | Customer/Admin | Checkout form + payment tabs; empty-cart guard; requires session for `POST /api/orders` |
| `/wishlist` | Customer/Admin | Server-loaded wishlist grid |
| `/orders` | Customer/Admin | Own order history |
| `/orders/[id]` | Owner (or admin) | Tracking timeline, items, address, payment; ownership enforced in page |
| `/admin` | Admin only | Dashboard KPIs + 4 charts |
| `/admin/products` | Admin only | Product table + create/edit dialog + archive/restore |
| `/admin/orders` | Admin only | Orders table with search/status tabs + detail/status dialog |
| `/admin/customers` | Admin only | Customer directory + edit/suspend dialog |
| `/admin/reviews` | Admin only | Review moderation queue |
| `/api/auth/*` | Public | `register`, `login`, `logout` (POST + GET), `me` |
| `/api/products`, `/api/categories` | Public | Catalogue JSON for client features and smoke tests |
| `/api/wishlist`, `/api/orders*`, `/api/reviews` | Signed in | Customer-scoped operations with ownership checks |
| `/api/admin/*` | Admin only | Product, order, customer and review management |

The Proxy's public allow-list covers the storefront pages, auth screens and their assets; everything else requires a valid session. Admin paths are matched separately: non-admins are redirected for pages, while `/api/admin/*` requests without an admin session receive a JSON `401`/`403` from the handler. Both the layout for the admin route group and every admin API handler enforce the same rule, so a misconfigured redirect can never expose admin data.

### 5.4 UI design system

- **Brand**: **ShopWave** — a modern, calm storefront identity. The primary accent is **violet-600 (`#7c3aed`)** with lighter violet surfaces (`violet-50 #f5f3ff`, `violet-100`, `violet-500 #8b5cf6`), paired with **slate-950 (`#020617`)** for dark surfaces/headings and white for cards. Semantic colours distinguish statuses (e.g., emerald for paid/delivered/approved, amber for pending/payment-pending, sky for processing/shipped, rose for cancelled/rejected/failed, violet/slate for refunded/archived) and always appear together with a text label in a status badge.
- **Typography and spacing**: a clean sans stack with tight tracking on headings, generous line height for body text and a consistent 4/8 px spacing rhythm. Cards use subtle slate borders, small radii and restrained shadows; tables use zebra striping and horizontal scroll on narrow screens.
- **Route groups for distinct chrome**: `src/app/(store)/layout.tsx` renders the customer-facing header (logo, primary nav, search/catalogue link, wishlist badge, cart badge, account dropdown with "My orders", "Wishlist" and "Admin console" for admins, or "Sign in"/"Create account") and footer. `src/app/(admin)/admin/layout.tsx` renders a separate `AdminShell` with a grouped sidebar (Overview, Catalogue, Sales, People), pending-order and pending-review badges, page titles, a "View storefront" link and an admin account dropdown.
- **Component primitives**: a small in-house UI kit in `src/components/ui` (Button with variants, Input, Textarea, Select, Label, Card, Badge, Table, Dialog, DropdownMenu, Avatar, Separator, Skeleton, Toaster) keeps spacing, focus rings and disabled/pending states consistent between the storefront and the console.
- **Feedback**: `sonner` toasts confirm cart/wishlist actions, checkout success, review submission and admin updates, while API error messages surface directly in toasts or inline under fields. Destructive or consequential admin actions (archive, status change, suspend, moderation) go through confirmation dialogs or explicit selects.
- **Responsive behaviour**: the storefront grids collapse from four product columns to two and then one; the catalogue filter rail is collapsible; the admin sidebar becomes a slide-over drawer opened from a hamburger button; tables scroll or reduce columns; dialogs remain usable at mobile widths. Screens are captured and verified at a 1440 px desktop viewport.

## 6. Database design

ShopWave's data model is defined in `prisma/schema.prisma` and stored in PostgreSQL under the dedicated `ecommerce` schema (`?schema=ecommerce`). It contains **11 models** and **5 enums**, designed to third normal form (3NF) with a small set of deliberate, single-writer snapshots that preserve order history. The full narrative reference (including the complete column-level Mermaid source) lives in `docs/ERD.md`.

### 6.1 Entity relationship diagram

![ShopWave entity relationship summary](assets/erd-summary.png)

*Figure 2 — ShopWave ERD summary: eleven entities and their crow's-foot relationships. The full column-level diagram is available in `docs/assets/erd.png` (source `docs/assets/erd.mmd`) and `docs/ERD.md`.*

### 6.2 Entities

| Model (table) | Purpose | Key fields |
| --- | --- | --- |
| `User` (`users`) | Account identity, role and access state | `id` PK (CUID), `name`, `email` unique, `passwordHash`, `role` (`ADMIN`/`CUSTOMER`), `phone`, `avatarUrl`, `isActive`, `lastLoginAt`, `createdAt`, `updatedAt` |
| `Address` (`addresses`) | Saved shipping address in a customer's address book | `id` PK, `userId` FK, `label`, `fullName`, `phone`, `line1`, `line2`, `city`, `state`, `postalCode`, `country`, `isDefault` |
| `Category` (`categories`) | Storefront department | `id` PK, `name` unique, `slug` unique, `description`, `imageUrl`, `sortOrder`, `isActive` |
| `Product` (`products`) | Catalogue item | `id` PK, `name`, `slug` unique, `sku` unique, `description`, `categoryId` FK, `price`, `compareAtPrice`, `stock`, `isFeatured`, `isActive`, `ratingAvg`, `ratingCount` |
| `ProductImage` (`product_images`) | Ordered gallery images per product | `id` PK, `productId` FK, `url`, `alt`, `sortOrder`, `isPrimary` |
| `Order` (`orders`) | Customer purchase and fulfilment record | `id` PK, `orderNumber` unique (`SW-<year>-<0000>`), `userId` FK, `status`, `subtotal`, `shippingFee`, `discount`, `total`, `currency`, full shipping snapshot (`shipFullName`, `shipPhone`, `shipLine1/2`, `shipCity`, `shipState`, `shipPostalCode`, `shipCountry`), `notes`, `placedAt`, `paidAt`, `shippedAt`, `deliveredAt`, `cancelledAt` |
| `OrderItem` (`order_items`) | Purchased line with immutable price snapshot | `id` PK, `orderId` FK, `productId` FK, `productName`, `productSku`, `imageUrl`, `unitPrice`, `quantity`, `lineTotal` |
| `Payment` (`payments`) | Payment attempt and gateway receipt (one per order) | `id` PK, `orderId` FK **unique**, `provider` (`STRIPE`/`JAZZCASH`/`COD`), `status` (`PENDING`/`PAID`/`FAILED`/`REFUNDED`), `amount`, `currency`, `transactionId`, `cardLast4`, `failureReason`, `paidAt` |
| `Review` (`reviews`) | Verified product review under moderation | `id` PK, `productId` FK, `userId` FK, `orderItemId` FK **unique**, `rating` (1–5), `title`, `comment`, `status` (`PENDING`/`APPROVED`/`REJECTED`); unique `(productId, userId)` |
| `WishlistItem` (`wishlist_items`) | Saved product for a customer | `id` PK, `userId` FK, `productId` FK, `createdAt`; unique `(userId, productId)` |
| `OrderStatusHistory` (`order_status_history`) | Append-only fulfilment audit trail | `id` PK, `orderId` FK, `status`, `changedById` FK (nullable), `note`, `createdAt` |

All primary keys are application-generated CUID strings. Monetary values are whole Pakistani rupees stored as integers (`Int`), avoiding floating-point rounding drift; rating fields use a float average plus an integer count.

### 6.3 Relationships and cardinality

| Relationship | Cardinality | Rule and behaviour |
| --- | --- | --- |
| `users` → `addresses` | 1 : N | One customer can save several delivery addresses; saving during checkout deduplicates by `line1` + `city`. Addresses cascade-delete with the account. |
| `users` → `orders` | 1 : N | Every order belongs to exactly one customer; order rows are never reassigned. Accounts are deactivated rather than deleted so financial history remains valid. |
| `users` → `reviews` | 1 : N | Reviews are authored by the buyer. A composite unique `(productId, userId)` enforces one review per product per customer. |
| `users` → `wishlist_items` | 1 : N | Bookmarking is idempotent via unique `(userId, productId)`. |
| `users` → `order_status_history` (`changedById`) | 1 : 0..N | Records which admin (or customer, when self-cancelling) made a change; system-generated entries on checkout remain empty. |
| `categories` → `products` | 1 : N | Every product belongs to exactly one category. Archived products keep their category; categories in use cannot be hard-deleted. |
| `products` → `product_images` | 1 : N | Gallery ordered by `(productId, sortOrder)`; the first image acts as the card thumbnail; images cascade-delete with the product. |
| `products` → `order_items` | 1 : 0..N | A product can appear on many orders. Line items snapshot name/SKU/image/unit price so history survives catalogue changes. |
| `products` → `reviews` | 1 : N | Reviews belong to one product and cascade-delete with it; only `APPROVED` reviews affect `ratingAvg`/`ratingCount`. |
| `products` → `wishlist_items` | 1 : N | Bookmarks cascade-delete with either side. |
| `orders` → `order_items` | 1 : 1..N | Every order has at least one line; items cascade-delete with the order. |
| `orders` → `payments` | 1 : 0..1 | `orderId` is unique on `payments`: each order has exactly one payment record, created in the same transaction as the order. |
| `orders` → `order_status_history` | 1 : N | Every status change appends a row; history cascades with the order and powers the tracking timeline. |
| `order_items` → `reviews` | 1 : 0..1 | `orderItemId` is unique: a review must reference the exact delivered purchase line, which proves a verified purchase. |

### 6.4 Normalisation

**First normal form (1NF).** Every column stores a single atomic value. Addresses use separate street, city, state, postal-code and country columns instead of a delimited string; repeatable concepts are modelled as child tables — gallery images (`product_images`), order lines (`order_items`), status changes (`order_status_history`), bookmarks (`wishlist_items`) and addresses (`addresses`). Each table has a primary key.

**Second normal form (2NF).** All tables use a single-column surrogate primary key (`id`), so no partial dependency on a composite key can exist. Business keys are enforced separately with unique constraints: `users.email`, `categories.name`, `categories.slug`, `products.slug`, `products.sku`, `orders.orderNumber`, `payments.orderId`, `reviews.orderItemId`, `reviews(productId, userId)` and `wishlist_items(userId, productId)`. Child tables carry foreign keys rather than duplicating parent attributes.

**Third normal form (3NF).** Attributes describe the key, the whole key and nothing but the key:

- Credentials, role and activation state live only in `users`.
- Category metadata (`name`, `slug`, `sortOrder`, `isActive`) lives only in `categories`; products reference it by `categoryId`.
- Pricing, stock, visibility and rating summary live only in `products`.
- Payment provider, status, gateway transaction id, card last four and failure reason live only in `payments`; the order carries fulfilment status and totals.
- Review content, moderation status and ownership live only in `reviews`.
- Lookup-like values are PostgreSQL enums (`Role`, `OrderStatus`, `PaymentProvider`, `PaymentStatus`, `ReviewStatus`), eliminating invalid strings.
- Totals (`order_items.lineTotal`, `orders.total`) are never accepted from the client; they are derived server-side from unit price and quantity.

**Documented, intentional denormalisations**

| Field | Why it is stored | Consistency control |
| --- | --- | --- |
| `orders.shipFullName/Phone/Line1/…` | The delivery address must be preserved exactly as it was at purchase time, even if the customer later edits or deletes the address book entry. | Copied from validated checkout data inside the order transaction; never edited afterwards. |
| `order_items.productName/productSku/imageUrl/unitPrice` | A receipt must not change when a product is renamed, re-imaged or repriced. | Written once from the server-side product row inside the order transaction. |
| `orders.subtotal/shippingFee/discount/total` | Financial snapshot of the sale; the dashboard aggregates revenue from stored totals. | Computed server-side at checkout (`subtotal ≥ Rs 10,000` → free shipping, else `Rs 250`); client values are display-only. |
| `payments.amount/cardLast4/transactionId/failureReason` | Auditable receipt of the gateway outcome without storing sensitive card data. | Written from the server-side payment result; only last four digits are stored. |
| `products.ratingAvg/ratingCount` | Fast catalogue sorting and card rendering without aggregating reviews on every query. | Recomputed from `APPROVED` reviews after every moderation change (`recalculateProductRating`) and during seeding. |
| `orders.status` alongside `order_status_history` | The current status is needed on every list, badge and dashboard query; the history table is an append-only audit trail. | Every transition updates the order and appends a history row in the same transaction. |
| `products.isActive` archive flag | Archived products disappear from the storefront while order history keeps valid foreign keys. | `DELETE /api/admin/products/[id]` sets `isActive = false`; restore is a `PATCH` with `isActive: true`. |

These are controlled redundancies with a single writer path, not unmanaged duplication. Every multi-table write runs inside `prisma.$transaction` through the `transaction()` helper (20-second timeout).

### 6.5 Indexing and constraints

| Index / constraint | Purpose |
| --- | --- |
| `users.email` unique, `users.role` index | Login lookup, customer counts and role filtering |
| `addresses.userId` index | Load a customer's saved shipping addresses for checkout |
| `categories.name` / `slug` unique, `categories.isActive` index | Navigation and category listings |
| `products.slug` / `sku` unique, `products.categoryId` index | Product routing, SKU search, category joins and counts |
| `products.isActive` / `isFeatured` indexes | Catalogue visibility and "Featured this week" home section |
| `product_images(productId, sortOrder)` | Ordered gallery retrieval |
| `orders.orderNumber` unique, `orders.userId` index | Order lookup by number; "My orders" list and ownership checks |
| `orders.status` index, `orders.placedAt` index | Admin fulfilment tabs, KPI totals, newest-first lists and monthly revenue charts |
| `order_items.orderId` / `productId` indexes | Order detail expansion and best-seller aggregation |
| `payments.orderId` unique, `payments.status` index | One payment per order; reconciliation views |
| `reviews(productId, status)` index, `reviews.status` index, `reviews(productId, userId)` unique, `reviews.orderItemId` unique | Approved reviews per product, moderation queue counts, one review per product per customer, verified-purchase integrity |
| `wishlist_items(userId, productId)` unique, `userId` index | Idempotent bookmarks, wishlist page and header badge |
| `order_status_history(orderId, createdAt)` index | Chronological timeline queries per order |

**Referential actions.** `addresses → users`, `product_images → products`, `reviews → products`, `reviews → users`, `wishlist_items → users/products`, `order_items → orders`, `payments → orders` and `order_status_history → orders` cascade on delete where the child has no meaning without the parent. Financial history relations (`orders → users`, `order_items → products`, `reviews → order_items`) restrict hard deletion — the application instead deactivates customers, archives products and never hard-deletes orders, preserving every receipt. `order_status_history.changedById` is nullable so system-generated entries remain valid.

### 6.6 Order and payment lifecycle

Orders follow an explicit state machine enforced by `canTransition()` in `src/lib/order-status.ts` and re-checked on every admin request.

![Order state machine](assets/order-state.png)

*Figure 3 — Order state machine: online orders enter as `PENDING_PAYMENT` and become `PAID` when captured; cash-on-delivery orders enter as `PROCESSING` with payment pending. Fulfilment moves `PAID → PROCESSING → SHIPPED → DELIVERED`; `CANCELLED` and `REFUNDED` are terminal.*

| From | Allowed next statuses |
| --- | --- |
| `PENDING_PAYMENT` | `PAID`, `PROCESSING`, `CANCELLED` |
| `PAID` | `PROCESSING`, `CANCELLED`, `REFUNDED` |
| `PROCESSING` | `SHIPPED`, `CANCELLED`, `REFUNDED` |
| `SHIPPED` | `DELIVERED`, `REFUNDED` |
| `DELIVERED` | `REFUNDED` |
| `CANCELLED` | — (terminal) |
| `REFUNDED` | — (terminal) |

**Rules enforced by the API**

1. **Order creation (`POST /api/orders`).** The server reloads every product (`isActive: true`), rejects missing/inactive products and insufficient stock with `409`, recomputes line totals and shipping (free at `subtotal ≥ Rs 10,000`, otherwise `Rs 250`), then runs the sandbox gateway. A failed card or wallet payment returns `402` **before any order or stock change exists**. Successful online payment creates the order as `PAID` (payment `PAID`) with `PENDING_PAYMENT → PAID` history entries; cash on delivery creates it as `PROCESSING` (payment `PENDING`) with `PENDING_PAYMENT → PROCESSING` history. Stock is decremented with conditional updates (`WHERE stock >= quantity`) inside one transaction so concurrent checkouts cannot oversell; if any line fails, the transaction returns a conflict and rolls back.
2. **Settling a pending order (`POST /api/orders/[id]/pay`).** An order still in `PENDING_PAYMENT` (for example the seeded `SW-2026-0009`) can be paid by its owner by re-running the sandbox gateway for the order's stored provider. Success marks order and payment `PAID`, stamps `paidAt` and appends a `PAID` history row in one transaction; failure marks the payment `FAILED` with the gateway reason and returns `402`, leaving the order `PENDING_PAYMENT`. COD orders and non-pending orders return `409`.
3. **Customer cancellation (`POST /api/orders/[id]/cancel`).** Allowed to the owner or an admin only while the order is `PENDING_PAYMENT`, `PAID` or `PROCESSING`. A paid order becomes `REFUNDED` (payment `REFUNDED`, sandbox refund); an unpaid or COD order becomes `CANCELLED` (payment `FAILED` with reason "Order cancelled before payment was captured."). Reserved stock is returned for every line, and the change plus history row is written in the same transaction.
4. **Admin transitions (`PATCH /api/admin/orders/[id]`).** Only edges from the table are accepted (or the same status, which appends a note without changing state); anything else returns `409` listing the allowed statuses. Lifecycle timestamps (`paidAt`, `shippedAt`, `deliveredAt`, `cancelledAt`) are stamped once. Payment side effects: `PAID → payment PAID` with `paidAt` and cleared failure; `DELIVERED` on a COD order with a pending payment → payment `PAID` (cash collected); `REFUNDED → payment REFUNDED`; `CANCELLED` with a paid payment → payment `REFUNDED`; `CANCELLED` with a pending payment → payment `FAILED` ("Order cancelled before dispatch."). Moving to `CANCELLED` or `REFUNDED` restores stock for every line. The admin UI only offers statuses returned by `nextStatuses()`, and the API re-validates every request.
5. **Terminal protection.** `CANCELLED` and `REFUNDED` have no outgoing transitions; `DELIVERED` can only be refunded. New online orders never enter `PENDING_PAYMENT` from the storefront in normal operation because declined payments do not create orders — the state exists for pending settlements and seeded data, and the admin may confirm a pending order as `PROCESSING` or cancel it.

**Payment status mapping**

| Scenario | `orders.status` | `payments.status` | `payments.paidAt` |
| --- | --- | --- | --- |
| Stripe sandbox card `4242 4242 4242 4242` or valid JazzCash wallet succeeds | `PAID` | `PAID` | Set |
| Card `4000 0000 0000 0002`, invalid Luhn, past expiry or bad CVC | No order created (`402`) | — | — |
| Invalid JazzCash mobile number | No order created (`402`) | — | — |
| Cash on delivery | `PROCESSING` | `PENDING` until `DELIVERED` | Set on delivery |
| Customer cancels unpaid/COD order before delivery | `CANCELLED` | `FAILED` (reason recorded) | — |
| Customer cancels a paid order | `REFUNDED` | `REFUNDED` | Unchanged |
| Admin refunds a paid order | `REFUNDED` | `REFUNDED` | Unchanged |

## 7. Implementation

### 7.1 Project structure

```text
07-ecommerce/
├─ prisma/
│  ├─ schema.prisma            # 11 models, 5 enums, ecommerce schema, indexes
│  └─ seed.ts                  # deterministic demo dataset
├─ scripts/
│  ├─ dev-db.mjs               # embedded PostgreSQL 19 cluster (npm run db:local)
│  ├─ smoke-test.mjs           # 27-check HTTP smoke suite (npm run smoke)
│  ├─ capture-screenshots.mjs  # 16 PNGs via puppeteer-core + Chrome/Edge
│  └─ build-docs.mjs           # Markdown → styled HTML → PDF with pdf-lib footer
├─ src/
│  ├─ app/
│  │  ├─ (store)/              # home, products, products/[slug], cart, checkout,
│  │  │  │                     # wishlist, orders, orders/[id]
│  │  │  └─ layout.tsx         # store header/footer chrome
│  │  ├─ (admin)/admin/        # layout (AdminShell) + dashboard, products,
│  │  │                        # orders, customers, reviews
│  │  ├─ api/
│  │  │  ├─ auth/{register,login,logout,me}/route.ts
│  │  │  ├─ products/route.ts, categories/route.ts
│  │  │  ├─ wishlist/route.ts
│  │  │  ├─ orders/route.ts, orders/[id]/route.ts,
│  │  │  │  orders/[id]/{pay,cancel}/route.ts
│  │  │  ├─ reviews/route.ts
│  │  │  └─ admin/{products,products/[id],orders/[id],customers/[id],reviews/[id]}/route.ts
│  │  ├─ login/, register/     # auth screens
│  │  ├─ layout.tsx, globals.css, not-found.tsx, loading.tsx
│  ├─ components/
│  │  ├─ dashboard/dashboard-charts.tsx
│  │  ├─ layout/{store-header,store-footer,admin-shell}.tsx
│  │  ├─ shared/               # status-badge, star-rating, page-header, form-field, empty-state
│  │  ├─ store/                # cart-view, checkout-form, order-actions, product-*, review-form, sort-select, wishlist-grid
│  │  └─ ui/                   # button, input, textarea, select, card, badge, dialog, dropdown-menu, table, avatar, separator, skeleton, toaster
│  ├─ lib/
│  │  ├─ auth.ts, jwt.ts       # sessions + guards
│  │  ├─ db.ts                 # Prisma singleton + transaction()
│  │  ├─ api.ts                # envelope + handleApiError
│  │  ├─ validators.ts         # Zod schemas
│  │  ├─ payments.ts           # processSandboxPayment() seam
│  │  ├─ order-status.ts       # ORDER_TRANSITIONS, canTransition, nextStatuses
│  │  ├─ reviews.ts            # recalculateProductRating
│  │  ├─ cart.tsx              # localStorage cart + useSyncExternalStore
│  │  └─ constants.ts, format.ts, slug.ts, utils.ts
│  └─ proxy.ts                 # Next.js 16 Proxy (public allow-list, auth, admin gate)
├─ docs/                       # report, ERD, API, testing, screenshots, assets
├─ .env.example
├─ package.json
└─ README.md
```

The codebase is roughly 11,600 lines across `src/`, `prisma/` and `scripts/`, with no unused scaffolding pages.

### 7.2 Authentication flow

1. **Registration (`POST /api/auth/register`).** Zod validates name (2–80), email (normalised to lowercase), optional phone and password (8–72). `hashPassword()` hashes with bcrypt at cost 12. The user is created with `role: CUSTOMER` — the role is hard-coded, never taken from the request — and a session cookie is issued immediately. Duplicate emails hit the `users.email` unique constraint and are mapped to `409`.
2. **Login (`POST /api/auth/login`).** The handler looks up the user by email, rejects missing or inactive accounts and wrong passwords with the same generic `401` message "Invalid email or password.", updates `lastLoginAt`, signs a session token and sets the cookie.
3. **Session token (`src/lib/jwt.ts`).** `signSessionToken()` creates an HS256 JWT (`jose`) carrying `name`, `email`, `role` claims and `sub = user.id`, issued now and expiring after 7 days. `JWT_SECRET` must be at least 32 characters; a development-only fallback exists for local `next dev` and production throws if the secret is missing or too short. `verifySessionToken()` validates the signature, expiration and claim shapes before returning a `SessionUser`.
4. **Cookie.** `shopwave_session` is `httpOnly`, `sameSite: "lax"`, `path: "/"`, `secure` when `NODE_ENV === "production"`, with `maxAge` of 7 days. Because it is httpOnly, client JavaScript cannot read or exfiltrate it.
5. **Route protection (`src/proxy.ts`).** The Proxy runs on every request (except static assets). Public paths — home, catalogue, product detail, login/register, auth APIs, public catalogue APIs and Next.js internals — are allowed. Other pages require a valid token; guests are redirected to `/login?next=<path>`. `/admin` pages and `/api/admin/*` additionally require `role === "ADMIN"`; non-admins are redirected for pages or receive JSON errors for APIs. Authenticated users visiting `/login` or `/register` are redirected to the storefront (or `/admin` for admins).
6. **Server-side re-verification.** `getCurrentUser()` loads the user from the database on protected pages; if the account is missing or `!isActive`, the page redirects to `/login` (where the stale session is cleared via the logout route). For APIs, `requireApiRole(roles?)` reads the token, then reloads the account row and checks `isActive` and the **current database role** before allowing the request. This means suspending a customer or changing a role takes effect immediately even while an older token is still within its 7-day validity — a subtle session-staleness gap that was identified during review and closed.
7. **Logout.** `POST /api/auth/logout` (and `GET` for direct browser/script navigation) clears the cookie; the client then routes the visitor to the storefront.

### 7.3 Cart, wishlist and catalogue discovery

**Cart store (`src/lib/cart.tsx`).** The shopping bag is intentionally client-side so guests can fill it without an account. It is a tiny external store over `localStorage` key `shopwave_cart_v1`:

- Line shape: `{ productId, slug, name, price, imageUrl, stock, quantity }`.
- `useSyncExternalStore` subscribes the header badge, product cards, cart page and checkout page to the same store, with a server snapshot for hydration safety. Updates dispatch through helper functions (add, set quantity, remove, clear) that persist to `localStorage` and notify subscribers; a `storage` event listener keeps multiple tabs in sync.
- Quantity is clamped between `1` and the product's known `stock`, and the UI explains when a cart line is unavailable. Prices shown in the cart are display-only — the server recomputes them at checkout.
- Successful checkout clears the cart; `window.localStorage` is the only persistence mechanism, so no sensitive data is stored.

**Wishlist (`/api/wishlist`, `/wishlist`).** Unlike the cart, the wishlist requires an account and is stored in PostgreSQL (`wishlist_items`). `GET` returns the customer's items with product details and images; `POST { productId }` upserts idempotently (thanks to the unique `(userId, productId)`), returning `201` or `200` if already saved and `404` if the product is missing/inactive; `DELETE ?productId=…` removes the bookmark. Product cards and the product detail page toggle a heart icon with optimistic-style feedback and a toast, and the header shows a live wishlist count rendered server-side in the layout. The `/wishlist` page lists saved products with price, rating, remove and add-to-cart controls.

**Catalogue discovery (`/products`).** The catalogue is a Server Component reading `searchParams` (`q`, `category`, `min`, `max`, `rating`, `featured`, `inStock`, `sort`, `page`). It builds a Prisma `where` clause:

- `q` matches product name, description, SKU and category name case-insensitively (`contains`, `mode: "insensitive"`).
- `category` resolves a category slug; `min`/`max` bound `price`; `rating` filters `ratingAvg >= n`; `featured=1` filters featured products; `inStock=1` requires `stock > 0`; `isActive: true` is always applied so archived products never appear.
- Sorting supports `newest` (default), `price-asc`, `price-desc`, `rating` and `name`.
- Pagination uses `PAGE_SIZE = 12` with a total count to render page controls, and a `buildQuery()` helper keeps active filters when changing category/sort/page so URLs are shareable. An active-filter count drives a "Clear all" control and a friendly empty state appears when nothing matches.
- The same query logic powers the public `GET /api/products` endpoint, which clamps `limit` to 1–48 and returns `{ items, meta }`.

The product detail page (`/products/[slug]`) loads the product with category, ordered images, approved reviews (including reviewer name and whether the review is from a verified order), and related products from the same category, then renders the gallery (`ProductGallery` client component with a main image and selectable thumbnails), pricing (price and struck-through compare-at price when present), stock status, description, rating summary, quantity stepper, Add to cart and wishlist button. It returns `notFound()` for unknown or archived slugs. Images that fail to load fall back to `PLACEHOLDER_IMAGE`, an inline SVG gradient branded "ShopWave".

### 7.4 Checkout and payment seam

The checkout page (`/checkout`) is a two-column layout: a shipping address form (full name, phone, street address, optional line 2, city, province/state, optional postal code, country defaulting to Pakistan, optional order notes, "save this address" toggle) and an order summary showing line items, subtotal, shipping and total. Payment is selected through three tabs — **Stripe (card)**, **JazzCash (wallet)** and **Cash on delivery** — each revealing only its relevant fields: card number, expiry and CVC (with cardholder name optional) for Stripe; a mobile number for JazzCash; an explanatory note for COD. A "test cards" hint lists the sandbox card numbers so evaluators can exercise both success and decline paths without leaving the UI.

On submit, the client sends `POST /api/orders` with cart product IDs and quantities, the shipping object, the provider and only that provider's payment fields. The handler (`src/app/api/orders/route.ts`) performs the following:

1. Validates the body with `orderCreateSchema`, which includes a `superRefine` enforcing that Stripe requests include `card` and JazzCash requests include `jazzcashMobile` (otherwise `422`).
2. Reloads every referenced product with `isActive: true` and its first image; if any product is missing it returns `409` "One of the products in your bag is no longer available."; if any line exceeds `stock` it returns `409` "Only N units of … left in stock."
3. Builds immutable line items from the **database** values (`productName`, `productSku`, `imageUrl`, `unitPrice`, `quantity`, `lineTotal`), sums `subtotal`, computes `shippingFee = subtotal >= 10_000 ? 0 : 250` and `total = subtotal + shippingFee` from the full cart subtotal.
4. Calls `processSandboxPayment({ provider, amount: total, card, jazzcashMobile })`. For `STRIPE` and `JAZZCASH`, any result other than `PAID` returns `402` with the gateway's `failureReason` immediately — no order, payment or stock write occurs. `COD` returns `PENDING` and proceeds.
5. Opens one interactive transaction. For each line it runs a conditional decrement:

```ts
const updated = await tx.product.updateMany({
  where: { id: item.productId, isActive: true, stock: { gte: item.quantity } },
  data: { stock: { decrement: item.quantity } },
});
if (updated.count === 0) return { ok: false, error: "Stock changed while you were checking out…" };
```

If any line fails, the callback returns `{ ok: false }` and no commit happens; the route responds `409`. Otherwise it generates the next order number (`SW-<year>-<sequence>`, checked for uniqueness inside the transaction with a timestamp fallback), creates the `Order` with its shipping snapshot, nested `OrderItem`s, nested `Payment` (provider, status `PAID`/`PENDING`, amount, currency `PKR`, `transactionId`, `cardLast4`, `paidAt`), nested `OrderStatusHistory` entries (`PENDING_PAYMENT` plus `PAID` for online payments or `PROCESSING` for COD), and optionally saves a new `Address` when `saveAddress` is true and no matching `line1` + `city` exists (the first address becomes default).
6. Returns `201` with `{ id, orderNumber, status, total }`. The client clears the cart and navigates to `/orders/[id]`.

**The gateway seam (`src/lib/payments.ts`).**

```ts
export function processSandboxPayment(input: SandboxPaymentInput): SandboxPaymentResult {
  if (input.provider === "COD") return { status: "PENDING" };

  if (input.provider === "JAZZCASH") {
    const mobile = digits(input.jazzcashMobile ?? "");
    if (!/^03\d{9}$/.test(mobile)) {
      return { status: "FAILED", failureReason: "Enter a valid JazzCash mobile number (03XXXXXXXXX)." };
    }
    return { status: "PAID", transactionId: transactionId("jz_sandbox") };
  }

  const card = input.card;
  if (!card) return { status: "FAILED", failureReason: "Card details are required." };

  const number = digits(card.number);
  if (number.length < 13 || number.length > 19) return { status: "FAILED", failureReason: "Enter a valid card number." };
  if (number === "4000000000000002") return { status: "FAILED", failureReason: "Your card was declined by the issuer. Try the 4242 test card." };
  if (!luhnValid(number)) return { status: "FAILED", failureReason: "The card number is invalid." };
  if (!expiryValid(card.expiry)) return { status: "FAILED", failureReason: "The expiry date is invalid or in the past." };
  if (!/^\d{3,4}$/.test(card.cvc)) return { status: "FAILED", failureReason: "Enter a valid CVC." };

  return { status: "PAID", transactionId: transactionId("pi_sandbox"), cardLast4: number.slice(-4) };
}
```

`expiryValid` accepts both `MM/YY` and `MM/YYYY`, validates month 1–12 and checks the last day of the expiry month against the current time. Transaction IDs are generated with `randomUUID()` (prefix `pi_sandbox_` or `jz_sandbox_`, hyphens stripped, 20 chars). The function is pure and deterministic — the same inputs always produce the same outcome — which keeps the smoke suite reliable. In production, this function would be replaced by a call that creates a Stripe PaymentIntent (returning `PAID` on webhook/confirmation or `PENDING` with a client secret) or initiates a JazzCash hosted checkout; the order engine only needs `{ status, transactionId, cardLast4, failureReason }`.

**Security properties of the payment flow.** Raw card numbers, CVCs and mobile numbers are never written to the database or logs; only `cardLast4`, a generated transaction ID, status, amount, `paidAt`, `failureReason` and provider are stored. Because totals are recomputed from product rows, a tampered client cannot alter the amount charged or the order total. Payment failure happens before any order is created, so there are no failed orders to clean up or stock to release.

### 7.5 Order lifecycle and transactions

**Customer order surfaces.** `/orders` lists the signed-in user's orders newest-first (order number, placed date, status badge, item count, total, tracking link and cancel availability). `/orders/[id]` is the tracking page: header with order number and status badge; a timeline built from `OrderStatusHistory` (status, timestamp, note and the name of the admin where `changedBy` is set); a line-items table with product image, name, SKU snapshot, unit price, quantity and line total; a shipping-address card; a totals card (subtotal, shipping, discount if any, total); and a payment card showing provider label, payment status, transaction ID, card last four and paid/attempted timestamps. The page enforces ownership: an order belonging to someone else is not rendered (and `GET /api/orders/[id]` returns `403`).

**Cancellation.** `OrderAction` (client) shows a confirm dialog for order owners when the status is `PENDING_PAYMENT`, `PAID` or `PROCESSING`, then calls `POST /api/orders/[id]/cancel`. The route checks ownership (or admin), membership in the cancellable set, decides `nextStatus = wasPaid ? "REFUNDED" : "CANCELLED"`, and inside a transaction updates the order status + `cancelledAt`, increments stock for every line item, updates the payment (`REFUNDED` if paid, otherwise `FAILED` with the cancellation reason), and appends a named history entry. It returns `{ id, status }` and the client refreshes to show the new state.

**Pending-payment settlement.** For orders in `PENDING_PAYMENT` with a non-COD payment (for example seeded `SW-2026-0009`), the owner can call `POST /api/orders/[id]/pay` with card or wallet details. The handler validates ownership and status, runs the sandbox gateway for the order's provider and total, marks the payment `FAILED` with the gateway reason on decline (`402`), or on success updates order and payment to `PAID`, clears the failure, sets `paidAt` and appends a `PAID` history row in one transaction. Admin status updates can also move a pending order to `PROCESSING` or `CANCELLED`.

**Admin status transitions.** `PATCH /api/admin/orders/[id]` reads `{ status, note }` via `orderStatusSchema`, loads the order with items and payment, and rejects illegal moves with a `409` message that lists the permitted statuses. It then computes data changes (single-stamp lifecycle timestamps), payment side effects and an in-transaction write: update order, restore stock for every item when the new status is `CANCELLED` or `REFUNDED`, update the payment according to the mapping in §6.6, and append a history row attributed to the admin with the supplied note or a generated default. The response is minimal (`{ id, status }`), and the admin orders client refetches the page to display updated rows, counts and dialog content.

**Why transactions and conditional decrements matter.** Two customers checking out the last unit at the same time would both pass a naive read-then-write stock check. Prisma's interactive transaction plus `updateMany` with `stock: { gte: quantity }` makes the check and decrement atomic at the database level: the second writer blocks briefly, re-evaluates the predicate, matches zero rows and the whole order rolls back. Similarly, cancellation/refund stock restoration, payment update and history append cannot partially apply if any statement fails. The `transaction()` helper wraps `prisma.$transaction(fn, { timeout: 20_000 })` so slow managed-Postgres connections have a generous budget.

### 7.6 Reviews and moderation

Reviews are designed around **verified purchases**:

- The review form (`ReviewForm` client component) is offered only for delivered order items that the customer has not already reviewed; the product page shows approved reviews and a rating distribution/summary, while the order/tracking experience links delivered items to the review form. A customer can also arrive with `productId` + `orderItemId` context so the API can prove the purchase.
- `POST /api/reviews` validates `rating` (integer 1–5), `title` (3–120 chars), `comment` (10–2000 chars), then loads the referenced `OrderItem` with its order (`userId`, `status`, `orderNumber`). It rejects unknown purchases (`404`), items from another customer (`403` "You can only review products you bought."), orders not yet `DELIVERED` (`409` "Reviews open once your order is delivered.") and mismatched `productId` (`400`). It also checks for an existing review by the same user on the same product (`409` "You have already reviewed this product."). New reviews are created with `status: "PENDING"` and return `201 { id, status }`.
- **Moderation.** `/admin/reviews` lists all reviews newest-first with reviewer, product (and link), order number, rating stars, title, comment, date and status, with filter tabs/counts. Approve or Reject calls `PATCH /api/admin/reviews/[id]` with `{ status: "APPROVED" | "REJECTED", note? }`. After updating the review, the handler calls `recalculateProductRating(productId)` and returns the review plus the new `{ ratingAvg, ratingCount }`. That helper aggregates only `APPROVED` reviews (`avg` rounded to two decimals, count of approved), then updates the product's denormalised rating fields. As a result, pending or rejected reviews never influence public ratings or the product page list.
- **Seeding.** The seed includes approved, pending and rejected reviews across several products and recomputes product rating fields from approved reviews so the demo dashboard, catalogue and moderation queue are all meaningful from the first load.

### 7.7 Admin dashboard and charts

`/admin` is a Server Component that queries Prisma for the dashboard data and passes serialisable arrays to client chart components, so the page renders with live figures and no loading flash. The dashboard includes:

- **KPI cards** summarising revenue (paid/delivered orders), total orders, customers (non-admin users) and active products, each with an icon, a formatted PKR or count value and a short context line.
- **Revenue trend** — an area chart of revenue aggregated by month over the recent six months, with PKR axis formatting and tooltips.
- **Orders by status** — a donut chart across `ORDER_STATUSES` (`PENDING_PAYMENT`, `PAID`, `PROCESSING`, `SHIPPED`, `DELIVERED`, `CANCELLED`, `REFUNDED`) with per-status colours and a legend/centre summary.
- **Best sellers** — a horizontal bar chart of top products by units sold/revenue, computed from `OrderItem` aggregations excluding non-revenue statuses where appropriate, so archived products still appear via snapshot fields.
- **Revenue by category** — a donut chart joining order items to products and categories.
- **Recent orders and attention panels** — the newest orders with status badges and customer names, plus links to pending orders/reviews; `AdminShell` computes pending-order and pending-review counts server-side and shows them as sidebar badges and header context.

The chart components live in `src/components/dashboard/dashboard-charts.tsx` and use Recharts' responsive containers with explicit colours, formatted tick labels and tooltips so the charts stay legible on smaller screens. Empty-data cases render zero-value series or empty states without throwing, which matters for a fresh database before seeding.

![Admin dashboard](screenshots/08-admin-dashboard.png)

*Figure 4 — Admin dashboard: KPI cards, revenue trend, orders-by-status donut, best sellers and revenue-by-category charts computed from live Prisma queries; the sidebar surfaces pending orders and reviews.*

### 7.8 Admin console: products, orders and customers

**Shell and navigation.** `src/app/(admin)/admin/layout.tsx` requires an admin via `getCurrentUser()` and renders `AdminShell`, a client component with grouped sidebar links (Overview → Dashboard; Catalogue → Products; Sales → Orders; People → Customers, Reviews), badges for pending orders and pending reviews, an active-link indicator, a page-title map, a mobile drawer, a "View storefront" link and an admin dropdown with sign-out. Toasts are rendered globally by the root layout's `Toaster`.

**Product management (`/admin/products`).** The page loads products with category and image counts plus categories for the form. The client table supports search and shows name/SKU, category, price, stock (with low-stock visual flag), rating, flags (Featured, Active/Archived) and row actions. The **Create/Edit dialog** collects name, SKU, category, price, compare-at price, stock, description, 1–6 image URLs (one per line) and Featured/Active switches; validation errors from `422` are surfaced inline, and unique conflicts (`409` from `P2002` on SKU or slug) appear as toasts. Creating calls `POST /api/admin/products`, which generates a unique slug with `src/lib/slug.ts`, inserts the product and its `ProductImage` rows (first image primary), and returns `201`. Editing calls `PATCH /api/admin/products/[id]`, which updates scalar fields and replaces the gallery when the image list changes (first image primary). **Archive** calls `DELETE /api/admin/products/[id]` (soft delete: `isActive = false`, idempotent), immediately removing the product from storefront listings while leaving it visible to admin filters and past orders; **Restore** calls `PATCH { isActive: true }`. Hard deletion is deliberately not offered, protecting order history.

**Order management (`/admin/orders`).** The page loads all orders newest-first with customer, item count, payment and status history. The client table provides free-text search (order number, customer name/email) and status tabs with counts (`ALL` plus each of the seven statuses). Clicking **View** opens a dialog showing the order's line items with images/snapshots and totals, shipping address, payment summary and the chronological status timeline. An **Update status** control lists only the statuses returned by `nextStatuses(order.status)` (plus the current status to allow adding a note); choosing one opens a confirmation step with an optional note (≤ 300 chars) and calls `PATCH /api/admin/orders/[id]`. On success the list/dialog refresh to reflect the new status, timeline entry and any payment updates. This dialog is also where a COD order marked `DELIVERED` flips its payment to `PAID`.

**Customer management (`/admin/customers`).** The page lists all customers (users) with name, email, phone, role, active/suspended badge, join date, order count and total/lifetime metrics derived from orders. The Edit dialog allows changing name and phone and toggling account active state via `PATCH /api/admin/customers/[id]`, which updates the customer and returns the safe subset of fields. Suspending an account blocks future logins (`401`) and invalidates active sessions on the next protected page or API request because both `getCurrentUser()` and `requireApiRole()` reload and check `isActive`. Because accounts are not deleted, their order and payment history remains intact and can be reactivated at any time.

![Admin products](screenshots/09-admin-products.png)

*Figure 5 — Admin product management: searchable table with SKU, category, price, stock, rating and Featured/Active states; Create product, Edit, Archive and Restore actions.*

![Admin order detail](screenshots/11-admin-order-detail.png)

*Figure 6 — Admin order detail dialog: line items, shipping address, payment summary, status timeline and the "Update status" control restricted to legal transitions, with an optional note.*

![Admin customers](screenshots/12-admin-customers.png)

*Figure 7 — Admin customer directory: edit name/phone, suspend or reactivate accounts and inspect order counts while preserving financial history.*

### 7.9 Validation and error handling

All request bodies are validated with Zod schemas in `src/lib/validators.ts`: `loginSchema`, `registerSchema`, `productSchema`/`productUpdateSchema`, `categorySchema`, `orderCreateSchema` (with provider-specific `superRefine`), `orderStatusSchema`, `reviewSchema`, `reviewModerationSchema`, `customerUpdateSchema`, `wishlistSchema`, `addressSchema` and `userRoleSchema`. Amount fields use `z.coerce.number().int()` with bounds; text fields are trimmed; optional text/URL preprocessors turn empty strings into `null`; the phone regex accepts 7–20 characters from digits, spaces, parentheses, hyphens and `+`.

`handleApiError()` centralises error translation:

| Thrown error | HTTP response |
| --- | --- |
| `ZodError` | `422` `{ error: "Validation failed. Please check the highlighted fields.", details: issues }` |
| Prisma `P2002` (unique conflict) | `409` naming the conflicting field(s) |
| Prisma `P2025` (record not found) | `404` "The requested record was not found." |
| Prisma `P2003` (foreign key) | `400` "A related record could not be found. Check your selections." |
| Any other error | Logged with `console.error`; `500` "Something went wrong. Please try again." |

Handlers also return explicit business errors via `jsonError()` — for example `401` for missing/invalid sessions, `403` for role or ownership violations, `402` for gateway declines, `404` for missing resources, and `409` with human-readable reasons for stock conflicts, duplicate reviews, non-cancellable orders and illegal status transitions. On the client, API messages are displayed as toasts or mapped to form fields, while pending states disable submit buttons to prevent double-submission.

### 7.10 Responsive, accessible UI and visual polish

- **Visual identity.** The storefront uses a light, airy layout with violet accents (`violet-600` primary actions, soft `violet-50` tinted sections, dark `slate-950` footer) and consistent product cards with image zoom on hover, category/rating badges and clear price hierarchy (sale price plus struck-through compare-at). The hero uses a bold editorial headline ("Everyday essentials, thoughtfully chosen."), supporting copy and a shopping call-to-action, followed by category tiles with photography, a trust strip (delivery, returns, secure checkout, support) and featured/latest product rails. The admin console uses a denser, data-focused slate/violet layout with a persistent sidebar on desktop, white cards, compact tables and coloured status badges.
- **Status language.** A shared `StatusBadge` component maps every order, payment and review status to a consistent label, colour and dot/icon treatment, used across the storefront, tracking page, admin tables and dialogs so the same state always looks the same.
- **Loading, empty and error states.** Route-level `loading.tsx` and skeletons, skeleton cards where client data loads, empty states with icon + explanation + primary action (empty cart, empty wishlist, no orders, no search matches, empty admin tables), a styled `not-found.tsx`, and image fallback placeholder all prevent dead ends.
- **Accessibility.** Semantic landmarks (`header`, `nav`, `main`, `footer`), labelled inputs (`Label` + `htmlFor`), keyboard-accessible Radix Dialog/DropdownMenu (focus trap, Escape close, ARIA roles), visible focus rings, descriptive button labels (e.g., "Add Aurora Wireless Headphones to cart", "View order SW-2026-0005"), alt text for product images and status conveyed by text as well as colour.
- **Responsiveness.** Tailwind breakpoints collapse the four-column product grid to two and one, stack the cart/checkout columns, convert the catalogue filter rail into an expandable panel, turn the admin sidebar into an off-canvas drawer, and allow tables to scroll horizontally. The screenshot capture uses a 1440 × 980 viewport matching the primary desktop layout.

### 7.11 Seed data

`prisma/seed.ts` (run with `tsx` via `npm run db:seed`) first clears existing rows in dependency order, then creates:

- **Users and addresses:** the admin `Abdullah Zafar` (`admin@shopwave.pk` / `Admin@123`) and five customers — Ayesha Khan (Karachi, `customer@shopwave.pk`), Bilal Ahmed (Lahore), Sana Malik (Islamabad), Hamza Sheikh (Faisalabad) and Zainab Ali (Multan) — all with `Customer@123`, bcrypt cost 12 hashes, phone numbers and one default saved address each.
- **Categories:** Electronics, Fashion, Home & Kitchen, Beauty and Sports & Fitness with descriptions, Unsplash cover images and sort order 1–5.
- **Products:** nineteen realistic items — Aurora Wireless Headphones (`SW-EL-001`, Rs 18,999), Pulse Smart Watch Series 6, Boom Mini Bluetooth Speaker, Volt 20,000mAh Power Bank, Nexus 7-in-1 USB-C Hub, Heritage Denim Jacket, Stride Leather Sneakers, Everyday Cotton T-Shirt, Horizon Polarised Sunglasses, Metro Leather Wallet, Terra Ceramic Dinner Set, ChefPro Stainless Cookware Set, Rapid Electric Kettle 1.7L, AirCrisp 5L Air Fryer, Glowlab Vitamin C Skincare Set, Noir Eau de Parfum 100ml, ZenGrip Yoga Mat, Velocity Running Shoes and IronCore Adjustable Dumbbell Set — each with unique SKU/slug, price, compare-at price, stock, featured flags, multi-sentence descriptions, 1–2 gallery images (first marked primary) and later a computed rating summary.
- **Orders, items, payments and history:** twelve orders `SW-2026-0001` … `SW-2026-0012` spread across customers, dates, providers (`STRIPE`, `JAZZCASH`, `COD`) and statuses covering every value (`DELIVERED`, `SHIPPED`, `PROCESSING`, `PAID`, `PENDING_PAYMENT`, `CANCELLED`, `REFUNDED`). Each order creates line items with price snapshots, a payment record with provider-appropriate receipt metadata, and a chronological `OrderStatusHistory` timeline (including admin-attributed status changes and COD payment capture on delivery). The number sequences and paid timestamps are internally consistent so dashboard charts, order lists and tracking pages look realistic.
- **Reviews and wishlists:** ten reviews across products and customers with a mix of `APPROVED`, `PENDING` and `REJECTED`, plus three wishlist bookmarks. Product `ratingAvg`/`ratingCount` values are recomputed from approved reviews at the end of seeding, and any seeded order status/stock relationships are kept consistent.

The seed is deterministic and safe to re-run. Because `npm run smoke` creates two real orders and a wishlist cycle, running `npm run db:seed` afterwards restores the pristine dataset used for the screenshots and demo video.

## 8. Testing and validation

### 8.1 Strategy

Verification combines four complementary layers:

1. **Static analysis** — TypeScript strict checking (`npm run typecheck`), ESLint with the Next.js configuration (`npm run lint`) and a full production compile (`npm run build`) that exercises every Server/Client Component boundary, route handler signature and static type.
2. **Automated HTTP smoke suite** — `scripts/smoke-test.mjs` (`npm run smoke`) drives the running application over real HTTP with a cookie jar, exercising public pages, authentication, catalogue APIs, the wishlist, declined and successful checkouts, cancellation, order tracking, protected-page redirects and all five admin pages, plus admin API validation.
3. **Structured manual test matrix** — `docs/TESTING.md` documents 70+ dated checks across auth, storefront, wishlist, checkout/payments, order tracking, reviews, every admin module, cross-cutting UX and security. The matrix covers UI-only behaviours (empty states, toasts, keyboard handling, responsive layout, chart rendering) that an HTTP script cannot observe.
4. **Visual and artifact verification** — sixteen screenshots are captured at a 1440 px viewport with `puppeteer-core` and inspected for layout, data accuracy and image loading; diagrams are rendered from Mermaid/hand-authored SVG and reviewed; the PDF is generated and checked.

**Test environment (executed 15 December 2026):** Windows dev machine, Node.js 22.23.2, npm 10.9.8, Next.js 16.5.0, React 19.3.1, Prisma 6.19.0, PostgreSQL 19 via `embedded-postgres` on `localhost:5433` (schema `ecommerce`), seeded demo dataset, Chrome headless for screenshots and PDF rendering, application served on `http://localhost:3000`.

### 8.2 Static verification

| Check | Command | Result |
| --- | --- | --- |
| TypeScript strict type check | `npm run typecheck` | **Pass** — 0 errors |
| ESLint | `npm run lint` | **Pass** — 0 errors, 0 warnings |
| Production build | `npm run build` | **Pass** — compiled successfully; 25 routes emitted; all app pages dynamic (`ƒ`) |
| Prisma schema synchronisation | `npx prisma db push --skip-generate` | **Pass** — schema in sync with PostgreSQL |
| Seed | `npm run db:seed` | **Pass** — 19 products, 5 categories, 6 users, 12 orders, 10 reviews, 3 wishlists, addresses |
| Screenshot capture | `npm run screenshots` | **Pass** — 16 PNGs at 1440 px |
| Documentation build | `npm run docs:build` | **Pass** — styled HTML + `ShopWave-Project-Documentation.pdf` |

The production build surfaced the complete route inventory: auth screens (`/login`, `/register`), storefront (`/`, `/products`, `/products/[slug]`, `/cart`, `/checkout`, `/wishlist`, `/orders`, `/orders/[id]`), admin (`/admin`, `/admin/products`, `/admin/orders`, `/admin/customers`, `/admin/reviews`) and the 17 API route files covering 20 exported HTTP methods. Every dynamic page opts into request-time rendering because it reads the session cookie, search parameters, live database state or both — appropriate for a personalised storefront and real-time admin console.

### 8.3 Automated smoke suite (`npm run smoke`)

The smoke script signs in as the demo customer through `POST /api/auth/login`, then performs the following checks (27 total). Each prints `PASS` or `FAIL` with diagnostic detail, and the script exits with the summary `passed / failed`.

| # | Check | Expected | Result |
| --- | --- | --- | --- |
| 1 | Customer login `POST /api/auth/login (customer@shopwave.pk)` | `200` | PASS |
| 2 | `GET /` returns the storefront and contains "ShopWave" | `200` + markup | PASS |
| 3 | `GET /products` lists products | `200` + markup | PASS |
| 4 | `GET /api/products?limit=3` returns JSON | `200`, `data.items.length > 0` | PASS |
| 5 | `GET /products/[slug]` renders the first product's name | `200`, name present | PASS |
| 6 | `GET /api/categories` | `200`, at least one category | PASS |
| 7 | `GET /api/auth/me` | `200`, email matches signed-in customer | PASS |
| 8 | Bad password is rejected | `401` | PASS |
| 9 | Customer page `GET /orders` | `200` | PASS |
| 10 | Customer page `GET /wishlist` | `200` | PASS |
| 11 | Customer page `GET /checkout` | `200` | PASS |
| 12 | `POST /api/wishlist` adds the first product | `200`/`201` | PASS |
| 13 | `DELETE /api/wishlist` removes it | `200` | PASS |
| 14 | Declined Stripe test card (`4000 0000 0000 0002`) during checkout | `402` | PASS |
| 15 | Stripe checkout payload without card details | `422` | PASS |
| 16 | COD order is created | `201` | PASS |
| 17 | Order tracking page renders including the COD order number | `200` + order number | PASS |
| 18 | `POST /api/orders/[id]/cancel` on that COD order | `200` | PASS |
| 19 | Successful Stripe test card (`4242 4242 4242 4242`) creates an order | `201` | PASS |
| 20 | That order's status is `PAID` | `data.status === "PAID"` | PASS |
| 21 | Admin login `POST /api/auth/login (admin@shopwave.pk)` | `200` | PASS |
| 22 | Admin page `GET /admin` | `200` | PASS |
| 23 | Admin page `GET /admin/products` | `200` | PASS |
| 24 | Admin page `GET /admin/orders` | `200` | PASS |
| 25 | Admin page `GET /admin/customers` | `200` | PASS |
| 26 | Admin page `GET /admin/reviews` | `200` | PASS |
| 27 | Admin API rejects malformed payloads after authorization passes (`POST /api/admin/products`) | `422` | PASS |

**Executed result:** `27 passed, 0 failed`.

The suite is intentionally black-box: it uses the same endpoints and cookies as the browser, so a regression in auth, login, catalogue APIs, wishlist, payment validation, order creation, cancellation, tracking or any admin page fails the run. It also places two real orders (a cancelled COD order and a paid Stripe order) and performs one wishlist add/remove cycle; re-running `npm run db:seed` restores the clean demonstration state. Checks that need a second identity or a guest browser context (guest redirects, customer blocked from `/admin`, cross-customer IDOR `403`s, suspension) are covered by the manual matrix in §8.4 and the security validation in §8.5.

### 8.4 Functional coverage highlights

The manual matrix in `docs/TESTING.md` is organised into test groups with numbered cases. Key verified behaviours include:

- **Authentication & sessions (A1–A13):** registration creates a `CUSTOMER`; duplicate email gives `409`; validation errors `422`; customer and admin logins redirect to the right landing surface; wrong password and suspended accounts give a generic `401`; `/api/auth/me` reflects the session; logout clears the cookie; guests are redirected from `/checkout`, `/orders`, `/wishlist`, `/admin`; customers cannot open admin pages or call admin APIs; signed-in users are redirected away from `/login` and `/register`.
- **Storefront (S1–S12):** home hero/categories/featured rails render; catalogue search, category, price/rating/featured/stock filters, all five sorts and pagination behave correctly; product detail shows gallery, pricing, stock, reviews and related products; add to cart updates the badge and persists across reloads; quantity caps respect stock; empty/missing archive slugs show the not-found page.
- **Wishlist (W1–W7):** add from card and detail page, idempotent duplicate add, wishlist page listing, removal with badge decrement, guest prompt, server-side persistence across sessions.
- **Checkout & payments (C1–C15):** empty-cart guard; inline validation; COD creates `PROCESSING` order with `PENDING` payment; Stripe success creates `PAID` order with `pi_sandbox_…` transaction ID and `cardLast4: 4242`; declined card `402` creates **no order**, leaves stock and cart unchanged; invalid Luhn/expiry/CVC return specific reasons; missing card returns `422`; JazzCash valid/invalid mobile behaviours; free-shipping threshold at Rs 10,000; server-side price authority; out-of-stock `409`; saved-address creation; cart cleared after success.
- **Order tracking (O1–O10):** history list ordering and status badges; tracking page renders timeline, items, address and payment receipt; ownership isolation for other customers' orders (`403` in API, blocked in page); unpaid/COD cancellation → `CANCELLED` + payment `FAILED` + stock returned; paid cancellation → `REFUNDED` + payment `REFUNDED` + stock returned; cancel hidden and `409` once shipped/delivered/terminal; pending online order settlement success and failure paths; timeline reflects admin changes; provider-specific payment summaries are correct.
- **Reviews (R1–R9):** form offered only for delivered items; non-delivered orders rejected `409`; validation errors; submission returns `PENDING`; duplicate review `409`; reviewing another customer's order item `403`; pending reviews stay hidden publicly; approval publishes the review and recalculates rating; rejection keeps it hidden.
- **Admin console (AD1–AD9, AP1–AP8, AO1–AO8, AC1–AC5, AR1–AR4):** shell navigation and badges; dashboard KPIs and all four charts; empty-data safety; product table search; create/edit validation and duplicate SKU `409`; archive removes from storefront while preserving historical display; restore brings it back; low-stock flags; orders search/status tabs; detail dialog; only legal next statuses offered; valid transition updates status, timeline and toast; COD delivery captures payment; delivered→refunded restores stock; illegal transition rejected `409`; terminal states locked; customer edit, suspend (login blocked) and reactivate; review moderation tabs and approve/reject effects.
- **Cross-cutting (X1–X10, V1–V16):** empty states, loading states, toasts, styled 404, mobile/narrow layout, PKR/date formatting, keyboard/focus/Escape behaviour for dialogs, console/network cleanliness, resilience to archived products in orders, and image fallback placeholder.

### 8.5 Security validation

| Control | Validation performed | Outcome |
| --- | --- | --- |
| Protected pages redirect guests | Manual V1 & A10 (guest request to `/checkout`, `/orders`, `/wishlist`, `/admin` → redirect to `/login`) | Pass |
| Customer blocked from `/admin` and `/api/admin/*` | Manual V2–V3 & A11–A12 (customer cookie → redirect from `/admin`, `403` from admin APIs); smoke checks 21–27 confirm the admin session works on admin pages and API validation | Pass |
| Unauthenticated API access | Manual V4 (`/api/orders`, `/api/wishlist`, `/api/auth/me`, etc.) return `401` | Pass |
| IDOR — reading another customer's order | `GET /api/orders/[id]` compares `order.userId`; manual V5 (`403`); UI page hides foreign orders | Pass |
| IDOR — cancelling/paying/settling another's order | Ownership predicates in cancel/pay handlers; manual V6 (`403`) | Pass |
| IDOR — reviewing another's purchase | `orderItem.order.userId !== session.id` → `403`; manual V7 | Pass |
| Review gating & duplicates | Not-delivered → `409`; duplicate `(productId, userId)` → `409`; manual V8 | Pass |
| Price tampering | Server ignores client totals and recomputes from DB; code review of `POST /api/orders` (V9); smoke checks 19–20 confirm the resulting order is created as `PAID` | Pass |
| Stock tampering / oversell | Request quantity above stock → `409`; conditional decrement inside transaction; manual V10 & C13 | Pass |
| Illegal order transitions | `canTransition()` + API `409` with allowed list; manual V11 & AO7–AO8 | Pass |
| Suspended account invalidation | Login checks `isActive`; `getCurrentUser()` and `requireApiRole()` reload the account and reject inactive users; manual V12 | Pass |
| Password storage | bcrypt cost 12 hashes; no query returns `passwordHash`; login uses `bcrypt.compare`; code review V13 | Pass |
| Unique-constraint conflicts | Duplicate email/SKU/slug/review/wishlist handled (`409` or idempotent success); `handleApiError` maps `P2002`; manual V14 | Pass |
| Input validation | Zod on all mutations; `422` + issue details; smoke checks 15 & 27; manual V15 | Pass |
| Payment failure atomicity | Declined card returns `402` before any transaction; no order/stock change; smoke check 14 and manual C6 | Pass |
| Session cookie hardening | httpOnly, SameSite=Lax, `secure` in production, expiry enforced by JWT verification, secret length enforced | Pass (code review) |

During security review of the authentication layer, `requireApiRole()` was found to trust only the JWT claims, meaning a suspended customer's existing cookie could still reach customer-scoped APIs until token expiry. The helper was updated to reload the account row on every API request, reject inactive users with `401`, and use the current database role for authorization. Protected Server Components (`/orders`, `/wishlist`, `/orders/[id]` and the admin dashboard) were also changed to redirect a deactivated account to `/login` instead of rendering an empty shell. A dedicated 12-check API/page verification was run after the change: a customer received `403` from an admin API, suspension immediately produced `401` on customer APIs and `307` redirects on `/orders` and `/wishlist`, login was refused with `401`, and reactivation restored normal access. The 27-check smoke suite (`27 passed, 0 failed`), typecheck, lint and production build all passed afterwards.

### 8.6 Limitations of testing

- **Browser-driven E2E is not automated.** UI interactions were exercised manually and through the HTTP smoke suite; `puppeteer-core` is used for deterministic screenshot capture rather than assertions. A Playwright/Cypress spec suite is listed under future work.
- **Sandbox payments, not live gateways.** Card and wallet behaviours are deterministic local simulations; they do not test real network declines, 3-D Secure, webhook timing or provider-side reconciliation.
- **Single-browser, single-viewport screenshots.** Captures are at 1440 × 980 in Chrome. Responsive layouts were checked manually at narrower viewports but are not part of an automated visual regression suite.
- **No load/performance testing.** Indexes and pagination are designed for typical SME catalogue sizes; no k6/Artillery load test was run.
- **Local database fallback.** Verification ran against the bundled PostgreSQL 19 cluster because the provisioned Supabase project was unreachable. Prisma schema, SQL features and connection parameters are standard PostgreSQL and compatible with Supabase; a final smoke run against a live Supabase project is recommended once the hosted instance is available.

---

## 9. Deployment and operations

### 9.1 Local setup

Prerequisites: Node.js 20+ (tested on 22), npm 10+, and either no database install (local option) or a Supabase project. Steps:

```bash
# 1. Install dependencies (postinstall runs prisma generate)
npm install

# 2. Create environment file and set JWT_SECRET
cp .env.example .env
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"

# 3. Database — Option A: bundled local PostgreSQL 19 on port 5433
npm run db:local            # keep running in its own terminal

# 4. Create schema + seed demo data
npm run db:push
npm run db:seed

# 5. Run the app
npm run dev                 # http://localhost:3000
```

For Option A, `.env` must contain the local connection strings:

```env
DATABASE_URL="postgresql://postgres:postgres@localhost:5433/shopwave?schema=ecommerce"
DIRECT_URL="postgresql://postgres:postgres@localhost:5433/shopwave?schema=ecommerce"
```

The local cluster stores data in `.pgdata/` (gitignored) and persists across restarts. Delete `.pgdata/` to reset from scratch, then run `npm run db:push` and `npm run db:seed` again. `.env.example` documents Supabase placeholders by default; either edit `.env` to match Option A or paste Supabase URLs for Option B.

### 9.2 Supabase configuration

1. Create/open the Supabase project and locate the database connection strings under **Project Settings → Database**.
2. Build the two URLs with the `ecommerce` schema parameter and SSL:
   - `DATABASE_URL` — pooled connection (port `6543` transaction pooler or session pooler on `pooler.supabase.com:5432`) with `?connection_limit=5&pool_timeout=30&sslmode=require&schema=ecommerce`.
   - `DIRECT_URL` — direct/session connection for schema operations, with `?sslmode=require&schema=ecommerce`.
3. Set `JWT_SECRET` (≥ 32 random characters), `NEXT_PUBLIC_APP_URL` (e.g., `https://shopwave.example.com`), `NEXT_PUBLIC_STORE_NAME="ShopWave"` and optional payment/email variables in the environment.
4. Apply schema and seed from a machine with network access: `npm run db:push` (or `npm run db:migrate` to keep migration history) and `npm run db:seed`.
5. Start the app with `npm run dev` or deploy it; the same Prisma schema and queries run unchanged because the schema is selected via the connection string. Keeping ShopWave in its own `ecommerce` schema avoids table collisions with other projects on the same Supabase project.

### 9.3 Vercel deployment

1. Push the repository to GitHub (`github.com/AbdullahZafar9/shopwave-ecommerce`).
2. In Vercel, **Add New → Project** and import the repository, root directory `07-ecommerce` (if the repo is the project folder itself, leave root as is).
3. Framework preset: **Next.js**; build command `npm run build` (runs `prisma generate` via `postinstall`); install command `npm install`.
4. Add environment variables in **Project Settings → Environment Variables** for Production (and Preview if desired):
   - `DATABASE_URL`, `DIRECT_URL` (Supabase URLs with `schema=ecommerce`)
   - `JWT_SECRET` (≥ 32 chars, unique per environment)
   - `NEXT_PUBLIC_APP_URL` (the Vercel deployment URL or custom domain)
   - `NEXT_PUBLIC_STORE_NAME=ShopWave`
   - `PAYMENT_PROVIDER=sandbox` (optionally blank Stripe/JazzCash keys, SMTP scaffold variables)
5. Deploy. The first build generates the Prisma client and compiles 25 routes. After the first deploy, run `npm run db:push` and `npm run db:seed` locally against the Supabase URLs once (or seed before deploying).
6. Verify: open the deployment URL, sign in with the seeded accounts, place a sandbox order, open `/admin`. The screenshot script and smoke suite can target the deployment by setting `SCREENSHOT_BASE_URL` and `SMOKE_BASE_URL` respectively.

Because all pages are dynamic and read the session cookie/database at request time, no special ISR/cache configuration is needed. The secure cookie flag is enabled automatically when `NODE_ENV === "production"`, so HTTPS deployments protect the session cookie.

### 9.4 Operational notes

- **Resetting demo data:** `npm run db:seed` clears and recreates all rows. Use it after `npm run smoke` or manual testing before screenshots, demos or submission.
- **Local DB cluster:** `npm run db:local` must be running for the app to serve data in local mode. Its data directory `.pgdata/` is excluded from git; if it is deleted, re-run `npm run db:push` and `npm run db:seed`.
- **Ports:** local PostgreSQL on `5433` (to avoid clashing with an existing PostgreSQL on 5432), Next.js dev/prod on `3000`.
- **Prisma Studio:** `npm run db:studio` opens a browser data browser for inspecting orders, payments, reviews and history during debugging.
- **Regenerating documentation:** update Markdown or screenshots, then `npm run docs:build`. The script embeds local images as data URIs so the HTML and PDF are self-contained; output is `docs/PROJECT_DOCUMENTATION.html` and `docs/ShopWave-Project-Documentation.pdf`.
- **Recapturing screenshots:** with the DB and dev server running and demo data freshly seeded, run `npm run screenshots`. The script logs in via the API (avoiding client navigation races), expands the catalogue filters, seeds a two-item cart in `localStorage`, captures storefront and tracking screens, then switches to the admin and captures all console screens.
- **Common troubleshooting:** `ENOTFOUND`/connection timeout → Supabase URL or network issue; switch `.env` to the local URLs and run `npm run db:local`. "JWT_SECRET must be at least 32 characters" → set a longer secret. Empty catalogue/admin → database not pushed/seeded. Port 5433 already in use → another local Postgres instance; configure the port in `scripts/dev-db.mjs` and `.env` consistently.
- **Backups (Supabase path):** enable Supabase point-in-time recovery or schedule `pg_dump` of the `ecommerce` schema; the local `.pgdata/` cluster is for development/demo only.

## 10. Results and requirement traceability

### 10.1 Delivered outcomes

ShopWave delivers the complete Project 7 brief as a working, documented and reproducible application:

- **A polished public storefront** with a distinctive violet/slate identity, home page (hero, five category tiles, trust strip, featured and latest products), a searchable/filterable/sortable/paginated catalogue, and rich product pages with galleries, pricing, stock, reviews and related items.
- **A complete customer journey**: register or sign in, build a persistent cart, maintain a server-side wishlist, check out with a shipping address and one of three payment options (Stripe sandbox card, JazzCash sandbox wallet, cash on delivery), receive a paid or processing order, track it through a full status timeline, cancel it when still eligible, and review delivered purchases.
- **A trustworthy payment layer**: deterministic sandbox gateway with real card validation (digit count, Luhn, expiry, CVC), the documented Stripe test cards (`4242…` success, `4000…0002` decline), JazzCash mobile-number validation, no storage of sensitive card data, clear `402` decline paths that never create orphan orders, and a single documented seam for swapping in a live provider.
- **A complete admin control room**: dashboard KPIs plus four Recharts visualisations, product management with create/edit/archive/restore and validation, order management with search, status tabs, detail dialog, timeline, controlled status transitions, COD payment capture on delivery, refunds and stock restoration, customer directory with edit and suspend/reactivate, and review moderation that recalculates product ratings.
- **A normalised, documented database**: eleven Prisma models and five enums in PostgreSQL (dedicated `ecommerce` schema), transactional writes, race-safe stock decrement, intentional snapshots preserving history, indexes on all hot query paths, and a deterministic seed dataset (19 products, 5 categories, 6 users, 12 orders across every status/provider, 10 reviews, wishlists, addresses).
- **Security and quality evidence**: bcrypt (cost 12) and httpOnly JWT sessions, Proxy route guards, database-reloading API role/active checks, ownership enforcement, Zod validation on every mutation, a uniform error envelope, clean typecheck/lint/production build (25 routes), a 27-check smoke suite at **27 passed / 0 failed**, and a documented manual matrix.
- **Submission-ready artefacts**: sixteen 1440 px screenshots, rendered architecture/ERD/order-state diagrams, a README, ERD reference, API reference, testing guide, screenshot index, demo video and this PDF report generated reproducibly via `npm run docs:build`.

### 10.2 Demonstrated workflows

| Workflow | Actor | Path through the system | Where to see it |
| --- | --- | --- | --- |
| **Discover and buy a product** | Guest → Customer | Home → catalogue search/filter → product detail → add to cart → `/cart` → sign in if needed → `/checkout` → Stripe test card `4242…` → `/orders/[id]` showing `PAID` and timeline | Screens 01–05, 07; smoke checks 14–20 |
| **Payment decline handling** | Customer | Checkout → Stripe tab → `4000 0000 0000 0002` → error toast; no order is created, cart remains intact, stock unchanged | Manual C6; smoke check 14 |
| **Cash on delivery lifecycle** | Customer → Admin | Checkout with COD → order `PROCESSING`, payment `PENDING` → admin opens order dialog → `SHIPPED` → `DELIVERED` (payment becomes `PAID`, `paidAt` stamped, history entries added) | Manual C4, AO5; seeded COD orders |
| **Cancel an order and restore stock** | Customer | `/orders` → tracking page → "Cancel order" confirm → `PAID`/`PROCESSING` paid order becomes `REFUNDED` with payment `REFUNDED` and stock returned; COD/unpaid becomes `CANCELLED` with payment `FAILED` | Manual O4–O7; smoke check 18 (COD cancel) |
| **Wishlist management** | Customer | Heart on product card/detail → `/wishlist` lists saved items → remove → badge updates; persisted per user | Manual W1–W7; smoke checks 12–13 |
| **Write a verified review** | Customer → Admin | Delivered order item → review form → submit (`PENDING`) → admin approves on `/admin/reviews` → review published on product page and product rating recalculated | Manual R1–R9, AR1–AR4 |
| **Manage the catalogue** | Admin | `/admin/products` → Create/Edit dialog (validation, unique SKU, generated slug) → Archive hides from storefront while past orders keep rendering → Restore returns it | Manual AP1–AP8; screens 09 |
| **Resolve a pending online order** | Customer | Open seeded `SW-2026-0009` (`PENDING_PAYMENT`) → settle with card → order/payment `PAID`, history appended; a declined card returns `402` and marks payment `FAILED` while order stays pending | Manual O8; `POST /api/orders/[id]/pay` |
| **Suspend an abusive account** | Admin | `/admin/customers` → Edit → deactivate → customer sign-in returns generic `401` and any existing cookie is rejected on the next protected page/API call; reactivation restores access | Manual AC3–AC4, V12 |
| **Monitor the business** | Admin | `/admin` → KPIs, revenue trend, orders by status, best sellers, revenue by category, recent orders, pending-order and pending-review badges | Screenshot 08, 08b |

### 10.3 Requirement traceability

| Brief requirement (Project 7) | How ShopWave satisfies it | Evidence |
| --- | --- | --- |
| **Roles: Admin and Customer** | `Role` enum (`ADMIN`, `CUSTOMER`); public registration always creates customers; seeded admin; Proxy admin gate; `requireApiRole()` re-checks active state and current role from the database on each API request; separate storefront and `/admin` route groups with distinct shells | `prisma/schema.prisma`; `src/proxy.ts`; `src/lib/auth.ts`; manual A1–A13, V2–V3, V12 |
| **Product catalogue with search and filters** | `/products` Server Component with `q` search (name, description, SKU, category), category filter, price range, rating, featured, in-stock, five sort options, 12-per-page pagination, active-filter count and clear-all; public `GET /api/products` mirrors it; product detail with gallery and related items | `src/app/(store)/products/page.tsx`; `src/app/api/products/route.ts`; Figure 9 (catalogue), Figure 10 (product detail); manual S1–S7 |
| **Cart and wishlist** | `localStorage` cart store (`shopwave_cart_v1`) via `useSyncExternalStore` with header badge, quantity caps, totals and checkout clearing; server-side wishlist with idempotent add/remove, unique `(userId, productId)`, header count and `/wishlist` page | `src/lib/cart.tsx`; `src/app/api/wishlist/route.ts`; `src/app/(store)/wishlist/page.tsx`; Figure 11 (cart); smoke checks 12–13; manual S8–S11, W1–W7 |
| **Checkout with payment gateway (Stripe or JazzCash sandbox)** | `/checkout` with shipping form, saved address option and three provider tabs; `POST /api/orders` validates provider payloads (Zod `superRefine`), recomputes prices/shipping/total from DB, runs `processSandboxPayment()` (Stripe-style cards incl. Luhn/expiry/CVC and `4242`/`0002` test cards; JazzCash `03XXXXXXXXX`; COD), returns `402` on decline before any write and `201` on success; `POST /api/orders/[id]/pay` settles pending online orders | `src/lib/payments.ts`; `src/app/api/orders/route.ts`; `src/app/api/orders/[id]/pay/route.ts`; Figure 12 (checkout); smoke checks 14–16, 19–20; manual C1–C15, O8 |
| **Order tracking and history** | `/orders` history list with status badges and totals; `/orders/[id]` tracking page with status timeline from `OrderStatusHistory` (notes, timestamps, acting admin), line items, shipping snapshot, payment receipt (provider, status, transaction ID, last 4), and cancel action while `PENDING_PAYMENT`/`PAID`/`PROCESSING`; ownership enforced | `src/app/(store)/orders/page.tsx`; `src/app/(store)/orders/[id]/page.tsx`; `src/app/api/orders/[id]/cancel/route.ts`; Figure 13 (tracking); smoke checks 17–18; manual O1–O10 |
| **Admin dashboard — products, orders, users** | `/admin` dashboard with KPIs, revenue-trend area chart, orders-by-status donut, best-sellers bar chart, revenue-by-category donut, recent orders and pending badges; `/admin/products` create/edit/archive/restore; `/admin/orders` search, status tabs, detail dialog, legal status transitions, COD capture, refunds, stock restoration; `/admin/customers` directory with edit and suspend/reactivate | `src/app/(admin)/admin/**`; `src/app/api/admin/**`; Figures 4–7; manual AD1–AD9, AP1–AP8, AO1–AO8, AC1–AC5; smoke checks 21–27 |
| **Product reviews** | Verified-purchase review submission (`POST /api/reviews`) tied to a delivered order line owned by the caller, one per product per customer, starting `PENDING`; `/admin/reviews` moderation queue with approve/reject; `recalculateProductRating()` recomputes `ratingAvg`/`ratingCount` from approved reviews; product page lists approved reviews with rating summary | `src/app/api/reviews/route.ts`; `src/app/api/admin/reviews/[id]/route.ts`; `src/lib/reviews.ts`; Figure 14 (admin reviews); manual R1–R9, AR1–AR4 |
| **Deliverables: GitHub link, ERD + 6–8 screenshots, 2–3 minute demo video, documentation PDF** | Project source ready for GitHub push; ERD rendered summary + full column-level diagram + Mermaid sources; sixteen 1440 px screenshots with an eight-shot core set recommended in `docs/SCREENSHOTS.md`; 2–3 minute [recorded demo video](https://github.com/AbdullahZafar9/shopwave-ecommerce/releases/download/v1.0.0/ShopWave-Demo.mp4) (2:46, 1440×900 MP4 with captions, hosted on the v1.0.0 release); this PDF built from Markdown | `README.md`; `docs/ERD.md`; `docs/assets/erd-summary.png`; `docs/SCREENSHOTS.md`; `docs/screenshots/`; `docs/ShopWave-Project-Documentation.pdf`; demo video (v1.0.0 release) |
| **Submission before deadline (12 January 2027)** | Checklist in §10.4: push repository, upload this documentation PDF, add the GitHub link and demo-video link from the v1.0.0 release to the assignment and click **Turn In** | Submission checklist below |

### 10.4 Screenshot gallery

The complete set of sixteen captures lives in `docs/screenshots/` and is indexed in `docs/SCREENSHOTS.md`. The figures below show the primary customer journey screens; admin console figures appear in §7 (dashboard, products, order detail, customers) and the review moderation screen is shown here.

![ShopWave home page](screenshots/01-home.png)

*Figure 8 — Storefront home page (`/`): hero, category tiles, trust strip and featured/latest product rails with header cart/wishlist badges and account menu.*

![Catalogue with filters](screenshots/02-catalogue-filters.png)

*Figure 9 — Catalogue (`/products`) with the filter rail expanded: search, category, price range, rating, availability, sorting and paginated product grid.*

![Product detail](screenshots/03-product-detail.png)

*Figure 10 — Product detail (`/products/velocity-running-shoes`): gallery, rating summary, price/compare-at price, stock status, quantity stepper, add-to-cart and wishlist actions.*

![Cart](screenshots/04-cart.png)

*Figure 11 — Cart (`/cart`) with seeded two-item bag: line items, quantity controls, order summary and checkout call-to-action.*

![Checkout](screenshots/05-checkout.png)

*Figure 12 — Checkout (`/checkout`): shipping address form, Stripe / JazzCash / Cash-on-delivery payment tabs, sandbox test-card guidance and order summary.*

![Order tracking](screenshots/07-order-tracking.png)

*Figure 13 — Order tracking (`/orders/[id]`): order number, status badge, timeline from `OrderStatusHistory`, line items, shipping address and payment summary.*

![Admin review moderation](screenshots/13-admin-reviews.png)

*Figure 14 — Admin review moderation (`/admin/reviews`): pending, approved and rejected reviews with rating stars, customer, product and order number, and Approve/Reject actions.*

**Additional captured screens (available in `docs/screenshots/`):** `03b-product-detail-full.png` (full product page with description and reviews), `06-orders.png` (order history list), `07b-order-tracking-full.png` (full tracking page), `08b-admin-dashboard-full.png` (full dashboard with all charts), `10-admin-orders.png` (admin orders table with status tabs and search). The recommended eight-image submission set (ERD + seven screenshots) is listed in `docs/SCREENSHOTS.md` §3.

### 10.5 Submission checklist

| Deliverable | Location / action | Status before submission |
| --- | --- | --- |
| GitHub repository | Push `07-ecommerce` to `github.com/AbdullahZafar9/shopwave-ecommerce` (public, with README, `.env.example`, seed, docs, screenshots; `.env` and `.pgdata/` remain gitignored) | Verify remote URL and repo visibility |
| ERD | `docs/assets/erd-summary.png` (full: `docs/assets/erd.png`; reference `docs/ERD.md`) | Ready |
| Screenshots (6–8 core) | `docs/screenshots/`; core set in `docs/SCREENSHOTS.md` §3 | Ready — 16 captured |
| Documentation PDF | `docs/ShopWave-Project-Documentation.pdf` built via `npm run docs:build` | Ready |
| Demo video (2–3 min) | Recorded walkthrough MP4 (2:46, 1440×900, captioned, 25 fps) hosted on the [v1.0.0 release](https://github.com/AbdullahZafar9/shopwave-ecommerce/releases/download/v1.0.0/ShopWave-Demo.mp4) | Recorded — link shared with the assignment |
| Assignment submission | Add repository link, ERD, screenshots, video link and PDF to the Project 7 assignment and click **Turn In** | **Before 12 January 2027** |

---

## 11. Challenges and lessons learned

| # | Challenge | Response | Lesson |
| --- | --- | --- | --- |
| 1 | **Provisioned Supabase project unreachable.** During setup the Supabase database host failed DNS resolution (`ENOTFOUND`), blocking `prisma db push` and seeding. | Kept the Supabase contract intact (`schema=ecommerce`, pooled `DATABASE_URL` + `DIRECT_URL`, `.env.example` placeholders with SSL parameters) and added a dev-only local fallback: `embedded-postgres` boots a persistent PostgreSQL 19 cluster on port 5433 via `npm run db:local`, sharing the same Prisma schema and queries. | Design the data layer against standard PostgreSQL and keep connection details entirely in environment variables; a hosted-service outage should not block development or demos. |
| 2 | **Building a credible payment flow without live credentials.** The brief allows a Stripe or JazzCash sandbox, but the rest of the app still needed real success, decline, validation and pending semantics. | Implemented `processSandboxPayment()` as a pure, deterministic gateway: Luhn/digit-count/expiry/CVC validation for cards, Stripe's well-known `4242…` success and `4000…0002` decline test cards, a `03XXXXXXXXX` rule for JazzCash and `PENDING` for COD. It returns a uniform result shape (`status`, `transactionId`, `cardLast4`, `failureReason`) that the order engine consumes without knowing the provider. | Put third-party integrations behind a narrow seam with a result contract; deterministic test doubles make automated checks reliable and make swapping in the real SDK a local change. |
| 3 | **Preventing overselling and total tampering.** Cart state lives in the browser, so prices, quantities and stock shown there cannot be trusted; two checkouts racing for the last unit must not both succeed. | The order handler ignores client totals, reloads products, recomputes line totals, shipping and grand total server-side, and runs a single interactive transaction in which each line uses a conditional `updateMany({ where: { stock: { gte: quantity } } })`. If any line matches zero rows, the callback returns a conflict and the transaction rolls back; the client receives `409`. | Treat all client-supplied commerce data as display-only. Put invariants in the database write (conditional predicates inside a transaction), not in a prior read-then-write check. |
| 4 | **Keeping history truthful over time.** Renaming a product, changing its price, archiving it, editing a customer's address or deleting a category could silently rewrite past orders. | Snapshotted product name/SKU/image/unit price into `OrderItem`, copied the shipping address into `Order`, stored payment receipts in `Payment`, archived products with `isActive = false` instead of deleting them, and deactivated customers instead of removing accounts. | Model receipts and audit records as immutable snapshots; use soft archive/deactivate where historical rows must remain meaningful. |
| 5 | **Verified reviews and consistent ratings.** Reviews must be tied to real purchases, limited to prevent spam, hidden until moderated, and reflected consistently in catalogue sorting and product ratings without recounting on every query. | Made `Review.orderItemId` unique and `(productId, userId)` unique; the API checks ownership, a `DELIVERED` order and product match before accepting a `PENDING` review; admin approval/rejection calls `recalculateProductRating()` inside the same request to update the denormalised `ratingAvg`/`ratingCount` from `APPROVED` reviews only. | Enforce domain rules at the database (unique constraints) and API, and give denormalised aggregates exactly one recalculation path. |
| 6 | **Next.js 16 breaking changes.** The App Router in this version uses asynchronous `cookies()`, `params` and `searchParams`; middleware is now Proxy (`src/proxy.ts`); client/server boundaries are strict. | Read the bundled Next.js 16 documentation, used `await cookies()`/`await params`/`await searchParams` consistently, placed the route guard in `src/proxy.ts`, kept interactive code in explicitly marked Client Components, and validated everything with `tsc`, ESLint and a production build after each major change. | Treat framework upgrades as a first-class dependency: read the installed version's docs, and rely on typecheck/lint/build as fast feedback loops. |
| 7 | **Session staleness after account suspension.** Reviewing the auth guard showed `requireApiRole()` trusted only JWT claims, so a suspended customer's existing cookie could still reach customer-scoped APIs until token expiry. The protected pages already called `getCurrentUser()`, but they rendered an empty shell (`return null`) instead of redirecting. | Updated `requireApiRole()` to reload the account row on every API request, reject missing/inactive users with `401`, and authorise with the account's current database role. Changed the `/orders`, `/wishlist`, `/orders/[id]` and `/admin` dashboard pages to redirect to `/login` when `getCurrentUser()` finds no active user. Verified with a 12-check API/page script (customer `403` on admin API, suspension → `401` on APIs and `307` redirects on protected pages, login refused, reactivation restores access) and re-ran typecheck, lint, build and the 27-check smoke suite. | A valid token proves who signed in earlier, not who is still allowed now. For administrative state like suspension or role, re-validate server-side per request and fail closed in the UI. |
| 8 | **Deterministic screenshots and headless login race.** Client-side login uses a router push + refresh that occasionally raced with headless navigation waits, and screenshots needed stable data and expanded filter controls. | Wrote `scripts/capture-screenshots.mjs` with `puppeteer-core` against locally installed Chrome/Edge at a fixed 1440 × 980 viewport: login by calling `/api/auth/login` inside the page, seed a deterministic two-item cart in `localStorage`, click the "Filters" button before capturing the catalogue, wait for fonts + network settle, and switch to the admin via logout/login before capturing the console. Re-seeded the database beforehand for clean counts. | Automate artefact generation and remove flakiness at the source (fixed viewport, API-driven session, seeded data); deterministic inputs produce repeatable documentation. |
| 9 | **Reliable image assets and icons.** Some seeded Unsplash photo IDs returned 404, and newer `lucide-react` versions removed brand icons previously used in footers. | Verified image URLs with direct HTTP status checks, replaced broken photo IDs in the seed, added an inline SVG `PLACEHOLDER_IMAGE` fallback for missing images, and used available generic icons (`Globe`, `MessageCircle`) for footer social links. | Never assume remote assets stay available; validate URLs, provide fallbacks, and pin/verify icon libraries against the actual installed version. |
| 10 | **Documentation as code.** The report needed an ERD, architecture diagram, state machine, many captioned screenshots and consistent styling, while remaining easy to update when the app changed. | Kept Mermaid sources (`.mmd`) and a hand-composed `architecture.svg`, generated PNG/SVG renders, embedded images as data URIs during `marked` conversion, rendered a styled A4 HTML with headless Chrome, and used `pdf-lib` to stamp page-numbered footers and PDF metadata — all behind `npm run docs:build`. | Treat documentation like software: single sources, automated builds and generated artefacts keep the report accurate as the application evolves. |

---

## 12. Future work

| Priority | Enhancement | Description |
| --- | --- | --- |
| High | **Live Stripe payment integration** | Replace the sandbox branch of `processSandboxPayment()` with a real `PaymentIntent` creation on the server, Stripe Elements / hosted checkout on the client, and a signature-verified webhook handler (`STRIPE_WEBHOOK_SECRET` is already scaffolded) to confirm `payment_intent.succeeded`/`failed`. Store provider event IDs for idempotency and add 3-D Secure handling. |
| High | **Live JazzCash integration** | Generate the JazzCash hosted-checkout form with an HMAC-SHA256 integrity salt from server-side credentials, redirect the customer to the wallet page, and reconcile the response via the return URL plus IPN callback using the order's stored provider reference. |
| High | **Automated browser E2E suite** | Add Playwright specs for the critical UI journeys (search/filter, cart persistence, Stripe success/decline, COD cancellation, admin status transitions, review approval) plus visual regression snapshots and run them in CI alongside the existing smoke suite. |
| Medium | **Product image uploads** | Add a Supabase Storage bucket with authenticated upload endpoints, image resizing/optimisation (`next/image` remote patterns or a transform CDN) and drag-and-drop reordering in the admin product dialog instead of URL entry. |
| Medium | **Transactional email / SMS** | Wire the SMTP scaffold to a provider (e.g., Resend or SendGrid) for order confirmation, payment receipt, shipping and delivery updates, cancellation/refund notices and review approval; add an in-app notification centre. |
| Medium | **Coupons and promotions** | Add `Coupon`/`CouponRedemption` models (percentage/fixed, minimum spend, expiry, usage caps, product/category scope), server-side validation at checkout, and use the existing `orders.discount` field in total calculation and admin analytics. |
| Medium | **Inventory reservations & low-stock alerts** | Hold stock for a configurable window while an order awaits payment (with an expiry job that releases it), add admin low-stock thresholds and dashboard alerts, and support back-in-stock notifications. |
| Medium | **Hardening and abuse prevention** | Add per-IP/user rate limiting on auth and payment endpoints (e.g., Upstash Redis or edge firewall), CSRF Origin validation or double-submit tokens for mutating APIs, security headers/CSP, and dependency/secret scanning in CI. |
| Medium | **Observability and audit reporting** | Structured request/error logging, error tracking (e.g., Sentry), an admin-visible audit log for product/customer/status changes, and exportable order/customer/revenue reports (CSV/Excel) for accounting. |
| Low | **Checkout and catalogue enhancements** | Guest checkout with claim-on-register, multi-address selection and address editing in the account area, tax and shipping-zone rules, multi-currency display, PostgreSQL full-text/trigram search with synonyms, faceted price histograms, recently viewed items and curated recommendations. |
| Low | **Accessibility and internationalisation** | A WCAG 2.2 AA audit with automated axe checks in CI, screen-reader testing, reduced-motion preferences, and localisation including Urdu with right-to-left layout support. |
| Low | **Storefront experience** | PWA installability and offline catalogue shell, wishlist price-drop notifications, "buy again" from past orders, order tracking share links, and a mobile app wrapper or responsive polish for low-end devices. |

---

## 13. Conclusion

ShopWave fulfils the Project 7 brief for *E-commerce with Online Payment* with a complete, coherent and professionally engineered application. It provides the two required roles — **Admin** and **Customer** — through separate, role-protected surfaces; a public product catalogue with search, filters, sorting and pagination; a persistent cart and a server-side wishlist; a checkout that supports **Stripe-style card payments, a JazzCash wallet and cash on delivery** through a deterministic sandbox gateway with genuine validation and failure semantics; an order history and tracking page backed by an append-only status timeline; verified product reviews with admin moderation and recalculated ratings; and an admin console covering products, orders, customers and reviews alongside live revenue and sales charts.

The engineering choices that matter most are not visible on a single screen but show up in the system's behaviour under realistic conditions. Prices, shipping and totals are always recomputed on the server; payments that fail never leave orphan orders; stock is decremented with conditional transactional updates so the last unit cannot be oversold; orders preserve their own receipts and shipping snapshots so history never mutates; products are archived and customers deactivated rather than deleted; reviews require a delivered, owned purchase and only approved reviews affect ratings; sessions are hardened with bcrypt and httpOnly cookies, and API authorisation reloads the account on every request so suspension and role changes take effect immediately. The database is normalised to third normal form with documented snapshots, enums, indexes and explicit referential actions inside a dedicated `ecommerce` PostgreSQL schema that matches the approved Supabase stack, with a zero-config local PostgreSQL fallback for resilient demonstrations.

Quality was verified through strict TypeScript, ESLint, a 25-route production build, a 27-check HTTP smoke suite with **27 passes and 0 failures**, a structured manual test matrix covering UI and edge cases, and sixteen captured screenshots. All deliverables for the internship — repository, ERD, screenshots, demo video and this documentation PDF - are prepared for submission before the deadline. The sandbox payment seam, the storage/email scaffolds and the structured roadmap in §12 give a clear, low-risk path from this internship project to a production store that could go live with a real payment provider, hosted PostgreSQL on Supabase and managed deployment.

## 14. References

1. Vercel, *Next.js Documentation (App Router, Route Handlers, Proxy, Server and Client Components)* — https://nextjs.org/docs
2. Vercel, *Next.js 16 Upgrade Guide and bundled documentation* (`node_modules/next/dist/docs/`) — https://nextjs.org/docs/app/guides/upgrading/version-16
3. Meta, *React 19 Documentation* — https://react.dev
4. Microsoft, *TypeScript Handbook* — https://www.typescriptlang.org/docs/
5. Prisma, *Prisma ORM Documentation (Schema, Client, Transactions, Errors)* — https://www.prisma.io/docs
6. PostgreSQL Global Development Group, *PostgreSQL 16/17 Documentation* — https://www.postgresql.org/docs/
7. Supabase, *Supabase Documentation (Database, Connection Pooling, Schema management)* — https://supabase.com/docs
8. Tailwind Labs, *Tailwind CSS Documentation* — https://tailwindcss.com/docs
9. Colin McDonnell, *Zod Documentation* — https://zod.dev
10. Filip Skokan, *jose — JavaScript Object Signing and Encryption* — https://github.com/panva/jose
11. Daniel Wirtz, *bcrypt.js* — https://github.com/dcodeIO/bcrypt.js
12. Recharts, *Recharts Documentation* — https://recharts.org
13. WorkOS, *Radix UI Primitives (Dialog, Dropdown Menu, Slot)* — https://www.radix-ui.com
14. Emil Kowalski, *Sonner — Toast component for React* — https://sonner.emilkowal.ski
15. Lucide, *Lucide Icons* — https://lucide.dev
16. Stripe, *Testing — Test card numbers and decline scenarios* — https://docs.stripe.com/testing
17. JazzCash, *Payment Gateway Merchant Integration Documentation* — https://payments.jazzcash.com.pk/
18. OWASP Foundation, *Application Security Verification Standard* and *Cheat Sheet Series (Password Storage, Session Management, CSRF Prevention)* — https://owasp.org/www-project-application-security-verification-standard/ and https://cheatsheetseries.owasp.org/
19. W3C, *Web Content Accessibility Guidelines (WCAG) 2.2* — https://www.w3.org/TR/WCAG22/
20. Mermaid, *Mermaid Diagramming and Charting Tool* — https://mermaid.js.org
21. Yuzutech, *Kroki — Unified Diagram Rendering API (Mermaid SVG/PNG)* — https://kroki.io
22. Vercel, *Vercel Documentation (Deployments, Environment Variables, Next.js)* — https://vercel.com/docs
23. Unicode Consortium / date-fns, *date-fns Modern JavaScript Date Utility Library* — https://date-fns.org
24. Unsplash, *Unsplash License and photography used for seeded product imagery* — https://unsplash.com/license

---

## 15. Appendices

### Appendix A — Demo accounts and test payments

**Seeded accounts**

| Role | Name | Email | Password | City / notes |
| --- | --- | --- | --- | --- |
| Admin | Abdullah Zafar | `admin@shopwave.pk` | `Admin@123` | Full admin console access |
| Customer | Ayesha Khan | `customer@shopwave.pk` | `Customer@123` | Karachi; primary demo customer; orders, reviews and wishlists seeded |
| Customer | Bilal Ahmed | `bilal@example.com` | `Customer@123` | Lahore; orders and wishlist items seeded |
| Customer | Sana Malik | `sana@example.com` | `Customer@123` | Islamabad; orders and pending-payment order `SW-2026-0009` seeded |
| Customer | Hamza Sheikh | `hamza@example.com` | `Customer@123` | Faisalabad; orders and reviews seeded |
| Customer | Zainab Ali | `zainab@example.com` | `Customer@123` | Multan; orders and reviews seeded |

New customers can also register from `/register`; registration always creates a `CUSTOMER` and signs the user in.

**Sandbox payment inputs**

| Scenario | Provider | Inputs | Expected outcome |
| --- | --- | --- | --- |
| Card payment succeeds | Stripe | `4242 4242 4242 4242`, expiry `12/29`, CVC `123` | `201`, order `PAID`, payment `PAID`, `pi_sandbox_…` transaction ID, `cardLast4: 4242`, stock decremented, cart cleared |
| Card declined | Stripe | `4000 0000 0000 0002`, expiry `12/29`, CVC `123` | `402` "Your card was declined by the issuer. Try the 4242 test card."; **no order created**, stock and cart unchanged |
| Invalid card data | Stripe | Non-Luhn number, past expiry, or CVC not 3–4 digits | `402` with specific gateway reason; no order created |
| Missing card details | Stripe | Card fields blank | Client blocks; API returns `422` "Card details are required for card payments." |
| Wallet payment succeeds | JazzCash | `03001234567` (any `03XXXXXXXXX` mobile) | `201`, order `PAID`, `jz_sandbox_…` transaction ID |
| Wallet number invalid | JazzCash | Number not matching `03XXXXXXXXX` | `402` "Enter a valid JazzCash mobile number (03XXXXXXXXX)." |
| Cash on delivery | COD | No payment details | `201`, order `PROCESSING`, payment `PENDING`; payment becomes `PAID` when admin marks order `DELIVERED` |

**Shipping rule:** flat `Rs 250`, free when the cart subtotal is `Rs 10,000` or more. Totals are always recomputed on the server from database prices.

### Appendix B — API summary

All endpoints return `{ data: … }` on success and `{ error, details? }` on failure. `Cookie` refers to the `shopwave_session` JWT cookie.

| Method | Endpoint | Access | Purpose | Success |
| --- | --- | --- | --- | --- |
| `POST` | `/api/auth/register` | Public | Create a customer account and session | `201` |
| `POST` | `/api/auth/login` | Public | Verify credentials, set cookie, update `lastLoginAt` | `200` |
| `POST` / `GET` | `/api/auth/logout` | Public | Clear session cookie (GET redirects to `/`) | `200` / redirect |
| `GET` | `/api/auth/me` | Signed in | Return current session user | `200` |
| `GET` | `/api/products` | Public | Catalogue query (`q`, `category`, `sort`, `featured`, `page`, `limit`) | `200` |
| `GET` | `/api/categories` | Public | Active categories with product counts | `200` |
| `GET` | `/api/wishlist` | Signed in | List customer's saved products | `200` |
| `POST` | `/api/wishlist` | Signed in | Save a product (`{ productId }`), idempotent | `201`/`200` |
| `DELETE` | `/api/wishlist` | Signed in | Remove a saved product (`?productId=…`) | `200` |
| `GET` | `/api/orders` | Signed in | List the customer's orders with items/payment | `200` |
| `POST` | `/api/orders` | Signed in | Validate cart/shipping/provider, run sandbox payment, create order atomically | `201` (or `402` decline, `409` stock) |
| `GET` | `/api/orders/[id]` | Owner (or admin) | Order detail with items, payment and status history | `200` |
| `POST` | `/api/orders/[id]/pay` | Owner | Settle a `PENDING_PAYMENT` online order with card/wallet details | `200` (or `402` decline) |
| `POST` | `/api/orders/[id]/cancel` | Owner or admin | Cancel while `PENDING_PAYMENT`/`PAID`/`PROCESSING`; refunds paid orders, restores stock | `200` |
| `POST` | `/api/reviews` | Signed in (owner of delivered item) | Submit a verified-purchase review (starts `PENDING`) | `201` |
| `POST` | `/api/admin/products` | Admin | Create product with images and generated slug | `201` |
| `PATCH` | `/api/admin/products/[id]` | Admin | Update product fields and gallery | `200` |
| `DELETE` | `/api/admin/products/[id]` | Admin | Archive product (`isActive = false`), idempotent | `200` |
| `PATCH` | `/api/admin/orders/[id]` | Admin | Apply a legal status transition (`{ status, note? }`), side effects and history | `200` (or `409` illegal transition) |
| `PATCH` | `/api/admin/customers/[id]` | Admin | Update customer name/phone and suspend/reactivate | `200` |
| `PATCH` | `/api/admin/reviews/[id]` | Admin | Approve or reject a review and recalculate product rating | `200` |

Full request/response examples, error codes and security notes are in `docs/API.md`.

### Appendix C — Screenshot set

All captures are 1440 × 980 PNGs in `docs/screenshots/` (the three `*b-*` files are full-page variants), produced by `npm run screenshots`.

| File | Screen | In this report |
| --- | --- | --- |
| `01-home.png` | Storefront home | Figure 8 |
| `02-catalogue-filters.png` | Catalogue with filter rail expanded | Figure 9 |
| `03-product-detail.png` | Product detail above the fold | Figure 10 |
| `03b-product-detail-full.png` | Product detail full page | — (reference) |
| `04-cart.png` | Cart with two seeded items | Figure 11 |
| `05-checkout.png` | Checkout form with payment tabs | Figure 12 |
| `06-orders.png` | Order history list | — (reference) |
| `07-order-tracking.png` | Order tracking detail | Figure 13 |
| `07b-order-tracking-full.png` | Order tracking full page | — (reference) |
| `08-admin-dashboard.png` | Admin dashboard | Figure 4 |
| `08b-admin-dashboard-full.png` | Admin dashboard full page | — (reference) |
| `09-admin-products.png` | Admin product management | Figure 5 |
| `10-admin-orders.png` | Admin orders list | — (reference) |
| `11-admin-order-detail.png` | Admin order detail dialog | Figure 6 |
| `12-admin-customers.png` | Admin customer directory | Figure 7 |
| `13-admin-reviews.png` | Admin review moderation | Figure 14 |

**Diagrams:** `assets/architecture.png` (Figure 1), `assets/erd-summary.png` (Figure 2), `assets/order-state.png` (Figure 3). Sources: `assets/architecture.svg`, `assets/erd-summary.mmd`, `assets/erd.mmd`, `assets/order-state.mmd`; the full column-level ERD render is `assets/erd.png`.

**Recommended 6–8 screenshot submission set:** `assets/erd-summary.png` (ERD) plus `01-home.png`, `02-catalogue-filters.png`, `03-product-detail.png`, `05-checkout.png`, `07-order-tracking.png`, `08-admin-dashboard.png` and `11-admin-order-detail.png` (with `04-cart.png`, `09-admin-products.png`, `12-admin-customers.png`, `13-admin-reviews.png` as optional extras).

### Appendix D — Environment variables

| Variable | Required | Example / placeholder | Notes |
| --- | --- | --- | --- |
| `DATABASE_URL` | Yes | Local: `postgresql://postgres:postgres@localhost:5433/shopwave?schema=ecommerce` · Supabase: pooled URL with `?connection_limit=5&pool_timeout=30&sslmode=require&schema=ecommerce` | Runtime Prisma connection |
| `DIRECT_URL` | Yes | Local: same as `DATABASE_URL` · Supabase: direct/session URL with `?sslmode=require&schema=ecommerce` | Used by Prisma for schema operations (`directUrl`) |
| `JWT_SECRET` | Yes | 96-char hex from `crypto.randomBytes(48).toString("hex")` | Must be ≥ 32 characters; production throws if missing |
| `NEXT_PUBLIC_APP_URL` | Recommended | `http://localhost:3000` | Public base URL |
| `NEXT_PUBLIC_STORE_NAME` | Optional | `ShopWave` | Display name |
| `PAYMENT_PROVIDER` | Optional | `sandbox` | Identifies the sandbox payment mode |
| `STRIPE_SECRET_KEY`, `STRIPE_PUBLISHABLE_KEY`, `STRIPE_WEBHOOK_SECRET` | Optional (unused in sandbox) | blank | Reserved for a live Stripe integration |
| `JAZZCASH_MERCHANT_ID`, `JAZZCASH_PASSWORD`, `JAZZCASH_INTEGRITY_SALT` | Optional (unused in sandbox) | blank | Reserved for a live JazzCash integration |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM` | Optional (unused in sandbox) | blank / `587` / `ShopWave <orders@shopwave.pk>` | Transactional email scaffold |
| `SMOKE_BASE_URL` | Optional | `http://localhost:3000` | Target for `npm run smoke` |
| `SCREENSHOT_BASE_URL` | Optional | `http://localhost:3000` | Target for `npm run screenshots` |

`.env` is gitignored; `.env.example` documents Supabase placeholders for both database URLs and optional integration variables. In local mode, replace the database URLs with the `localhost:5433` pair from `README.md`.

### Appendix E — Seeded orders quick reference

| Order | Customer | Status | Provider | Notes |
| --- | --- | --- | --- | --- |
| `SW-2026-0001` | Ayesha Khan | `DELIVERED` | Stripe | Paid and delivered; reviewable items |
| `SW-2026-0002` | Bilal Ahmed | `DELIVERED` | COD | COD payment captured on delivery |
| `SW-2026-0003` | Sana Malik | `DELIVERED` | Stripe | Paid and delivered |
| `SW-2026-0004` | Ayesha Khan | `DELIVERED` | JazzCash | Wallet payment captured |
| `SW-2026-0005` | Hamza Sheikh | `DELIVERED` | Stripe | Paid and delivered |
| `SW-2026-0006` | Zainab Ali | `SHIPPED` | Stripe | In transit; can be delivered or refunded by admin |
| `SW-2026-0007` | Ayesha Khan | `PROCESSING` | Stripe | Eligible for customer cancellation or admin shipping |
| `SW-2026-0008` | Bilal Ahmed | `PAID` | Stripe | Includes a seeded Rs 500 historical discount line |
| `SW-2026-0009` | Sana Malik | `PENDING_PAYMENT` | Stripe | Can be settled via `POST /api/orders/[id]/pay` or cancelled |
| `SW-2026-0010` | Hamza Sheikh | `CANCELLED` | COD | Cancelled before dispatch; stock restored |
| `SW-2026-0011` | Zainab Ali | `REFUNDED` | Stripe | Refunded after delivery issue; stock restored |
| `SW-2026-0012` | Ayesha Khan | `DELIVERED` | Stripe | Paid and delivered; reviewable items |

### Appendix F — Repository scripts

| Script | Purpose |
| --- | --- |
| `npm run dev` | Next.js development server on port 3000 |
| `npm run build` / `npm run start` | Production build and start |
| `npm run lint` / `npm run typecheck` | ESLint and TypeScript checks |
| `npm run db:local` | Start bundled PostgreSQL 19 cluster on `localhost:5433` (persistent `.pgdata/`) |
| `npm run db:generate` / `db:push` / `db:migrate` / `db:studio` | Prisma client, schema sync, migrations and data browser |
| `npm run db:seed` | Reset and seed the deterministic demo dataset |
| `npm run smoke` | 27-check HTTP smoke suite against a running server |
| `npm run screenshots` | Capture the 16 documentation PNGs at 1440 px |
| `npm run docs:build` | Build `docs/PROJECT_DOCUMENTATION.html` and `docs/ShopWave-Project-Documentation.pdf` |

---

*End of report — ShopWave · Devloria Full Stack Internship · Project 7 · Abdullah Zafar · December 2026*

