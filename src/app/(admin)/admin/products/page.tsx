import { ProductsClient, type AdminProduct } from "./products-client";
import { prisma } from "@/lib/db";

export const metadata = {
  title: "Products",
};

export default async function AdminProductsPage() {
  const [products, categories] = await Promise.all([
    prisma.product.findMany({
      orderBy: { createdAt: "desc" },
      include: {
        category: { select: { id: true, name: true } },
        images: { orderBy: { sortOrder: "asc" }, select: { url: true } },
        _count: { select: { orderItems: true } },
      },
    }),
    prisma.category.findMany({
      where: { isActive: true },
      orderBy: { sortOrder: "asc" },
      select: { id: true, name: true },
    }),
  ]);

  const rows: AdminProduct[] = products.map((product) => ({
    id: product.id,
    name: product.name,
    sku: product.sku,
    slug: product.slug,
    categoryId: product.categoryId,
    categoryName: product.category.name,
    price: product.price,
    compareAtPrice: product.compareAtPrice,
    stock: product.stock,
    description: product.description,
    isActive: product.isActive,
    isFeatured: product.isFeatured,
    ratingAvg: product.ratingAvg,
    ratingCount: product.ratingCount,
    imageUrls: product.images.map((image) => image.url),
    orderCount: product._count.orderItems,
  }));

  return <ProductsClient products={rows} categories={categories} />;
}
