import { randomUUID } from "node:crypto";

export type PaymentProvider = "STRIPE" | "JAZZCASH" | "COD";

export type SandboxPaymentInput = {
  provider: PaymentProvider;
  amount: number;
  card?: {
    number: string;
    expiry: string;
    cvc: string;
    name?: string;
  };
  jazzcashMobile?: string;
};

export type SandboxPaymentResult = {
  status: "PAID" | "PENDING" | "FAILED";
  transactionId?: string;
  cardLast4?: string;
  failureReason?: string;
};

const DECLINE_CARD = "4000000000000002";

function digits(value: string) {
  return value.replace(/\D/g, "");
}

function luhnValid(number: string) {
  let sum = 0;
  let double = false;

  for (let index = number.length - 1; index >= 0; index -= 1) {
    let digit = Number(number[index]);
    if (double) {
      digit *= 2;
      if (digit > 9) digit -= 9;
    }
    sum += digit;
    double = !double;
  }

  return sum % 10 === 0;
}

function expiryValid(value: string) {
  const match = value.trim().match(/^(\d{1,2})\s*\/\s*(\d{2,4})$/);
  if (!match) return false;

  const month = Number(match[1]);
  const year = Number(match[2].length === 2 ? `20${match[2]}` : match[2]);
  if (month < 1 || month > 12) return false;

  const now = new Date();
  const expiry = new Date(year, month, 0, 23, 59, 59);
  return expiry.getTime() >= now.getTime();
}

function transactionId(prefix: string) {
  return `${prefix}_${randomUUID().replaceAll("-", "").slice(0, 20)}`;
}

/**
 * Deterministic sandbox gateway.
 *
 * In production this function is the seam where a real Stripe PaymentIntent or
 * JazzCash hosted-checkout call would live. The rest of the application only
 * understands the returned status, which keeps the order flow independent of
 * the provider.
 */
export function processSandboxPayment(input: SandboxPaymentInput): SandboxPaymentResult {
  if (input.provider === "COD") {
    return { status: "PENDING" };
  }

  if (input.provider === "JAZZCASH") {
    const mobile = digits(input.jazzcashMobile ?? "");
    if (!/^03\d{9}$/.test(mobile)) {
      return {
        status: "FAILED",
        failureReason: "Enter a valid JazzCash mobile number (03XXXXXXXXX).",
      };
    }
    return {
      status: "PAID",
      transactionId: transactionId("jz_sandbox"),
    };
  }

  const card = input.card;
  if (!card) {
    return { status: "FAILED", failureReason: "Card details are required." };
  }

  const number = digits(card.number);
  if (number.length < 13 || number.length > 19) {
    return { status: "FAILED", failureReason: "Enter a valid card number." };
  }

  if (number === DECLINE_CARD) {
    return {
      status: "FAILED",
      failureReason: "Your card was declined by the issuer. Try the 4242 test card.",
    };
  }

  if (!luhnValid(number)) {
    return { status: "FAILED", failureReason: "The card number is invalid." };
  }

  if (!expiryValid(card.expiry)) {
    return { status: "FAILED", failureReason: "The expiry date is invalid or in the past." };
  }

  if (!/^\d{3,4}$/.test(card.cvc)) {
    return { status: "FAILED", failureReason: "Enter a valid CVC." };
  }

  return {
    status: "PAID",
    transactionId: transactionId("pi_sandbox"),
    cardLast4: number.slice(-4),
  };
}
