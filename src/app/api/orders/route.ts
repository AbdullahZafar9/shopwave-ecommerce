import { Order, OrderStatus, Prisma } from "@prisma/client";

import { requireApiRole } from "@/lib/auth";
import { handleApiError, jsonError, jsonOk, parseBody } from "@/lib/api";
import { FREE_SHIPPING_THRESHOLD, SHIPPING_FEE } from "@/lib/constants";
import { prisma, transaction } from "@/lib/db";
import { processSandboxPayment } from "@/lib/payments";
import { orderCreateSchema } from "@/lib/validators";

async function nextOrderNumber(tx: Prisma.TransactionClient) {
  const year = new Date().getFullYear();
  let sequence = (await tx.order.count()) + 1;

  for (let attempt = 0; attempt < 50; attempt += 1) {
    const candidate = `SW-${year}-${String(sequence).padStart(4, "0")}`;
    const exists = await tx.order.findUnique({
      where: { orderNumber: candidate },
      select: { id: true },
    });
    if (!exists) return candidate;
    sequence += 1;
  }

  return `SW-${year}-${Date.now().toString().slice(-6)}`;
}

export async function GET() {
  const auth = await requireApiRole();
  if (auth.error) return auth.error;

  try {
    const orders = await prisma.order.findMany({
      where: { userId: auth.session.id },
      orderBy: { placedAt: "desc" },
      include: {
        items: true,
        payment: true,
        _count: { select: { items: true } },
      },
    });

    return jsonOk({ items: orders });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: Request) {
  const auth = await requireApiRole(["CUSTOMER", "ADMIN"]);
  if (auth.error) return auth.error;

  try {
    const body = await parseBody(request, orderCreateSchema);

    const user = await prisma.user.findUnique({
      where: { id: auth.session.id },
      select: { id: true },
    });
    if (!user) return jsonError("Your account could not be found.", 401);

    const productIds = [...new Set(body.items.map((item) => item.productId))];
    const products = await prisma.product.findMany({
      where: { id: { in: productIds }, isActive: true },
      include: {
        images: { take: 1, orderBy: { sortOrder: "asc" }, select: { url: true } },
      },
    });
    const productMap = new Map(products.map((product) => [product.id, product]));

    for (const item of body.items) {
      const product = productMap.get(item.productId);
      if (!product) {
        return jsonError("One of the products in your bag is no longer available.", 409);
      }
      if (product.stock < item.quantity) {
        return jsonError(
          `Only ${product.stock} ${product.stock === 1 ? "unit" : "units"} of ${product.name} left in stock.`,
          409,
        );
      }
    }

    const lineItems = body.items.map((item) => {
      const product = productMap.get(item.productId)!;
      return {
        productId: product.id,
        productName: product.name,
        productSku: product.sku,
        imageUrl: product.images[0]?.url ?? null,
        unitPrice: product.price,
        quantity: item.quantity,
        lineTotal: product.price * item.quantity,
      };
    });

    const subtotal = lineItems.reduce((sum, item) => sum + item.lineTotal, 0);
    const shippingFee = subtotal >= FREE_SHIPPING_THRESHOLD ? 0 : SHIPPING_FEE;
    const total = subtotal + shippingFee;
    const now = new Date();

    const paymentResult = processSandboxPayment({
      provider: body.provider,
      amount: total,
      card: body.card,
      jazzcashMobile: body.jazzcashMobile,
    });

    if (body.provider !== "COD" && paymentResult.status !== "PAID") {
      return jsonError(paymentResult.failureReason ?? "Payment could not be completed.", 402);
    }

    const isCod = body.provider === "COD";
    const orderStatus = isCod ? OrderStatus.PROCESSING : OrderStatus.PAID;
    const paidAt = isCod ? null : now;

    const result = await transaction<
      { ok: true; order: Order } | { ok: false; error: string }
    >(async (tx) => {
      for (const item of body.items) {
        const updated = await tx.product.updateMany({
          where: {
            id: item.productId,
            isActive: true,
            stock: { gte: item.quantity },
          },
          data: { stock: { decrement: item.quantity } },
        });

        if (updated.count === 0) {
          return {
            ok: false,
            error:
              "Stock changed while you were checking out. Please review your bag and try again.",
          };
        }
      }

      const orderNumber = await nextOrderNumber(tx);

      const order = await tx.order.create({
        data: {
          orderNumber,
          userId: user.id,
          status: orderStatus,
          subtotal,
          shippingFee,
          discount: 0,
          total,
          currency: "PKR",
          shipFullName: body.shipping.fullName,
          shipPhone: body.shipping.phone,
          shipLine1: body.shipping.line1,
          shipLine2: body.shipping.line2,
          shipCity: body.shipping.city,
          shipState: body.shipping.state,
          shipPostalCode: body.shipping.postalCode,
          shipCountry: body.shipping.country,
          notes: body.notes,
          placedAt: now,
          paidAt,
          items: { create: lineItems },
          payment: {
            create: {
              provider: body.provider,
              status: isCod ? "PENDING" : "PAID",
              amount: total,
              currency: "PKR",
              transactionId: paymentResult.transactionId ?? null,
              cardLast4: paymentResult.cardLast4 ?? null,
              paidAt,
            },
          },
          statusHistory: {
            create: [
              {
                status: OrderStatus.PENDING_PAYMENT,
                note: "Order placed from the storefront.",
                createdAt: now,
              },
              ...(isCod
                ? [
                    {
                      status: OrderStatus.PROCESSING,
                      note: "Cash on delivery confirmed; awaiting dispatch.",
                      createdAt: now,
                    },
                  ]
                : [
                    {
                      status: OrderStatus.PAID,
                      note:
                        body.provider === "JAZZCASH"
                          ? "Payment confirmed via JazzCash sandbox."
                          : "Payment confirmed via Stripe sandbox.",
                      createdAt: now,
                    },
                  ]),
            ],
          },
        },
      });

      if (body.saveAddress) {
        const existing = await tx.address.findFirst({
          where: {
            userId: user.id,
            line1: body.shipping.line1,
            city: body.shipping.city,
          },
          select: { id: true },
        });

        if (!existing) {
          const addressCount = await tx.address.count({ where: { userId: user.id } });
          await tx.address.create({
            data: {
              userId: user.id,
              label: "Home",
              fullName: body.shipping.fullName,
              phone: body.shipping.phone,
              line1: body.shipping.line1,
              line2: body.shipping.line2,
              city: body.shipping.city,
              state: body.shipping.state,
              postalCode: body.shipping.postalCode,
              country: body.shipping.country,
              isDefault: addressCount === 0,
            },
          });
        }
      }

      return { ok: true, order };
    });

    if (!result.ok) return jsonError(result.error, 409);

    return jsonOk(
      {
        id: result.order.id,
        orderNumber: result.order.orderNumber,
        status: result.order.status,
        total: result.order.total,
      },
      { status: 201 },
    );
  } catch (error) {
    return handleApiError(error);
  }
}
