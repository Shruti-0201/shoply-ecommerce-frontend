/**
 * Pure helper utilities for Stage 7.11C & 7.12C:
 * Customer Order & Partial Order Item Cancellation Frontend.
 * Kept free of Next.js/browser globals so they can be unit-tested in Node.
 */

export const CUSTOMER_CANCELLABLE_STATUSES = [
  "PENDING",
  "CONFIRMED",
  "PROCESSING",
] as const;

export const CANCELLATION_REASON_MIN_LENGTH = 3;
export const CANCELLATION_REASON_MAX_LENGTH = 500;

export interface OrderItemCancellationHistoryActor {
  id: number;
  name: string;
  email: string;
  role?: string;
}

export interface OrderItemCancellationHistoryEntry {
  id: number;
  orderId: number;
  orderItemId: number;
  productId: number;
  productNameSnapshot: string;
  unitPrice: number | string;
  cancelledQuantity: number;
  reason: string;
  createdAt: string;
  changedByUser?: OrderItemCancellationHistoryActor | null;
}

export interface OrderItemQuantitySummary {
  quantity: number;
  cancelledQuantity: number;
  activeQuantity: number;
  isPartiallyCancelled: boolean;
  isFullyCancelled: boolean;
}

export function getOrderItemQuantities(item: {
  quantity: number;
  cancelledQuantity?: number | null;
  activeQuantity?: number | null;
}): OrderItemQuantitySummary {
  const quantity = Math.max(0, Number(item.quantity) || 0);
  const cancelledQuantity = Math.min(
    quantity,
    Math.max(0, Number(item.cancelledQuantity) || 0)
  );
  const activeQuantity =
    typeof item.activeQuantity === "number" &&
    Number.isFinite(item.activeQuantity)
      ? Math.max(0, Math.min(quantity, item.activeQuantity))
      : Math.max(0, quantity - cancelledQuantity);

  return {
    quantity,
    cancelledQuantity,
    activeQuantity,
    isPartiallyCancelled: cancelledQuantity > 0 && activeQuantity > 0,
    isFullyCancelled: activeQuantity === 0,
  };
}

export function canCustomerCancelOrder(
  status: string | undefined | null
): boolean {
  if (!status) return false;
  return (CUSTOMER_CANCELLABLE_STATUSES as readonly string[]).includes(status);
}

export function canCustomerCancelOrderItem(
  status: string | undefined | null,
  item: {
    quantity: number;
    cancelledQuantity?: number | null;
    activeQuantity?: number | null;
  }
): boolean {
  if (!canCustomerCancelOrder(status)) return false;
  return getOrderItemQuantities(item).activeQuantity > 0;
}

export function normalizeCancellationReason(rawReason: string): string {
  return rawReason.trim().replace(/\s+/g, " ");
}

export function validateCustomerCancellationReason(rawReason: string): {
  valid: boolean;
  normalized: string;
  error: string | null;
} {
  const normalized = normalizeCancellationReason(rawReason);

  if (!normalized) {
    return {
      valid: false,
      normalized,
      error: "Please provide a cancellation reason.",
    };
  }

  if (normalized.length < CANCELLATION_REASON_MIN_LENGTH) {
    return {
      valid: false,
      normalized,
      error: `Cancellation reason must be at least ${CANCELLATION_REASON_MIN_LENGTH} characters long.`,
    };
  }

  if (normalized.length > CANCELLATION_REASON_MAX_LENGTH) {
    return {
      valid: false,
      normalized,
      error: `Cancellation reason cannot exceed ${CANCELLATION_REASON_MAX_LENGTH} characters.`,
    };
  }

  return {
    valid: true,
    normalized,
    error: null,
  };
}

export function validateOrderItemCancellationQuantity(
  rawQuantity: number,
  activeQuantity: number
): { valid: boolean; quantity: number; error: string | null } {
  if (activeQuantity <= 0) {
    return {
      valid: false,
      quantity: 0,
      error: "This order item has already been fully cancelled.",
    };
  }

  if (!Number.isInteger(rawQuantity) || rawQuantity < 1) {
    return {
      valid: false,
      quantity: rawQuantity,
      error: "Cancellation quantity must be a whole number of at least 1.",
    };
  }

  if (rawQuantity > activeQuantity) {
    return {
      valid: false,
      quantity: rawQuantity,
      error: `You can cancel at most ${activeQuantity} active unit(s) for this item.`,
    };
  }

  return {
    valid: true,
    quantity: rawQuantity,
    error: null,
  };
}

export function isOnlinePaymentMethod(
  paymentMethod: string | undefined | null
): boolean {
  if (!paymentMethod) return false;
  const upper = paymentMethod.toUpperCase();
  return upper === "UPI" || upper === "CARD";
}

export function getOnlinePaymentCancellationNotice(
  paymentMethod: string | undefined | null
): string | null {
  if (!isOnlinePaymentMethod(paymentMethod)) {
    return null;
  }
  return "Please note: Cancelling this order does not confirm or process an automatic refund. Payment refund processing is not integrated yet, and your payment status will remain unchanged.";
}

export function getPartialItemOnlinePaymentNotice(
  paymentMethod: string | undefined | null
): string | null {
  if (!isOnlinePaymentMethod(paymentMethod)) {
    return null;
  }
  return "Please note: Refunds for UPI or Card payments are not processed automatically upon item cancellation. Your payment status will remain unchanged.";
}

export function formatItemCancellationActorLabel(
  actor: OrderItemCancellationHistoryActor | null | undefined
): string {
  if (!actor) return "Customer / Support";
  if (actor.role === "ADMIN") {
    return actor.name ? `${actor.name} (Admin)` : "Admin Support";
  }
  return actor.name ? `${actor.name} (Customer)` : "Customer";
}

function extractApiErrorMessage(
  data: { message?: unknown } | null | undefined,
  fallback: string
): string {
  const raw = data?.message;
  if (Array.isArray(raw) && raw.length > 0) {
    return raw.map((item) => String(item)).join(", ");
  }
  if (typeof raw === "string" && raw.trim()) {
    return raw;
  }
  return fallback;
}

export async function requestCancelMyOrder<TResponse>(
  baseUrl: string,
  orderId: number,
  reason: string,
  token: string
): Promise<TResponse> {
  if (!token) {
    throw new Error("Authentication required. Please sign in to cancel your order.");
  }

  const normalizedReason = normalizeCancellationReason(reason);

  const res = await fetch(`${baseUrl}/orders/${orderId}/cancel`, {
    method: "PATCH",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ reason: normalizedReason }),
  });

  const data = (await res.json().catch(() => ({}))) as { message?: unknown };
  if (!res.ok) {
    const errorMsg = extractApiErrorMessage(
      data,
      `Failed to cancel order (${res.status}).`
    );
    const error = new Error(errorMsg) as Error & { status?: number };
    error.status = res.status;
    throw error;
  }

  return data as TResponse;
}

export async function requestCancelMyOrderItem<TResponse>(
  baseUrl: string,
  orderId: number,
  itemId: number,
  quantity: number,
  reason: string,
  token: string
): Promise<TResponse> {
  if (!token) {
    throw new Error(
      "Authentication required. Please sign in to cancel order items."
    );
  }

  const normalizedReason = normalizeCancellationReason(reason);

  const res = await fetch(
    `${baseUrl}/orders/${orderId}/items/${itemId}/cancel`,
    {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        quantity,
        reason: normalizedReason,
      }),
    }
  );

  const data = (await res.json().catch(() => ({}))) as { message?: unknown };
  if (!res.ok) {
    const errorMsg = extractApiErrorMessage(
      data,
      `Failed to cancel order item (${res.status}).`
    );
    const error = new Error(errorMsg) as Error & { status?: number };
    error.status = res.status;
    throw error;
  }

  return data as TResponse;
}
