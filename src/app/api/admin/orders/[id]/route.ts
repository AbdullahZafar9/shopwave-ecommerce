import { Prisma } from "@prisma/client";

import { requireApiRole } from "@/lib/auth";
import { handleApiError, jsonError, jsonOk, parseBody } from "@/lib/api";
import { prisma, transaction } from "@/lib/db";
import { canTransition, nextStatuses } from "@/lib/order-status";
import { orderStatusSchema } from "@/lib/validators";

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const auth = await requireApiRole(["ADMIN"]);
  if (auth.error) return auth.error;

  try {
    const { id } = await params;
    const { status, note } = await parseBody(request, orderStatusSchema);

    const order = await prisma.order.findUnique({
      where: { id },
      include: { items: true, payment: true },
    });

    if (!order) return jsonError("Order not found.", 404);

    if (order.status !== status && !canTransition(order.status, status)) {
      return jsonError(
        `Cannot move an order from ${order.status.toLowerCase().replaceAll("_", " ")} to ${status
          .toLowerCase()
          .replaceAll("_", " ")}. Allowed: ${
          nextStatuses(order.status).join(", ") || "none"
        }.`,
        409,
      );
    }

    const now = new Date();
    const data: Prisma.OrderUpdateInput = { status };

    if (status === "PAID" && !order.paidAt) data.paidAt = now;
    if (status === "SHIPPED" && !order.shippedAt) data.shippedAt = now;
    if (status === "DELIVERED" && !order.deliveredAt) data.deliveredAt = now;
    if ((status === "CANCELLED" || status === "REFUNDED") && !order.cancelledAt) {
      data.cancelledAt = now;
    }

    let paymentData: Prisma.PaymentUpdateInput | null = null;

    if (status === "PAID" && order.payment) {
      paymentData = { status: "PAID", paidAt: now, failureReason: null };
    } else if (
      status === "DELIVERED" &&
      order.payment?.provider === "COD" &&
      order.payment.status === "PENDING"
    ) {
      paymentData = { status: "PAID", paidAt: now };
    } else if (status === "REFUNDED" && order.payment) {
      paymentData = { status: "REFUNDED" };
    } else if (status === "CANCELLED" && order.payment?.status === "PAID") {
      paymentData = { status: "REFUNDED" };
    } else if (status === "CANCELLED" && order.payment?.status === "PENDING") {
      paymentData = {
        status: "FAILED",
        failureReason: "Order cancelled before dispatch.",
      };
    }

    await transaction(async (tx) => {
      await tx.order.update({ where: { id }, data });

      if (status === "CANCELLED" || status === "REFUNDED") {
        for (const item of order.items) {
          await tx.product.update({
            where: { id: item.productId },
            data: { stock: { increment: item.quantity } },
          });
        }
      }

      if (paymentData && order.payment) {
        await tx.payment.update({ where: { orderId: id }, data: paymentData });
      }

      await tx.orderStatusHistory.create({
        data: {
          orderId: id,
          status,
          changedById: auth.session.id,
          note:
            note ??
            `Status updated to ${status.toLowerCase().replaceAll("_", " ")} by an administrator.`,
          createdAt: now,
        },
      });
    });

    return jsonOk({ id, status });
  } catch (error) {
    return handleApiError(error);
  }
}
