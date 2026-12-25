import type { Order } from "./orderService";

export const MY_ORDERS_LOGIN_REDIRECT = "/login?redirect=/account/orders";

export const VALID_ADMIN_PAYMENT_METHODS = ["COD", "UPI", "CARD"] as const;

export type AdminPaymentMethod = (typeof VALID_ADMIN_PAYMENT_METHODS)[number];

export const ADMIN_PAYMENT_METHOD_OPTIONS: ReadonlyArray<{
  value: AdminPaymentMethod;
  label: string;
}> = [
  { value: "COD", label: "Cash on Delivery (COD)" },
  { value: "UPI", label: "UPI" },
  { value: "CARD", label: "Credit / Debit Card" },
];

export function assertValidAdminPaymentMethod(
  method: string
): asserts method is AdminPaymentMethod {
  if (!VALID_ADMIN_PAYMENT_METHODS.includes(method as AdminPaymentMethod)) {
    throw new Error(
      `Invalid paymentMethod "${method}". Must be one of: ${VALID_ADMIN_PAYMENT_METHODS.join(", ")}`
    );
  }
}

export interface CancelledOrderDisplay {
  statusLabel: "CANCELLED";
  reason: string;
  cancelledDate: string | null;
}

/**
 * Format order timestamps consistently with Shoply's Indian English short date format
 * (e.g. "27 Nov 2026").
 */
export function formatOrderDate(dateStr?: string | null): string {
  if (!dateStr) return "";
  const parsed = new Date(dateStr);
  if (Number.isNaN(parsed.getTime())) {
    return "";
  }
  return parsed.toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

/**
 * Build cancellation display details only when the order status is CANCELLED.
 * Returns null for active/non-cancelled orders so cancellation details are never rendered.
 */
export function getCancelledOrderDisplay(
  order: Pick<Order, "status" | "cancellationReason" | "cancelledAt">
): CancelledOrderDisplay | null {
  if (order.status !== "CANCELLED") {
    return null;
  }

  const formattedDate = formatOrderDate(order.cancelledAt);

  return {
    statusLabel: "CANCELLED",
    reason:
      order.cancellationReason?.trim() ||
      "This order was cancelled by customer support.",
    cancelledDate: formattedDate || null,
  };
}
