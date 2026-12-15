import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  BadgeCheck,
  ChevronRight,
  PackageCheck,
  RotateCcw,
  ShieldCheck,
  Truck,
} from "lucide-react";

import { ProductActions } from "@/components/store/product-actions";
import { ProductCard, type ProductCardData } from "@/components/store/product-card";
import { ProductGallery } from "@/components/store/product-gallery";
import { ReviewForm } from "@/components/store/review-form";
import { StarRating } from "@/components/shared/star-rating";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { PLACEHOLDER_IMAGE } from "@/lib/constants";
import { formatCurrency, formatDate } from "@/lib/format";

type PageProps = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const product = await prisma.product.findUnique({
    where: { slug },
    select: { name: true, description: true },
  });

  return {
    title: product?.name ?? "Product",
    description: product?.description.slice(0, 155) ?? undefined,
  };
}

export default async function ProductPage({ params }: PageProps) {
  const { slug } = await params;

  const product = await prisma.product.findFirst({
    where: { slug, isActive: true },
    include: {
      category: true,
      images: { orderBy: { sortOrder: "asc" } },
      reviews: {
        where: { status: "APPROVED" },
        orderBy: { createdAt: "desc" },
        include: { user: { select: { name: true } } },
      },
    },
  });

  if (!product) notFound();

  const user = await getCurrentUser();

  const [related, wishlisted, eligibleItem, existingReview] = await Promise.all([
    prisma.product.findMany({
      where: {
        isActive: true,
        categoryId: product.categoryId,
        id: { not: product.id },
      },
      include: {
        category: { select: { name: true } },
        images: { orderBy: { sortOrder: "asc" }, take: 1, select: { url: true } },
      },
      take: 4,
    }),
    user
      ? prisma.wishlistItem.findUnique({
          where: { userId_productId: { userId: user.id, productId: product.id } },
          select: { id: true },
        })
      : Promise.resolve(null),
    user
      ? prisma.orderItem.findFirst({
          where: {
            productId: product.id,
            review: null,
            order: { userId: user.id, status: "DELIVERED" },
          },
          select: { id: true },
        })
      : Promise.resolve(null),
    user
      ? prisma.review.findUnique({
          where: { productId_userId: { productId: product.id, userId: user.id } },
          select: { status: true },
        })
      : Promise.resolve(null),
  ]);

  const discount =
    product.compareAtPrice && product.compareAtPrice > product.price
      ? Math.round(((product.compareAtPrice - product.price) / product.compareAtPrice) * 100)
      : 0;

  const distribution = [5, 4, 3, 2, 1].map((stars) => {
    const count = product.reviews.filter((review) => review.rating === stars).length;
    return {
      stars,
      count,
      percent: product.reviews.length ? Math.round((count / product.reviews.length) * 100) : 0,
    };
  });

  const relatedCards: ProductCardData[] = related.map((item) => ({
    id: item.id,
    slug: item.slug,
    name: item.name,
    price: item.price,
    compareAtPrice: item.compareAtPrice,
    imageUrl: item.images[0]?.url ?? null,
    stock: item.stock,
    ratingAvg: item.ratingAvg,
    ratingCount: item.ratingCount,
    categoryName: item.category.name,
    isFeatured: item.isFeatured,
  }));

  return (
    <div className="mx-auto w-full max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <nav className="flex flex-wrap items-center gap-1.5 text-xs text-slate-500">
        <Link href="/" className="hover:text-violet-700">Home</Link>
        <ChevronRight className="h-3 w-3 text-slate-300" />
        <Link href="/products" className="hover:text-violet-700">Products</Link>
        <ChevronRight className="h-3 w-3 text-slate-300" />
        <Link
          href={`/products?category=${product.category.slug}`}
          className="hover:text-violet-700"
        >
          {product.category.name}
        </Link>
        <ChevronRight className="h-3 w-3 text-slate-300" />
        <span className="max-w-56 truncate font-medium text-slate-700">{product.name}</span>
      </nav>

      <div className="mt-5 grid gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:gap-12">
        <ProductGallery
          images={product.images.map((image) => ({
            id: image.id,
            url: image.url,
            alt: image.alt,
          }))}
          name={product.name}
        />

        <div>
          <div className="flex flex-wrap items-center gap-2">
            <Link
              href={`/products?category=${product.category.slug}`}
              className="text-[11px] font-semibold uppercase tracking-[0.16em] text-violet-600 hover:text-violet-800"
            >
              {product.category.name}
            </Link>
            {product.isFeatured ? (
              <span className="rounded-full bg-violet-50 px-2 py-0.5 text-[10px] font-semibold text-violet-700">
                Featured
              </span>
            ) : null}
            <span className="text-[10px] text-slate-400">SKU {product.sku}</span>
          </div>

          <h1 className="mt-2 text-3xl font-semibold tracking-tight text-slate-950 sm:text-4xl">
            {product.name}
          </h1>

          <div className="mt-3 flex items-center gap-3">
            <StarRating rating={product.ratingAvg} size="md" showValue count={product.ratingCount} />
            <a href="#reviews" className="text-xs text-slate-500 hover:text-violet-700">
              {product.reviews.length} {product.reviews.length === 1 ? "review" : "reviews"}
            </a>
          </div>

          <div className="mt-5 flex flex-wrap items-end gap-3">
            <span className="text-3xl font-semibold tracking-tight text-slate-950">
              {formatCurrency(product.price)}
            </span>
            {product.compareAtPrice && product.compareAtPrice > product.price ? (
              <>
                <span className="text-base text-slate-400 line-through">
                  {formatCurrency(product.compareAtPrice)}
                </span>
                <span className="rounded-full bg-rose-50 px-2 py-0.5 text-[11px] font-semibold text-rose-600">
                  Save {discount}%
                </span>
              </>
            ) : null}
          </div>
          <p className="mt-1 text-[11px] text-slate-400">Inclusive of all taxes</p>

          <p className="mt-5 text-sm leading-relaxed text-slate-600">{product.description}</p>

          <div className="mt-6">
            <ProductActions
              product={{
                id: product.id,
                slug: product.slug,
                name: product.name,
                price: product.price,
                imageUrl: product.images[0]?.url ?? PLACEHOLDER_IMAGE,
                stock: product.stock,
              }}
              isLoggedIn={Boolean(user)}
              initiallyWishlisted={Boolean(wishlisted)}
            />
          </div>

          <div className="mt-6 grid grid-cols-2 gap-3 rounded-2xl border border-slate-200 bg-slate-50/60 p-4 text-[11px] text-slate-600 sm:grid-cols-2">
            <span className="inline-flex items-center gap-2">
              <Truck className="h-4 w-4 text-violet-600" /> Free delivery over Rs 10,000
            </span>
            <span className="inline-flex items-center gap-2">
              <RotateCcw className="h-4 w-4 text-violet-600" /> 30-day easy returns
            </span>
            <span className="inline-flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-violet-600" /> Secure sandbox payments
            </span>
            <span className="inline-flex items-center gap-2">
              <PackageCheck className="h-4 w-4 text-violet-600" /> Genuine, checked stock
            </span>
          </div>

          <dl className="mt-6 divide-y divide-slate-100 border-y border-slate-100 text-xs">
            <div className="flex justify-between gap-4 py-2.5">
              <dt className="text-slate-500">Category</dt>
              <dd className="font-medium text-slate-800">{product.category.name}</dd>
            </div>
            <div className="flex justify-between gap-4 py-2.5">
              <dt className="text-slate-500">SKU</dt>
              <dd className="font-medium text-slate-800">{product.sku}</dd>
            </div>
            <div className="flex justify-between gap-4 py-2.5">
              <dt className="text-slate-500">Availability</dt>
              <dd className="font-medium text-slate-800">
                {product.stock > 0 ? `${product.stock} in stock` : "Out of stock"}
              </dd>
            </div>
            <div className="flex justify-between gap-4 py-2.5">
              <dt className="text-slate-500">Payment options</dt>
              <dd className="font-medium text-slate-800">Card · JazzCash · COD</dd>
            </div>
          </dl>
        </div>
      </div>

      {/* Reviews */}
      <section id="reviews" className="mt-16 scroll-mt-28">
        <div className="grid gap-8 lg:grid-cols-[320px_1fr]">
          <div className="rounded-2xl border border-slate-200 bg-white p-6">
            <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-slate-500">
              Customer reviews
            </p>
            <div className="mt-3 flex items-end gap-3">
              <span className="text-5xl font-semibold tracking-tight text-slate-950">
                {product.ratingAvg > 0 ? product.ratingAvg.toFixed(1) : "—"}
              </span>
              <div className="pb-1.5">
                <StarRating rating={product.ratingAvg} size="md" />
                <p className="mt-1 text-xs text-slate-500">
                  Based on {product.ratingCount}{" "}
                  {product.ratingCount === 1 ? "review" : "reviews"}
                </p>
              </div>
            </div>

            <div className="mt-5 space-y-2">
              {distribution.map((row) => (
                <div key={row.stars} className="flex items-center gap-2 text-[11px]">
                  <span className="w-8 text-slate-500">{row.stars} ★</span>
                  <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-100">
                    <div
                      className="h-full rounded-full bg-amber-400"
                      style={{ width: `${row.percent}%` }}
                    />
                  </div>
                  <span className="w-6 text-right text-slate-400">{row.count}</span>
                </div>
              ))}
            </div>

            <div className="mt-5 border-t border-slate-100 pt-4">
              {eligibleItem ? (
                <ReviewForm productId={product.id} orderItemId={eligibleItem.id} />
              ) : existingReview ? (
                <div className="rounded-lg bg-slate-50 px-3 py-2.5 text-[11px] leading-relaxed text-slate-500">
                  You reviewed this product. Status:{" "}
                  <span className="font-semibold text-slate-700">
                    {existingReview.status.toLowerCase()}
                  </span>
                  .
                </div>
              ) : user ? (
                <p className="text-[11px] leading-relaxed text-slate-500">
                  Reviews are open to verified buyers. Once an order containing this
                  product is delivered, you can review it here.
                </p>
              ) : (
                <p className="text-[11px] leading-relaxed text-slate-500">
                  <Link href={`/login?next=/products/${product.slug}`} className="font-semibold text-violet-700 hover:underline">
                    Sign in
                  </Link>{" "}
                  to review this product after a delivered order.
                </p>
              )}
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between">
              <h2 className="text-xl font-semibold tracking-tight text-slate-950">
                What customers say
              </h2>
              <span className="inline-flex items-center gap-1 text-[11px] text-emerald-700">
                <BadgeCheck className="h-3.5 w-3.5" /> Verified purchases
              </span>
            </div>

            {product.reviews.length ? (
              <ul className="mt-4 space-y-4">
                {product.reviews.map((review) => (
                  <li
                    key={review.id}
                    className="rounded-2xl border border-slate-200 bg-white p-5"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <StarRating rating={review.rating} size="sm" />
                        <p className="mt-1.5 text-sm font-semibold text-slate-900">
                          {review.title}
                        </p>
                      </div>
                      <span className="text-[11px] text-slate-400">
                        {formatDate(review.createdAt)}
                      </span>
                    </div>
                    <p className="mt-2 text-sm leading-relaxed text-slate-600">
                      {review.comment}
                    </p>
                    <p className="mt-3 text-[11px] font-medium text-slate-500">
                      {review.user.name} · Verified buyer
                    </p>
                  </li>
                ))}
              </ul>
            ) : (
              <div className="mt-4 rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
                <p className="text-sm font-semibold text-slate-900">No reviews yet</p>
                <p className="mt-1 text-xs text-slate-500">
                  Be the first verified buyer to share your experience.
                </p>
              </div>
            )}
          </div>
        </div>
      </section>

      {relatedCards.length ? (
        <section className="mt-16">
          <div className="flex items-end justify-between gap-4">
            <h2 className="text-xl font-semibold tracking-tight text-slate-950 sm:text-2xl">
              You might also like
            </h2>
            <Link
              href={`/products?category=${product.category.slug}`}
              className="text-sm font-medium text-slate-600 hover:text-violet-700"
            >
              More in {product.category.name}
            </Link>
          </div>
          <div className="mt-5 grid grid-cols-2 gap-4 lg:grid-cols-4">
            {relatedCards.map((item) => (
              <ProductCard key={item.id} product={item} />
            ))}
          </div>
        </section>
      ) : null}
    </div>
  );
}
