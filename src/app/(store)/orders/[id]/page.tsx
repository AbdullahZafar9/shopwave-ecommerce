import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import {
  ArrowLeft,
  Check,
  ChevronRight,
  CreditCard,
  MapPin,
  Package,
  Receipt,
  Truck,
} from "lucide-react";

import { OrderActions } from "@/components/store/order-actions";
import { StatusBadge } from "@/components/shared/status-badge";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { PLACEHOLDER_IMAGE } from "@/lib/constants";
import {
  ORDER_STATUS_STEPS,
  PAYMENT_PROVIDER_LABELS,
  formatCurrency,
  formatDate,
  formatDateTime,
} from "@/lib/format";

export const metadata: Metadata = {
  title: "Order details",
};

const STEP_LABELS: Record<string, string> = {
  PENDING_PAYMENT: "Order placed",
  PAID: "Payment confirmed",
  PROCESSING: "Packing",
  SHIPPED: "Shipped",
  DELIVERED: "Delivered",
};

export default async function OrderDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ placed?: string }>;
}) {
  const { id } = await params;
  const { placed } = await searchParams;

  const user = await getCurrentUser();
  if (!user) redirect("/login");

  const order = await prisma.order.findUnique({
    where: { id },
    include: {
      items: {
        include: {
          product: {
            select: {
              slug: true,
              images: {
                take: 1,
                orderBy: { sortOrder: "asc" },
                select: { url: true },
              },
            },
          },
          review: { select: { status: true } },
        },
      },
      payment: true,
      statusHistory: {
        orderBy: { createdAt: "asc" },
        include: { changedBy: { select: { name: true } } },
      },
      user: { select: { name: true, email: true } },
    },
  });

  if (!order) notFound();
  if (order.userId !== user.id && user.role !== "ADMIN") notFound();

  const terminal = order.status === "CANCELLED" || order.status === "REFUNDED";
  const reached = new Set(order.statusHistory.map((entry) => entry.status));
  const currentIndex = ORDER_STATUS_STEPS.indexOf(
    order.status as (typeof ORDER_STATUS_STEPS)[number],
  );

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
      <Link
        href="/orders"
        className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-violet-700"
      >
        <ArrowLeft className="h-3.5 w-3.5" /> Back to orders
      </Link>

      {placed === "1" ? (
        <div className="mt-4 flex items-start gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 p-4">
          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-emerald-600 text-white">
            <Check className="h-5 w-5" />
          </span>
          <div>
            <p className="text-sm font-semibold text-emerald-900">Order placed successfully</p>
            <p className="mt-0.5 text-xs text-emerald-700">
              We emailed a confirmation to {order.user.email}. You can track every step below.
            </p>
          </div>
        </div>
      ) : null}

      <div className="mt-5 flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-semibold tracking-tight text-slate-950">
              {order.orderNumber}
            </h1>
            <StatusBadge kind="order" value={order.status} />
          </div>
          <p className="mt-1 text-sm text-slate-500">
            Placed {formatDateTime(order.placedAt)} · {order.items.length}{" "}
            {order.items.length === 1 ? "item" : "items"} · {formatCurrency(order.total)}
          </p>
        </div>
        <OrderActions
          orderId={order.id}
          orderNumber={order.orderNumber}
          status={order.status}
          provider={order.payment?.provider ?? "COD"}
          total={order.total}
        />
      </div>

      {terminal ? (
        <div className="mt-6 rounded-2xl border border-rose-200 bg-rose-50 p-4">
          <p className="text-sm font-semibold text-rose-900">
            This order was {order.status === "REFUNDED" ? "refunded" : "cancelled"}.
          </p>
          <p className="mt-1 text-xs text-rose-700">
            {order.status === "REFUNDED"
              ? "The sandbox payment has been returned to the original payment method."
              : "Reserved stock has been released back to the catalogue."}
          </p>
        </div>
      ) : (
        <section className="mt-6 rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900">Order tracking</h2>
            {order.status === "DELIVERED" ? (
              <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-700">
                <Check className="h-3.5 w-3.5" /> Delivered
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 text-[11px] font-medium text-violet-700">
                <Truck className="h-3.5 w-3.5" /> In progress
              </span>
            )}
          </div>

          <ol className="mt-5 grid gap-4 sm:grid-cols-5">
            {ORDER_STATUS_STEPS.map((step, index) => {
              const done = reached.has(step) || (currentIndex >= 0 && index < currentIndex);
              const current = order.status === step;
              const timestamp = order.statusHistory.find((entry) => entry.status === step)?.createdAt;

              return (
                <li key={step} className="relative">
                  <div className="flex items-center gap-2">
                    <span
                      className={
                        done
                          ? "grid h-7 w-7 shrink-0 place-items-center rounded-full bg-violet-600 text-white"
                          : current
                            ? "grid h-7 w-7 shrink-0 place-items-center rounded-full border-2 border-violet-500 bg-white text-violet-600"
                            : "grid h-7 w-7 shrink-0 place-items-center rounded-full border border-slate-200 bg-slate-50 text-slate-400"
                      }
                    >
                      {done ? <Check className="h-3.5 w-3.5" /> : <span className="h-1.5 w-1.5 rounded-full bg-current" />}
                    </span>
                    <span
                      className={
                        done || current
                          ? "text-xs font-semibold text-slate-900"
                          : "text-xs font-medium text-slate-400"
                      }
                    >
                      {STEP_LABELS[step]}
                    </span>
                  </div>
                  <p className="mt-1.5 pl-9 text-[10px] text-slate-400">
                    {timestamp ? formatDate(timestamp, "dd MMM, h:mm a") : "Pending"}
                  </p>
                </li>
              );
            })}
          </ol>
        </section>
      )}

      <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_360px]">
        <div className="space-y-6">
          <section className="rounded-2xl border border-slate-200 bg-white">
            <div className="flex items-center gap-2 border-b border-slate-100 px-5 py-4">
              <Package className="h-4 w-4 text-slate-400" />
              <h2 className="text-sm font-semibold text-slate-900">Items</h2>
            </div>
            <ul className="divide-y divide-slate-100">
              {order.items.map((item) => (
                <li key={item.id} className="flex gap-4 p-4 sm:p-5">
                  <Link
                    href={`/products/${item.product.slug}`}
                    className="relative h-16 w-16 shrink-0 overflow-hidden rounded-lg border border-slate-100 bg-slate-100"
                  >
                    <Image
                      src={item.imageUrl ?? item.product.images[0]?.url ?? PLACEHOLDER_IMAGE}
                      alt={item.productName}
                      fill
                      sizes="64px"
                      className="object-cover"
                    />
                  </Link>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <Link
                          href={`/products/${item.product.slug}`}
                          className="text-sm font-medium text-slate-900 hover:text-violet-700"
                        >
                          {item.productName}
                        </Link>
                        <p className="mt-0.5 text-[11px] text-slate-500">
                          SKU {item.productSku} · Qty {item.quantity} ×{" "}
                          {formatCurrency(item.unitPrice)}
                        </p>
                      </div>
                      <span className="text-sm font-semibold text-slate-950">
                        {formatCurrency(item.lineTotal)}
                      </span>
                    </div>
                    {order.status === "DELIVERED" ? (
                      <div className="mt-2 flex flex-wrap items-center gap-2">
                        {item.review ? (
                          <span className="text-[10px] font-medium text-slate-500">
                            Reviewed · {item.review.status.toLowerCase()}
                          </span>
                        ) : (
                          <Link
                            href={`/products/${item.product.slug}#reviews`}
                            className="inline-flex items-center gap-1 text-[10px] font-semibold text-violet-700 hover:underline"
                          >
                            Write a review <ChevronRight className="h-3 w-3" />
                          </Link>
                        )}
                      </div>
                    ) : null}
                  </div>
                </li>
              ))}
            </ul>
          </section>

          {order.statusHistory.length ? (
            <section className="rounded-2xl border border-slate-200 bg-white p-5">
              <h2 className="text-sm font-semibold text-slate-900">Activity</h2>
              <ol className="mt-4 space-y-4">
                {order.statusHistory.map((entry) => (
                  <li key={entry.id} className="flex gap-3">
                    <span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-violet-500" />
                    <div>
                      <p className="text-xs font-medium text-slate-800">
                        {STEP_LABELS[entry.status] ?? entry.status}
                      </p>
                      {entry.note ? (
                        <p className="mt-0.5 text-[11px] text-slate-500">{entry.note}</p>
                      ) : null}
                      <p className="mt-0.5 text-[10px] text-slate-400">
                        {formatDateTime(entry.createdAt)}
                        {entry.changedBy ? ` · ${entry.changedBy.name}` : ""}
                      </p>
                    </div>
                  </li>
                ))}
              </ol>
            </section>
          ) : null}
        </div>

        <aside className="space-y-4">
          <section className="rounded-2xl border border-slate-200 bg-white p-5">
            <div className="flex items-center gap-2">
              <Receipt className="h-4 w-4 text-slate-400" />
              <h2 className="text-sm font-semibold text-slate-900">Summary</h2>
            </div>
            <dl className="mt-3 space-y-2 text-xs">
              <div className="flex justify-between">
                <dt className="text-slate-500">Subtotal</dt>
                <dd className="font-medium text-slate-800">{formatCurrency(order.subtotal)}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-slate-500">Delivery</dt>
                <dd className="font-medium text-slate-800">
                  {order.shippingFee === 0 ? "Free" : formatCurrency(order.shippingFee)}
                </dd>
              </div>
              {order.discount > 0 ? (
                <div className="flex justify-between">
                  <dt className="text-slate-500">Discount</dt>
                  <dd className="font-medium text-emerald-600">
                    −{formatCurrency(order.discount)}
                  </dd>
                </div>
              ) : null}
              <div className="flex justify-between border-t border-slate-100 pt-2 text-sm">
                <dt className="font-semibold text-slate-900">Total</dt>
                <dd className="font-semibold text-slate-950">{formatCurrency(order.total)}</dd>
              </div>
            </dl>
          </section>

          <section className="rounded-2xl border border-slate-200 bg-white p-5">
            <div className="flex items-center gap-2">
              <MapPin className="h-4 w-4 text-slate-400" />
              <h2 className="text-sm font-semibold text-slate-900">Delivery address</h2>
            </div>
            <address className="mt-3 space-y-0.5 text-xs not-italic leading-relaxed text-slate-600">
              <p className="font-semibold text-slate-900">{order.shipFullName}</p>
              <p>{order.shipLine1}</p>
              {order.shipLine2 ? <p>{order.shipLine2}</p> : null}
              <p>
                {order.shipCity}, {order.shipState}
                {order.shipPostalCode ? ` ${order.shipPostalCode}` : ""}
              </p>
              <p>{order.shipCountry}</p>
              <p className="pt-1 text-slate-500">{order.shipPhone}</p>
            </address>
            {order.notes ? (
              <p className="mt-3 rounded-lg bg-slate-50 px-3 py-2 text-[11px] text-slate-500">
                “{order.notes}”
              </p>
            ) : null}
          </section>

          <section className="rounded-2xl border border-slate-200 bg-white p-5">
            <div className="flex items-center gap-2">
              <CreditCard className="h-4 w-4 text-slate-400" />
              <h2 className="text-sm font-semibold text-slate-900">Payment</h2>
            </div>
            <div className="mt-3 space-y-2 text-xs">
              <div className="flex justify-between">
                <span className="text-slate-500">Method</span>
                <span className="font-medium text-slate-800">
                  {order.payment
                    ? PAYMENT_PROVIDER_LABELS[order.payment.provider]
                    : "Not started"}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-500">Status</span>
                {order.payment ? (
                  <StatusBadge kind="payment" value={order.payment.status} />
                ) : (
                  <span className="text-slate-500">—</span>
                )}
              </div>
              {order.payment?.cardLast4 ? (
                <div className="flex justify-between">
                  <span className="text-slate-500">Card</span>
                  <span className="font-medium text-slate-800">
                    •••• {order.payment.cardLast4}
                  </span>
                </div>
              ) : null}
              {order.payment?.transactionId ? (
                <div className="flex justify-between gap-3">
                  <span className="shrink-0 text-slate-500">Transaction</span>
                  <span className="truncate font-mono text-[10px] text-slate-700">
                    {order.payment.transactionId}
                  </span>
                </div>
              ) : null}
              {order.payment?.paidAt ? (
                <div className="flex justify-between">
                  <span className="text-slate-500">Paid</span>
                  <span className="font-medium text-slate-800">
                    {formatDate(order.payment.paidAt)}
                  </span>
                </div>
              ) : null}
            </div>
          </section>
        </aside>
      </div>
    </div>
  );
}
