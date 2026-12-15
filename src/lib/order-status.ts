export const ORDER_TRANSITIONS: Record<string, string[]> = {
  PENDING_PAYMENT: ["PAID", "PROCESSING", "CANCELLED"],
  PAID: ["PROCESSING", "CANCELLED", "REFUNDED"],
  PROCESSING: ["SHIPPED", "CANCELLED", "REFUNDED"],
  SHIPPED: ["DELIVERED", "REFUNDED"],
  DELIVERED: ["REFUNDED"],
  CANCELLED: [],
  REFUNDED: [],
};

export function canTransition(from: string, to: string) {
  return ORDER_TRANSITIONS[from]?.includes(to) ?? false;
}

export function nextStatuses(from: string) {
  return ORDER_TRANSITIONS[from] ?? [];
}

export const TERMINAL_STATUSES = ["DELIVERED", "CANCELLED", "REFUNDED"] as const;

export function isTerminal(status: string) {
  return (TERMINAL_STATUSES as readonly string[]).includes(status);
}
