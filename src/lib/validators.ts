import { z } from "zod";

import {
  ORDER_STATUSES,
  PAYMENT_PROVIDERS,
  ROLES,
} from "@/lib/constants";

const phoneRegex = /^[+0-9()\-\s]{7,20}$/;

const optionalText = (max: number) =>
  z.preprocess(
    (value) => (value === "" || value === null || value === undefined ? null : value),
    z.string().trim().max(max).nullable(),
  );

const optionalUrl = z.preprocess(
  (value) => (value === "" || value === null || value === undefined ? null : value),
  z.string().url().nullable(),
);

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email("Enter a valid email address"),
  password: z.string().min(1, "Password is required"),
});

export const registerSchema = z.object({
  name: z.string().trim().min(2, "Name is required").max(80),
  email: z.string().trim().toLowerCase().email("Enter a valid email address"),
  phone: optionalText(20),
  password: z.string().min(8, "Password must be at least 8 characters").max(72),
});

export const productSchema = z.object({
  name: z.string().trim().min(2, "Product name is required").max(120),
  sku: z.string().trim().min(2, "SKU is required").max(40),
  categoryId: z.string().min(1, "Select a category"),
  price: z.coerce.number().int().positive("Price must be greater than zero").max(10_000_000),
  compareAtPrice: z.coerce
    .number()
    .int()
    .positive()
    .max(10_000_000)
    .optional()
    .nullable(),
  stock: z.coerce.number().int().min(0).max(1_000_000),
  description: z.string().trim().min(10, "Add a short description").max(2000),
  images: z.array(z.string().url("Image URLs must be valid")).min(1, "Add at least one image").max(6),
  isFeatured: z.boolean().default(false),
  isActive: z.boolean().default(true),
});

export const productUpdateSchema = productSchema.partial();

export const categorySchema = z.object({
  name: z.string().trim().min(2).max(60),
  slug: z
    .string()
    .trim()
    .min(2)
    .max(60)
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Use lowercase letters, numbers and hyphens"),
  description: optionalText(300),
  imageUrl: optionalUrl,
  sortOrder: z.coerce.number().int().min(0).max(999).default(0),
  isActive: z.boolean().default(true),
});

const cartItemSchema = z.object({
  productId: z.string().min(1),
  quantity: z.coerce.number().int().min(1, "Quantity must be at least 1").max(20),
});

const shippingSchema = z.object({
  fullName: z.string().trim().min(2, "Full name is required").max(80),
  phone: z.string().trim().regex(phoneRegex, "Enter a valid phone number"),
  line1: z.string().trim().min(5, "Street address is required").max(200),
  line2: optionalText(200),
  city: z.string().trim().min(2, "City is required").max(60),
  state: z.string().trim().min(2, "Province or state is required").max(60),
  postalCode: optionalText(10),
  country: z.string().trim().min(2).max(60).default("Pakistan"),
});

export const orderCreateSchema = z
  .object({
    items: z.array(cartItemSchema).min(1, "Your cart is empty").max(50),
    shipping: shippingSchema,
    provider: z.enum(PAYMENT_PROVIDERS),
    notes: optionalText(500),
    card: z
      .object({
        number: z.string().trim().min(12, "Enter a card number").max(23),
        expiry: z.string().trim().min(4, "Enter the expiry date").max(7),
        cvc: z.string().trim().min(3, "Enter the CVC").max(4),
        name: z.string().trim().max(80).optional(),
      })
      .optional(),
    jazzcashMobile: z.string().trim().optional(),
    saveAddress: z.boolean().optional(),
  })
  .superRefine((value, ctx) => {
    if (value.provider === "STRIPE" && !value.card) {
      ctx.addIssue({
        code: "custom",
        path: ["card"],
        message: "Card details are required for card payments.",
      });
    }

    if (value.provider === "JAZZCASH" && !value.jazzcashMobile) {
      ctx.addIssue({
        code: "custom",
        path: ["jazzcashMobile"],
        message: "Enter the JazzCash mobile number.",
      });
    }
  });

export const orderStatusSchema = z.object({
  status: z.enum(ORDER_STATUSES),
  note: optionalText(300),
});

export const reviewSchema = z.object({
  productId: z.string().min(1),
  orderItemId: z.string().min(1),
  rating: z.coerce.number().int().min(1, "Choose a rating").max(5),
  title: z.string().trim().min(3, "Add a short title").max(120),
  comment: z.string().trim().min(10, "Tell us a little more").max(2000),
});

export const reviewModerationSchema = z.object({
  status: z.enum(["APPROVED", "REJECTED"] as const),
  note: optionalText(300),
});

export const customerUpdateSchema = z.object({
  name: z.string().trim().min(2).max(80).optional(),
  phone: optionalText(20).optional(),
  isActive: z.boolean().optional(),
});

export const wishlistSchema = z.object({
  productId: z.string().min(1),
});

export const addressSchema = z.object({
  label: z.string().trim().min(1).max(30).default("Home"),
  fullName: z.string().trim().min(2).max(80),
  phone: z.string().trim().regex(phoneRegex, "Enter a valid phone number"),
  line1: z.string().trim().min(5).max(200),
  line2: optionalText(200),
  city: z.string().trim().min(2).max(60),
  state: z.string().trim().min(2).max(60),
  postalCode: optionalText(10),
  country: z.string().trim().min(2).max(60).default("Pakistan"),
  isDefault: z.boolean().optional(),
});

export const userRoleSchema = z.object({
  role: z.enum(ROLES),
});
