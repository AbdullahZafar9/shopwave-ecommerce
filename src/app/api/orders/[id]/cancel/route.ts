import { requireApiRole } from "@/lib/auth";
import { handleApiError, jsonError, jsonOk } from "@/lib/api";
import { prisma, transaction } from "@/lib/db";

const CANCELLABLE = ["PENDING_PAYMENT", "PAID", "PROCESSING"];

export async function POST(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const auth = await requireApiRole();
  if (auth.error) return auth.error;

  try {
    const { id } = await params;

    const order = await prisma.order.findUnique({
      where: { id },
      include: { items: true, payment: true },
    });

    if (!order) return jsonError("Order not found.", 404);
    if (order.userId !== auth.session.id && auth.session.role !== "ADMIN") {
      return jsonError("You do not have access to this order.", 403);
    }
    if (!CANCELLABLE.includes(order.status)) {
      return jsonError("This order can no longer be cancelled.", 409);
    }

    const wasPaid = order.payment?.status === "PAID";
    const nextStatus = wasPaid ? "REFUNDED" : "CANCELLED";
    const now = new Date();

    await transaction(async (tx) => {
      await tx.order.update({
        where: { id: order.id },
        data: {
          status: nextStatus,
          cancelledAt: now,
        },
      });

      for (const item of order.items) {
        await tx.product.update({
          where: { id: item.productId },
          data: { stock: { increment: item.quantity } },
        });
      }

      if (order.payment) {
        await tx.payment.update({
          where: { orderId: order.id },
          data: wasPaid
            ? { status: "REFUNDED" }
            : {
                status: "FAILED",
                failureReason: "Order cancelled before payment was captured.",
              },
        });
      }

      await tx.orderStatusHistory.create({
        data: {
          orderId: order.id,
          status: nextStatus,
          changedById: auth.session.id,
          note: wasPaid
            ? "Cancelled by the customer; sandbox refund issued and stock released."
            : "Cancelled by the customer; reserved stock released.",
          createdAt: now,
        },
      });
    });

    return jsonOk({ id: order.id, status: nextStatus });
  } catch (error) {
    return handleApiError(error);
  }
}
