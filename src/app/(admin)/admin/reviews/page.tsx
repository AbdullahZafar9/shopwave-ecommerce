import { prisma } from "@/lib/db";
import { ReviewsClient, type AdminReview } from "./reviews-client";

export const metadata = {
  title: "Reviews",
};

export default async function AdminReviewsPage() {
  const reviews = await prisma.review.findMany({
    orderBy: { createdAt: "desc" },
    include: {
      user: { select: { name: true, email: true } },
      product: { select: { name: true, slug: true } },
      orderItem: {
        select: {
          order: { select: { orderNumber: true } },
        },
      },
    },
  });

  const rows: AdminReview[] = reviews.map((review) => ({
    id: review.id,
    rating: review.rating,
    title: review.title,
    comment: review.comment,
    status: review.status,
    createdAt: review.createdAt.toISOString(),
    customer: review.user,
    product: review.product,
    orderNumber: review.orderItem?.order.orderNumber ?? null,
  }));

  return <ReviewsClient reviews={rows} />;
}
