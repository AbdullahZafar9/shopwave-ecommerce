# ShopWave — API Reference

> Project 7 · E-commerce with Online Payment
> All endpoints are Next.js 16 App Router Route Handlers under `/api/*`, running on the Node.js runtime and backed by Prisma + PostgreSQL.

---

## 1. Conventions

### 1.1 Base URL and content type

- Local base URL: `http://localhost:3000`
- Request and response bodies are JSON (`Content-Type: application/json`), except `GET` requests.
- Monetary values are whole Pakistani rupees (`PKR`, integers). Never send paise/floats.

### 1.2 Response envelope

Every successful response wraps its payload in a `data` key:

```json
{ "data": { "items": [ ... ] } }
```

Every error response uses:

```json
{
  "error": "Human-readable message.",
  "details": [ ... ]
}
```

`details` is omitted for most errors and carries the Zod issue list for `422` validation failures.

### 1.3 HTTP status codes

| Status | Meaning in ShopWave |
| --- | --- |
| `200` | Success |
| `201` | Resource created (order placed, review submitted, product created, wishlist item added) |
| `400` | Malformed request or bad reference (`P2003` foreign-key violation, mismatched product) |
| `401` | Not signed in, expired session, or bad credentials |
| `402` | Payment declined by the sandbox gateway (insufficient funds / card declined / invalid card data) |
| `403` | Signed in but not allowed (wrong role, or accessing another customer's order) |
| `404` | Resource not found |
| `409` | Business-rule conflict (out of stock, duplicate unique value, illegal status transition, already reviewed) |
| `422` | Zod validation failure; `details` lists the failing fields |
| `500` | Unexpected server error (logged server-side) |

### 1.4 Validation and error handling

- Routes parse bodies through `parseBody(request, schema)` using the Zod schemas in `src/lib/validators.ts`.
- `handleApiError()` converts `ZodError` to `422`, Prisma `P2002` (unique conflict) to `409`, `P2025` (not found) to `404`, `P2003` (foreign key) to `400`, and anything else to `500`.
- Failure to parse JSON also falls into the generic handler and returns `500`; clients always send valid JSON.

### 1.5 Pagination

`GET /api/products` returns a `meta` object:

```json
{ "total": 19, "page": 1, "limit": 12, "pages": 2 }
```

`page` is clamped to `>= 1`, `limit` to `1–48` (default `12`).

---

## 2. Authentication

### 2.1 Session cookie

- Cookie name: **`shopwave_session`**
- Contents: signed HS256 JWT (via `jose`) carrying `{ sub: user.id, name, email, role }`, valid for **7 days**.
- Flags: `httpOnly`, `sameSite: "lax"`, `path: "/"`, `secure` in production.
- Passwords are hashed with **bcryptjs** (cost 12). Session verification reloads the user from the database on protected server pages (`getCurrentUser()`) and on every API route (`requireApiRole()`), so a deactivated account or a changed role takes effect immediately even while an older token is still valid.

### 2.2 Roles

- `CUSTOMER` — default role for every registered account.
- `ADMIN` — seeded account; required for `/admin/*` pages and `/api/admin/*` handlers.
- `requireApiRole(roles?)` helper:
  - verifies the JWT cookie, then reloads the user row and rejects missing/inactive accounts with `401` (`{ "error": "Unauthorized" }`),
  - no roles → any active signed-in user,
  - roles → `403` `{ "error": "Forbidden" }` if the account's current role (from the database) is not in the list.

### 2.3 Auth endpoints

| Method | Path | Auth | Purpose |
| --- | --- | --- | --- |
| `POST` | `/api/auth/register` | Public | Create a customer account and start a session |
| `POST` | `/api/auth/login` | Public | Verify credentials, update `lastLoginAt`, set cookie |
| `POST` | `/api/auth/logout` | Public | Clear the session cookie |
| `GET` | `/api/auth/logout` | Public | Convenience sign-out for browsers/scripts; clears the cookie and redirects to `/` |
| `GET` | `/api/auth/me` | Signed in | Return the current session user |

#### `POST /api/auth/register`

Request:

```json
{
  "name": "Ayesha Khan",
  "email": "ayesha@example.com",
  "phone": "03001234567",
  "password": "Minimum8Chars"
}
```

Rules: name 2–80 chars, valid email (lower-cased), optional phone (7–20 chars), password 8–72 chars. New accounts always receive the `CUSTOMER` role.

`201` response:

```json
{ "data": { "id": "clx…", "name": "Ayesha Khan", "email": "ayesha@example.com", "role": "CUSTOMER" } }
```

Errors: `409` email already registered; `422` validation.

#### `POST /api/auth/login`

Request: `{ "email": "customer@shopwave.pk", "password": "Customer@123" }`

`200` response: `{ "data": { "id", "name", "email", "role" } }` and `Set-Cookie: shopwave_session=…`.

Errors: `401` invalid email or password, or deactivated account (same generic message); `422` validation.

#### `GET /api/auth/me`

`200` response:

```json
{ "data": { "id": "…", "name": "Ayesha Khan", "email": "customer@shopwave.pk", "role": "CUSTOMER" } }
```

Errors: `401` when the cookie is absent/invalid.

#### `POST /api/auth/logout`

`200` response: `{ "data": { "ok": true } }` with `Set-Cookie` expiring `shopwave_session`.

---

## 3. Catalogue (public)

### `GET /api/products`

Query parameters:

| Parameter | Type | Default | Notes |
| --- | --- | --- | --- |
| `q` | string | — | Case-insensitive match against product `name`, `description` and `sku` |
| `category` | string | — | Category **slug**; unknown slugs return an empty list |
| `sort` | enum | `newest` | `newest`, `price-asc`, `price-desc`, `rating`, `name` |
| `featured` | `1` | — | Restrict to featured products |
| `page` | integer | `1` | 1-based page |
| `limit` | integer | `12` | Clamped to `1–48` |

Only active products (`isActive: true`) are returned, each with its category summary and ordered gallery images.

`200` response:

```json
{
  "data": {
    "items": [
      {
        "id": "clx…",
        "name": "Aurora Wireless Headphones",
        "slug": "aurora-wireless-headphones",
        "sku": "SW-EL-001",
        "price": 18999,
        "compareAtPrice": 24999,
        "stock": 34,
        "isFeatured": true,
        "isActive": true,
        "ratingAvg": 4.8,
        "ratingCount": 3,
        "category": { "id": "…", "name": "Electronics", "slug": "electronics" },
        "images": [{ "url": "https://…", "alt": "…" }]
      }
    ],
    "meta": { "total": 19, "page": 1, "limit": 12, "pages": 2 }
  }
}
```

### `GET /api/categories`

Returns active categories ordered by `sortOrder` then `name`, each with a product count of active products.

`200` response:

```json
{
  "data": {
    "items": [
      { "id": "…", "name": "Electronics", "slug": "electronics", "description": "…", "imageUrl": "https://…", "_count": { "products": 5 } }
    ]
  }
}
```

---

## 4. Wishlist (signed in)

The wishlist is persisted server-side per user. Adding and removing are idempotent.

| Method | Path | Body | Success |
| --- | --- | --- | --- |
| `GET` | `/api/wishlist` | — | `200` `{ data: { items: [ { id, createdAt, product: { …category, images } } ] } }` |
| `POST` | `/api/wishlist` | `{ "productId": "…" }` | `201` (or `200` if already saved) `{ data: { id, productId } }` |
| `DELETE` | `/api/wishlist?productId=…` | — | `200` `{ data: { ok: true } }` |

Rules: `productId` must reference an existing active product (`404` otherwise). The header badge count comes from the server-rendered layout, and the wishlist page lists saved products with add-to-cart / remove actions.

Errors: `401` not signed in; `404` product not found; `422` missing `productId`.

---

## 5. Orders and checkout (signed in)

### 5.1 `POST /api/orders` — place an order

Request:

```json
{
  "items": [{ "productId": "clx…", "quantity": 2 }],
  "shipping": {
    "fullName": "Ayesha Khan",
    "phone": "03001234567",
    "line1": "House 12, Street 4",
    "line2": "Gulberg III",
    "city": "Lahore",
    "state": "Punjab",
    "postalCode": "54000",
    "country": "Pakistan"
  },
  "provider": "STRIPE",
  "notes": "Call before delivery",
  "card": { "number": "4242 4242 4242 4242", "expiry": "12/29", "cvc": "123", "name": "Ayesha Khan" },
  "jazzcashMobile": "03001234567",
  "saveAddress": true
}
```

- `items`: 1–50 lines; quantity 1–20; duplicate product IDs are tolerated and processed line by line.
- `provider`: `STRIPE` (card required), `JAZZCASH` (mobile required) or `COD` (no payment details).
- `card` is validated by the sandbox gateway (13–19 digits, Luhn, non-expired `MM/YY` or `MM/YYYY`, 3–4 digit CVC).
- `jazzcashMobile` must match `03XXXXXXXXX` after stripping spaces/dashes/parentheses.

Server-side processing:

1. Re-read every product with `isActive: true`; reject unavailable products or insufficient stock with `409`.
2. Recompute line totals from the database price, `subtotal`, `shippingFee` (free when `subtotal ≥ 10,000`, otherwise `250`) and `total`. Client-supplied totals are ignored.
3. Run `processSandboxPayment({ provider, amount: total, card, jazzcashMobile })`.
   - For `STRIPE`/`JAZZCASH`, a non-`PAID` result returns **`402`** with the gateway's `failureReason`. **No order, payment or stock change is created.**
   - `COD` returns `PENDING` and proceeds.
4. Inside one `prisma.$transaction` (20 s timeout via `transaction()`):
   - conditional stock decrement per line (`updateMany({ where: { id, isActive: true, stock: { gte: quantity } }, data: { stock: { decrement: quantity } } })`). If any line fails, the transaction returns a conflict and rolls back — **no overselling**;
   - generate the order number `SW-<year>-<sequence>` (collision-checked, with a timestamp fallback);
   - create the order, its line items (immutable name/SKU/image/unit-price snapshot), the payment record, the initial status history and — when `saveAddress` is true and the address is new — a saved address;
   - stock history rows: `PENDING_PAYMENT` always, plus `PAID` for online payments or `PROCESSING` for COD.

Order outcomes:

| Provider | Payment result | `orders.status` | `payments.status` | `orders.paidAt` | Response |
| --- | --- | --- | --- | --- | --- |
| `STRIPE` / `JAZZCASH` | `PAID` | `PAID` | `PAID` | now | `201` |
| `STRIPE` / `JAZZCASH` | `FAILED` | — (no order) | — | — | `402` |
| `COD` | `PENDING` | `PROCESSING` | `PENDING` | `null` | `201` |

`201` response:

```json
{ "data": { "id": "clx…", "orderNumber": "SW-2026-0013", "status": "PAID", "total": 15850 } }
```

Errors: `401` not signed in; `402` payment declined; `409` product unavailable or insufficient stock; `422` validation (including missing card for `STRIPE` or missing mobile for `JAZZCASH`); `400` malformed JSON.

### 5.2 `GET /api/orders` — my orders

Returns the signed-in user's orders, newest first, each with `items`, `payment` and `_count.items`.

`200` response: `{ "data": { "items": [ { "id", "orderNumber", "status", "total", "placedAt", "items": [ … ], "payment": { … }, "_count": { "items": 2 } } ] } }`

Errors: `401` not signed in.

### 5.3 `GET /api/orders/[id]` — single order

Returns the order with items, payment and chronological `statusHistory` (with the admin who made each change). Ownership is enforced: another customer's order returns `403`.

Errors: `401` not signed in; `403` not your order; `404` not found.

### 5.4 `POST /api/orders/[id]/pay` — settle a pending order

Used for `PENDING_PAYMENT` orders whose payment has not yet been captured (for example the seeded `SW-2026-0009`). The order's provider determines the payload:

```json
{ "card": { "number": "4242 4242 4242 4242", "expiry": "12/29", "cvc": "123" } }
```

or `{ "jazzcashMobile": "03001234567" }` for `JAZZCASH`.

- On success the order and payment become `PAID`, `paidAt` is set, and a `PAID` history entry is appended in one transaction.
- On failure the payment is marked `FAILED` with the gateway reason and the route returns `402`. The order remains `PENDING_PAYMENT`.
- `COD` orders or non-`PENDING_PAYMENT` orders return `409`.

`200` response: `{ "data": { "id": "clx…", "status": "PAID" } }`

Errors: `401`; `402` declined; `403` not your order; `404`; `409` no payment needed / not payable online.

### 5.5 `POST /api/orders/[id]/cancel` — cancel my order

Allowed to the order's owner or an admin, only while the order is `PENDING_PAYMENT`, `PAID` or `PROCESSING` (`409` otherwise).

- A paid order becomes **`REFUNDED`** and its payment becomes `REFUNDED` (sandbox refund).
- An unpaid order (including COD awaiting collection) becomes **`CANCELLED`** and its payment becomes `FAILED` with reason "Order cancelled before payment was captured."
- Reserved stock is returned for every line, in the same transaction as the status change and history append.

`200` response: `{ "data": { "id": "clx…", "status": "REFUNDED" } }` (or `CANCELLED`).

Errors: `401`; `403` not your order; `404`; `409` no longer cancellable.

---

## 6. Reviews (signed in)

### `POST /api/reviews`

A review is a **verified purchase**: it must reference a delivered order line belonging to the caller.

Request:

```json
{
  "productId": "clx…",
  "orderItemId": "clx…",
  "rating": 5,
  "title": "Everyday upgrade",
  "comment": "Brews a clean cup and looks great on the counter."
}
```

Rules:

- The `orderItem` must exist (`404`), belong to the caller (`403`), its order must be `DELIVERED` (`409`: "Reviews open once your order is delivered."), and its `productId` must match (`400`).
- One review per product per customer (`409` if already reviewed).
- Rating is an integer `1–5`; title 3–120 chars; comment 10–2000 chars.

New reviews start as **`PENDING`** and do not affect the product rating until an admin approves them. The response is `201`:

```json
{ "data": { "id": "clx…", "status": "PENDING" } }
```

Public product pages only list `APPROVED` reviews, and `products.ratingAvg` / `ratingCount` are recomputed from approved reviews by `recalculateProductRating()`.

Errors: `400` product mismatch; `401`; `403` not the buyer; `404` purchase not found; `409` order not delivered or already reviewed; `422` validation.

---

## 7. Admin API (`/api/admin/*` — `ADMIN` only)

Every handler begins with `requireApiRole(["ADMIN"])`, returning `401` when unauthenticated and `403` for non-admin sessions.

### 7.1 Products

| Method | Path | Body | Success |
| --- | --- | --- | --- |
| `POST` | `/api/admin/products` | Product payload | `201` `{ data: { product } }` |
| `PATCH` | `/api/admin/products/[id]` | Partial product payload | `200` `{ data: { product } }` |
| `DELETE` | `/api/admin/products/[id]` | — | `200` `{ data: { id, archived: true } }` |

Product payload:

```json
{
  "name": "Halo Desk Lamp",
  "sku": "SW-HM-004",
  "categoryId": "clx…",
  "price": 5400,
  "compareAtPrice": 6400,
  "stock": 24,
  "description": "Warm dimmable desk light with a weighted brass base.",
  "images": ["https://images.unsplash.com/photo-…"],
  "isFeatured": false,
  "isActive": true
}
```

Rules:

- `price` is a positive integer ≤ 10,000,000; `stock` 0–1,000,000; `description` 10–2000 chars; `images` 1–6 valid URLs.
- `slug` is generated automatically from the name with collision-safe suffixes (`src/lib/slug.ts`); SKU is unique (`409` on duplicate).
- `PATCH` accepts any subset of the create schema. When the primary image changes, the product's images are replaced and the first one becomes `isPrimary`.
- `DELETE` is a **soft archive**: it sets `isActive = false` and removes the product from the storefront while keeping order history intact. Archiving an already-archived product is idempotent. Restoring is done with `PATCH { "isActive": true }`.

Errors: `401`; `403`; `404` product/category missing (`P2003` → `400`); `409` duplicate slug/SKU; `422` validation.

### 7.2 Orders

#### `PATCH /api/admin/orders/[id]`

Request: `{ "status": "SHIPPED", "note": "Handed to TCS — tracking 88213" }` (`note` optional, ≤ 300 chars).

Rules:

- The target status must be the current status or an allowed edge in `ORDER_TRANSITIONS` (`src/lib/order-status.ts`); otherwise `409` with the list of allowed statuses. The same-status case lets an admin append a note to the timeline without changing state.
- Lifecycle timestamps are stamped once: `paidAt` on `PAID`, `shippedAt` on `SHIPPED`, `deliveredAt` on `DELIVERED`, `cancelledAt` on `CANCELLED`/`REFUNDED`.
- Payment side effects:
  - `→ PAID`: payment `PAID`, `paidAt` stamped, failure cleared.
  - `→ DELIVERED` on a COD order with `PENDING` payment: payment `PAID` (cash collected), `paidAt` stamped.
  - `→ REFUNDED`: payment `REFUNDED`.
  - `→ CANCELLED` with payment `PAID`: payment `REFUNDED`; with payment `PENDING`: payment `FAILED` ("Order cancelled before dispatch.").
- Moving to `CANCELLED` or `REFUNDED` restores stock for every line item.
- A history row is appended with `changedById` = the acting admin and `note` = the supplied note or a generated default.
- All of the above runs inside one transaction.

`200` response: `{ "data": { "id": "clx…", "status": "SHIPPED" } }`

Errors: `401`; `403`; `404`; `409` illegal transition; `422` unknown status or invalid payload.

### 7.3 Customers

#### `PATCH /api/admin/customers/[id]`

Request: `{ "name": "Bilal Ahmed", "phone": "03211234567", "isActive": false }` — all fields optional; `name` 2–80 chars, `phone` 7–20 chars.

Suspending a customer (`isActive: false`) blocks future logins and invalidates their active sessions on the next protected server-page or API request. Accounts are never hard-deleted so order, payment and review history stays intact.

`200` response:

```json
{ "data": { "id": "clx…", "name": "Bilal Ahmed", "email": "bilal@example.com", "phone": "03211234567", "role": "CUSTOMER", "isActive": false } }
```

Errors: `401`; `403`; `404`; `422`.

### 7.4 Reviews

#### `PATCH /api/admin/reviews/[id]`

Request: `{ "status": "APPROVED", "note": "Verified purchase." }` — `status` must be `APPROVED` or `REJECTED`.

Updates the review's moderation status, then calls `recalculateProductRating(productId)` to recompute `ratingAvg` (rounded to two decimals) and `ratingCount` from **APPROVED** reviews only.

`200` response: `{ "data": { "review": { …, "user": { "name", "email" }, "product": { "name", "slug" } }, "rating": { "ratingAvg": 4.67, "ratingCount": 3 } } }`

Errors: `401`; `403`; `404`; `422`.

---

## 8. Error examples

**Validation failure — `422`**

```json
{
  "error": "Validation failed. Please check the highlighted fields.",
  "details": [
    { "path": ["shipping", "phone"], "message": "Enter a valid phone number.", "code": "invalid_format" }
  ]
}
```

**Declined test card — `402`**

```json
{ "error": "Your card was declined by the issuer. Try the 4242 test card.", "details": null }
```

**Out-of-stock race — `409`**

```json
{ "error": "Only 2 units of Halo Desk Lamp left in stock.", "details": null }
```

**Illegal status jump — `409`**

```json
{ "error": "Cannot move an order from delivered to processing. Allowed: REFUNDED.", "details": null }
```

**Unauthorized — `401`**

```json
{ "error": "Unauthorized" }
```

**Forbidden — `403`**

```json
{ "error": "Forbidden" }
```

> `requireApiRole()` returns the minimal `Unauthorized` / `Forbidden` messages above. Routes that check ownership or session presence in their own handler return more descriptive messages (for example `"You do not have access to this order."` with `403`, or `"You need to sign in to continue."` with `401`) and include `"details": null` via `jsonError()`.

---

## 9. Security notes

| Concern | Control |
| --- | --- |
| Password storage | bcrypt hashing (cost 12); passwords never returned by any endpoint or query. |
| Session integrity | HS256 JWT signed with `JWT_SECRET` (≥ 32 characters) in an `httpOnly`, `SameSite=Lax` cookie; `secure` flag in production. |
| Account suspension | `isActive` is re-checked on login, on `getCurrentUser()` for protected pages, and on every API call via `requireApiRole()`, which reloads the account row. |
| Role escalation | Public registration hard-codes `role: "CUSTOMER"`; `/api/admin/*` handlers require the `ADMIN` role re-read from the database by `requireApiRole(["ADMIN"])`. |
| IDOR on orders | Customer order endpoints compare `order.userId` with the session user; mismatch returns `403`. |
| Price/stock tampering | The server reloads products and recomputes totals, shipping and line sums. Client totals are display-only. |
| Overselling | Conditional stock decrement (`stock >= quantity`) and status changes run inside transactions and roll back on failure. |
| Payment data | The sandbox gateway is deterministic and local; only `cardLast4` and a generated `transactionId` are stored. Real card numbers, CVCs and mobile numbers are never persisted. |
| Review manipulation | Reviews require a delivered order line owned by the caller, one per product per user, and start as `PENDING` until approved. |
| Route protection | `src/proxy.ts` guards `/checkout`, `/orders`, `/wishlist`, `/admin` and redirects signed-in users away from `/login`/`/register`; server pages and API handlers re-verify. |
| Input validation | Every mutating endpoint validates with Zod; Prisma parameterises all queries. |
| XSS | React escapes rendered content; user-supplied review titles/comments and addresses are rendered as text, never as HTML. |
| Secret handling | Secrets live in `.env` (gitignored); `.env.example` documents required variables with placeholders. |

### Cookie theft / CSRF posture

`SameSite=Lax` blocks the cookie on cross-site `POST` requests, which protects all state-changing endpoints against classic CSRF. For a production deployment the recommended hardening is to add an explicit `Origin` check or double-submit token for mutating `/api/*` requests.
