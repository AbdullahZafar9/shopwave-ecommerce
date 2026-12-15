"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Check, Heart, Loader2, Minus, Plus, ShoppingBag, Zap } from "lucide-react";
import { toast } from "sonner";

import { useCart } from "@/lib/cart";
import { cn } from "@/lib/utils";

type ProductActionsProps = {
  product: {
    id: string;
    slug: string;
    name: string;
    price: number;
    imageUrl: string | null;
    stock: number;
  };
  isLoggedIn: boolean;
  initiallyWishlisted: boolean;
};

export function ProductActions({
  product,
  isLoggedIn,
  initiallyWishlisted,
}: ProductActionsProps) {
  const router = useRouter();
  const { addItem } = useCart();
  const [quantity, setQuantity] = useState(1);
  const [wishlisted, setWishlisted] = useState(initiallyWishlisted);
  const [wishlistLoading, setWishlistLoading] = useState(false);
  const [added, setAdded] = useState(false);

  const soldOut = product.stock <= 0;
  const max = Math.max(1, Math.min(product.stock, 20));

  function addToBag() {
    if (soldOut) return;

    addItem({
      productId: product.id,
      slug: product.slug,
      name: product.name,
      price: product.price,
      imageUrl: product.imageUrl,
      stock: product.stock,
      quantity,
    });
    setAdded(true);
    toast.success(`${quantity} × ${product.name} added to your bag.`);
    window.setTimeout(() => setAdded(false), 2000);
  }

  function buyNow() {
    if (soldOut) return;
    addItem({
      productId: product.id,
      slug: product.slug,
      name: product.name,
      price: product.price,
      imageUrl: product.imageUrl,
      stock: product.stock,
      quantity,
    });
    router.push("/checkout");
  }

  async function toggleWishlist() {
    if (!isLoggedIn) {
      toast.info("Sign in to save products to your wishlist.");
      router.push(`/login?next=/products/${product.slug}`);
      return;
    }

    setWishlistLoading(true);
    const next = !wishlisted;
    setWishlisted(next);

    try {
      const response = await fetch("/api/wishlist", {
        method: next ? "POST" : "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ productId: product.id }),
      });

      if (!response.ok) {
        setWishlisted(!next);
        const payload = (await response.json().catch(() => ({}))) as { error?: string };
        toast.error(payload.error ?? "Could not update your wishlist.");
        return;
      }

      toast.success(next ? "Saved to your wishlist." : "Removed from your wishlist.");
      router.refresh();
    } catch {
      setWishlisted(!next);
      toast.error("Network error. Please try again.");
    } finally {
      setWishlistLoading(false);
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <div className="inline-flex h-11 items-center rounded-xl border border-slate-200 bg-white">
          <button
            type="button"
            onClick={() => setQuantity((value) => Math.max(1, value - 1))}
            disabled={quantity <= 1 || soldOut}
            className="grid h-full w-10 place-items-center rounded-l-xl text-slate-500 hover:bg-slate-50 disabled:opacity-40"
            aria-label="Decrease quantity"
          >
            <Minus className="h-3.5 w-3.5" />
          </button>
          <span className="w-10 text-center text-sm font-semibold text-slate-900">{quantity}</span>
          <button
            type="button"
            onClick={() => setQuantity((value) => Math.min(max, value + 1))}
            disabled={quantity >= max || soldOut}
            className="grid h-full w-10 place-items-center rounded-r-xl text-slate-500 hover:bg-slate-50 disabled:opacity-40"
            aria-label="Increase quantity"
          >
            <Plus className="h-3.5 w-3.5" />
          </button>
        </div>

        <button
          type="button"
          onClick={addToBag}
          disabled={soldOut}
          className={cn(
            "inline-flex h-11 flex-1 items-center justify-center gap-2 rounded-xl px-5 text-sm font-semibold text-white shadow-sm transition-colors sm:flex-none sm:min-w-44",
            added ? "bg-emerald-600" : "bg-slate-950 hover:bg-violet-700",
            soldOut && "cursor-not-allowed bg-slate-300",
          )}
        >
          {added ? (
            <>
              <Check className="h-4 w-4" /> Added to bag
            </>
          ) : (
            <>
              <ShoppingBag className="h-4 w-4" /> {soldOut ? "Sold out" : "Add to bag"}
            </>
          )}
        </button>

        <button
          type="button"
          onClick={toggleWishlist}
          disabled={wishlistLoading}
          className={cn(
            "inline-flex h-11 items-center justify-center gap-2 rounded-xl border px-4 text-sm font-medium transition-colors",
            wishlisted
              ? "border-rose-200 bg-rose-50 text-rose-600"
              : "border-slate-200 bg-white text-slate-600 hover:border-rose-200 hover:text-rose-600",
          )}
          aria-pressed={wishlisted}
        >
          {wishlistLoading ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Heart className={cn("h-4 w-4", wishlisted && "fill-rose-500 text-rose-500")} />
          )}
          {wishlisted ? "Saved" : "Wishlist"}
        </button>
      </div>

      <button
        type="button"
        onClick={buyNow}
        disabled={soldOut}
        className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-violet-600 px-5 text-sm font-semibold text-white shadow-sm shadow-violet-600/25 transition-colors hover:bg-violet-700 disabled:cursor-not-allowed disabled:bg-slate-300"
      >
        <Zap className="h-4 w-4" /> Buy it now
      </button>

      <p className="text-[11px] text-slate-500">
        {soldOut
          ? "This product is currently out of stock."
          : `In stock — ${product.stock} ${product.stock === 1 ? "unit" : "units"} available. Ships within 24 hours.`}
      </p>
    </div>
  );
}
