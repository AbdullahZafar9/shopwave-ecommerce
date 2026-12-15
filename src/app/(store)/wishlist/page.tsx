import { redirect } from "next/navigation";

import { WishlistGrid } from "@/components/store/wishlist-grid";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import type { ProductCardData } from "@/components/store/product-card";

export const metadata = {
  title: "Wishlist",
};

export default async function WishlistPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");

  const rows = await prisma.wishlistItem.findMany({
    where: { userId: user.id },
    orderBy: { createdAt: "desc" },
    include: {
      product: {
        include: {
          category: { select: { name: true } },
          images: { take: 1, orderBy: { sortOrder: "asc" }, select: { url: true } },
        },
      },
    },
  });

  const items = rows
    .filter((row) => row.product.isActive)
    .map((row) => {
      const product: ProductCardData = {
        id: row.product.id,
        slug: row.product.slug,
        name: row.product.name,
        price: row.product.price,
        compareAtPrice: row.product.compareAtPrice,
        imageUrl: row.product.images[0]?.url ?? null,
        stock: row.product.stock,
        ratingAvg: row.product.ratingAvg,
        ratingCount: row.product.ratingCount,
        categoryName: row.product.category.name,
        isFeatured: row.product.isFeatured,
      };

      return { id: row.id, productId: row.productId, product };
    });

  return (
    <div className="mx-auto w-full max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="mb-6">
        <h1 className="text-2xl font-semibold tracking-tight text-slate-950 sm:text-3xl">
          Wishlist
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          {items.length} saved {items.length === 1 ? "product" : "products"}. Move them
          to your bag whenever you are ready.
        </p>
      </div>
      <WishlistGrid initialItems={items} />
    </div>
  );
}
