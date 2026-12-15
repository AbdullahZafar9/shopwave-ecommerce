import {
  PrismaClient,
  Role,
  OrderStatus,
  PaymentProvider,
  PaymentStatus,
  ReviewStatus,
} from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

const now = new Date();
const days = (n: number) => new Date(now.getTime() + n * 86_400_000);
const monthsAgo = (n: number, day = 15, hour = 12) =>
  new Date(now.getFullYear(), now.getMonth() - n, day, hour, 0, 0, 0);

const categories = [
  {
    name: "Electronics",
    slug: "electronics",
    description: "Audio, wearables and everyday tech that keeps you connected.",
    imageUrl:
      "https://images.unsplash.com/photo-1498049794561-7780e7231661?auto=format&fit=crop&w=900&q=80",
    sortOrder: 1,
  },
  {
    name: "Fashion",
    slug: "fashion",
    description: "Wardrobe staples and statement pieces for every day.",
    imageUrl:
      "https://images.unsplash.com/photo-1445205170230-053b83016050?auto=format&fit=crop&w=900&q=80",
    sortOrder: 2,
  },
  {
    name: "Home & Kitchen",
    slug: "home-kitchen",
    description: "Thoughtful tools for a calmer, better-equipped home.",
    imageUrl:
      "https://images.unsplash.com/photo-1556911220-bff31c812dba?auto=format&fit=crop&w=900&q=80",
    sortOrder: 3,
  },
  {
    name: "Beauty",
    slug: "beauty",
    description: "Skin, scent and self-care from brands we trust.",
    imageUrl:
      "https://images.unsplash.com/photo-1596462502278-27bfdc403348?auto=format&fit=crop&w=900&q=80",
    sortOrder: 4,
  },
  {
    name: "Sports & Fitness",
    slug: "sports-fitness",
    description: "Gear that helps you move, train and recover well.",
    imageUrl:
      "https://images.unsplash.com/photo-1517836357463-d25dfeac3438?auto=format&fit=crop&w=900&q=80",
    sortOrder: 5,
  },
];

type ProductSeed = {
  name: string;
  slug: string;
  sku: string;
  category: number;
  price: number;
  compareAtPrice?: number;
  stock: number;
  featured?: boolean;
  description: string;
  images: string[];
};

const u = (id: string) =>
  `https://images.unsplash.com/${id}?auto=format&fit=crop&w=900&q=80`;

const products: ProductSeed[] = [
  {
    name: "Aurora Wireless Headphones",
    slug: "aurora-wireless-headphones",
    sku: "SW-EL-001",
    category: 0,
    price: 18999,
    compareAtPrice: 24999,
    stock: 34,
    featured: true,
    description:
      "Over-ear active noise cancelling headphones with 40-hour battery life, plush memory-foam cushions and multipoint Bluetooth 5.3. Tuned for warm, detailed sound whether you are commuting or working.",
    images: [u("photo-1505740420928-5e560c06d30e"), u("photo-1484704849700-f032a568e944")],
  },
  {
    name: "Pulse Smart Watch Series 6",
    slug: "pulse-smart-watch-series-6",
    sku: "SW-EL-002",
    category: 0,
    price: 24499,
    compareAtPrice: 29999,
    stock: 22,
    featured: true,
    description:
      "A 1.9-inch AMOLED smart watch with heart-rate and SpO2 tracking, 100+ workout modes, Bluetooth calling and a seven-day battery. Aluminium case with a soft-touch sport band.",
    images: [u("photo-1523275335684-37898b6baf30"), u("photo-1546868871-7041f2a55e12")],
  },
  {
    name: "Boom Mini Bluetooth Speaker",
    slug: "boom-mini-bluetooth-speaker",
    sku: "SW-EL-003",
    category: 0,
    price: 7999,
    compareAtPrice: 9999,
    stock: 58,
    description:
      "Pocket-sized, splash-proof speaker with surprising low-end and 14 hours of playback. Pair two units for stereo sound and take calls through the built-in microphone.",
    images: [u("photo-1608043152269-423dbba4e7e1"), u("photo-1589256469067-ea99122bbdc4")],
  },
  {
    name: "Volt 20,000mAh Power Bank",
    slug: "volt-20000mah-power-bank",
    sku: "SW-EL-004",
    category: 0,
    price: 4499,
    compareAtPrice: 5999,
    stock: 74,
    description:
      "Fast-charge two devices at once with 22.5W USB-C PD and Quick Charge 3.0 output. A digital display shows the exact battery percentage, and pass-through charging keeps you moving.",
    images: [u("photo-1609091839311-d5365f9ff1c5"), u("photo-1583863788434-e58a36330cf0")],
  },
  {
    name: "Nexus 7-in-1 USB-C Hub",
    slug: "nexus-7-in-1-usb-c-hub",
    sku: "SW-EL-005",
    category: 0,
    price: 3299,
    compareAtPrice: 4499,
    stock: 41,
    description:
      "Expand one USB-C port into HDMI 4K, three USB-A ports, SD and microSD readers, and 100W pass-through charging. An aluminium shell keeps it cool on the desk.",
    images: [u("photo-1625842268584-8f3296236761"), u("photo-1593642632823-8f785ba67e45")],
  },
  {
    name: "Heritage Denim Jacket",
    slug: "heritage-denim-jacket",
    sku: "SW-FA-001",
    category: 1,
    price: 6999,
    compareAtPrice: 8999,
    stock: 27,
    featured: true,
    description:
      "A mid-wash, 100% cotton denim jacket cut for a relaxed fit. Reinforced seams, antique brass buttons and two chest pockets make it an easy layer for every season.",
    images: [u("photo-1551028719-00167b16eac5"), u("photo-1523205771623-e0faa4d2813d")],
  },
  {
    name: "Stride Leather Sneakers",
    slug: "stride-leather-sneakers",
    sku: "SW-FA-002",
    category: 1,
    price: 9499,
    compareAtPrice: 11999,
    stock: 19,
    description:
      "Full-grain leather sneakers on a cushioned rubber sole. A clean, minimal silhouette that works with denim, chinos or a suit — built to be resoled, not replaced.",
    images: [u("photo-1542291026-7eec264c27ff"), u("photo-1600185365483-26d7a4cc7519")],
  },
  {
    name: "Everyday Cotton T-Shirt",
    slug: "everyday-cotton-t-shirt",
    sku: "SW-FA-003",
    category: 1,
    price: 2499,
    compareAtPrice: 3499,
    stock: 120,
    description:
      "A 220 GSM combed-cotton tee with a slightly boxy fit, ribbed collar and pre-shrunk finish. The kind of basic you reach for without thinking.",
    images: [u("photo-1521572163474-6864f9cf17ab"), u("photo-1503341504253-dff4815485f1")],
  },
  {
    name: "Horizon Polarised Sunglasses",
    slug: "horizon-polarised-sunglasses",
    sku: "SW-FA-004",
    category: 1,
    price: 3999,
    compareAtPrice: 5499,
    stock: 45,
    description:
      "Lightweight acetate frames with polarised UV400 lenses that cut glare without dulling colour. Includes a hard case and microfibre pouch.",
    images: [u("photo-1511499767150-a48a237f0083"), u("photo-1572635196237-14b3f281503f")],
  },
  {
    name: "Metro Leather Wallet",
    slug: "metro-leather-wallet",
    sku: "SW-FA-005",
    category: 1,
    price: 2899,
    compareAtPrice: 3999,
    stock: 63,
    description:
      "A slim bifold in vegetable-tanned leather with RFID-blocking lining. Six card slots, two note compartments and a hidden coin pocket.",
    images: [u("photo-1627123424574-724758594e93"), u("photo-1553062407-98eeb64c6a62")],
  },
  {
    name: "Terra Ceramic Dinner Set",
    slug: "terra-ceramic-dinner-set",
    sku: "SW-HK-001",
    category: 2,
    price: 8499,
    compareAtPrice: 10999,
    stock: 16,
    description:
      "A 16-piece stoneware set for four: dinner plates, side plates, bowls and mugs in a matte terracotta glaze. Dishwasher and microwave safe.",
    images: [u("photo-1603199506016-b9a594b593c0"), u("photo-1600585154340-be6161a56a0c")],
  },
  {
    name: "ChefPro Stainless Cookware Set",
    slug: "chefpro-stainless-cookware-set",
    sku: "SW-HK-002",
    category: 2,
    price: 12999,
    compareAtPrice: 16999,
    stock: 12,
    featured: true,
    description:
      "Tri-ply stainless steel cookware with an aluminium core for even heat. Includes a 24cm frying pan, 20cm saucepan, 24cm sauté pan and lids. Oven and induction safe.",
    images: [u("photo-1585515320310-259814833e62"), u("photo-1556911220-bff31c812dba")],
  },
  {
    name: "Rapid Electric Kettle 1.7L",
    slug: "rapid-electric-kettle-1-7l",
    sku: "SW-HK-003",
    category: 2,
    price: 5499,
    compareAtPrice: 6999,
    stock: 38,
    description:
      "A 2200W brushed-steel kettle that boils 1.7 litres in under five minutes. Strix thermostat, boil-dry protection and a 360-degree cordless base.",
    images: [u("photo-1585659722983-3a675dabf23d"), u("photo-1556911220-bff31c812dba")],
  },
  {
    name: "AirCrisp 5L Air Fryer",
    slug: "aircrisp-5l-air-fryer",
    sku: "SW-HK-004",
    category: 2,
    price: 21999,
    compareAtPrice: 26999,
    stock: 9,
    description:
      "A 5-litre digital air fryer with eight presets, a shake reminder and a dishwasher-safe basket. Crisp results with up to 85% less oil.",
    images: [u("photo-1626074353765-517a681e40be"), u("photo-1585515320310-259814833e62")],
  },
  {
    name: "Glowlab Vitamin C Skincare Set",
    slug: "glowlab-vitamin-c-skincare-set",
    sku: "SW-BE-001",
    category: 3,
    price: 6499,
    compareAtPrice: 8499,
    stock: 52,
    featured: true,
    description:
      "A three-step routine: 15% vitamin C serum, hydrating gel moisturiser and SPF 50 fluid. Fragrance-free, non-comedogenic and suitable for daily use.",
    images: [u("photo-1556228720-195a672e8a03"), u("photo-1571781926291-c477ebfd024b")],
  },
  {
    name: "Noir Eau de Parfum 100ml",
    slug: "noir-eau-de-parfum-100ml",
    sku: "SW-BE-002",
    category: 3,
    price: 9999,
    compareAtPrice: 12999,
    stock: 31,
    description:
      "A warm evening scent of bergamot, cedar and amber with a soft musk base. Long-wearing eau de parfum in a weighted glass bottle.",
    images: [u("photo-1541643600914-78b084683601"), u("photo-1594035910387-fea47794261f")],
  },
  {
    name: "ZenGrip Yoga Mat",
    slug: "zengrip-yoga-mat",
    sku: "SW-SF-001",
    category: 4,
    price: 3499,
    compareAtPrice: 4499,
    stock: 66,
    description:
      "A 6mm TPE mat with a grippy textured surface, alignment lines and a carry strap. Light enough to take to class, cushioned enough for home practice.",
    images: [u("photo-1601925260368-ae2f83cf8b7f"), u("photo-1592432678016-e910b452f9a2")],
  },
  {
    name: "Velocity Running Shoes",
    slug: "velocity-running-shoes",
    sku: "SW-SF-002",
    category: 4,
    price: 11999,
    compareAtPrice: 14999,
    stock: 24,
    featured: true,
    description:
      "Responsive daily trainers with a breathable knit upper and a 8mm drop. A nylon plate adds spring on tempo runs without feeling harsh on easy days.",
    images: [u("photo-1595950653106-6c9ebd614d3a"), u("photo-1542291026-7eec264c27ff")],
  },
  {
    name: "IronCore Adjustable Dumbbell Set",
    slug: "ironcore-adjustable-dumbbell-set",
    sku: "SW-SF-003",
    category: 4,
    price: 7499,
    compareAtPrice: 9499,
    stock: 14,
    description:
      "A pair of adjustable dumbbells from 2.5kg to 12.5kg per hand with a quick-lock collar. Compact, stable and ideal for a home strength setup.",
    images: [u("photo-1517836357463-d25dfeac3438"), u("photo-1583454110551-21f2fa2afe61")],
  },
];

type CustomerSeed = {
  name: string;
  email: string;
  phone: string;
  city: string;
  state: string;
  line1: string;
  postalCode: string;
};

const customers: CustomerSeed[] = [
  {
    name: "Ayesha Khan",
    email: "customer@shopwave.pk",
    phone: "+92 300 1112233",
    city: "Karachi",
    state: "Sindh",
    line1: "House 24, Street 7, DHA Phase 6",
    postalCode: "75500",
  },
  {
    name: "Bilal Ahmed",
    email: "bilal@example.com",
    phone: "+92 321 4455667",
    city: "Lahore",
    state: "Punjab",
    line1: "Flat 12, Gulberg III, Main Boulevard",
    postalCode: "54660",
  },
  {
    name: "Sana Malik",
    email: "sana@example.com",
    phone: "+92 333 7788990",
    city: "Islamabad",
    state: "Islamabad Capital Territory",
    line1: "House 9, Street 22, F-7/2",
    postalCode: "44000",
  },
  {
    name: "Hamza Sheikh",
    email: "hamza@example.com",
    phone: "+92 301 2233445",
    city: "Faisalabad",
    state: "Punjab",
    line1: "P-14, Peoples Colony No. 1",
    postalCode: "38000",
  },
  {
    name: "Zainab Ali",
    email: "zainab@example.com",
    phone: "+92 345 6677889",
    city: "Multan",
    state: "Punjab",
    line1: "House 5, Shah Rukn-e-Alam Colony",
    postalCode: "60000",
  },
];

type OrderSeed = {
  orderNumber: string;
  customer: number;
  items: Array<{ product: number; quantity: number }>;
  status: OrderStatus;
  provider: PaymentProvider;
  placedAt: Date;
  discount?: number;
  notes?: string;
  cardLast4?: string;
};

const orderSeeds: OrderSeed[] = [
  {
    orderNumber: "SW-2026-0001",
    customer: 0,
    items: [{ product: 0, quantity: 1 }, { product: 1, quantity: 1 }],
    status: OrderStatus.DELIVERED,
    provider: PaymentProvider.STRIPE,
    placedAt: monthsAgo(5, 18),
    cardLast4: "4242",
  },
  {
    orderNumber: "SW-2026-0002",
    customer: 1,
    items: [{ product: 5, quantity: 1 }, { product: 7, quantity: 2 }],
    status: OrderStatus.DELIVERED,
    provider: PaymentProvider.COD,
    placedAt: monthsAgo(4, 9),
  },
  {
    orderNumber: "SW-2026-0003",
    customer: 2,
    items: [{ product: 14, quantity: 1 }, { product: 15, quantity: 1 }],
    status: OrderStatus.DELIVERED,
    provider: PaymentProvider.STRIPE,
    placedAt: monthsAgo(3, 22),
    cardLast4: "4242",
  },
  {
    orderNumber: "SW-2026-0004",
    customer: 0,
    items: [{ product: 17, quantity: 1 }],
    status: OrderStatus.DELIVERED,
    provider: PaymentProvider.JAZZCASH,
    placedAt: monthsAgo(2, 12),
  },
  {
    orderNumber: "SW-2026-0005",
    customer: 3,
    items: [{ product: 10, quantity: 1 }, { product: 12, quantity: 1 }],
    status: OrderStatus.DELIVERED,
    provider: PaymentProvider.STRIPE,
    placedAt: monthsAgo(1, 7),
    cardLast4: "4242",
  },
  {
    orderNumber: "SW-2026-0006",
    customer: 4,
    items: [{ product: 2, quantity: 1 }, { product: 3, quantity: 1 }, { product: 4, quantity: 1 }],
    status: OrderStatus.SHIPPED,
    provider: PaymentProvider.STRIPE,
    placedAt: days(-12),
    cardLast4: "4242",
  },
  {
    orderNumber: "SW-2026-0007",
    customer: 0,
    items: [{ product: 13, quantity: 1 }],
    status: OrderStatus.PROCESSING,
    provider: PaymentProvider.STRIPE,
    placedAt: days(-8),
    cardLast4: "4242",
  },
  {
    orderNumber: "SW-2026-0008",
    customer: 1,
    items: [{ product: 6, quantity: 1 }, { product: 8, quantity: 1 }, { product: 9, quantity: 1 }],
    status: OrderStatus.PAID,
    provider: PaymentProvider.STRIPE,
    placedAt: days(-4),
    cardLast4: "4242",
    discount: 500,
  },
  {
    orderNumber: "SW-2026-0009",
    customer: 2,
    items: [{ product: 16, quantity: 1 }, { product: 18, quantity: 1 }],
    status: OrderStatus.PENDING_PAYMENT,
    provider: PaymentProvider.STRIPE,
    placedAt: days(-1),
  },
  {
    orderNumber: "SW-2026-0010",
    customer: 3,
    items: [{ product: 11, quantity: 1 }],
    status: OrderStatus.CANCELLED,
    provider: PaymentProvider.COD,
    placedAt: days(-20),
    notes: "Customer changed their mind before dispatch.",
  },
  {
    orderNumber: "SW-2026-0011",
    customer: 4,
    items: [{ product: 15, quantity: 1 }],
    status: OrderStatus.REFUNDED,
    provider: PaymentProvider.STRIPE,
    placedAt: days(-25),
    cardLast4: "4242",
    notes: "Bottle arrived damaged; refund issued.",
  },
  {
    orderNumber: "SW-2026-0012",
    customer: 0,
    items: [{ product: 0, quantity: 1 }, { product: 14, quantity: 1 }],
    status: OrderStatus.DELIVERED,
    provider: PaymentProvider.STRIPE,
    placedAt: monthsAgo(6, 20),
    cardLast4: "4242",
  },
];

async function main() {
  console.log("Clearing existing data...");
  await prisma.orderStatusHistory.deleteMany();
  await prisma.payment.deleteMany();
  await prisma.review.deleteMany();
  await prisma.wishlistItem.deleteMany();
  await prisma.orderItem.deleteMany();
  await prisma.order.deleteMany();
  await prisma.productImage.deleteMany();
  await prisma.product.deleteMany();
  await prisma.category.deleteMany();
  await prisma.address.deleteMany();
  await prisma.user.deleteMany();

  console.log("Creating users and addresses...");
  const [adminHash, customerHash] = await Promise.all([
    bcrypt.hash("Admin@123", 12),
    bcrypt.hash("Customer@123", 12),
  ]);

  const admin = await prisma.user.create({
    data: {
      name: "Abdullah Zafar",
      email: "admin@shopwave.pk",
      passwordHash: adminHash,
      role: Role.ADMIN,
      phone: "+92 300 1234567",
    },
  });

  const customerUsers = [];
  for (const customer of customers) {
    const user = await prisma.user.create({
      data: {
        name: customer.name,
        email: customer.email,
        passwordHash: customerHash,
        role: Role.CUSTOMER,
        phone: customer.phone,
      },
    });
    await prisma.address.create({
      data: {
        userId: user.id,
        label: "Home",
        fullName: customer.name,
        phone: customer.phone,
        line1: customer.line1,
        city: customer.city,
        state: customer.state,
        postalCode: customer.postalCode,
        country: "Pakistan",
        isDefault: true,
      },
    });
    customerUsers.push(user);
  }

  console.log("Creating categories and products...");
  const createdCategories = [];
  for (const category of categories) {
    createdCategories.push(await prisma.category.create({ data: category }));
  }

  const createdProducts: Array<{ id: string; name: string; sku: string; price: number }> = [];
  for (const product of products) {
    const created = await prisma.product.create({
      data: {
        name: product.name,
        slug: product.slug,
        sku: product.sku,
        description: product.description,
        categoryId: createdCategories[product.category].id,
        price: product.price,
        compareAtPrice: product.compareAtPrice,
        stock: product.stock,
        isFeatured: product.featured ?? false,
        images: {
          create: product.images.map((url, index) => ({
            url,
            alt: product.name,
            sortOrder: index,
            isPrimary: index === 0,
          })),
        },
      },
    });
    createdProducts.push(created);
  }

  console.log("Creating orders, payments and status history...");
  const createdOrders: Array<{
    id: string;
    customer: number;
    placedAt: Date;
    items: Array<{ id: string; productIndex: number; productId: string }>;
  }> = [];

  for (const seed of orderSeeds) {
    const customer = customers[seed.customer];
    const user = customerUsers[seed.customer];
    const lineItems = seed.items.map((item) => {
      const product = createdProducts[item.product];
      return {
        productId: product.id,
        productName: product.name,
        productSku: product.sku,
        imageUrl: products[item.product].images[0],
        unitPrice: product.price,
        quantity: item.quantity,
        lineTotal: product.price * item.quantity,
        productIndex: item.product,
      };
    });
    const subtotal = lineItems.reduce((sum, item) => sum + item.lineTotal, 0);
    const shippingFee = subtotal >= 10_000 ? 0 : 250;
    const discount = seed.discount ?? 0;
    const total = subtotal + shippingFee - discount;

    const paidStatuses: OrderStatus[] = [
      OrderStatus.PAID,
      OrderStatus.PROCESSING,
      OrderStatus.SHIPPED,
      OrderStatus.DELIVERED,
      OrderStatus.REFUNDED,
    ];
    const paid = paidStatuses.includes(seed.status);

    const paidAt = paid ? new Date(seed.placedAt.getTime() + 15 * 60_000) : null;
    const shippedAt =
      seed.status === OrderStatus.SHIPPED || seed.status === OrderStatus.DELIVERED
        ? new Date(seed.placedAt.getTime() + 2 * 86_400_000)
        : null;
    const deliveredAt =
      seed.status === OrderStatus.DELIVERED
        ? new Date(seed.placedAt.getTime() + 5 * 86_400_000)
        : null;
    const cancelledAt =
      seed.status === OrderStatus.CANCELLED
        ? new Date(seed.placedAt.getTime() + 86_400_000)
        : null;

    const order = await prisma.order.create({
      data: {
        orderNumber: seed.orderNumber,
        userId: user.id,
        status: seed.status,
        subtotal,
        shippingFee,
        discount,
        total,
        currency: "PKR",
        shipFullName: customer.name,
        shipPhone: customer.phone,
        shipLine1: customer.line1,
        shipCity: customer.city,
        shipState: customer.state,
        shipPostalCode: customer.postalCode,
        shipCountry: "Pakistan",
        notes: seed.notes,
        placedAt: seed.placedAt,
        paidAt,
        shippedAt,
        deliveredAt,
        cancelledAt,
        items: {
          create: lineItems.map((item) => ({
            productId: item.productId,
            productName: item.productName,
            productSku: item.productSku,
            imageUrl: item.imageUrl,
            unitPrice: item.unitPrice,
            quantity: item.quantity,
            lineTotal: item.lineTotal,
          })),
        },
        payment: {
          create: {
            provider: seed.provider,
            status:
              seed.status === OrderStatus.REFUNDED
                ? PaymentStatus.REFUNDED
                : paid
                  ? PaymentStatus.PAID
                  : seed.status === OrderStatus.CANCELLED
                    ? PaymentStatus.FAILED
                    : PaymentStatus.PENDING,
            amount: total,
            currency: "PKR",
            transactionId:
              seed.provider === PaymentProvider.STRIPE && paid
                ? `pi_sandbox_${seed.orderNumber.toLowerCase()}`
                : seed.provider === PaymentProvider.JAZZCASH && paid
                  ? `jz_sandbox_${seed.orderNumber.toLowerCase()}`
                  : null,
            cardLast4: seed.cardLast4 ?? null,
            failureReason:
              seed.status === OrderStatus.CANCELLED ? "Order cancelled before payment." : null,
            paidAt,
          },
        },
        statusHistory: {
          create: buildHistory(seed, paidAt, shippedAt, deliveredAt, cancelledAt, admin.id),
        },
      },
      include: { items: true },
    });

    createdOrders.push({
      id: order.id,
      customer: seed.customer,
      placedAt: seed.placedAt,
      items: order.items.map((item) => ({
        id: item.id,
        productId: item.productId,
        productIndex: seed.items.find(
          (seedItem) => createdProducts[seedItem.product].sku === item.productSku,
        )!.product,
      })),
    });
  }

  console.log("Creating reviews...");
  const reviewSeeds: Array<{
    order: number;
    product: number;
    rating: number;
    title: string;
    comment: string;
    status: ReviewStatus;
  }> = [
    {
      order: 0,
      product: 0,
      rating: 5,
      title: "Best headphones I have owned",
      comment:
        "The noise cancelling is genuinely excellent on the Karachi commute. Battery easily lasts a full work week.",
      status: ReviewStatus.APPROVED,
    },
    {
      order: 0,
      product: 1,
      rating: 4,
      title: "Great watch, slightly large",
      comment:
        "Health tracking is accurate and the screen is bright outdoors. I would prefer a slightly smaller case, but the battery life makes up for it.",
      status: ReviewStatus.APPROVED,
    },
    {
      order: 1,
      product: 5,
      rating: 5,
      title: "Perfect fit and finish",
      comment:
        "Good weight of denim and the stitching feels premium. True to size and it has already become my everyday jacket.",
      status: ReviewStatus.APPROVED,
    },
    {
      order: 1,
      product: 7,
      rating: 4,
      title: "Solid everyday tee",
      comment:
        "Soft cotton and it has held its shape after several washes. Would buy another in a different colour.",
      status: ReviewStatus.PENDING,
    },
    {
      order: 2,
      product: 14,
      rating: 5,
      title: "My skin looks brighter",
      comment:
        "Three weeks in and the vitamin C serum has made a visible difference. Lightweight and no irritation.",
      status: ReviewStatus.APPROVED,
    },
    {
      order: 2,
      product: 15,
      rating: 2,
      title: "Not what I expected",
      comment:
        "The scent is pleasant but it faded within two hours on me. The packaging arrived slightly damaged too.",
      status: ReviewStatus.REJECTED,
    },
    {
      order: 3,
      product: 17,
      rating: 5,
      title: "Comfortable from the first run",
      comment:
        "No break-in period, good grip on wet roads and the cushioning feels responsive. Excellent value at this price.",
      status: ReviewStatus.APPROVED,
    },
    {
      order: 4,
      product: 10,
      rating: 4,
      title: "Beautiful dinner set",
      comment:
        "The terracotta glaze looks great on the table and everything survived the dishwasher. One plate had a tiny glaze mark.",
      status: ReviewStatus.APPROVED,
    },
    {
      order: 4,
      product: 12,
      rating: 5,
      title: "Boils fast and looks smart",
      comment:
        "Replaced an old plastic kettle with this one. It is quick, quiet and the steel finish wipes clean easily.",
      status: ReviewStatus.PENDING,
    },
    {
      order: 11,
      product: 14,
      rating: 4,
      title: "Good routine set",
      comment:
        "The moisturiser is excellent for combination skin. I wish the SPF came in a larger bottle.",
      status: ReviewStatus.APPROVED,
    },
  ];

  for (const review of reviewSeeds) {
    const order = createdOrders[review.order];
    const item = order.items.find((entry) => entry.productIndex === review.product);
    if (!item) continue;

    await prisma.review.create({
      data: {
        productId: item.productId,
        userId: customerUsers[order.customer].id,
        orderItemId: item.id,
        rating: review.rating,
        title: review.title,
        comment: review.comment,
        status: review.status,
      },
    });
  }

  console.log("Recalculating product ratings...");
  for (const product of createdProducts) {
    const approved = await prisma.review.findMany({
      where: { productId: product.id, status: ReviewStatus.APPROVED },
      select: { rating: true },
    });
    const ratingAvg = approved.length
      ? Math.round((approved.reduce((sum, review) => sum + review.rating, 0) / approved.length) * 10) / 10
      : 0;
    await prisma.product.update({
      where: { id: product.id },
      data: { ratingAvg, ratingCount: approved.length },
    });
  }

  console.log("Creating wishlists...");
  const wishlists = [
    { customer: 0, products: [1, 15, 17] },
    { customer: 1, products: [0, 6] },
    { customer: 2, products: [10, 14] },
  ];
  for (const list of wishlists) {
    for (const productIndex of list.products) {
      await prisma.wishlistItem.create({
        data: {
          userId: customerUsers[list.customer].id,
          productId: createdProducts[productIndex].id,
        },
      });
    }
  }

  console.log("Seed complete.");
  console.log("Demo accounts:");
  console.log("  Admin:    admin@shopwave.pk / Admin@123");
  console.log("  Customer: customer@shopwave.pk / Customer@123");
}

function buildHistory(
  seed: OrderSeed,
  paidAt: Date | null,
  shippedAt: Date | null,
  deliveredAt: Date | null,
  cancelledAt: Date | null,
  adminId: string,
) {
  const rows: Array<{
    status: OrderStatus;
    note: string;
    createdAt: Date;
    changedById?: string;
  }> = [
    {
      status: OrderStatus.PENDING_PAYMENT,
      note: "Order placed and awaiting payment.",
      createdAt: seed.placedAt,
    },
  ];

  if (paidAt) {
    rows.push({
      status: OrderStatus.PAID,
      note: `Payment confirmed via ${seed.provider.toLowerCase()}.`,
      createdAt: paidAt,
    });
  }

  const processingStatuses: OrderStatus[] = [
    OrderStatus.PROCESSING,
    OrderStatus.SHIPPED,
    OrderStatus.DELIVERED,
  ];

  if (processingStatuses.includes(seed.status)) {
    rows.push({
      status: OrderStatus.PROCESSING,
      note: "Order is being picked and packed.",
      createdAt: new Date(seed.placedAt.getTime() + 3_600_000),
      changedById: adminId,
    });
  }

  if (seed.status === OrderStatus.SHIPPED || seed.status === OrderStatus.DELIVERED) {
    rows.push({
      status: OrderStatus.SHIPPED,
      note: "Handed to the courier for delivery.",
      createdAt: shippedAt ?? new Date(seed.placedAt.getTime() + 2 * 86_400_000),
      changedById: adminId,
    });
  }

  if (seed.status === OrderStatus.DELIVERED && deliveredAt) {
    rows.push({
      status: OrderStatus.DELIVERED,
      note: "Delivered and signed for by the customer.",
      createdAt: deliveredAt,
      changedById: adminId,
    });
  }

  if (seed.status === OrderStatus.CANCELLED && cancelledAt) {
    rows.push({
      status: OrderStatus.CANCELLED,
      note: seed.notes ?? "Order cancelled.",
      createdAt: cancelledAt,
      changedById: adminId,
    });
  }

  if (seed.status === OrderStatus.REFUNDED) {
    rows.push({
      status: OrderStatus.REFUNDED,
      note: seed.notes ?? "Payment refunded to the customer.",
      createdAt: new Date(seed.placedAt.getTime() + 3 * 86_400_000),
      changedById: adminId,
    });
  }

  return rows;
}

async function runWithRetry(attempts = 4) {
  for (let attempt = 1; attempt <= attempts; attempt += 1) {
    try {
      await main();
      return;
    } catch (error) {
      const code = (error as { code?: string } | null)?.code;
      const message = error instanceof Error ? error.message : "";
      const retryable =
        ["P1001", "P1002", "P1017"].includes(code ?? "") ||
        /Can't reach database server|Connection pool|SELF_SIGNED_CERT|ECONNRESET|ETIMEDOUT/i.test(message);

      if (!retryable || attempt === attempts) throw error;
      console.warn(`Seed hit a transient database error (attempt ${attempt}/${attempts}); retrying...`);
      await new Promise((resolve) => setTimeout(resolve, 1_000 * attempt));
    }
  }
}

runWithRetry()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
