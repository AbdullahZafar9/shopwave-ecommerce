import Link from "next/link";
import { Filter, PackageSearch, X } from "lucide-react";
import { Prisma } from "@prisma/client";

import { ProductCard, type ProductCardData } from "@/components/store/product-card";
import { SortSelect } from "@/components/store/sort-select";
import { EmptyState } from "@/components/shared/empty-state";
import { prisma } from "@/lib/db";
import { PAGE_SIZE } from "@/lib/constants";
import { formatCurrency } from "@/lib/format";

export const metadata = {
  title: "Shop all products",
  description: "Browse electronics, fashion, home, beauty and fitness essentials.",
};

type SearchParams = Record<string, string | string[] | undefined>;

function first(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

function buildQuery(params: SearchParams, overrides: Record<string, string | undefined>) {
  const search = new URLSearchParams();
  for (const [key, raw] of Object.entries(params)) {
    const value = first(raw);
    if (value) search.set(key, value);
  }
  for (const [key, value] of Object.entries(overrides)) {
    if (value === undefined) search.delete(key);
    else search.set(key, value);
  }
  const query = search.toString();
  return query ? `/products?${query}` : "/products";
}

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
  category: { name: string; slug: string };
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

export default async function ProductsPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const params = await searchParams;

  const q = first(params.q)?.trim() ?? "";
  const categorySlug = first(params.category);
  const min = Number(first(params.min) ?? "");
  const max = Number(first(params.max) ?? "");
  const rating = Number(first(params.rating) ?? "");
  const featured = first(params.featured) === "1";
  const inStock = first(params.stock) === "in";
  const sort = first(params.sort) ?? "newest";
  const page = Math.max(1, Number(first(params.page) ?? 1) || 1);

  const where: Prisma.ProductWhereInput = { isActive: true };

  if (q) {
    where.OR = [
      { name: { contains: q, mode: "insensitive" } },
      { description: { contains: q, mode: "insensitive" } },
      { sku: { contains: q, mode: "insensitive" } },
      { category: { name: { contains: q, mode: "insensitive" } } },
    ];
  }

  if (categorySlug) where.category = { slug: categorySlug };
  if (Number.isFinite(min) && min > 0) where.price = { ...(where.price as object), gte: min };
  if (Number.isFinite(max) && max > 0) where.price = { ...(where.price as object), lte: max };
  if (Number.isFinite(rating) && rating > 0) where.ratingAvg = { gte: rating };
  if (featured) where.isFeatured = true;
  if (inStock) where.stock = { gt: 0 };

  const orderBy: Prisma.ProductOrderByWithRelationInput =
    sort === "price-asc"
      ? { price: "asc" }
      : sort === "price-desc"
        ? { price: "desc" }
        : sort === "rating"
          ? { ratingAvg: "desc" }
          : sort === "name"
            ? { name: "asc" }
            : { createdAt: "desc" };

  const [total, products, categories] = await Promise.all([
    prisma.product.count({ where }),
    prisma.product.findMany({
      where,
      orderBy,
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
      include: {
        category: { select: { name: true, slug: true } },
        images: {
          orderBy: { sortOrder: "asc" },
          take: 1,
          select: { url: true },
        },
      },
    }),
    prisma.category.findMany({
      where: { isActive: true },
      orderBy: { sortOrder: "asc" },
      include: {
        _count: { select: { products: { where: { isActive: true } } } },
      },
    }),
  ]);

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const activeCategory = categories.find((category) => category.slug === categorySlug);
  const activeFilters = [q, categorySlug, min > 0, max > 0, rating > 0, featured, inStock].filter(
    Boolean,
  ).length;

  return (
    <div className="mx-auto w-full max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <nav className="flex items-center gap-1.5 text-xs text-slate-500">
        <Link href="/" className="hover:text-violet-700">Home</Link>
        <span>/</span>
        <span className="font-medium text-slate-700">
          {activeCategory?.name ?? (featured ? "Featured" : "All products")}
        </span>
      </nav>

      <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-950 sm:text-3xl">
            {activeCategory?.name ?? (featured ? "Featured picks" : "All products")}
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            {q ? (
              <>
                Results for <span className="font-medium text-slate-700">“{q}”</span> ·{" "}
              </>
            ) : null}
            {total} {total === 1 ? "product" : "products"}
            {activeFilters > 0 ? " matching your filters" : ""}
          </p>
        </div>
        <SortSelect value={sort} />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-[240px_1fr]">
        <aside className="lg:sticky lg:top-28 lg:self-start">
          <details className="group rounded-2xl border border-slate-200 bg-white p-4 lg:open:shadow-none lg:border-0 lg:bg-transparent lg:p-0">
            <summary className="flex cursor-pointer list-none items-center justify-between text-sm font-semibold text-slate-900 lg:hidden">
              <span className="inline-flex items-center gap-2">
                <Filter className="h-4 w-4" /> Filters
                {activeFilters > 1 ? (
                  <span className="rounded-full bg-violet-100 px-2 py-0.5 text-[10px] font-bold text-violet-700">
                    {activeFilters - (q ? 1 : 0)}
                  </span>
                ) : null}
              </span>
              <span className="text-xs font-normal text-slate-400 group-open:hidden">Show</span>
              <span className="hidden text-xs font-normal text-slate-400 group-open:inline">Hide</span>
            </summary>

            <form method="get" action="/products" className="mt-4 space-y-5 lg:mt-0">
              <input type="hidden" name="q" value={q} />
              {sort !== "newest" ? <input type="hidden" name="sort" value={sort} /> : null}

              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-slate-500">
                  Categories
                </p>
                <div className="mt-2.5 space-y-1">
                  <Link
                    href={buildQuery(params, { category: undefined, page: undefined })}
                    className={`flex items-center justify-between rounded-lg px-2.5 py-1.5 text-sm ${
                      !categorySlug
                        ? "bg-violet-50 font-medium text-violet-700"
                        : "text-slate-600 hover:bg-slate-50"
                    }`}
                  >
                    All products
                    <span className="text-[10px] text-slate-400">
                      {categories.reduce((sum, item) => sum + item._count.products, 0)}
                    </span>
                  </Link>
                  {categories.map((category) => (
                    <Link
                      key={category.id}
                      href={buildQuery(params, { category: category.slug, page: undefined })}
                      className={`flex items-center justify-between rounded-lg px-2.5 py-1.5 text-sm ${
                        categorySlug === category.slug
                          ? "bg-violet-50 font-medium text-violet-700"
                          : "text-slate-600 hover:bg-slate-50"
                      }`}
                    >
                      {category.name}
                      <span className="text-[10px] text-slate-400">
                        {category._count.products}
                      </span>
                    </Link>
                  ))}
                </div>
              </div>

              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-slate-500">
                  Price (Rs)
                </p>
                <div className="mt-2.5 flex items-center gap-2">
                  <input
                    type="number"
                    name="min"
                    min={0}
                    defaultValue={Number.isFinite(min) && min > 0 ? min : ""}
                    placeholder="Min"
                    className="h-9 w-full rounded-lg border border-slate-200 px-2.5 text-xs outline-none focus:border-violet-300 focus:ring-2 focus:ring-violet-100"
                  />
                  <span className="text-slate-300">–</span>
                  <input
                    type="number"
                    name="max"
                    min={0}
                    defaultValue={Number.isFinite(max) && max > 0 ? max : ""}
                    placeholder="Max"
                    className="h-9 w-full rounded-lg border border-slate-200 px-2.5 text-xs outline-none focus:border-violet-300 focus:ring-2 focus:ring-violet-100"
                  />
                </div>
                <p className="mt-1.5 text-[10px] text-slate-400">
                  From {formatCurrency(0)} to {formatCurrency(30_000)}+
                </p>
              </div>

              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-slate-500">
                  Customer rating
                </p>
                <select
                  name="rating"
                  defaultValue={rating > 0 ? String(rating) : ""}
                  className="mt-2.5 h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs outline-none focus:border-violet-300 focus:ring-2 focus:ring-violet-100"
                >
                  <option value="">Any rating</option>
                  <option value="4">4 stars &amp; up</option>
                  <option value="3">3 stars &amp; up</option>
                  <option value="2">2 stars &amp; up</option>
                </select>
              </div>

              <div className="space-y-2">
                <label className="flex items-center gap-2 text-sm text-slate-600">
                  <input
                    type="checkbox"
                    name="stock"
                    value="in"
                    defaultChecked={inStock}
                    className="h-4 w-4 rounded border-slate-300 text-violet-600 focus:ring-violet-200"
                  />
                  In stock only
                </label>
                <label className="flex items-center gap-2 text-sm text-slate-600">
                  <input
                    type="checkbox"
                    name="featured"
                    value="1"
                    defaultChecked={featured}
                    className="h-4 w-4 rounded border-slate-300 text-violet-600 focus:ring-violet-200"
                  />
                  Featured products
                </label>
              </div>

              <div className="flex items-center gap-2 pt-1">
                <button
                  type="submit"
                  className="h-9 flex-1 rounded-lg bg-slate-950 text-xs font-semibold text-white hover:bg-violet-700"
                >
                  Apply filters
                </button>
                {activeFilters > 0 ? (
                  <Link
                    href="/products"
                    className="inline-flex h-9 items-center gap-1 rounded-lg border border-slate-200 px-2.5 text-xs font-medium text-slate-600 hover:bg-slate-50"
                  >
                    <X className="h-3 w-3" /> Clear
                  </Link>
                ) : null}
              </div>
            </form>
          </details>
        </aside>

        <div>
          {products.length ? (
            <>
              <div className="grid grid-cols-2 gap-4 sm:grid-cols-2 xl:grid-cols-3">
                {products.map((product) => (
                  <ProductCard key={product.id} product={toCard(product)} />
                ))}
              </div>

              {totalPages > 1 ? (
                <nav className="mt-8 flex items-center justify-center gap-1.5">
                  {currentPage > 1 ? (
                    <Link
                      href={buildQuery(params, { page: String(currentPage - 1) })}
                      className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-600 hover:bg-slate-50"
                    >
                      Previous
                    </Link>
                  ) : null}
                  {Array.from({ length: totalPages }).map((_, index) => {
                    const pageNumber = index + 1;
                    return (
                      <Link
                        key={pageNumber}
                        href={buildQuery(params, { page: String(pageNumber) })}
                        className={`grid h-9 w-9 place-items-center rounded-lg border text-xs font-medium ${
                          pageNumber === currentPage
                            ? "border-slate-950 bg-slate-950 text-white"
                            : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                        }`}
                      >
                        {pageNumber}
                      </Link>
                    );
                  })}
                  {currentPage < totalPages ? (
                    <Link
                      href={buildQuery(params, { page: String(currentPage + 1) })}
                      className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-600 hover:bg-slate-50"
                    >
                      Next
                    </Link>
                  ) : null}
                </nav>
              ) : null}
            </>
          ) : (
            <EmptyState
              icon={PackageSearch}
              title="No products match those filters"
              description="Try a different search term, widen the price range or clear the filters to see everything in the store."
              action={
                <Link
                  href="/products"
                  className="rounded-lg bg-slate-950 px-4 py-2 text-xs font-semibold text-white hover:bg-violet-700"
                >
                  Clear filters
                </Link>
              }
            />
          )}
        </div>
      </div>
    </div>
  );
}
