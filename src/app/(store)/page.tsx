import Image from "next/image";
import Link from "next/link";
import {
  ArrowRight,
  BadgeCheck,
  CreditCard,
  Headphones,
  RotateCcw,
  Sparkles,
  Truck,
} from "lucide-react";

import { ProductCard, type ProductCardData } from "@/components/store/product-card";
import { prisma } from "@/lib/db";
import { FREE_SHIPPING_THRESHOLD, PLACEHOLDER_IMAGE } from "@/lib/constants";
import { formatCurrency } from "@/lib/format";

export const metadata = {
  title: "ShopWave — Everyday essentials, considered",
};

type ProductRow = {
  id: string;
  slug: string;
  name: string;
  price: number;
  compareAtPrice: number | null;
  stock: number;
  ratingAvg: number;
  ratingCount: number;
  isFeatured: boolean;
  category: { name: string };
  images: { url: string }[];
};

function toCard(product: ProductRow): ProductCardData {
  return {
    id: product.id,
    slug: product.slug,
    name: product.name,
    price: product.price,
    compareAtPrice: product.compareAtPrice,
    imageUrl: product.images[0]?.url ?? null,
    stock: product.stock,
    ratingAvg: product.ratingAvg,
    ratingCount: product.ratingCount,
    categoryName: product.category.name,
    isFeatured: product.isFeatured,
  };
}

const productInclude = {
  category: { select: { name: true } },
  images: { orderBy: { sortOrder: "asc" as const }, take: 1, select: { url: true } },
};

const TRUST = [
  { icon: Truck, title: "Free delivery", copy: "On orders over Rs 10,000" },
  { icon: RotateCcw, title: "30-day returns", copy: "Changed your mind? No problem" },
  { icon: CreditCard, title: "Secure checkout", copy: "Card, JazzCash or cash on delivery" },
  { icon: Headphones, title: "Real support", copy: "Mon–Sat, 9am to 9pm PKT" },
];

export default async function HomePage() {
  const [featured, latest, categories, productCount] = await Promise.all([
    prisma.product.findMany({
      where: { isActive: true, isFeatured: true },
      include: productInclude,
      orderBy: { createdAt: "desc" },
      take: 4,
    }),
    prisma.product.findMany({
      where: { isActive: true },
      include: productInclude,
      orderBy: { createdAt: "desc" },
      take: 4,
    }),
    prisma.category.findMany({
      where: { isActive: true },
      orderBy: { sortOrder: "asc" },
      take: 5,
    }),
    prisma.product.count({ where: { isActive: true } }),
  ]);

  const hero = featured[0] ?? latest[0] ?? null;

  return (
    <div>
      {/* Hero */}
      <section className="relative overflow-hidden bg-gradient-to-b from-violet-50 via-white to-white">
        <div
          className="pointer-events-none absolute inset-0 opacity-60"
          style={{
            backgroundImage:
              "radial-gradient(circle at 85% 10%, rgba(139,92,246,0.18), transparent 42%), radial-gradient(circle at 10% 80%, rgba(14,165,233,0.10), transparent 38%)",
          }}
        />
        <div className="relative mx-auto grid w-full max-w-7xl items-center gap-10 px-4 py-14 sm:px-6 lg:grid-cols-[1.05fr_1fr] lg:px-8 lg:py-20">
          <div>
            <span className="inline-flex items-center gap-2 rounded-full border border-violet-200 bg-white px-3 py-1 text-[11px] font-semibold text-violet-700 shadow-sm">
              <Sparkles className="h-3.5 w-3.5" />
              New season · {productCount} products in stock
            </span>
            <h1 className="mt-6 max-w-xl text-4xl font-semibold leading-[1.08] tracking-tight text-slate-950 sm:text-5xl lg:text-6xl">
              Everyday essentials,
              <span className="text-violet-600"> thoughtfully chosen.</span>
            </h1>
            <p className="mt-5 max-w-lg text-base leading-relaxed text-slate-600">
              Tech that works, wardrobe staples that last and small upgrades for the
              home — curated, fairly priced and delivered across Pakistan.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Link
                href="/products"
                className="inline-flex items-center gap-2 rounded-full bg-slate-950 px-6 py-3 text-sm font-semibold text-white shadow-lg shadow-slate-950/15 transition-colors hover:bg-violet-700"
              >
                Shop the collection <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/products?featured=1"
                className="inline-flex items-center gap-2 rounded-full border border-slate-300 bg-white px-6 py-3 text-sm font-semibold text-slate-800 transition-colors hover:border-violet-300 hover:text-violet-700"
              >
                Featured picks
              </Link>
            </div>
            <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-slate-500">
              <span className="inline-flex items-center gap-1.5">
                <BadgeCheck className="h-4 w-4 text-emerald-600" /> Genuine products
              </span>
              <span className="inline-flex items-center gap-1.5">
                <BadgeCheck className="h-4 w-4 text-emerald-600" /> Free over{" "}
                {formatCurrency(FREE_SHIPPING_THRESHOLD)}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <BadgeCheck className="h-4 w-4 text-emerald-600" /> 4.8/5 average rating
              </span>
            </div>
          </div>

          <div className="relative">
            <div className="relative aspect-[4/5] max-h-[520px] w-full overflow-hidden rounded-[2rem] border border-white/60 bg-white shadow-2xl shadow-violet-200/50">
              <Image
                src={hero?.images[0]?.url ?? PLACEHOLDER_IMAGE}
                alt={hero?.name ?? "ShopWave featured product"}
                fill
                priority
                sizes="(max-width: 1024px) 90vw, 520px"
                className="object-cover"
              />
              <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-slate-950/80 via-slate-950/20 to-transparent p-5 pt-16 text-white">
                <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-violet-200">
                  Editor&apos;s pick
                </p>
                <p className="mt-1 text-lg font-semibold">{hero?.name ?? "ShopWave"}</p>
                {hero ? (
                  <p className="text-sm text-slate-200">{formatCurrency(hero.price)}</p>
                ) : null}
              </div>
            </div>

            <div className="absolute -left-3 top-8 hidden rounded-2xl border border-slate-200 bg-white px-4 py-3 shadow-xl shadow-slate-200/60 sm:block">
              <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">
                Happy customers
              </p>
              <p className="mt-1 text-xl font-semibold text-slate-950">12,400+</p>
            </div>
            <div className="absolute -bottom-4 right-4 hidden rounded-2xl border border-slate-200 bg-white px-4 py-3 shadow-xl shadow-slate-200/60 sm:block">
              <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">
                Free delivery
              </p>
              <p className="mt-1 text-sm font-semibold text-slate-950">Orders over Rs 10k</p>
            </div>
          </div>
        </div>
      </section>

      {/* Trust strip */}
      <section className="border-y border-slate-200 bg-white">
        <div className="mx-auto grid w-full max-w-7xl grid-cols-2 gap-4 px-4 py-6 sm:px-6 lg:grid-cols-4 lg:px-8">
          {TRUST.map((item) => (
            <div key={item.title} className="flex items-start gap-3">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-violet-50 text-violet-600">
                <item.icon className="h-5 w-5" />
              </span>
              <div>
                <p className="text-xs font-semibold text-slate-900">{item.title}</p>
                <p className="mt-0.5 text-[11px] leading-relaxed text-slate-500">{item.copy}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Categories */}
      <section className="mx-auto w-full max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="flex items-end justify-between gap-4">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-violet-600">
              Browse
            </p>
            <h2 className="mt-1 text-2xl font-semibold tracking-tight text-slate-950 sm:text-3xl">
              Shop by category
            </h2>
          </div>
          <Link
            href="/products"
            className="hidden items-center gap-1 text-sm font-medium text-slate-600 hover:text-violet-700 sm:inline-flex"
          >
            View all <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          {categories.map((category) => (
            <Link
              key={category.id}
              href={`/products?category=${category.slug}`}
              className="group relative aspect-[4/3] overflow-hidden rounded-2xl border border-slate-200 bg-slate-100"
            >
              <Image
                src={category.imageUrl ?? PLACEHOLDER_IMAGE}
                alt={category.name}
                fill
                sizes="(max-width: 640px) 50vw, 20vw"
                className="object-cover transition-transform duration-500 group-hover:scale-105"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-slate-950/75 via-slate-950/10 to-transparent" />
              <div className="absolute inset-x-0 bottom-0 p-3">
                <p className="text-sm font-semibold text-white">{category.name}</p>
                <p className="text-[10px] text-slate-300">Shop now →</p>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* Featured */}
      <section className="bg-white py-14">
        <div className="mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex items-end justify-between gap-4">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-violet-600">
                Handpicked
              </p>
              <h2 className="mt-1 text-2xl font-semibold tracking-tight text-slate-950 sm:text-3xl">
                Featured this week
              </h2>
            </div>
            <Link
              href="/products?featured=1"
              className="inline-flex items-center gap-1 text-sm font-medium text-slate-600 hover:text-violet-700"
            >
              See all <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          <div className="mt-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
            {featured.map((product) => (
              <ProductCard key={product.id} product={toCard(product)} />
            ))}
          </div>
        </div>
      </section>

      {/* Promo split */}
      <section className="mx-auto w-full max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="grid gap-4 lg:grid-cols-2">
          <div className="relative overflow-hidden rounded-3xl bg-slate-950 p-8 text-white sm:p-10">
            <div
              className="pointer-events-none absolute inset-0 opacity-40"
              style={{
                backgroundImage:
                  "radial-gradient(circle at 80% 20%, rgba(139,92,246,0.55), transparent 45%)",
              }}
            />
            <div className="relative">
              <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-violet-300">
                The home edit
              </p>
              <h3 className="mt-3 max-w-xs text-2xl font-semibold leading-tight sm:text-3xl">
                Small upgrades that make every day better.
              </h3>
              <p className="mt-3 max-w-sm text-sm text-slate-300">
                Cookware, ceramics and appliances picked for how they actually live in
                a Pakistani kitchen.
              </p>
              <Link
                href="/products?category=home-kitchen"
                className="mt-6 inline-flex items-center gap-2 rounded-full bg-white px-5 py-2.5 text-sm font-semibold text-slate-950 hover:bg-violet-100"
              >
                Shop home & kitchen <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </div>

          <div className="relative overflow-hidden rounded-3xl bg-violet-600 p-8 text-white sm:p-10">
            <div
              className="pointer-events-none absolute inset-0 opacity-30"
              style={{
                backgroundImage:
                  "radial-gradient(circle at 15% 85%, rgba(255,255,255,0.45), transparent 45%)",
              }}
            />
            <div className="relative">
              <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-violet-200">
                Move well
              </p>
              <h3 className="mt-3 max-w-xs text-2xl font-semibold leading-tight sm:text-3xl">
                Kit for the version of you that trains.
              </h3>
              <p className="mt-3 max-w-sm text-sm text-violet-100">
                Running shoes, adjustable weights and mats that hold up to daily use.
              </p>
              <Link
                href="/products?category=sports-fitness"
                className="mt-6 inline-flex items-center gap-2 rounded-full bg-slate-950 px-5 py-2.5 text-sm font-semibold text-white hover:bg-slate-800"
              >
                Shop sports & fitness <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* New arrivals */}
      <section className="bg-white py-14">
        <div className="mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex items-end justify-between gap-4">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-violet-600">
                Just landed
              </p>
              <h2 className="mt-1 text-2xl font-semibold tracking-tight text-slate-950 sm:text-3xl">
                New arrivals
              </h2>
            </div>
            <Link
              href="/products?sort=newest"
              className="inline-flex items-center gap-1 text-sm font-medium text-slate-600 hover:text-violet-700"
            >
              View all <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          <div className="mt-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
            {latest.map((product) => (
              <ProductCard key={product.id} product={toCard(product)} />
            ))}
          </div>
        </div>
      </section>

      {/* Newsletter */}
      <section className="mx-auto w-full max-w-7xl px-4 pb-4 sm:px-6 lg:px-8">
        <div className="rounded-3xl border border-slate-200 bg-white px-6 py-10 text-center sm:px-10">
          <h2 className="text-2xl font-semibold tracking-tight text-slate-950">
            Get first access to new drops
          </h2>
          <p className="mx-auto mt-2 max-w-md text-sm text-slate-500">
            One thoughtful email every other week. New arrivals, restocks and the
            occasional discount — never spam.
          </p>
          <form className="mx-auto mt-5 flex max-w-md flex-col gap-2 sm:flex-row">
            <input
              type="email"
              placeholder="you@example.com"
              className="h-11 flex-1 rounded-full border border-slate-200 px-4 text-sm outline-none focus:border-violet-300 focus:ring-2 focus:ring-violet-100"
              aria-label="Email address"
            />
            <button
              type="submit"
              className="h-11 rounded-full bg-slate-950 px-6 text-sm font-semibold text-white hover:bg-violet-700"
            >
              Subscribe
            </button>
          </form>
          <p className="mt-3 text-[11px] text-slate-400">
            Demo storefront — the newsletter form is illustrative.
          </p>
        </div>
      </section>
    </div>
  );
}
