import { requireApiRole } from "@/lib/auth";
import { handleApiError, jsonOk, parseBody } from "@/lib/api";
import { prisma } from "@/lib/db";
import { slugify } from "@/lib/slug";
import { productSchema } from "@/lib/validators";

export async function POST(request: Request) {
  const auth = await requireApiRole(["ADMIN"]);
  if (auth.error) return auth.error;

  try {
    const payload = await parseBody(request, productSchema);
    const { images, ...rest } = payload;

    const base = slugify(payload.name) || `product-${Date.now()}`;
    let slug = base;
    let suffix = 2;
    while (await prisma.product.findUnique({ where: { slug }, select: { id: true } })) {
      slug = `${base}-${suffix}`;
      suffix += 1;
    }

    const product = await prisma.product.create({
      data: {
        ...rest,
        slug,
        images: {
          create: images.map((url, index) => ({
            url,
            alt: payload.name,
            sortOrder: index,
            isPrimary: index === 0,
          })),
        },
      },
      include: {
        category: { select: { name: true } },
        images: { orderBy: { sortOrder: "asc" } },
      },
    });

    return jsonOk(product, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
