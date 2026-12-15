"use client";

import { useState } from "react";
import { Heart, Loader2, Trash2 } from "lucide-react";
import { toast } from "sonner";

import { ProductCard, type ProductCardData } from "@/components/store/product-card";
import { EmptyState } from "@/components/shared/empty-state";
import Link from "next/link";

type WishlistEntry = {
  id: string;
  productId: string;
  product: ProductCardData;
};

export function WishlistGrid({ initialItems }: { initialItems: WishlistEntry[] }) {
  const [items, setItems] = useState(initialItems);
  const [removing, setRemoving] = useState<string | null>(null);

  async function remove(entry: WishlistEntry) {
    setRemoving(entry.productId);
    try {
      const response = await fetch("/api/wishlist", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ productId: entry.productId }),
      });

      if (!response.ok) {
        const payload = (await response.json().catch(() => ({}))) as { error?: string };
        toast.error(payload.error ?? "Could not remove the item.");
        return;
      }

      setItems((current) => current.filter((item) => item.id !== entry.id));
      toast.success(`${entry.product.name} removed from your wishlist.`);
    } catch {
      toast.error("Network error. Please try again.");
    } finally {
      setRemoving(null);
    }
  }

  if (!items.length) {
    return (
      <EmptyState
        icon={Heart}
        title="Your wishlist is empty"
        description="Tap the heart on any product to save it here for later. Prices and stock update live."
        action={
          <Link
            href="/products"
            className="rounded-lg bg-slate-950 px-4 py-2 text-xs font-semibold text-white hover:bg-violet-700"
          >
            Browse products
          </Link>
        }
      />
    );
  }

  return (
    <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
      {items.map((entry) => (
        <div key={entry.id} className="flex flex-col">
          <ProductCard product={entry.product} />
          <button
            type="button"
            onClick={() => remove(entry)}
            disabled={removing === entry.productId}
            className="mt-2 inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-[11px] font-medium text-slate-500 transition-colors hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600 disabled:opacity-60"
          >
            {removing === entry.productId ? (
              <Loader2 className="h-3 w-3 animate-spin" />
            ) : (
              <Trash2 className="h-3 w-3" />
            )}
            Remove
          </button>
        </div>
      ))}
    </div>
  );
}
