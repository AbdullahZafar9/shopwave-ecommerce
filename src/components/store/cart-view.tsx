"use client";

import Image from "next/image";
import Link from "next/link";
import { ArrowRight, Minus, Plus, ShoppingBag, Trash2 } from "lucide-react";

import { EmptyState } from "@/components/shared/empty-state";
import { useCart } from "@/lib/cart";
import {
  FREE_SHIPPING_THRESHOLD,
  PLACEHOLDER_IMAGE,
  SHIPPING_FEE,
} from "@/lib/constants";
import { formatCurrency } from "@/lib/format";

export function CartView() {
  const { items, subtotal, count, hydrated, removeItem, setQuantity } = useCart();

  if (!hydrated) {
    return (
      <div className="grid gap-3">
        {[0, 1].map((row) => (
          <div key={row} className="h-28 animate-pulse rounded-2xl bg-slate-100" />
        ))}
      </div>
    );
  }

  if (!items.length) {
    return (
      <EmptyState
        icon={ShoppingBag}
        title="Your bag is empty"
        description="Browse the collection and add something you will actually use. Free delivery kicks in over Rs 10,000."
        action={
          <Link
            href="/products"
            className="inline-flex items-center gap-2 rounded-lg bg-slate-950 px-4 py-2 text-xs font-semibold text-white hover:bg-violet-700"
          >
            Start shopping <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        }
      />
    );
  }

  const shipping = subtotal >= FREE_SHIPPING_THRESHOLD ? 0 : SHIPPING_FEE;
  const remaining = Math.max(0, FREE_SHIPPING_THRESHOLD - subtotal);

  return (
    <div className="grid gap-8 lg:grid-cols-[1fr_360px]">
      <div>
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-slate-900">
            {count} {count === 1 ? "item" : "items"} in your bag
          </h2>
          <Link href="/products" className="text-xs font-medium text-violet-700 hover:underline">
            Continue shopping
          </Link>
        </div>

        <ul className="mt-4 divide-y divide-slate-100 rounded-2xl border border-slate-200 bg-white">
          {items.map((line) => (
            <li key={line.productId} className="flex gap-4 p-4 sm:p-5">
              <Link
                href={`/products/${line.slug}`}
                className="relative h-24 w-24 shrink-0 overflow-hidden rounded-xl border border-slate-100 bg-slate-100"
              >
                <Image
                  src={line.imageUrl ?? PLACEHOLDER_IMAGE}
                  alt={line.name}
                  fill
                  sizes="96px"
                  className="object-cover"
                />
              </Link>

              <div className="flex min-w-0 flex-1 flex-col">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <Link
                      href={`/products/${line.slug}`}
                      className="line-clamp-2 text-sm font-semibold text-slate-900 hover:text-violet-700"
                    >
                      {line.name}
                    </Link>
                    <p className="mt-1 text-xs text-slate-500">
                      {formatCurrency(line.price)} each
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => removeItem(line.productId)}
                    className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-rose-50 hover:text-rose-600"
                    aria-label={`Remove ${line.name}`}
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>

                <div className="mt-auto flex items-end justify-between gap-3 pt-3">
                  <div className="inline-flex h-9 items-center rounded-lg border border-slate-200">
                    <button
                      type="button"
                      onClick={() => setQuantity(line.productId, line.quantity - 1)}
                      className="grid h-full w-8 place-items-center text-slate-500 hover:bg-slate-50"
                      aria-label="Decrease quantity"
                    >
                      <Minus className="h-3 w-3" />
                    </button>
                    <span className="w-8 text-center text-xs font-semibold">{line.quantity}</span>
                    <button
                      type="button"
                      onClick={() => setQuantity(line.productId, line.quantity + 1)}
                      disabled={line.quantity >= line.stock}
                      className="grid h-full w-8 place-items-center text-slate-500 hover:bg-slate-50 disabled:opacity-40"
                      aria-label="Increase quantity"
                    >
                      <Plus className="h-3 w-3" />
                    </button>
                  </div>
                  <p className="text-sm font-semibold text-slate-950">
                    {formatCurrency(line.price * line.quantity)}
                  </p>
                </div>
              </div>
            </li>
          ))}
        </ul>
      </div>

      <aside className="lg:sticky lg:top-28 lg:self-start">
        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <h2 className="text-sm font-semibold text-slate-900">Order summary</h2>

          <dl className="mt-4 space-y-2.5 text-sm">
            <div className="flex justify-between">
              <dt className="text-slate-500">Subtotal</dt>
              <dd className="font-medium text-slate-900">{formatCurrency(subtotal)}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-slate-500">Delivery</dt>
              <dd className={shipping === 0 ? "font-medium text-emerald-600" : "font-medium text-slate-900"}>
                {shipping === 0 ? "Free" : formatCurrency(shipping)}
              </dd>
            </div>
            <div className="flex justify-between border-t border-slate-100 pt-3 text-base">
              <dt className="font-semibold text-slate-900">Total</dt>
              <dd className="font-semibold text-slate-950">
                {formatCurrency(subtotal + shipping)}
              </dd>
            </div>
          </dl>

          {remaining > 0 ? (
            <div className="mt-4 rounded-lg bg-violet-50 px-3 py-2 text-[11px] text-violet-700">
              Add {formatCurrency(remaining)} more for free delivery.
            </div>
          ) : (
            <div className="mt-4 rounded-lg bg-emerald-50 px-3 py-2 text-[11px] font-medium text-emerald-700">
              You have unlocked free delivery.
            </div>
          )}

          <Link
            href="/checkout"
            className="mt-5 inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-slate-950 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-violet-700"
          >
            Proceed to checkout <ArrowRight className="h-4 w-4" />
          </Link>

          <p className="mt-3 text-center text-[10px] leading-relaxed text-slate-400">
            Secure checkout · Card, JazzCash or cash on delivery
          </p>
        </div>
      </aside>
    </div>
  );
}
