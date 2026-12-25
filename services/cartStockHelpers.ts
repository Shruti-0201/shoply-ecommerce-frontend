/**
 * Pure helper utilities for Stage 7.13B:
 * Checkout redirect path, safe cart storage parsing, stock-aware cart/Buy Now validation,
 * and live inventory reconciliation against backend GET /products data.
 * Kept free of Next.js/browser globals so it can be unit-tested in Node.
 */

export const CHECKOUT_LOGIN_REDIRECT = "/login?redirect=/checkout";

export interface StockAwareCartItem {
  id: number;
  title: string;
  price: number;
  thumbnail: string;
  quantity: number;
  stock?: number;
}

export interface AddToCartValidationResult {
  allowed: boolean;
  nextQuantity: number;
  addedQuantity: number;
  error: string | null;
}

export interface LiveCartStockIssue {
  itemId: number;
  availableStock: number | null;
  isOutOfStock: boolean;
  exceedsStock: boolean;
  issueMessage: string | null;
}

export function validateAddToCartQuantity(
  currentCartQuantity: number,
  requestedQuantity: number,
  availableStock?: number | null
): AddToCartValidationResult {
  const safeCurrent = Math.max(0, Math.floor(Number(currentCartQuantity) || 0));

  if (!Number.isInteger(requestedQuantity) || requestedQuantity < 1) {
    return {
      allowed: false,
      nextQuantity: safeCurrent,
      addedQuantity: 0,
      error: "Please select a valid quantity of at least 1.",
    };
  }

  if (typeof availableStock === "number" && Number.isFinite(availableStock)) {
    const safeStock = Math.max(0, Math.floor(availableStock));

    if (safeStock <= 0) {
      return {
        allowed: false,
        nextQuantity: safeCurrent,
        addedQuantity: 0,
        error: "This product is currently out of stock.",
      };
    }

    if (safeCurrent >= safeStock) {
      return {
        allowed: false,
        nextQuantity: safeCurrent,
        addedQuantity: 0,
        error: `Only ${safeStock} unit${safeStock === 1 ? "" : "s"} available in stock (already in cart).`,
      };
    }

    const remainingAddable = safeStock - safeCurrent;
    if (requestedQuantity > remainingAddable) {
      return {
        allowed: false,
        nextQuantity: safeCurrent,
        addedQuantity: 0,
        error: `Only ${safeStock} unit${safeStock === 1 ? "" : "s"} available in stock (${remainingAddable} more can be added).`,
      };
    }
  }

  return {
    allowed: true,
    nextQuantity: safeCurrent + requestedQuantity,
    addedQuantity: requestedQuantity,
    error: null,
  };
}

export function validateBuyNowSelection(
  requestedQuantity: number,
  availableStock?: number | null
): { allowed: boolean; error: string | null } {
  if (!Number.isInteger(requestedQuantity) || requestedQuantity < 1) {
    return {
      allowed: false,
      error: "Please select a valid quantity of at least 1.",
    };
  }

  if (typeof availableStock === "number" && Number.isFinite(availableStock)) {
    const safeStock = Math.max(0, Math.floor(availableStock));
    if (safeStock <= 0) {
      return {
        allowed: false,
        error: "This product is currently out of stock.",
      };
    }
    if (requestedQuantity > safeStock) {
      return {
        allowed: false,
        error: `Only ${safeStock} unit${safeStock === 1 ? "" : "s"} available in stock.`,
      };
    }
  }

  return { allowed: true, error: null };
}

export function evaluateCartItemsAgainstLiveStock(
  cartItems: Array<{ id: number; title: string; quantity: number }>,
  liveProducts: Array<{ id: number; stock: number }>
): {
  issuesByItemId: Record<number, LiveCartStockIssue>;
  hasStockIssues: boolean;
  blockingErrorMessages: string[];
} {
  const stockById = new Map<number, number>();
  for (const product of liveProducts) {
    if (typeof product.id === "number" && typeof product.stock === "number") {
      stockById.set(product.id, Math.max(0, Math.floor(product.stock)));
    }
  }

  const issuesByItemId: Record<number, LiveCartStockIssue> = {};
  const blockingErrorMessages: string[] = [];

  for (const item of cartItems) {
    const hasLiveRecord = stockById.has(item.id);
    if (!hasLiveRecord) {
      const msg = `"${item.title}" is no longer available in the catalog. Remove it to continue.`;
      issuesByItemId[item.id] = {
        itemId: item.id,
        availableStock: null,
        isOutOfStock: true,
        exceedsStock: true,
        issueMessage: msg,
      };
      blockingErrorMessages.push(msg);
      continue;
    }

    const availableStock = stockById.get(item.id)!;
    if (availableStock <= 0) {
      const msg = `"${item.title}" is currently out of stock. Remove it to proceed with checkout.`;
      issuesByItemId[item.id] = {
        itemId: item.id,
        availableStock: 0,
        isOutOfStock: true,
        exceedsStock: true,
        issueMessage: msg,
      };
      blockingErrorMessages.push(msg);
      continue;
    }

    if (item.quantity > availableStock) {
      const msg = `Only ${availableStock} unit${
        availableStock === 1 ? "" : "s"
      } of "${item.title}" left in stock (your cart has ${item.quantity}).`;
      issuesByItemId[item.id] = {
        itemId: item.id,
        availableStock,
        isOutOfStock: false,
        exceedsStock: true,
        issueMessage: msg,
      };
      blockingErrorMessages.push(msg);
      continue;
    }

    issuesByItemId[item.id] = {
      itemId: item.id,
      availableStock,
      isOutOfStock: false,
      exceedsStock: false,
      issueMessage: null,
    };
  }

  return {
    issuesByItemId,
    hasStockIssues: blockingErrorMessages.length > 0,
    blockingErrorMessages,
  };
}

export function parseStoredCartItems(
  rawJson: string | null | undefined
): StockAwareCartItem[] {
  if (!rawJson) return [];
  try {
    const parsed = JSON.parse(rawJson);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (entry): entry is StockAwareCartItem =>
        Boolean(entry) &&
        typeof entry === "object" &&
        typeof entry.id === "number" &&
        typeof entry.title === "string" &&
        typeof entry.price === "number" &&
        typeof entry.quantity === "number" &&
        entry.quantity >= 1
    );
  } catch {
    return [];
  }
}
