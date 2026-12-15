import { requireApiRole } from "@/lib/auth";
import { handleApiError, jsonError, jsonOk, parseBody } from "@/lib/api";
import { prisma } from "@/lib/db";
import { productUpdateSchema } from "@/lib/validators";

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const auth = await requireApiRole(["ADMIN"]);
  if (auth.error) return auth.error;

  try {
    const { id } = await params;
    const payload = await parseBody(request, productUpdateSchema);
    const { images, ...rest } = payload;

    const existing = await prisma.product.findUnique({ where: { id }, select: { id: true } });
    if (!existing) return jsonError("Product not found.", 404);

    const product = await prisma.product.update({
      where: { id },
      data: {
        ...rest,
        ...(images
          ? {
              images: {
                deleteMany: {},
                create: images.map((url, index) => ({
                  url,
                  alt: rest.name ?? "Product image",
                  sortOrder: index,
                  isPrimary: index === 0,
                })),
              },
            }
          : {}),
      },
      include: {
        category: { select: { name: true } },
        images: { orderBy: { sortOrder: "asc" } },
      },
    });

    return jsonOk(product);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const auth = await requireApiRole(["ADMIN"]);
  if (auth.error) return auth.error;

  try {
    const { id } = await params;

    const product = await prisma.product.findUnique({ where: { id }, select: { id: true } });
    if (!product) return jsonError("Product not found.", 404);

    // Archive rather than delete: order history must keep referring to the
    // product row it captured at purchase time.
    await prisma.product.update({ where: { id }, data: { isActive: false } });

    return jsonOk({ success: true });
  } catch (error) {
    return handleApiError(error);
  }
}
