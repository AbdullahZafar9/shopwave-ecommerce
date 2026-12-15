import { redirect } from "next/navigation";

import { AdminShell } from "@/components/layout/admin-shell";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const user = await getCurrentUser();

  if (!user) redirect("/login?next=/admin");
  if (user.role !== "ADMIN") redirect("/");

  const [pendingOrders, pendingReviews] = await Promise.all([
    prisma.order.count({
      where: { status: { in: ["PAID", "PROCESSING", "PENDING_PAYMENT"] } },
    }),
    prisma.review.count({ where: { status: "PENDING" } }),
  ]);

  return (
    <AdminShell
      user={{ name: user.name, email: user.email }}
      pendingOrders={pendingOrders}
      pendingReviews={pendingReviews}
    >
      {children}
    </AdminShell>
  );
}
