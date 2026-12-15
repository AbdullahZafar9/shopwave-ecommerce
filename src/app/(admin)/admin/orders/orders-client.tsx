"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Banknote,
  CheckCircle2,
  CreditCard,
  Loader2,
  MapPin,
  Package,
  Search,
  Smartphone,
  Truck,
} from "lucide-react";
import { toast } from "sonner";

import { StatusBadge } from "@/components/shared/status-badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { ORDER_STATUSES } from "@/lib/constants";
import { formatCurrency, formatDateTime, titleCase } from "@/lib/format";
import { nextStatuses } from "@/lib/order-status";
import { cn } from "@/lib/utils";

export type AdminOrder = {
  id: string;
  orderNumber: string;
  status: string;
  placedAt: string;
  subtotal: number;
  shippingFee: number;
  total: number;
  notes: string | null;
  customer: { name: string; email: string; phone: string | null };
  ship: {
    fullName: string;
    phone: string;
    line1: string;
    line2: string | null;
    city: string;
    state: string;
    postalCode: string | null;
    country: string;
  };
  payment: {
    provider: string;
    status: string;
    transactionId: string | null;
    cardLast4: string | null;
    failureReason: string | null;
  } | null;
  items: Array<{
    id: string;
    productName: string;
    productSku: string;
    imageUrl: string | null;
    quantity: number;
    unitPrice: number;
    lineTotal: number;
  }>;
  history: Array<{
    id: string;
    status: string;
    note: string | null;
    createdAt: string;
    changedBy: string | null;
  }>;
};

const PROVIDER_ICON: Record<string, typeof CreditCard> = {
  STRIPE: CreditCard,
  JAZZCASH: Smartphone,
  COD: Banknote,
};

export function OrdersClient({
  orders,
  initialOrderId,
}: {
  orders: AdminOrder[];
  initialOrderId: string | null;
}) {
  const router = useRouter();
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [selectedId, setSelectedId] = useState<string | null>(initialOrderId);
  const [statusOpen, setStatusOpen] = useState(false);
  const [nextStatus, setNextStatus] = useState("");
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const selected = orders.find((order) => order.id === selectedId) ?? null;

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    return orders.filter((order) => {
      if (statusFilter !== "ALL" && order.status !== statusFilter) return false;
      if (!term) return true;
      const haystack =
        `${order.orderNumber} ${order.customer.name} ${order.customer.email} ${order.ship.city}`.toLowerCase();
      return haystack.includes(term);
    });
  }, [orders, search, statusFilter]);

  const counts = useMemo(() => {
    return ORDER_STATUSES.reduce<Record<string, number>>((accumulator, status) => {
      accumulator[status] = orders.filter((order) => order.status === status).length;
      return accumulator;
    }, {});
  }, [orders]);

  const openOrder = orders.find((order) => order.id === selectedId) ?? null;
  const transitions = openOrder ? nextStatuses(openOrder.status) : [];

  function openStatusDialog(order: AdminOrder) {
    setSelectedId(order.id);
    setNextStatus(nextStatuses(order.status)[0] ?? "");
    setNote("");
    setError(null);
    setStatusOpen(true);
  }

  async function updateStatus() {
    if (!openOrder || !nextStatus) return;
    setSaving(true);
    setError(null);

    try {
      const response = await fetch(`/api/admin/orders/${openOrder.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: nextStatus, note: note || undefined }),
      });

      const payload = (await response.json().catch(() => ({}))) as { error?: string };

      if (!response.ok) {
        setError(payload.error ?? "Could not update the order.");
        return;
      }

      toast.success(`${openOrder.orderNumber} moved to ${titleCase(nextStatus)}.`);
      setStatusOpen(false);
      router.refresh();
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  const revenue = orders
    .filter((order) => ["PAID", "PROCESSING", "SHIPPED", "DELIVERED"].includes(order.status))
    .reduce((sum, order) => sum + order.total, 0);

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-950">Orders</h1>
          <p className="mt-1 text-sm text-slate-500">
            {orders.length} orders · {formatCurrency(revenue)} captured ·{" "}
            {counts.PENDING_PAYMENT ?? 0} awaiting payment
          </p>
        </div>
        <div className="flex items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-[11px] font-semibold text-emerald-700">
            <CheckCircle2 className="h-3.5 w-3.5" /> Live fulfilment queue
          </span>
        </div>
      </div>

      <div className="flex flex-col gap-2 rounded-xl border border-slate-200 bg-white p-3 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search order number, customer or city…"
            className="h-9 w-full rounded-lg border border-slate-200 pl-9 pr-3 text-sm outline-none focus:border-violet-300 focus:ring-2 focus:ring-violet-100"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(event) => setStatusFilter(event.target.value)}
          className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-600 outline-none focus:border-violet-300"
        >
          <option value="ALL">All statuses ({orders.length})</option>
          {ORDER_STATUSES.map((status) => (
            <option key={status} value={status}>
              {titleCase(status)} ({counts[status] ?? 0})
            </option>
          ))}
        </select>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Order</TableHead>
              <TableHead>Customer</TableHead>
              <TableHead>Items</TableHead>
              <TableHead>Payment</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="text-right">Total</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filtered.map((order) => {
              const ProviderIcon = PROVIDER_ICON[order.payment?.provider ?? "COD"] ?? Package;
              return (
                <TableRow key={order.id}>
                  <TableCell>
                    <button
                      type="button"
                      onClick={() => setSelectedId(order.id)}
                      className="text-left"
                    >
                      <span className="block text-xs font-semibold text-slate-900 hover:text-violet-700">
                        {order.orderNumber}
                      </span>
                      <span className="block text-[10px] text-slate-400">
                        {formatDateTime(order.placedAt)}
                      </span>
                    </button>
                  </TableCell>
                  <TableCell>
                    <p className="text-xs font-medium text-slate-800">{order.customer.name}</p>
                    <p className="max-w-44 truncate text-[10px] text-slate-400">
                      {order.customer.email}
                    </p>
                  </TableCell>
                  <TableCell>
                    <span className="text-xs text-slate-600">
                      {order.items.reduce((sum, item) => sum + item.quantity, 0)} units
                    </span>
                    <p className="text-[10px] text-slate-400">{order.items.length} line items</p>
                  </TableCell>
                  <TableCell>
                    <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-slate-700">
                      <ProviderIcon className="h-3.5 w-3.5 text-slate-400" />
                      {order.payment ? titleCase(order.payment.provider) : "—"}
                    </span>
                    {order.payment ? (
                      <StatusBadge kind="payment" value={order.payment.status} className="ml-1" />
                    ) : null}
                  </TableCell>
                  <TableCell>
                    <StatusBadge kind="order" value={order.status} />
                  </TableCell>
                  <TableCell className="text-right text-xs font-semibold text-slate-900">
                    {formatCurrency(order.total)}
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center justify-end gap-1">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => setSelectedId(order.id)}
                        className="h-7 px-2 text-[10px]"
                      >
                        View
                      </Button>
                      {nextStatuses(order.status).length ? (
                        <Button
                          size="sm"
                          onClick={() => openStatusDialog(order)}
                          className="h-7 bg-violet-600 px-2 text-[10px] hover:bg-violet-700"
                        >
                          Update
                        </Button>
                      ) : null}
                    </div>
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>

        {!filtered.length ? (
          <p className="px-5 py-10 text-center text-xs text-slate-500">
            No orders match those filters.
          </p>
        ) : null}
      </div>

      {/* Detail dialog */}
      <Dialog open={Boolean(selected)} onOpenChange={(open) => !open && setSelectedId(null)}>
        <DialogContent className="max-w-3xl">
          {selected ? (
            <>
              <DialogHeader>
                <DialogTitle className="flex flex-wrap items-center gap-2">
                  {selected.orderNumber}
                  <StatusBadge kind="order" value={selected.status} />
                </DialogTitle>
                <DialogDescription>
                  Placed {formatDateTime(selected.placedAt)} by {selected.customer.name} ·{" "}
                  {selected.customer.email}
                </DialogDescription>
              </DialogHeader>

              <div className="grid gap-4 sm:grid-cols-2">
                <section className="rounded-xl border border-slate-200 p-3.5">
                  <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                    <MapPin className="h-3.5 w-3.5" /> Delivery
                  </p>
                  <address className="mt-2 space-y-0.5 text-[11px] not-italic leading-relaxed text-slate-600">
                    <p className="font-semibold text-slate-900">{selected.ship.fullName}</p>
                    <p>{selected.ship.line1}</p>
                    {selected.ship.line2 ? <p>{selected.ship.line2}</p> : null}
                    <p>
                      {selected.ship.city}, {selected.ship.state}
                      {selected.ship.postalCode ? ` ${selected.ship.postalCode}` : ""}
                    </p>
                    <p>{selected.ship.country}</p>
                    <p className="text-slate-500">{selected.ship.phone}</p>
                  </address>
                  {selected.notes ? (
                    <p className="mt-2 rounded-lg bg-slate-50 px-2.5 py-1.5 text-[10px] text-slate-500">
                      “{selected.notes}”
                    </p>
                  ) : null}
                </section>

                <section className="rounded-xl border border-slate-200 p-3.5">
                  <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                    <CreditCard className="h-3.5 w-3.5" /> Payment
                  </p>
                  {selected.payment ? (
                    <div className="mt-2 space-y-1.5 text-[11px]">
                      <div className="flex justify-between">
                        <span className="text-slate-500">Method</span>
                        <span className="font-medium text-slate-800">
                          {titleCase(selected.payment.provider)}
                        </span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-slate-500">Status</span>
                        <StatusBadge kind="payment" value={selected.payment.status} />
                      </div>
                      {selected.payment.cardLast4 ? (
                        <div className="flex justify-between">
                          <span className="text-slate-500">Card</span>
                          <span className="font-medium text-slate-800">
                            •••• {selected.payment.cardLast4}
                          </span>
                        </div>
                      ) : null}
                      {selected.payment.transactionId ? (
                        <div className="flex justify-between gap-2">
                          <span className="shrink-0 text-slate-500">Txn</span>
                          <span className="truncate font-mono text-[10px] text-slate-700">
                            {selected.payment.transactionId}
                          </span>
                        </div>
                      ) : null}
                      {selected.payment.failureReason ? (
                        <p className="rounded-lg bg-rose-50 px-2 py-1 text-[10px] text-rose-700">
                          {selected.payment.failureReason}
                        </p>
                      ) : null}
                    </div>
                  ) : (
                    <p className="mt-2 text-[11px] text-slate-500">No payment recorded.</p>
                  )}
                </section>
              </div>

              <section className="rounded-xl border border-slate-200">
                <div className="border-b border-slate-100 px-3.5 py-2.5">
                  <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                    <Package className="h-3.5 w-3.5" /> Items
                  </p>
                </div>
                <ul className="divide-y divide-slate-100">
                  {selected.items.map((item) => (
                    <li key={item.id} className="flex items-center gap-3 px-3.5 py-2.5">
                      <span className="relative h-10 w-10 shrink-0 overflow-hidden rounded-lg border border-slate-100 bg-slate-100">
                        {item.imageUrl ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={item.imageUrl}
                            alt={item.productName}
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <span className="grid h-full w-full place-items-center text-slate-400">
                            <Package className="h-4 w-4" />
                          </span>
                        )}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-xs font-medium text-slate-800">
                          {item.productName}
                        </p>
                        <p className="text-[10px] text-slate-400">
                          {item.productSku} · Qty {item.quantity} × {formatCurrency(item.unitPrice)}
                        </p>
                      </div>
                      <span className="text-xs font-semibold text-slate-900">
                        {formatCurrency(item.lineTotal)}
                      </span>
                    </li>
                  ))}
                </ul>
                <dl className="space-y-1.5 border-t border-slate-100 px-3.5 py-2.5 text-[11px]">
                  <div className="flex justify-between">
                    <dt className="text-slate-500">Subtotal</dt>
                    <dd className="font-medium text-slate-800">
                      {formatCurrency(selected.subtotal)}
                    </dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-slate-500">Delivery</dt>
                    <dd className="font-medium text-slate-800">
                      {selected.shippingFee === 0
                        ? "Free"
                        : formatCurrency(selected.shippingFee)}
                    </dd>
                  </div>
                  <div className="flex justify-between border-t border-slate-100 pt-1.5 text-xs">
                    <dt className="font-semibold text-slate-900">Total</dt>
                    <dd className="font-semibold text-slate-950">
                      {formatCurrency(selected.total)}
                    </dd>
                  </div>
                </dl>
              </section>

              {selected.history.length ? (
                <section className="rounded-xl border border-slate-200 p-3.5">
                  <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                    <Truck className="h-3.5 w-3.5" /> Timeline
                  </p>
                  <ol className="mt-2 space-y-2">
                    {selected.history.map((entry) => (
                      <li key={entry.id} className="flex gap-2 text-[11px]">
                        <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-violet-500" />
                        <div>
                          <p className="font-medium text-slate-800">{titleCase(entry.status)}</p>
                          {entry.note ? (
                            <p className="text-[10px] text-slate-500">{entry.note}</p>
                          ) : null}
                          <p className="text-[10px] text-slate-400">
                            {formatDateTime(entry.createdAt)}
                            {entry.changedBy ? ` · ${entry.changedBy}` : ""}
                          </p>
                        </div>
                      </li>
                    ))}
                  </ol>
                </section>
              ) : null}

              <DialogFooter>
                <Button
                  variant="outline"
                  onClick={() => setSelectedId(null)}
                  className="h-9"
                >
                  Close
                </Button>
                {transitions.length ? (
                  <Button
                    onClick={() => openStatusDialog(selected)}
                    className="h-9 bg-violet-600 hover:bg-violet-700"
                  >
                    Update status
                  </Button>
                ) : null}
              </DialogFooter>
            </>
          ) : null}
        </DialogContent>
      </Dialog>

      {/* Status update dialog */}
      <Dialog open={statusOpen} onOpenChange={setStatusOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Update order status</DialogTitle>
            <DialogDescription>
              {openOrder?.orderNumber} · currently {openOrder ? titleCase(openOrder.status) : ""}.
              Customers see every change in their tracking timeline.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-3">
            <label className="block space-y-1">
              <span className="text-xs font-semibold text-slate-700">Next status</span>
              <select
                value={nextStatus}
                onChange={(event) => setNextStatus(event.target.value)}
                className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-sm outline-none focus:border-violet-300"
              >
                {transitions.map((status) => (
                  <option key={status} value={status}>
                    {titleCase(status)}
                  </option>
                ))}
              </select>
            </label>

            <label className="block space-y-1">
              <span className="text-xs font-semibold text-slate-700">
                Note <span className="font-normal text-slate-400">(optional)</span>
              </span>
              <textarea
                value={note}
                onChange={(event) => setNote(event.target.value)}
                rows={2}
                placeholder="e.g. Handed to courier, tracking TCS-44821"
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm outline-none focus:border-violet-300 focus:ring-2 focus:ring-violet-100"
              />
            </label>

            <p className="rounded-lg bg-slate-50 px-3 py-2 text-[10px] leading-relaxed text-slate-500">
              Cancelling or refunding an order automatically releases the reserved stock.
              Cash-on-delivery orders are marked paid when delivered.
            </p>

            {error ? (
              <p className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">
                {error}
              </p>
            ) : null}
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setStatusOpen(false)} className="h-9">
              Cancel
            </Button>
            <Button
              onClick={updateStatus}
              disabled={saving || !nextStatus}
              className={cn("h-9 bg-violet-600 hover:bg-violet-700")}
            >
              {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
              Save status
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
