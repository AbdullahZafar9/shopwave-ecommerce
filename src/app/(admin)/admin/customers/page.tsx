import { prisma } from "@/lib/db";
import { CustomersClient, type AdminCustomer } from "./customers-client";

export const metadata = {
  title: "Customers",
};

export default async function AdminCustomersPage() {
  const users = await prisma.user.findMany({
    where: { role: "CUSTOMER" },
    orderBy: { createdAt: "desc" },
    include: {
      orders: {
        select: { total: true, status: true, placedAt: true },
      },
      _count: { select: { reviews: true, wishlist: true } },
    },
  });

  const rows: AdminCustomer[] = users.map((user) => {
    const paid = user.orders.filter((order) =>
      ["PAID", "PROCESSING", "SHIPPED", "DELIVERED"].includes(order.status),
    );
    const lastOrder = user.orders
      .map((order) => order.placedAt)
      .sort((a, b) => b.getTime() - a.getTime())[0];

    return {
      id: user.id,
      name: user.name,
      email: user.email,
      phone: user.phone,
      isActive: user.isActive,
      joinedAt: user.createdAt.toISOString(),
      lastLoginAt: user.lastLoginAt?.toISOString() ?? null,
      orderCount: user.orders.length,
      totalSpent: paid.reduce((sum, order) => sum + order.total, 0),
      lastOrderAt: lastOrder?.toISOString() ?? null,
      reviewCount: user._count.reviews,
      wishlistCount: user._count.wishlist,
    };
  });

  return <CustomersClient customers={rows} />;
}
