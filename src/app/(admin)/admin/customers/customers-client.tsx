"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Ban,
  CheckCircle2,
  Heart,
  Loader2,
  Mail,
  Pencil,
  Search,
  ShoppingBag,
  Users,
} from "lucide-react";
import { toast } from "sonner";

import { Avatar } from "@/components/ui/avatar";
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
import { formatCurrency, formatDate, formatNumber, timeAgo } from "@/lib/format";
import { cn } from "@/lib/utils";

export type AdminCustomer = {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  isActive: boolean;
  joinedAt: string;
  lastLoginAt: string | null;
  orderCount: number;
  totalSpent: number;
  lastOrderAt: string | null;
  reviewCount: number;
  wishlistCount: number;
};

export function CustomersClient({ customers }: { customers: AdminCustomer[] }) {
  const router = useRouter();
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("ALL");
  const [editing, setEditing] = useState<AdminCustomer | null>(null);
  const [form, setForm] = useState({ name: "", phone: "" });
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    return customers.filter((customer) => {
      if (filter === "ACTIVE" && !customer.isActive) return false;
      if (filter === "BLOCKED" && customer.isActive) return false;
      if (filter === "BUYERS" && customer.orderCount === 0) return false;
      if (!term) return true;
      return `${customer.name} ${customer.email} ${customer.phone ?? ""}`
        .toLowerCase()
        .includes(term);
    });
  }, [customers, search, filter]);

  const totalSpent = customers.reduce((sum, customer) => sum + customer.totalSpent, 0);
  const buyers = customers.filter((customer) => customer.orderCount > 0).length;

  function openEdit(customer: AdminCustomer) {
    setEditing(customer);
    setForm({ name: customer.name, phone: customer.phone ?? "" });
    setError(null);
  }

  async function saveEdit(event: React.FormEvent) {
    event.preventDefault();
    if (!editing) return;
    setSaving(true);
    setError(null);

    try {
      const response = await fetch(`/api/admin/customers/${editing.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: form.name, phone: form.phone || null }),
      });
      const payload = (await response.json().catch(() => ({}))) as { error?: string };

      if (!response.ok) {
        setError(payload.error ?? "Could not update the customer.");
        return;
      }

      toast.success("Customer updated.");
      setEditing(null);
      router.refresh();
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  async function toggleActive(customer: AdminCustomer) {
    const message = customer.isActive
      ? `Suspend ${customer.name}? They will be signed out and unable to log in.`
      : `Reactivate ${customer.name}?`;
    if (!window.confirm(message)) return;

    setBusyId(customer.id);
    try {
      const response = await fetch(`/api/admin/customers/${customer.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isActive: !customer.isActive }),
      });
      if (!response.ok) {
        const payload = (await response.json().catch(() => ({}))) as { error?: string };
        toast.error(payload.error ?? "Could not update the account.");
        return;
      }
      toast.success(customer.isActive ? "Customer suspended." : "Customer reactivated.");
      router.refresh();
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-950">Customers</h1>
          <p className="mt-1 text-sm text-slate-500">
            {customers.length} accounts · {buyers} buyers · {formatCurrency(totalSpent)} lifetime
            value
          </p>
        </div>
        <span className="inline-flex items-center gap-1.5 self-start rounded-full border border-slate-200 bg-white px-3 py-1.5 text-[11px] font-medium text-slate-600">
          <Users className="h-3.5 w-3.5 text-violet-600" /> Admin & staff excluded
        </span>
      </div>

      <div className="flex flex-col gap-2 rounded-xl border border-slate-200 bg-white p-3 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search by name, email or phone…"
            className="h-9 w-full rounded-lg border border-slate-200 pl-9 pr-3 text-sm outline-none focus:border-violet-300 focus:ring-2 focus:ring-violet-100"
          />
        </div>
        <select
          value={filter}
          onChange={(event) => setFilter(event.target.value)}
          className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-600 outline-none focus:border-violet-300"
        >
          <option value="ALL">All customers</option>
          <option value="BUYERS">With orders</option>
          <option value="ACTIVE">Active</option>
          <option value="BLOCKED">Suspended</option>
        </select>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Customer</TableHead>
              <TableHead>Orders</TableHead>
              <TableHead className="text-right">Lifetime value</TableHead>
              <TableHead>Engagement</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filtered.map((customer) => (
              <TableRow key={customer.id}>
                <TableCell>
                  <div className="flex items-center gap-2.5">
                    <Avatar name={customer.name} className="h-8 w-8 bg-slate-900 text-violet-300" />
                    <div className="min-w-0">
                      <p className="max-w-48 truncate text-xs font-semibold text-slate-900">
                        {customer.name}
                      </p>
                      <p className="flex max-w-48 items-center gap-1 truncate text-[10px] text-slate-400">
                        <Mail className="h-2.5 w-2.5 shrink-0" /> {customer.email}
                      </p>
                    </div>
                  </div>
                </TableCell>
                <TableCell>
                  <p className="text-xs font-semibold text-slate-800">{customer.orderCount}</p>
                  <p className="text-[10px] text-slate-400">
                    {customer.lastOrderAt ? timeAgo(customer.lastOrderAt) : "No orders yet"}
                  </p>
                </TableCell>
                <TableCell className="text-right text-xs font-semibold text-slate-900">
                  {formatCurrency(customer.totalSpent)}
                </TableCell>
                <TableCell>
                  <div className="flex items-center gap-3 text-[10px] text-slate-500">
                    <span className="inline-flex items-center gap-1">
                      <ShoppingBag className="h-3 w-3" /> {formatNumber(customer.orderCount)}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Heart className="h-3 w-3" /> {formatNumber(customer.wishlistCount)}
                    </span>
                  </div>
                  <p className="mt-0.5 text-[10px] text-slate-400">
                    Joined {formatDate(customer.joinedAt, "dd MMM yyyy")}
                  </p>
                </TableCell>
                <TableCell>
                  <span
                    className={cn(
                      "rounded-full border px-2 py-0.5 text-[10px] font-semibold",
                      customer.isActive
                        ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                        : "border-rose-200 bg-rose-50 text-rose-700",
                    )}
                  >
                    {customer.isActive ? "Active" : "Suspended"}
                  </span>
                </TableCell>
                <TableCell>
                  <div className="flex items-center justify-end gap-1">
                    <button
                      type="button"
                      onClick={() => openEdit(customer)}
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                      aria-label={`Edit ${customer.name}`}
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => toggleActive(customer)}
                      disabled={busyId === customer.id}
                      className={cn(
                        "rounded-lg p-1.5 disabled:opacity-50",
                        customer.isActive
                          ? "text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                          : "text-slate-400 hover:bg-emerald-50 hover:text-emerald-600",
                      )}
                      aria-label={customer.isActive ? "Suspend customer" : "Reactivate customer"}
                    >
                      {busyId === customer.id ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : customer.isActive ? (
                        <Ban className="h-3.5 w-3.5" />
                      ) : (
                        <CheckCircle2 className="h-3.5 w-3.5" />
                      )}
                    </button>
                  </div>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>

        {!filtered.length ? (
          <p className="px-5 py-10 text-center text-xs text-slate-500">
            No customers match those filters.
          </p>
        ) : null}
      </div>

      <Dialog open={Boolean(editing)} onOpenChange={(open) => !open && setEditing(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Edit customer</DialogTitle>
            <DialogDescription>
              {editing?.email} · joined {editing ? formatDate(editing.joinedAt) : ""}
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={saveEdit} className="space-y-3">
            <label className="block space-y-1">
              <span className="text-xs font-semibold text-slate-700">Full name</span>
              <input
                value={form.name}
                onChange={(event) => setForm({ ...form, name: event.target.value })}
                className="h-9 w-full rounded-lg border border-slate-200 px-3 text-sm outline-none focus:border-violet-300 focus:ring-2 focus:ring-violet-100"
                required
                minLength={2}
              />
            </label>

            <label className="block space-y-1">
              <span className="text-xs font-semibold text-slate-700">
                Phone <span className="font-normal text-slate-400">(optional)</span>
              </span>
              <input
                value={form.phone}
                onChange={(event) => setForm({ ...form, phone: event.target.value })}
                placeholder="+92 300 1234567"
                className="h-9 w-full rounded-lg border border-slate-200 px-3 text-sm outline-none focus:border-violet-300 focus:ring-2 focus:ring-violet-100"
              />
            </label>

            {editing ? (
              <div className="rounded-lg bg-slate-50 px-3 py-2 text-[10px] leading-relaxed text-slate-500">
                {editing.reviewCount} reviews · {editing.wishlistCount} wishlist items ·{" "}
                {editing.lastLoginAt
                  ? `last seen ${timeAgo(editing.lastLoginAt)}`
                  : "has never signed in"}
              </div>
            ) : null}

            {error ? (
              <p className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">
                {error}
              </p>
            ) : null}

            <DialogFooter>
              <Button variant="outline" onClick={() => setEditing(null)} className="h-9">
                Cancel
              </Button>
              <Button type="submit" disabled={saving} className="h-9 bg-violet-600 hover:bg-violet-700">
                {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
                Save changes
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
