import Link from "next/link";
import { redirect } from "next/navigation";
import { format, startOfMonth, subMonths } from "date-fns";
import {
  AlertTriangle,
  ArrowRight,
  ArrowUpRight,
  Package,
  ShoppingCart,
  Star,
  TrendingUp,
  Users,
  Wallet,
} from "lucide-react";

import {
  CategoryShareChart,
  OrdersStatusChart,
  RevenueTrendChart,
  TopProductsChart,
} from "@/components/dashboard/dashboard-charts";
import { PageHeader, StatCard } from "@/components/shared/page-header";
import { StatusBadge } from "@/components/shared/status-badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { formatCurrency, formatDate, formatNumber, timeAgo } from "@/lib/format";

const PAID_STATUSES = ["PAID", "PROCESSING", "SHIPPED", "DELIVERED"] as const;

const STATUS_COLORS: Record<string, string> = {
  PENDING_PAYMENT: "#f59e0b",
  PAID: "#0ea5e9",
  PROCESSING: "#6366f1",
  SHIPPED: "#8b5cf6",
  DELIVERED: "#10b981",
  CANCELLED: "#94a3b8",
  REFUNDED: "#f43f5e",
};

const CATEGORY_COLORS = ["#7c3aed", "#0ea5e9", "#10b981", "#f59e0b", "#f43f5e"];

export default async function AdminDashboardPage() {
  const user = await getCurrentUser();
  if (!user || user.role !== "ADMIN") redirect("/login?next=/admin");

  const now = new Date();
  const rangeStart = startOfMonth(subMonths(now, 5));

  const [orders, customerCount, productCount, pendingReviews, lowStock] = await Promise.all([
    prisma.order.findMany({
      orderBy: { placedAt: "desc" },
      include: {
        items: {
          include: {
            product: { select: { category: { select: { name: true } } } },
          },
        },
        user: { select: { name: true, email: true } },
      },
    }),
    prisma.user.count({ where: { role: "CUSTOMER" } }),
    prisma.product.count({ where: { isActive: true } }),
    prisma.review.count({ where: { status: "PENDING" } }),
    prisma.product.findMany({
      where: { isActive: true, stock: { lte: 5 } },
      orderBy: { stock: "asc" },
      take: 5,
      include: { category: { select: { name: true } } },
    }),
  ]);

  const paidOrders = orders.filter((order) =>
    (PAID_STATUSES as readonly string[]).includes(order.status),
  );
  const revenue = paidOrders.reduce((sum, order) => sum + order.total, 0);
  const unitsSold = paidOrders.reduce(
    (sum, order) => sum + order.items.reduce((itemSum, item) => itemSum + item.quantity, 0),
    0,
  );
  const averageOrderValue = paidOrders.length ? Math.round(revenue / paidOrders.length) : 0;
  const awaitingFulfilment = orders.filter((order) =>
    ["PAID", "PROCESSING", "PENDING_PAYMENT"].includes(order.status),
  ).length;

  const months = Array.from({ length: 6 }, (_, index) => {
    const date = subMonths(now, 5 - index);
    return { key: format(date, "yyyy-MM"), label: format(date, "MMM") };
  });

  const revenueTrend = months.map((month) => {
    const inMonth = paidOrders.filter(
      (order) =>
        format(order.placedAt, "yyyy-MM") === month.key && order.placedAt >= rangeStart,
    );
    return {
      month: month.label,
      revenue: inMonth.reduce((sum, order) => sum + order.total, 0),
      orders: inMonth.length,
    };
  });

  const statusCounts = orders.reduce<Record<string, number>>((accumulator, order) => {
    accumulator[order.status] = (accumulator[order.status] ?? 0) + 1;
    return accumulator;
  }, {});

  const orderStatusSlices = Object.entries(STATUS_COLORS)
    .map(([status, color]) => ({
      name: status
        .toLowerCase()
        .replaceAll("_", " ")
        .replace(/\b\w/g, (letter) => letter.toUpperCase()),
      value: statusCounts[status] ?? 0,
      color,
    }))
    .filter((slice) => slice.value > 0);

  const productTotals = new Map<string, { units: number; revenue: number }>();
  const categoryTotals = new Map<string, number>();

  for (const order of paidOrders) {
    for (const item of order.items) {
      const product = productTotals.get(item.productName) ?? { units: 0, revenue: 0 };
      product.units += item.quantity;
      product.revenue += item.lineTotal;
      productTotals.set(item.productName, product);

      const category = item.product.category.name;
      categoryTotals.set(category, (categoryTotals.get(category) ?? 0) + item.lineTotal);
    }
  }

  const topProducts = [...productTotals.entries()]
    .map(([name, totals]) => ({ name, ...totals }))
    .sort((a, b) => b.units - a.units)
    .slice(0, 5);

  const categorySlices = [...categoryTotals.entries()]
    .sort((a, b) => b[1] - a[1])
    .map(([name, value], index) => ({
      name,
      value,
      color: CATEGORY_COLORS[index % CATEGORY_COLORS.length],
    }));

  const recentOrders = orders.slice(0, 6);
  const hour = now.getHours();
  const greeting = hour < 12 ? "morning" : hour < 17 ? "afternoon" : "evening";

  return (
    <div className="space-y-6">
      <PageHeader
        title={`Good ${greeting}, ${user.name.split(" ")[0]}`}
        description={`${format(now, "EEEE, d MMMM yyyy")} · Here is how ShopWave is performing.`}
        actions={
          <>
            <Button variant="outline" asChild>
              <Link href="/" target="_blank">
                View store <ArrowUpRight className="h-4 w-4" />
              </Link>
            </Button>
            <Button asChild className="bg-violet-600 hover:bg-violet-700">
              <Link href="/admin/products">
                <Package className="h-4 w-4" /> Manage catalogue
              </Link>
            </Button>
          </>
        }
      />

      {pendingReviews > 0 || lowStock.length > 0 ? (
        <div className="grid gap-3 sm:grid-cols-2">
          {pendingReviews > 0 ? (
            <div className="flex items-start gap-3 rounded-xl border border-amber-200 bg-gradient-to-r from-amber-50 to-white p-4">
              <span className="rounded-lg bg-amber-100 p-2 text-amber-600">
                <Star className="h-4 w-4" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold text-amber-900">
                  {pendingReviews} review{pendingReviews === 1 ? "" : "s"} awaiting moderation
                </p>
                <p className="text-xs text-amber-700/80">
                  Approve genuine feedback so it can appear on product pages.
                </p>
              </div>
              <Link
                href="/admin/reviews"
                className="shrink-0 text-[11px] font-semibold text-amber-800 hover:underline"
              >
                Review
              </Link>
            </div>
          ) : null}

          {lowStock.length > 0 ? (
            <div className="flex items-start gap-3 rounded-xl border border-rose-200 bg-gradient-to-r from-rose-50 to-white p-4">
              <span className="rounded-lg bg-rose-100 p-2 text-rose-600">
                <AlertTriangle className="h-4 w-4" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold text-rose-900">
                  {lowStock.length} product{lowStock.length === 1 ? " is" : "s are"} low on stock
                </p>
                <p className="text-xs text-rose-700/80">
                  Restock soon to avoid losing orders to “sold out”.
                </p>
              </div>
              <Link
                href="/admin/products"
                className="shrink-0 text-[11px] font-semibold text-rose-800 hover:underline"
              >
                Restock
              </Link>
            </div>
          ) : null}
        </div>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Revenue"
          value={formatCurrency(revenue)}
          hint={`${formatNumber(unitsSold)} units sold across paid orders`}
          icon={Wallet}
          tone="violet"
        />
        <StatCard
          label="Orders"
          value={formatNumber(orders.length)}
          hint={`${awaitingFulfilment} awaiting fulfilment`}
          icon={ShoppingCart}
          tone="sky"
        />
        <StatCard
          label="Customers"
          value={formatNumber(customerCount)}
          hint={`${productCount} active products`}
          icon={Users}
          tone="emerald"
        />
        <StatCard
          label="Average order value"
          value={formatCurrency(averageOrderValue)}
          hint={`${paidOrders.length} paid orders`}
          icon={TrendingUp}
          tone="default"
        />
      </div>

      <div className="grid gap-4 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardHeader className="flex-row items-start justify-between">
            <div>
              <CardTitle>Revenue trend</CardTitle>
              <CardDescription>Paid revenue across the last six months.</CardDescription>
            </div>
            <span className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wide text-slate-500">
              6 months
            </span>
          </CardHeader>
          <CardContent>
            <RevenueTrendChart data={revenueTrend} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Orders by status</CardTitle>
            <CardDescription>Where every order currently sits.</CardDescription>
          </CardHeader>
          <CardContent>
            <OrdersStatusChart data={orderStatusSlices} />
          </CardContent>
        </Card>

        <Card className="xl:col-span-2">
          <CardHeader className="flex-row items-start justify-between">
            <div>
              <CardTitle>Best sellers</CardTitle>
              <CardDescription>Units sold across paid orders.</CardDescription>
            </div>
            <Button size="sm" variant="ghost" asChild>
              <Link href="/admin/products">
                Catalogue <ArrowRight className="h-3 w-3" />
              </Link>
            </Button>
          </CardHeader>
          <CardContent>
            {topProducts.length ? (
              <TopProductsChart data={topProducts} />
            ) : (
              <p className="py-16 text-center text-xs text-slate-500">
                No paid orders yet — sales will appear here.
              </p>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Revenue by category</CardTitle>
            <CardDescription>Share of paid revenue.</CardDescription>
          </CardHeader>
          <CardContent>
            {categorySlices.length ? (
              <CategoryShareChart data={categorySlices} />
            ) : (
              <p className="py-16 text-center text-xs text-slate-500">No revenue yet.</p>
            )}
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardHeader className="flex-row items-start justify-between">
            <div>
              <CardTitle>Recent orders</CardTitle>
              <CardDescription>The latest purchases across the store.</CardDescription>
            </div>
            <Button size="sm" variant="outline" asChild>
              <Link href="/admin/orders">All orders</Link>
            </Button>
          </CardHeader>
          <CardContent className="px-0 pb-0">
            {recentOrders.length ? (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Order</TableHead>
                    <TableHead>Customer</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Total</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {recentOrders.map((order) => (
                    <TableRow key={order.id}>
                      <TableCell>
                        <Link
                          href={`/admin/orders?order=${order.id}`}
                          className="text-xs font-semibold text-slate-900 hover:text-violet-700"
                        >
                          {order.orderNumber}
                        </Link>
                        <p className="text-[10px] text-slate-400">{timeAgo(order.placedAt)}</p>
                      </TableCell>
                      <TableCell>
                        <p className="text-xs font-medium text-slate-800">{order.user.name}</p>
                        <p className="truncate text-[10px] text-slate-400">{order.user.email}</p>
                      </TableCell>
                      <TableCell>
                        <StatusBadge kind="order" value={order.status} />
                      </TableCell>
                      <TableCell className="text-right text-xs font-semibold text-slate-900">
                        {formatCurrency(order.total)}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            ) : (
              <p className="px-5 py-10 text-center text-xs text-slate-500">No orders yet.</p>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex-row items-start justify-between">
            <div>
              <CardTitle>Low stock</CardTitle>
              <CardDescription>Five units or fewer.</CardDescription>
            </div>
            <Button size="sm" variant="ghost" asChild>
              <Link href="/admin/products">
                Manage <ArrowRight className="h-3 w-3" />
              </Link>
            </Button>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {lowStock.length ? (
              lowStock.map((product) => (
                <div
                  key={product.id}
                  className="flex items-center justify-between gap-3 rounded-lg border border-slate-100 px-3 py-2.5"
                >
                  <div className="min-w-0">
                    <p className="truncate text-xs font-semibold text-slate-800">{product.name}</p>
                    <p className="text-[10px] text-slate-400">
                      {product.category.name} · {product.sku}
                    </p>
                  </div>
                  <span
                    className={
                      product.stock === 0
                        ? "shrink-0 rounded-full bg-rose-50 px-2 py-0.5 text-[10px] font-bold text-rose-600"
                        : "shrink-0 rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-bold text-amber-700"
                    }
                  >
                    {product.stock === 0 ? "Sold out" : `${product.stock} left`}
                  </span>
                </div>
              ))
            ) : (
              <p className="rounded-lg bg-slate-50 px-3 py-8 text-center text-xs text-slate-500">
                Every product is comfortably stocked.
              </p>
            )}

            <div className="border-t border-slate-100 pt-3">
              <p className="text-[10px] uppercase tracking-wide text-slate-400">Last order</p>
              <p className="mt-1 text-[11px] text-slate-600">
                {recentOrders[0]
                  ? `${recentOrders[0].orderNumber} · ${formatDate(recentOrders[0].placedAt, "dd MMM, h:mm a")}`
                  : "No orders yet"}
              </p>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
