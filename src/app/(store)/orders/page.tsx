import Image from "next/image";
import Link from "next/link";
import { redirect } from "next/navigation";
import { PackageOpen, ShoppingBag } from "lucide-react";

import { EmptyState } from "@/components/shared/empty-state";
import { StatusBadge } from "@/components/shared/status-badge";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { PLACEHOLDER_IMAGE } from "@/lib/constants";
import { formatCurrency, formatDate } from "@/lib/format";

export const metadata = {
  title: "My orders",
};

export default async function OrdersPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");

  const orders = await prisma.order.findMany({
    where: { userId: user.id },
    orderBy: { placedAt: "desc" },
    include: {
      items: {
        take: 4,
        select: { id: true, productName: true, imageUrl: true },
      },
      payment: { select: { provider: true, status: true } },
      _count: { select: { items: true } },
    },
  });

  const delivered = orders.filter((order) => order.status === "DELIVERED").length;
  const inProgress = orders.filter((order) =>
    ["PAID", "PROCESSING", "SHIPPED", "PENDING_PAYMENT"].includes(order.status),
  ).length;
  const totalSpent = orders
    .filter((order) => ["PAID", "PROCESSING", "SHIPPED", "DELIVERED"].includes(order.status))
    .reduce((sum, order) => sum + order.total, 0);

  return (
    <div className="mx-auto w-full max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-950 sm:text-3xl">
            My orders
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Track deliveries and revisit the things you have bought.
          </p>
        </div>
        <Link
          href="/products"
          className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:border-violet-300 hover:text-violet-700"
        >
          <ShoppingBag className="h-3.5 w-3.5" /> Continue shopping
        </Link>
      </div>

      {orders.length ? (
        <>
          <div className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
            {[
              { label: "Total orders", value: String(orders.length) },
              { label: "In progress", value: String(inProgress) },
              { label: "Delivered", value: String(delivered) },
              { label: "Total spent", value: formatCurrency(totalSpent) },
            ].map((stat) => (
              <div key={stat.label} className="rounded-xl border border-slate-200 bg-white p-4">
                <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">
                  {stat.label}
                </p>
                <p className="mt-1.5 text-xl font-semibold tracking-tight text-slate-950">
                  {stat.value}
                </p>
              </div>
            ))}
          </div>

          <div className="mt-6 space-y-3">
            {orders.map((order) => (
              <div
                key={order.id}
                className="rounded-2xl border border-slate-200 bg-white p-4 transition-shadow hover:shadow-sm sm:p-5"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <Link
                        href={`/orders/${order.id}`}
                        className="text-sm font-semibold text-slate-950 hover:text-violet-700"
                      >
                        {order.orderNumber}
                      </Link>
                      <StatusBadge kind="order" value={order.status} />
                    </div>
                    <p className="mt-1 text-[11px] text-slate-500">
                      Placed {formatDate(order.placedAt, "dd MMM yyyy, h:mm a")} ·{" "}
                      {order._count.items} {order._count.items === 1 ? "item" : "items"}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-sm font-semibold text-slate-950">
                      {formatCurrency(order.total)}
                    </p>
                    <p className="mt-0.5 text-[10px] uppercase tracking-wide text-slate-400">
                      {order.payment?.provider ?? "—"}
                    </p>
                  </div>
                </div>

                <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-1.5">
                    {order.items.map((item) => (
                      <span
                        key={item.id}
                        className="relative h-12 w-12 overflow-hidden rounded-lg border border-slate-100 bg-slate-100"
                      >
                        <Image
                          src={item.imageUrl ?? PLACEHOLDER_IMAGE}
                          alt={item.productName}
                          fill
                          sizes="48px"
                          className="object-cover"
                        />
                      </span>
                    ))}
                    {order._count.items > order.items.length ? (
                      <span className="grid h-12 w-12 place-items-center rounded-lg border border-slate-100 bg-slate-50 text-[10px] font-medium text-slate-500">
                        +{order._count.items - order.items.length}
                      </span>
                    ) : null}
                  </div>
                  <Link
                    href={`/orders/${order.id}`}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-[11px] font-semibold text-slate-700 hover:border-violet-300 hover:text-violet-700"
                  >
                    {order.status === "DELIVERED" ? "View details" : "Track order"}
                  </Link>
                </div>
              </div>
            ))}
          </div>
        </>
      ) : (
        <div className="mt-6">
          <EmptyState
            icon={PackageOpen}
            title="No orders yet"
            description="When you place your first order it will appear here with live tracking and payment details."
            action={
              <Link
                href="/products"
                className="rounded-lg bg-slate-950 px-4 py-2 text-xs font-semibold text-white hover:bg-violet-700"
              >
                Start shopping
              </Link>
            }
          />
        </div>
      )}
    </div>
  );
}
