import { requireApiRole } from "@/lib/auth";
import { handleApiError, jsonOk, parseBody } from "@/lib/api";
import { prisma } from "@/lib/db";
import { customerUpdateSchema } from "@/lib/validators";

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const auth = await requireApiRole(["ADMIN"]);
  if (auth.error) return auth.error;

  try {
    const { id } = await params;
    const payload = await parseBody(request, customerUpdateSchema);

    const customer = await prisma.user.update({
      where: { id },
      data: payload,
      select: {
        id: true,
        name: true,
        email: true,
        phone: true,
        role: true,
        isActive: true,
      },
    });

    return jsonOk(customer);
  } catch (error) {
    return handleApiError(error);
  }
}
