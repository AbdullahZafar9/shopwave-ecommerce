# ShopWave — Entity Relationship Diagram (3NF)

> Project 7 · E-commerce with Online Payment
> Database: PostgreSQL (Supabase, dedicated `ecommerce` schema) · ORM: Prisma 6.19

---

## 1. Entity relationship diagram

```mermaid
erDiagram
    users {
        string id PK
        string name
        string email UK
        string passwordHash
        Role role
        string phone
        string avatarUrl
        boolean isActive
        datetime lastLoginAt
        datetime createdAt
        datetime updatedAt
    }

    addresses {
        string id PK
        string userId FK
        string label
        string fullName
        string phone
        string line1
        string line2
        string city
        string state
        string postalCode
        string country
        boolean isDefault
        datetime createdAt
        datetime updatedAt
    }

    categories {
        string id PK
        string name UK
        string slug UK
        string description
        string imageUrl
        int sortOrder
        boolean isActive
        datetime createdAt
        datetime updatedAt
    }

    products {
        string id PK
        string name
        string slug UK
        string sku UK
        string description
        string categoryId FK
        int price
        int compareAtPrice
        int stock
        boolean isFeatured
        boolean isActive
        float ratingAvg
        int ratingCount
        datetime createdAt
        datetime updatedAt
    }

    product_images {
        string id PK
        string productId FK
        string url
        string alt
        int sortOrder
        boolean isPrimary
        datetime createdAt
    }

    orders {
        string id PK
        string orderNumber UK
        string userId FK
        OrderStatus status
        int subtotal
        int shippingFee
        int discount
        int total
        string currency
        string shipFullName
        string shipPhone
        string shipLine1
        string shipLine2
        string shipCity
        string shipState
        string shipPostalCode
        string shipCountry
        string notes
        datetime placedAt
        datetime paidAt
        datetime shippedAt
        datetime deliveredAt
        datetime cancelledAt
        datetime createdAt
        datetime updatedAt
    }

    order_items {
        string id PK
        string orderId FK
        string productId FK
        string productName
        string productSku
        string imageUrl
        int unitPrice
        int quantity
        int lineTotal
        datetime createdAt
    }

    payments {
        string id PK
        string orderId FK,UK
        PaymentProvider provider
        PaymentStatus status
        int amount
        string currency
        string transactionId
        string cardLast4
        string failureReason
        datetime paidAt
        datetime createdAt
        datetime updatedAt
    }

    reviews {
        string id PK
        string productId FK
        string userId FK
        string orderItemId FK,UK
        int rating
        string title
        string comment
        ReviewStatus status
        datetime createdAt
        datetime updatedAt
    }

    wishlist_items {
        string id PK
        string userId FK
        string productId FK
        datetime createdAt
    }

    order_status_history {
        string id PK
        string orderId FK
        string status
        string changedById FK
        string note
        datetime createdAt
    }

    users ||--o{ addresses : "owns"
    users ||--o{ orders : "places"
    users ||--o{ reviews : "writes"
    users ||--o{ wishlist_items : "saves"
    users ||--o{ order_status_history : "changes"
    categories ||--o{ products : "classifies"
    products ||--o{ product_images : "has"
    products ||--o{ order_items : "referenced by"
    products ||--o{ reviews : "receives"
    products ||--o{ wishlist_items : "bookmarked in"
    orders ||--|{ order_items : "contains"
    orders ||--o| payments : "paid by"
    orders ||--o{ order_status_history : "audit trail"
    order_items ||--o| reviews : "verified purchase"
```

A rendered summary is stored in [`assets/erd-summary.svg`](assets/erd-summary.svg) (source: [`assets/erd-summary.mmd`](assets/erd-summary.mmd)) and the full column-level diagram in [`assets/erd.svg`](assets/erd.svg) (source: [`assets/erd.mmd`](assets/erd.mmd)).

---

## 2. Entity catalogue

| Model (table) | Purpose | Key fields |
| --- | --- | --- |
| `User` (`users`) | Account, role and session identity | `id` PK, `email` UK, `passwordHash`, `role` (`ADMIN`/`CUSTOMER`), `isActive`, `lastLoginAt` |
| `Address` (`addresses`) | Saved shipping address book entry | `id` PK, `userId` FK, `label`, `fullName`, `phone`, address lines, `city`, `state`, `isDefault` |
| `Category` (`categories`) | Storefront department | `id` PK, `name` UK, `slug` UK, `description`, `imageUrl`, `sortOrder`, `isActive` |
| `Product` (`products`) | Catalogue item | `id` PK, `slug` UK, `sku` UK, `categoryId` FK, `price`, `compareAtPrice`, `stock`, `isFeatured`, `isActive`, `ratingAvg`, `ratingCount` |
| `ProductImage` (`product_images`) | Gallery image for a product | `id` PK, `productId` FK, `url`, `alt`, `sortOrder`, `isPrimary` |
| `Order` (`orders`) | Customer purchase and fulfilment record | `id` PK, `orderNumber` UK, `userId` FK, `status`, `subtotal`, `shippingFee`, `discount`, `total`, shipping snapshot, lifecycle timestamps |
| `OrderItem` (`order_items`) | Purchased line with immutable price snapshot | `id` PK, `orderId` FK, `productId` FK, `productName`, `productSku`, `imageUrl`, `unitPrice`, `quantity`, `lineTotal` |
| `Payment` (`payments`) | Payment attempt and gateway receipt | `id` PK, `orderId` FK/UK, `provider`, `status`, `amount`, `currency`, `transactionId`, `cardLast4`, `failureReason`, `paidAt` |
| `Review` (`reviews`) | Verified product review subject to moderation | `id` PK, `productId` FK, `userId` FK, `orderItemId` FK/UK, `rating` (1–5), `title`, `comment`, `status` |
| `WishlistItem` (`wishlist_items`) | Saved product for a customer | `id` PK, `userId` FK, `productId` FK, `createdAt`; unique `(userId, productId)` |
| `OrderStatusHistory` (`order_status_history`) | Append-only fulfilment audit trail | `id` PK, `orderId` FK, `status`, `changedById` FK (nullable), `note`, `createdAt` |

All primary keys are application-generated CUID strings (`@default(cuid())`). Monetary amounts are stored as whole Pakistani rupees (`Int`) so totals never suffer floating-point rounding drift.

---

## 3. Relationship summary

| Relationship | Cardinality | Rule |
| --- | --- | --- |
| `users` → `addresses` | 1 : N | A customer may save several delivery addresses; addresses cascade-delete with the account. |
| `users` → `orders` | 1 : N | Every order belongs to exactly one customer; the admin dashboard attributes revenue per buyer. |
| `users` → `reviews` | 1 : N | Reviews are authored by the buyer; a composite unique `(productId, userId)` allows one review per product per customer. |
| `users` → `wishlist_items` | 1 : N | A customer can bookmark many products; unique `(userId, productId)` makes adding idempotent. |
| `users` → `order_status_history` (`changedById`) | 1 : N (0..N) | Records which admin (or the customer, on self-cancellation) changed an order. System-generated entries leave it empty. |
| `categories` → `products` | 1 : N | Each product belongs to one category; categories with products cannot be hard-deleted without reassignment. |
| `products` → `product_images` | 1 : N | Gallery images order by `sortOrder`; the first image (also flagged `isPrimary`) is the card thumbnail. Images cascade-delete with the product. |
| `products` → `order_items` | 1 : N | A product can appear on many orders. Order items keep their own copy of name, SKU, image and unit price so history survives catalogue edits. |
| `products` → `reviews` | 1 : N | Reviews belong to a product and cascade-delete with it; only `APPROVED` reviews affect `ratingAvg`/`ratingCount`. |
| `products` → `wishlist_items` | 1 : N | Bookmarks point at a product and cascade-delete when it is removed. |
| `orders` → `order_items` | 1 : N (1..N) | Every order has at least one line; line items cascade-delete with the order. |
| `orders` → `payments` | 1 : 0..1 | Each order has at most one payment record (`orderId` unique), created in the same transaction as the order. |
| `orders` → `order_status_history` | 1 : N | Every status change appends a row; history cascades with the order and powers the tracking timeline. |
| `order_items` → `reviews` | 1 : 0..1 | `orderItemId` is unique: a review must reference the exact purchased line, which proves a verified purchase. |

---

## 4. Normalisation rationale (3NF)

### First normal form (1NF)

- Every column stores a **single atomic value** — addresses use separate street, city, state, postal-code and country columns rather than a delimited string; a product has one row per image in `product_images`.
- Each table has a primary key (`id`, CUID).
- Multi-valued or repeatable concepts are modelled as child tables rather than repeated columns: gallery images (`product_images`), order lines (`order_items`), status changes (`order_status_history`), bookmarks (`wishlist_items`) and saved addresses (`addresses`).

### Second normal form (2NF)

- All tables use a **single-column surrogate primary key**, so no partial dependency can exist.
- Unique business keys are enforced independently with unique constraints: `users.email`, `categories.name`, `categories.slug`, `products.slug`, `products.sku`, `orders.orderNumber`, `payments.orderId`, `reviews.orderItemId`, `reviews(productId, userId)` and `wishlist_items(userId, productId)`.
- Child tables (`order_items`, `product_images`, `order_status_history`, `addresses`, `reviews`, `wishlist_items`) carry a foreign key to their parent rather than duplicating parent attributes.

### Third normal form (3NF)

- **No transitive dependencies.** Attributes describe the key, the whole key and nothing but the key:
  - Account credentials, role and activation state live only in `users`.
  - Category metadata (`name`, `slug`, `sortOrder`, `isActive`) lives only in `categories`; products reference it via `categoryId`.
  - Product pricing, stock and catalogue visibility live only in `products`.
  - Payment provider, status, gateway transaction id and failure reason live only in `payments`; orders expose the fulfilment status and totals.
  - Review content, moderation status and ownership live only in `reviews`.
- Lookup-like values are PostgreSQL enums (`Role`, `OrderStatus`, `PaymentProvider`, `PaymentStatus`, `ReviewStatus`), eliminating free-text duplication and invalid states.
- Totals (`order_items.lineTotal`, `orders.total`) are never accepted from the client; they are derived on the server from unit price and quantity.

### Documented, intentional denormalisations

| Field | Why it is stored | Consistency control |
| --- | --- | --- |
| `orders.shipFullName/Phone/Line1/…` | An order must preserve the delivery address **as it was at purchase time**, even if the customer later edits or deletes the address book entry. | Copied from validated checkout data inside the order transaction; never edited afterwards through the storefront. |
| `order_items.productName/productSku/imageUrl/unitPrice` | Historical receipt: renaming a product or changing its price must not rewrite past orders. | Written once inside the order transaction from the server-side product row. |
| `orders.subtotal/shippingFee/discount/total` | Financial snapshot of the sale. The admin dashboard aggregates revenue from these stored totals. | Computed server-side at checkout (`subtotal ≥ Rs 10,000` → free shipping, otherwise Rs 250; `discount` is written as `0` because no coupon engine exists yet). One seeded historical order (`SW-2026-0008`) stores a Rs 500 discount to exercise the column. Client totals are display-only. |
| `payments.amount/cardLast4/transactionId/failureReason` | Audit receipt of the gateway response without exposing full card data. | Written from the server-side payment result; only the last four digits are retained. |
| `products.ratingAvg/ratingCount` | Fast sorting by rating and card rendering without aggregating reviews on every catalogue query. | Recomputed from `APPROVED` reviews after every moderation action (`recalculateProductRating`) and during seeding. |
| `orders.status` + `order_status_history` | The current state is needed on every list and dashboard query; the history table is the append-only audit trail. | Every transition updates the order status and inserts a history row in the same transaction. |
| `products.isActive` (archive flag) | Archived products disappear from the storefront while order history keeps a valid foreign key. | `DELETE /api/admin/products/[id]` sets `isActive = false` instead of removing the row. |

These are **controlled redundancies with a single writer path**, not unmanaged duplication. Every multi-table write (checkout, cancellation, status change, moderation) runs inside `prisma.$transaction` through the `transaction()` helper (20-second timeout).

---

## 5. Indexing strategy

| Index | Purpose |
| --- | --- |
| `users.role` | Customer counts and admin/customer filtering. |
| `addresses.userId` | Load a customer's saved shipping addresses for checkout prefilling. |
| `categories.isActive` | Storefront navigation and category listings. |
| `products.categoryId` | Category filter joins and category product counts. |
| `products.isActive`, `products.isFeatured` | Catalogue visibility filter and "Featured this week" home section. |
| `product_images(productId, sortOrder)` | Ordered gallery retrieval. |
| `orders.userId` | "My orders" list and tracking ownership queries. |
| `orders.status` | Admin fulfilment queue, KPI totals and status filters. |
| `orders.placedAt` | Newest-first order lists and six-month revenue charts. |
| `order_items.orderId`, `order_items.productId` | Order detail expansion and best-seller aggregation. |
| `payments.status` | Payment reconciliation views. |
| `reviews(productId, status)` | Approved reviews on the product page and product rating recalculation. |
| `reviews.status` | Admin moderation queue count and tabs. |
| `wishlist_items.userId` | Header wishlist badge and wishlist page. |
| `order_status_history(orderId, createdAt)` | Chronological tracking timeline per order. |

---

## 6. Referential actions

| Relation | On delete | Reason |
| --- | --- | --- |
| `addresses → users` | `CASCADE` | Saved addresses have no meaning without their account. |
| `product_images → products` | `CASCADE` | Gallery rows belong to a single product. |
| `reviews → products` | `CASCADE` | A deleted product cannot keep reviews. |
| `reviews → users` | `CASCADE` | A deleted customer cannot keep authored reviews. |
| `wishlist_items → users` / `→ products` | `CASCADE` | Bookmarks are meaningful only while both sides exist. |
| `orders → users` | `RESTRICT` (default) | Accounts are deactivated (`isActive = false`), never hard-deleted, so financial history is preserved. |
| `order_items → orders` | `CASCADE` | Lines exist only as part of their order. |
| `order_items → products` | `RESTRICT` (default) | Products referenced by past orders are archived (`isActive = false`), not deleted. |
| `payments → orders` | `CASCADE` | A payment receipt belongs to one order. |
| `reviews → order_items` | `RESTRICT` (default) | The verified-purchase reference stays intact. |
| `order_status_history → orders` | `CASCADE` | Audit rows belong to the order. |
| `order_status_history → users` | `SET NULL` behaviour via nullable `changedById`; deletion is blocked by default | System events and deleted actors do not break the timeline. |

---

## 7. Enum catalogue

| Enum | Values |
| --- | --- |
| `Role` | `ADMIN`, `CUSTOMER` |
| `OrderStatus` | `PENDING_PAYMENT`, `PAID`, `PROCESSING`, `SHIPPED`, `DELIVERED`, `CANCELLED`, `REFUNDED` |
| `PaymentProvider` | `STRIPE`, `JAZZCASH`, `COD` |
| `PaymentStatus` | `PENDING`, `PAID`, `FAILED`, `REFUNDED` |
| `ReviewStatus` | `PENDING`, `APPROVED`, `REJECTED` |

---

## 8. Order and payment lifecycle

### 8.1 Order state machine

```
                         online checkout
                ┌──────────────────────────────► PENDING_PAYMENT ──┐
                │                                   │  │  │         │
                │                     card/wallet   │  │  │ cancel  │
                │                     captured      │  │  ▼         │
                │                                   ▼  │ ┌──────────┴──┐
   COD checkout │                              ┌────────┴─┤  CANCELLED  │
   (payment     ├─────────────────────────────►│   PAID   └─────────────┘
    pending)    │                              └────┬─────┘
                │                                   │ pick & pack / refund
                │                                   ▼
                │                            ┌──────────────┐
                └───────────────────────────►│  PROCESSING  │
                                             └───┬──────┬───┘
                                    hand to      │      │ cancel / refund
                                    courier      ▼      ▼
                                             ┌──────────┐   ┌───────────┐
                                             │ SHIPPED  │──►│ REFUNDED  │
                                             └────┬─────┘   └───────────┘
                                     delivered    │              ▲
                                                  ▼              │ refund
                                             ┌──────────┐        │
                                             │DELIVERED │────────┘
                                             └──────────┘
```

A rendered version is stored in [`assets/order-state.svg`](assets/order-state.svg) (source: [`assets/order-state.mmd`](assets/order-state.mmd)).

**Transition table enforced by `canTransition()` in `src/lib/order-status.ts`:**

| From | Allowed next statuses |
| --- | --- |
| `PENDING_PAYMENT` | `PAID`, `PROCESSING`, `CANCELLED` |
| `PAID` | `PROCESSING`, `CANCELLED`, `REFUNDED` |
| `PROCESSING` | `SHIPPED`, `CANCELLED`, `REFUNDED` |
| `SHIPPED` | `DELIVERED`, `REFUNDED` |
| `DELIVERED` | `REFUNDED` |
| `CANCELLED` | — (terminal) |
| `REFUNDED` | — (terminal) |

**Rules enforced by the API:**

1. **Order creation** (`POST /api/orders`): the server reloads every product, rejects missing or inactive products (`409`) and insufficient stock (`409`), recomputes line totals and shipping (`free ≥ Rs 10,000`, else `Rs 250`), then runs the sandbox gateway. A failed card/wallet payment returns `402` without creating an order. Successful online payment creates the order as `PAID` (payment `PAID`) with `PENDING_PAYMENT → PAID` history; cash on delivery creates it as `PROCESSING` (payment `PENDING`) with `PENDING_PAYMENT → PROCESSING` history. Stock is decremented with a conditional `updateMany(... stock >= quantity)` inside one transaction so concurrent checkouts cannot oversell.
2. **Pending online orders** can be paid later via `POST /api/orders/[id]/pay`, which re-runs the sandbox gateway for the order's provider, marks the order and payment `PAID`, and appends a `PAID` history row.
3. **Customer cancellation** (`POST /api/orders/[id]/cancel`) is allowed only while the order is `PENDING_PAYMENT`, `PAID` or `PROCESSING`. A paid order becomes `REFUNDED` (payment `REFUNDED`); an unpaid order becomes `CANCELLED` (payment `FAILED`). Reserved stock is returned for every line and the change is recorded in history.
4. **Admin transitions** (`PATCH /api/admin/orders/[id]`) accept only edges from the table above; anything else returns `409` with the allowed statuses listed. Timestamps (`paidAt`, `shippedAt`, `deliveredAt`, `cancelledAt`) are stamped once. Moving to `CANCELLED` or `REFUNDED` restores stock. Payment side effects are: `PAID → payment PAID`; `DELIVERED` on a COD order with a pending payment → payment `PAID` (cash collected); `REFUNDED → payment REFUNDED`; `CANCELLED` with a paid payment → payment `REFUNDED`; `CANCELLED` with a pending payment → payment `FAILED`.
5. **Terminal protection:** `CANCELLED` and `REFUNDED` have no outgoing transitions, and `DELIVERED` can only be refunded. The UI only offers statuses returned by `nextStatuses()`, and the API re-validates every request.

### 8.2 Payment status mapping

| Scenario | `orders.status` | `payments.status` | `payments.paidAt` |
| --- | --- | --- | --- |
| Card (Stripe sandbox test card `4242…`) or valid JazzCash wallet succeeds | `PAID` | `PAID` | Set |
| Card `4000…0002`, invalid card, past expiry or bad CVC | No order created (`402`) | — | — |
| Cash on delivery | `PROCESSING` | `PENDING` until `DELIVERED` | Set on delivery |
| Customer cancels unpaid order | `CANCELLED` | `FAILED` (reason recorded) | — |
| Customer cancels a paid order | `REFUNDED` | `REFUNDED` | Unchanged |
| Admin refunds a paid order | `REFUNDED` | `REFUNDED` | Unchanged |
