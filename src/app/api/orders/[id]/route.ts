import { requireApiRole } from "@/lib/auth";
import { handleApiError, jsonError, jsonOk } from "@/lib/api";
import { prisma } from "@/lib/db";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const auth = await requireApiRole();
  if (auth.error) return auth.error;

  try {
    const { id } = await params;

    const order = await prisma.order.findUnique({
      where: { id },
      include: {
        items: true,
        payment: true,
        statusHistory: { orderBy: { createdAt: "asc" } },
      },
    });

    if (!order) return jsonError("Order not found.", 404);
    if (order.userId !== auth.session.id && auth.session.role !== "ADMIN") {
      return jsonError("You do not have access to this order.", 403);
    }

    return jsonOk(order);
  } catch (error) {
    return handleApiError(error);
  }
}
