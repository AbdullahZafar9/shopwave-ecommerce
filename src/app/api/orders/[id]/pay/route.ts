import { z } from "zod";

import { requireApiRole } from "@/lib/auth";
import { handleApiError, jsonError, jsonOk, parseBody } from "@/lib/api";
import { prisma, transaction } from "@/lib/db";
import { processSandboxPayment } from "@/lib/payments";

const paySchema = z.object({
  card: z
    .object({
      number: z.string().trim().min(12).max(23),
      expiry: z.string().trim().min(4).max(7),
      cvc: z.string().trim().min(3).max(4),
    })
    .optional(),
  jazzcashMobile: z.string().trim().optional(),
});

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const auth = await requireApiRole();
  if (auth.error) return auth.error;

  try {
    const { id } = await params;
    const body = await parseBody(request, paySchema);

    const order = await prisma.order.findUnique({
      where: { id },
      include: { payment: true },
    });

    if (!order) return jsonError("Order not found.", 404);
    if (order.userId !== auth.session.id) {
      return jsonError("You do not have access to this order.", 403);
    }
    if (order.status !== "PENDING_PAYMENT") {
      return jsonError("This order does not need another payment.", 409);
    }
    if (!order.payment || order.payment.provider === "COD") {
      return jsonError("This order cannot be paid online.", 409);
    }

    const result = processSandboxPayment({
      provider: order.payment.provider,
      amount: order.total,
      card: body.card,
      jazzcashMobile: body.jazzcashMobile,
    });

    if (result.status !== "PAID") {
      await prisma.payment.update({
        where: { orderId: order.id },
        data: {
          status: "FAILED",
          failureReason: result.failureReason ?? "Payment failed.",
        },
      });
      return jsonError(result.failureReason ?? "Payment failed.", 402);
    }

    const now = new Date();

    await transaction(async (tx) => {
      await tx.order.update({
        where: { id: order.id },
        data: { status: "PAID", paidAt: now },
      });
      await tx.payment.update({
        where: { orderId: order.id },
        data: {
          status: "PAID",
          transactionId: result.transactionId ?? null,
          cardLast4: result.cardLast4 ?? null,
          failureReason: null,
          paidAt: now,
        },
      });
      await tx.orderStatusHistory.create({
        data: {
          orderId: order.id,
          status: "PAID",
          note: `Payment completed via ${order.payment?.provider.toLowerCase()} sandbox.`,
          createdAt: now,
        },
      });
    });

    return jsonOk({ id: order.id, status: "PAID" });
  } catch (error) {
    return handleApiError(error);
  }
}
