import { requireApiRole } from "@/lib/auth";
import { handleApiError, jsonError, jsonOk, parseBody } from "@/lib/api";
import { prisma } from "@/lib/db";
import { recalculateProductRating } from "@/lib/reviews";
import { reviewModerationSchema } from "@/lib/validators";

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const auth = await requireApiRole(["ADMIN"]);
  if (auth.error) return auth.error;

  try {
    const { id } = await params;
    const { status } = await parseBody(request, reviewModerationSchema);

    const existing = await prisma.review.findUnique({
      where: { id },
      select: { id: true, productId: true },
    });

    if (!existing) return jsonError("Review not found.", 404);

    const review = await prisma.review.update({
      where: { id },
      data: { status },
      include: {
        user: { select: { name: true, email: true } },
        product: { select: { name: true, slug: true } },
      },
    });

    const rating = await recalculateProductRating(existing.productId);

    return jsonOk({ review, rating });
  } catch (error) {
    return handleApiError(error);
  }
}
