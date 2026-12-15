import { format, formatDistanceToNow } from "date-fns";

export function formatCurrency(value: number | string | null | undefined) {
  const amount = Number(value ?? 0);
  return new Intl.NumberFormat("en-PK", {
    style: "currency",
    currency: "PKR",
    maximumFractionDigits: 0,
  }).format(Number.isFinite(amount) ? amount : 0);
}

export function formatNumber(value: number | string | null | undefined) {
  const amount = Number(value ?? 0);
  return new Intl.NumberFormat("en-PK").format(Number.isFinite(amount) ? amount : 0);
}

export function formatDate(value: Date | string | null | undefined, pattern = "dd MMM yyyy") {
  if (!value) return "—";
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return format(date, pattern);
}

export function formatDateTime(value: Date | string | null | undefined) {
  return formatDate(value, "dd MMM yyyy, h:mm a");
}

export function timeAgo(value: Date | string | null | undefined) {
  if (!value) return "—";
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return formatDistanceToNow(date, { addSuffix: true });
}

export function titleCase(value: string) {
  return value
    .toLowerCase()
    .replaceAll("_", " ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

export function initials(name: string) {
  return name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("");
}

export const ROLE_META: Record<string, { label: string; className: string }> = {
  ADMIN: { label: "Admin", className: "border-violet-200 bg-violet-50 text-violet-700" },
  CUSTOMER: { label: "Customer", className: "border-sky-200 bg-sky-50 text-sky-700" },
};

export const ORDER_STATUS_META: Record<
  string,
  { label: string; className: string; dot: string }
> = {
  PENDING_PAYMENT: {
    label: "Pending payment",
    className: "border-amber-200 bg-amber-50 text-amber-700",
    dot: "bg-amber-500",
  },
  PAID: {
    label: "Paid",
    className: "border-sky-200 bg-sky-50 text-sky-700",
    dot: "bg-sky-500",
  },
  PROCESSING: {
    label: "Processing",
    className: "border-indigo-200 bg-indigo-50 text-indigo-700",
    dot: "bg-indigo-500",
  },
  SHIPPED: {
    label: "Shipped",
    className: "border-violet-200 bg-violet-50 text-violet-700",
    dot: "bg-violet-500",
  },
  DELIVERED: {
    label: "Delivered",
    className: "border-emerald-200 bg-emerald-50 text-emerald-700",
    dot: "bg-emerald-500",
  },
  CANCELLED: {
    label: "Cancelled",
    className: "border-slate-200 bg-slate-100 text-slate-600",
    dot: "bg-slate-400",
  },
  REFUNDED: {
    label: "Refunded",
    className: "border-rose-200 bg-rose-50 text-rose-700",
    dot: "bg-rose-500",
  },
};

export const PAYMENT_STATUS_META: Record<string, { label: string; className: string }> = {
  PENDING: { label: "Pending", className: "border-amber-200 bg-amber-50 text-amber-700" },
  PAID: { label: "Paid", className: "border-emerald-200 bg-emerald-50 text-emerald-700" },
  FAILED: { label: "Failed", className: "border-rose-200 bg-rose-50 text-rose-700" },
  REFUNDED: { label: "Refunded", className: "border-slate-200 bg-slate-100 text-slate-600" },
};

export const REVIEW_STATUS_META: Record<string, { label: string; className: string }> = {
  PENDING: { label: "Pending", className: "border-amber-200 bg-amber-50 text-amber-700" },
  APPROVED: { label: "Approved", className: "border-emerald-200 bg-emerald-50 text-emerald-700" },
  REJECTED: { label: "Rejected", className: "border-rose-200 bg-rose-50 text-rose-700" },
};

export const PAYMENT_PROVIDER_LABELS: Record<string, string> = {
  STRIPE: "Card (Stripe sandbox)",
  JAZZCASH: "JazzCash sandbox",
  COD: "Cash on delivery",
};

export const ORDER_STATUS_STEPS = [
  "PENDING_PAYMENT",
  "PAID",
  "PROCESSING",
  "SHIPPED",
  "DELIVERED",
] as const;
