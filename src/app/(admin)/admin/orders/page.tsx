import { prisma } from "@/lib/db";
import { OrdersClient, type AdminOrder } from "./orders-client";

export const metadata = {
  title: "Orders",
};

export default async function AdminOrdersPage({
  searchParams,
}: {
  searchParams: Promise<{ order?: string }>;
}) {
  const { order: initialOrderId } = await searchParams;

  const orders = await prisma.order.findMany({
    orderBy: { placedAt: "desc" },
    include: {
      user: { select: { name: true, email: true, phone: true } },
      items: { orderBy: { createdAt: "asc" } },
      payment: true,
      statusHistory: {
        orderBy: { createdAt: "asc" },
        include: { changedBy: { select: { name: true } } },
      },
    },
  });

  const rows: AdminOrder[] = orders.map((order) => ({
    id: order.id,
    orderNumber: order.orderNumber,
    status: order.status,
    placedAt: order.placedAt.toISOString(),
    subtotal: order.subtotal,
    shippingFee: order.shippingFee,
    total: order.total,
    notes: order.notes,
    customer: order.user,
    ship: {
      fullName: order.shipFullName,
      phone: order.shipPhone,
      line1: order.shipLine1,
      line2: order.shipLine2,
      city: order.shipCity,
      state: order.shipState,
      postalCode: order.shipPostalCode,
      country: order.shipCountry,
    },
    payment: order.payment
      ? {
          provider: order.payment.provider,
          status: order.payment.status,
          transactionId: order.payment.transactionId,
          cardLast4: order.payment.cardLast4,
          failureReason: order.payment.failureReason,
        }
      : null,
    items: order.items.map((item) => ({
      id: item.id,
      productName: item.productName,
      productSku: item.productSku,
      imageUrl: item.imageUrl,
      quantity: item.quantity,
      unitPrice: item.unitPrice,
      lineTotal: item.lineTotal,
    })),
    history: order.statusHistory.map((entry) => ({
      id: entry.id,
      status: entry.status,
      note: entry.note,
      createdAt: entry.createdAt.toISOString(),
      changedBy: entry.changedBy?.name ?? null,
    })),
  }));

  return (
    <OrdersClient
      orders={rows}
      initialOrderId={
        initialOrderId && rows.some((row) => row.id === initialOrderId) ? initialOrderId : null
      }
    />
  );
}
