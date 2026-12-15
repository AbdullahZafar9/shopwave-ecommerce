"use client";

import Image from "next/image";
import Link from "next/link";
import { Plus, ShoppingBag } from "lucide-react";
import { toast } from "sonner";

import { StarRating } from "@/components/shared/star-rating";
import { useCart } from "@/lib/cart";
import { PLACEHOLDER_IMAGE } from "@/lib/constants";
import { formatCurrency } from "@/lib/format";
import { cn } from "@/lib/utils";

export type ProductCardData = {
  id: string;
  slug: string;
  name: string;
  price: number;
  compareAtPrice: number | null;
  imageUrl: string | null;
  stock: number;
  ratingAvg: number;
  ratingCount: number;
  categoryName?: string;
  isFeatured?: boolean;
};

export function ProductCard({
  product,
  className,
}: {
  product: ProductCardData;
  className?: string;
}) {
  const { addItem } = useCart();
  const discount =
    product.compareAtPrice && product.compareAtPrice > product.price
      ? Math.round(((product.compareAtPrice - product.price) / product.compareAtPrice) * 100)
      : 0;

  function quickAdd(event: React.MouseEvent) {
    event.preventDefault();
    event.stopPropagation();

    if (product.stock <= 0) return;

    addItem({
      productId: product.id,
      slug: product.slug,
      name: product.name,
      price: product.price,
      imageUrl: product.imageUrl,
      stock: product.stock,
      quantity: 1,
    });
    toast.success(`${product.name} added to your bag.`);
  }

  return (
    <Link
      href={`/products/${product.slug}`}
      className={cn(
        "group relative flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white transition-all hover:-translate-y-0.5 hover:border-violet-200 hover:shadow-lg hover:shadow-violet-100/60",
        className,
      )}
    >
      <div className="relative aspect-square overflow-hidden bg-slate-100">
        <Image
          src={product.imageUrl ?? PLACEHOLDER_IMAGE}
          alt={product.name}
          fill
          sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw"
          className="object-cover transition-transform duration-500 group-hover:scale-105"
        />

        <div className="absolute left-3 top-3 flex flex-col gap-1.5">
          {discount > 0 ? (
            <span className="rounded-full bg-rose-500 px-2 py-0.5 text-[10px] font-bold text-white">
              -{discount}%
            </span>
          ) : null}
          {product.isFeatured ? (
            <span className="rounded-full bg-slate-950/90 px-2 py-0.5 text-[10px] font-semibold text-white backdrop-blur">
              Featured
            </span>
          ) : null}
          {product.stock <= 0 ? (
            <span className="rounded-full bg-white/90 px-2 py-0.5 text-[10px] font-semibold text-slate-700 backdrop-blur">
              Sold out
            </span>
          ) : product.stock <= 5 ? (
            <span className="rounded-full bg-amber-500 px-2 py-0.5 text-[10px] font-semibold text-white">
              Only {product.stock} left
            </span>
          ) : null}
        </div>

        <button
          type="button"
          onClick={quickAdd}
          disabled={product.stock <= 0}
          className="absolute bottom-3 right-3 grid h-10 w-10 translate-y-1 place-items-center rounded-full bg-slate-950 text-white opacity-0 shadow-lg transition-all hover:bg-violet-600 group-hover:translate-y-0 group-hover:opacity-100 disabled:cursor-not-allowed disabled:bg-slate-400"
          aria-label={`Add ${product.name} to bag`}
        >
          {product.stock <= 0 ? (
            <ShoppingBag className="h-4 w-4" />
          ) : (
            <Plus className="h-4 w-4" />
          )}
        </button>
      </div>

      <div className="flex flex-1 flex-col gap-1.5 p-4">
        {product.categoryName ? (
          <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-violet-600">
            {product.categoryName}
          </p>
        ) : null}
        <h3 className="line-clamp-2 text-sm font-semibold leading-snug text-slate-900 group-hover:text-violet-700">
          {product.name}
        </h3>
        <StarRating
          rating={product.ratingAvg}
          count={product.ratingCount}
          size="sm"
          showValue
          className="mt-0.5"
        />
        <div className="mt-auto flex items-baseline gap-2 pt-2">
          <span className="text-base font-semibold text-slate-950">
            {formatCurrency(product.price)}
          </span>
          {product.compareAtPrice && product.compareAtPrice > product.price ? (
            <span className="text-xs text-slate-400 line-through">
              {formatCurrency(product.compareAtPrice)}
            </span>
          ) : null}
        </div>
      </div>
    </Link>
  );
}
