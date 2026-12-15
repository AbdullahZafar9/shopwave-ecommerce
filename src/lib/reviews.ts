import { prisma } from "@/lib/db";

/**
 * Reviews only count towards a product's rating once they are approved, so the
 * denormalised ratingAvg/ratingCount columns must be recomputed whenever a
 * review is approved, rejected or removed.
 */
export async function recalculateProductRating(productId: string) {
  const approved = await prisma.review.findMany({
    where: { productId, status: "APPROVED" },
    select: { rating: true },
  });

  const ratingCount = approved.length;
  const ratingAvg = ratingCount
    ? Math.round((approved.reduce((sum, review) => sum + review.rating, 0) / ratingCount) * 10) / 10
    : 0;

  await prisma.product.update({
    where: { id: productId },
    data: { ratingAvg, ratingCount },
  });

  return { ratingAvg, ratingCount };
}
