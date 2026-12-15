import { Role } from "@prisma/client";

import { createSessionCookie, hashPassword } from "@/lib/auth";
import { handleApiError, jsonError, jsonOk, parseBody } from "@/lib/api";
import { prisma } from "@/lib/db";
import { registerSchema } from "@/lib/validators";

export async function POST(request: Request) {
  try {
    const { name, email, phone, password } = await parseBody(request, registerSchema);

    const existing = await prisma.user.findUnique({
      where: { email },
      select: { id: true },
    });

    if (existing) {
      return jsonError("An account with this email already exists. Try signing in.", 409);
    }

    const user = await prisma.user.create({
      data: {
        name,
        email,
        phone,
        passwordHash: await hashPassword(password),
        role: Role.CUSTOMER,
      },
      select: { id: true, name: true, email: true, role: true },
    });

    await createSessionCookie({
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
    });

    return jsonOk(user, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
