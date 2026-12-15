"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Archive,
  Loader2,
  Package,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  Star,
} from "lucide-react";
import { toast } from "sonner";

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
import { formatCurrency, formatNumber } from "@/lib/format";
import { cn } from "@/lib/utils";

export type AdminProduct = {
  id: string;
  name: string;
  sku: string;
  slug: string;
  categoryId: string;
  categoryName: string;
  price: number;
  compareAtPrice: number | null;
  stock: number;
  description: string;
  isActive: boolean;
  isFeatured: boolean;
  ratingAvg: number;
  ratingCount: number;
  imageUrls: string[];
  orderCount: number;
};

type CategoryOption = { id: string; name: string };

const EMPTY_FORM = {
  name: "",
  sku: "",
  categoryId: "",
  price: "",
  compareAtPrice: "",
  stock: "0",
  description: "",
  images: "",
  isFeatured: false,
  isActive: true,
};

export function ProductsClient({
  products,
  categories,
}: {
  products: AdminProduct[];
  categories: CategoryOption[];
}) {
  const router = useRouter();
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("ALL");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<AdminProduct | null>(null);
  const [form, setForm] = useState({ ...EMPTY_FORM, categoryId: categories[0]?.id ?? "" });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    return products.filter((product) => {
      if (term) {
        const haystack = `${product.name} ${product.sku} ${product.categoryName}`.toLowerCase();
        if (!haystack.includes(term)) return false;
      }
      if (categoryFilter !== "ALL" && product.categoryId !== categoryFilter) return false;
      if (statusFilter === "ACTIVE" && !product.isActive) return false;
      if (statusFilter === "ARCHIVED" && product.isActive) return false;
      if (statusFilter === "LOW" && product.stock > 5) return false;
      return true;
    });
  }, [products, search, categoryFilter, statusFilter]);

  function openCreate() {
    setEditing(null);
    setError(null);
    setForm({ ...EMPTY_FORM, categoryId: categories[0]?.id ?? "" });
    setOpen(true);
  }

  function openEdit(product: AdminProduct) {
    setEditing(product);
    setError(null);
    setForm({
      name: product.name,
      sku: product.sku,
      categoryId: product.categoryId,
      price: String(product.price),
      compareAtPrice: product.compareAtPrice ? String(product.compareAtPrice) : "",
      stock: String(product.stock),
      description: product.description,
      images: product.imageUrls.join("\n"),
      isFeatured: product.isFeatured,
      isActive: product.isActive,
    });
    setOpen(true);
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    setSaving(true);

    const payload = {
      name: form.name,
      sku: form.sku,
      categoryId: form.categoryId,
      price: Number(form.price),
      compareAtPrice: form.compareAtPrice ? Number(form.compareAtPrice) : null,
      stock: Number(form.stock),
      description: form.description,
      images: form.images
        .split("\n")
        .map((line) => line.trim())
        .filter(Boolean),
      isFeatured: form.isFeatured,
      isActive: form.isActive,
    };

    try {
      const response = await fetch(
        editing ? `/api/admin/products/${editing.id}` : "/api/admin/products",
        {
          method: editing ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        },
      );

      const result = (await response.json().catch(() => ({}))) as { error?: string };

      if (!response.ok) {
        setError(result.error ?? "Could not save the product.");
        return;
      }

      toast.success(editing ? "Product updated." : "Product added to the catalogue.");
      setOpen(false);
      router.refresh();
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  async function archive(product: AdminProduct) {
    if (!window.confirm(`Archive “${product.name}”? It will disappear from the storefront.`)) {
      return;
    }

    setBusyId(product.id);
    try {
      const response = await fetch(`/api/admin/products/${product.id}`, { method: "DELETE" });
      if (!response.ok) {
        const result = (await response.json().catch(() => ({}))) as { error?: string };
        toast.error(result.error ?? "Could not archive the product.");
        return;
      }
      toast.success("Product archived.");
      router.refresh();
    } finally {
      setBusyId(null);
    }
  }

  async function restore(product: AdminProduct) {
    setBusyId(product.id);
    try {
      const response = await fetch(`/api/admin/products/${product.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isActive: true }),
      });
      if (!response.ok) {
        toast.error("Could not restore the product.");
        return;
      }
      toast.success("Product restored to the storefront.");
      router.refresh();
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-950">Products</h1>
          <p className="mt-1 text-sm text-slate-500">
            {products.length} products · {products.filter((product) => product.stock <= 5).length} low
            on stock · {products.filter((product) => !product.isActive).length} archived
          </p>
        </div>
        <Button onClick={openCreate} className="bg-violet-600 hover:bg-violet-700">
          <Plus className="h-4 w-4" /> Add product
        </Button>
      </div>

      <div className="flex flex-col gap-2 rounded-xl border border-slate-200 bg-white p-3 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search by name, SKU or category…"
            className="h-9 w-full rounded-lg border border-slate-200 pl-9 pr-3 text-sm outline-none focus:border-violet-300 focus:ring-2 focus:ring-violet-100"
          />
        </div>
        <select
          value={categoryFilter}
          onChange={(event) => setCategoryFilter(event.target.value)}
          className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-600 outline-none focus:border-violet-300"
        >
          <option value="ALL">All categories</option>
          {categories.map((category) => (
            <option key={category.id} value={category.id}>
              {category.name}
            </option>
          ))}
        </select>
        <select
          value={statusFilter}
          onChange={(event) => setStatusFilter(event.target.value)}
          className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-600 outline-none focus:border-violet-300"
        >
          <option value="ALL">All statuses</option>
          <option value="ACTIVE">Active</option>
          <option value="ARCHIVED">Archived</option>
          <option value="LOW">Low stock</option>
        </select>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Product</TableHead>
              <TableHead>Category</TableHead>
              <TableHead className="text-right">Price</TableHead>
              <TableHead className="text-right">Stock</TableHead>
              <TableHead>Rating</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filtered.map((product) => (
              <TableRow key={product.id}>
                <TableCell>
                  <div className="flex items-center gap-3">
                    <span className="relative h-10 w-10 shrink-0 overflow-hidden rounded-lg border border-slate-100 bg-slate-100">
                      {product.imageUrls[0] ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={product.imageUrls[0]}
                          alt={product.name}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <span className="grid h-full w-full place-items-center text-slate-400">
                          <Package className="h-4 w-4" />
                        </span>
                      )}
                    </span>
                    <div className="min-w-0">
                      <p className="max-w-64 truncate text-xs font-semibold text-slate-900">
                        {product.name}
                      </p>
                      <p className="text-[10px] text-slate-400">
                        {product.sku} · {product.orderCount} sold
                      </p>
                    </div>
                  </div>
                </TableCell>
                <TableCell className="text-xs text-slate-600">{product.categoryName}</TableCell>
                <TableCell className="text-right">
                  <p className="text-xs font-semibold text-slate-900">
                    {formatCurrency(product.price)}
                  </p>
                  {product.compareAtPrice ? (
                    <p className="text-[10px] text-slate-400 line-through">
                      {formatCurrency(product.compareAtPrice)}
                    </p>
                  ) : null}
                </TableCell>
                <TableCell className="text-right">
                  <span
                    className={cn(
                      "rounded-full px-2 py-0.5 text-[10px] font-semibold",
                      product.stock === 0
                        ? "bg-rose-50 text-rose-600"
                        : product.stock <= 5
                          ? "bg-amber-50 text-amber-700"
                          : "bg-emerald-50 text-emerald-700",
                    )}
                  >
                    {product.stock}
                  </span>
                </TableCell>
                <TableCell>
                  <span className="inline-flex items-center gap-1 text-[11px] text-slate-600">
                    <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
                    {product.ratingAvg > 0 ? product.ratingAvg.toFixed(1) : "—"}
                    <span className="text-slate-400">({formatNumber(product.ratingCount)})</span>
                  </span>
                </TableCell>
                <TableCell>
                  <span
                    className={cn(
                      "rounded-full border px-2 py-0.5 text-[10px] font-semibold",
                      product.isActive
                        ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                        : "border-slate-200 bg-slate-100 text-slate-500",
                    )}
                  >
                    {product.isActive ? "Active" : "Archived"}
                  </span>
                  {product.isFeatured ? (
                    <span className="ml-1 rounded-full border border-violet-200 bg-violet-50 px-2 py-0.5 text-[10px] font-semibold text-violet-700">
                      Featured
                    </span>
                  ) : null}
                </TableCell>
                <TableCell>
                  <div className="flex items-center justify-end gap-1">
                    <button
                      type="button"
                      onClick={() => openEdit(product)}
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                      aria-label={`Edit ${product.name}`}
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    {product.isActive ? (
                      <button
                        type="button"
                        onClick={() => archive(product)}
                        disabled={busyId === product.id}
                        className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 disabled:opacity-50"
                        aria-label={`Archive ${product.name}`}
                      >
                        {busyId === product.id ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Archive className="h-3.5 w-3.5" />
                        )}
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => restore(product)}
                        disabled={busyId === product.id}
                        className="rounded-lg p-1.5 text-slate-400 hover:bg-emerald-50 hover:text-emerald-600 disabled:opacity-50"
                        aria-label={`Restore ${product.name}`}
                      >
                        {busyId === product.id ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <RotateCcw className="h-3.5 w-3.5" />
                        )}
                      </button>
                    )}
                  </div>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>

        {!filtered.length ? (
          <p className="px-5 py-10 text-center text-xs text-slate-500">
            No products match those filters.
          </p>
        ) : null}
      </div>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>{editing ? "Edit product" : "Add a product"}</DialogTitle>
            <DialogDescription>
              {editing
                ? "Changes go live immediately on the storefront."
                : "New products appear in the catalogue as soon as you save."}
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="space-y-1">
                <span className="text-xs font-semibold text-slate-700">Name</span>
                <input
                  value={form.name}
                  onChange={(event) => setForm({ ...form, name: event.target.value })}
                  className="h-9 w-full rounded-lg border border-slate-200 px-3 text-sm outline-none focus:border-violet-300 focus:ring-2 focus:ring-violet-100"
                  required
                  minLength={2}
                />
              </label>
              <label className="space-y-1">
                <span className="text-xs font-semibold text-slate-700">SKU</span>
                <input
                  value={form.sku}
                  onChange={(event) => setForm({ ...form, sku: event.target.value })}
                  className="h-9 w-full rounded-lg border border-slate-200 px-3 text-sm outline-none focus:border-violet-300 focus:ring-2 focus:ring-violet-100"
                  required
                />
              </label>
              <label className="space-y-1">
                <span className="text-xs font-semibold text-slate-700">Category</span>
                <select
                  value={form.categoryId}
                  onChange={(event) => setForm({ ...form, categoryId: event.target.value })}
                  className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-sm outline-none focus:border-violet-300"
                  required
                >
                  {categories.map((category) => (
                    <option key={category.id} value={category.id}>
                      {category.name}
                    </option>
                  ))}
                </select>
              </label>
              <label className="space-y-1">
                <span className="text-xs font-semibold text-slate-700">Stock</span>
                <input
                  type="number"
                  min={0}
                  value={form.stock}
                  onChange={(event) => setForm({ ...form, stock: event.target.value })}
                  className="h-9 w-full rounded-lg border border-slate-200 px-3 text-sm outline-none focus:border-violet-300 focus:ring-2 focus:ring-violet-100"
                  required
                />
              </label>
              <label className="space-y-1">
                <span className="text-xs font-semibold text-slate-700">Price (PKR)</span>
                <input
                  type="number"
                  min={1}
                  value={form.price}
                  onChange={(event) => setForm({ ...form, price: event.target.value })}
                  className="h-9 w-full rounded-lg border border-slate-200 px-3 text-sm outline-none focus:border-violet-300 focus:ring-2 focus:ring-violet-100"
                  required
                />
              </label>
              <label className="space-y-1">
                <span className="text-xs font-semibold text-slate-700">
                  Compare-at price <span className="font-normal text-slate-400">(optional)</span>
                </span>
                <input
                  type="number"
                  min={1}
                  value={form.compareAtPrice}
                  onChange={(event) => setForm({ ...form, compareAtPrice: event.target.value })}
                  className="h-9 w-full rounded-lg border border-slate-200 px-3 text-sm outline-none focus:border-violet-300 focus:ring-2 focus:ring-violet-100"
                />
              </label>
            </div>

            <label className="block space-y-1">
              <span className="text-xs font-semibold text-slate-700">Description</span>
              <textarea
                value={form.description}
                onChange={(event) => setForm({ ...form, description: event.target.value })}
                rows={3}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm outline-none focus:border-violet-300 focus:ring-2 focus:ring-violet-100"
                required
                minLength={10}
              />
            </label>

            <label className="block space-y-1">
              <span className="text-xs font-semibold text-slate-700">
                Image URLs <span className="font-normal text-slate-400">(one per line)</span>
              </span>
              <textarea
                value={form.images}
                onChange={(event) => setForm({ ...form, images: event.target.value })}
                rows={3}
                placeholder="https://images.unsplash.com/…"
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs outline-none focus:border-violet-300 focus:ring-2 focus:ring-violet-100"
                required
              />
            </label>

            <div className="flex flex-wrap items-center gap-5">
              <label className="flex items-center gap-2 text-xs text-slate-600">
                <input
                  type="checkbox"
                  checked={form.isFeatured}
                  onChange={(event) => setForm({ ...form, isFeatured: event.target.checked })}
                  className="h-4 w-4 rounded border-slate-300 text-violet-600"
                />
                Featured on the storefront
              </label>
              <label className="flex items-center gap-2 text-xs text-slate-600">
                <input
                  type="checkbox"
                  checked={form.isActive}
                  onChange={(event) => setForm({ ...form, isActive: event.target.checked })}
                  className="h-4 w-4 rounded border-slate-300 text-violet-600"
                />
                Visible in the store
              </label>
            </div>

            {error ? (
              <p className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">
                {error}
              </p>
            ) : null}

            <DialogFooter>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="h-9 rounded-lg border border-slate-200 px-4 text-xs font-medium text-slate-600 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="inline-flex h-9 items-center gap-2 rounded-lg bg-violet-600 px-4 text-xs font-semibold text-white hover:bg-violet-700 disabled:opacity-60"
              >
                {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
                {editing ? "Save changes" : "Create product"}
              </button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
