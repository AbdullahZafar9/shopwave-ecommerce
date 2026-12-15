import { requireApiRole } from "@/lib/auth";
import { handleApiError, jsonError, jsonOk, parseBody } from "@/lib/api";
import { prisma } from "@/lib/db";
import { wishlistSchema } from "@/lib/validators";

export async function GET() {
  const auth = await requireApiRole();
  if (auth.error) return auth.error;

  try {
    const items = await prisma.wishlistItem.findMany({
      where: { userId: auth.session.id },
      orderBy: { createdAt: "desc" },
      include: {
        product: {
          include: {
            category: { select: { name: true, slug: true } },
            images: { take: 1, orderBy: { sortOrder: "asc" }, select: { url: true } },
          },
        },
      },
    });

    return jsonOk({ items });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: Request) {
  const auth = await requireApiRole();
  if (auth.error) return auth.error;

  try {
    const { productId } = await parseBody(request, wishlistSchema);

    const product = await prisma.product.findFirst({
      where: { id: productId, isActive: true },
      select: { id: true },
    });

    if (!product) return jsonError("This product is no longer available.", 404);

    await prisma.wishlistItem.upsert({
      where: { userId_productId: { userId: auth.session.id, productId } },
      update: {},
      create: { userId: auth.session.id, productId },
    });

    return jsonOk({ added: true }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(request: Request) {
  const auth = await requireApiRole();
  if (auth.error) return auth.error;

  try {
    const { productId } = await parseBody(request, wishlistSchema);
    await prisma.wishlistItem.deleteMany({
      where: { userId: auth.session.id, productId },
    });
    return jsonOk({ removed: true });
  } catch (error) {
    return handleApiError(error);
  }
}
