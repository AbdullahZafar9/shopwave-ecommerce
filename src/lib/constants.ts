export const APP_NAME = "ShopWave";
export const APP_DESCRIPTION =
  "Everyday essentials and considered upgrades, delivered across Pakistan.";
export const PAGE_SIZE = 12;
export const STORE_CURRENCY = "PKR";
export const SHIPPING_FEE = 250;
export const FREE_SHIPPING_THRESHOLD = 10_000;

export const ORDER_STATUSES = [
  "PENDING_PAYMENT",
  "PAID",
  "PROCESSING",
  "SHIPPED",
  "DELIVERED",
  "CANCELLED",
  "REFUNDED",
] as const;

export const PAYMENT_PROVIDERS = ["STRIPE", "JAZZCASH", "COD"] as const;
export const PAYMENT_STATUSES = ["PENDING", "PAID", "FAILED", "REFUNDED"] as const;
export const REVIEW_STATUSES = ["PENDING", "APPROVED", "REJECTED"] as const;
export const ROLES = ["ADMIN", "CUSTOMER"] as const;

export const SORT_OPTIONS = [
  { value: "newest", label: "Newest arrivals" },
  { value: "price-asc", label: "Price: low to high" },
  { value: "price-desc", label: "Price: high to low" },
  { value: "rating", label: "Top rated" },
  { value: "name", label: "Name A–Z" },
] as const;

export const PAKISTAN_CITIES = [
  "Karachi",
  "Lahore",
  "Islamabad",
  "Rawalpindi",
  "Faisalabad",
  "Multan",
  "Hyderabad",
  "Sukkur",
  "Peshawar",
  "Quetta",
  "Sialkot",
  "Gujranwala",
] as const;

export const TEST_CARDS = [
  { label: "Successful payment", number: "4242 4242 4242 4242", expiry: "12/29", cvc: "123" },
  { label: "Declined payment", number: "4000 0000 0000 0002", expiry: "12/29", cvc: "123" },
] as const;

export const PLACEHOLDER_IMAGE =
  "data:image/svg+xml;charset=utf-8," +
  encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="900" height="900"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#ede9fe"/><stop offset="100%" stop-color="#ddd6fe"/></linearGradient></defs><rect width="900" height="900" fill="url(#g)"/><g fill="#7c3aed" font-family="Segoe UI, Arial, sans-serif" text-anchor="middle"><text x="450" y="455" font-size="54" font-weight="700">ShopWave</text><text x="450" y="505" font-size="24">Product image</text></g></svg>`,
  );
