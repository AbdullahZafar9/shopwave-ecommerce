import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { CartProvider } from "@/lib/cart";
import { StoreFooter } from "@/components/layout/store-footer";
import { StoreHeader } from "@/components/layout/store-header";

export default async function StoreLayout({ children }: { children: React.ReactNode }) {
  const user = await getCurrentUser();

  let categories: Array<{ name: string; slug: string }> = [];
  let wishlistCount = 0;

  try {
    const [categoryRows, count] = await Promise.all([
      prisma.category.findMany({
        where: { isActive: true },
        orderBy: { sortOrder: "asc" },
        select: { name: true, slug: true },
      }),
      user
        ? prisma.wishlistItem.count({ where: { userId: user.id } })
        : Promise.resolve(0),
    ]);
    categories = categoryRows;
    wishlistCount = count;
  } catch (error) {
    console.error("Storefront shell could not load categories:", error);
  }

  return (
    <CartProvider>
      <div className="flex min-h-screen flex-col">
        <StoreHeader
          user={
            user
              ? {
                  id: user.id,
                  name: user.name,
                  email: user.email,
                  role: user.role,
                }
              : null
          }
          categories={categories}
          wishlistCount={wishlistCount}
        />
        <main className="flex-1">{children}</main>
        <StoreFooter />
      </div>
    </CartProvider>
  );
}
