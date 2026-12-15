import { requireApiRole } from "@/lib/auth";
import { handleApiError, jsonError, jsonOk, parseBody } from "@/lib/api";
import { prisma } from "@/lib/db";
import { reviewSchema } from "@/lib/validators";

export async function POST(request: Request) {
  const auth = await requireApiRole(["CUSTOMER", "ADMIN"]);
  if (auth.error) return auth.error;

  try {
    const payload = await parseBody(request, reviewSchema);

    const orderItem = await prisma.orderItem.findUnique({
      where: { id: payload.orderItemId },
      select: {
        id: true,
        productId: true,
        order: { select: { userId: true, status: true, orderNumber: true } },
      },
    });

    if (!orderItem) return jsonError("We could not find that purchase.", 404);
    if (orderItem.order.userId !== auth.session.id) {
      return jsonError("You can only review products you bought.", 403);
    }
    if (orderItem.order.status !== "DELIVERED") {
      return jsonError("Reviews open once your order is delivered.", 409);
    }
    if (orderItem.productId !== payload.productId) {
      return jsonError("That purchase does not match this product.", 400);
    }

    const existing = await prisma.review.findUnique({
      where: {
        productId_userId: { productId: payload.productId, userId: auth.session.id },
      },
      select: { id: true },
    });

    if (existing) {
      return jsonError("You have already reviewed this product.", 409);
    }

    const review = await prisma.review.create({
      data: {
        productId: payload.productId,
        userId: auth.session.id,
        orderItemId: payload.orderItemId,
        rating: payload.rating,
        title: payload.title,
        comment: payload.comment,
        status: "PENDING",
      },
      select: { id: true, status: true },
    });

    return jsonOk(review, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
