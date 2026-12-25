import { getStoredToken } from "./authService";
import {
  requestUpdateCustomerOrderName,
  type OrderNameEditHistoryEntry,
} from "./orderNameEditHelpers";
import {
  requestCancelMyOrder,
  requestCancelMyOrderItem,
  type OrderItemCancellationHistoryEntry,
} from "./orderCancellationHelpers";

export type {
  OrderNameEditHistoryEntry,
  OrderItemCancellationHistoryEntry,
};

export type OrderStatus =
  | "PENDING"
  | "CONFIRMED"
  | "PROCESSING"
  | "SHIPPED"
  | "DELIVERED"
  | "CANCELLED";

export type PaymentMethod = "COD" | "UPI" | "CARD";

export type PaymentStatus = "PENDING" | "PAID" | "FAILED" | "REFUNDED";

export interface OrderItem {
  id: number;
  orderId: number;
  productId: number;
  productName: string;
  thumbnail?: string | null;
  price: number | string;
  quantity: number;
  cancelledQuantity?: number;
  activeQuantity?: number;
}

export interface Order {
  id: number;
  orderNumber: string;
  userId: number;
  customerName: string;
  customerPhone: string;
  customerEmail: string;
  shippingAddress: string;
  apartment?: string | null;
  city: string;
  state: string;
  pincode: string;
  status: OrderStatus;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  subtotal: number | string;
  deliveryFee: number | string;
  total: number | string;
  cancellationReason?: string | null;
  cancelledAt?: string | null;
  createdAt: string;
  updatedAt: string;
  items: OrderItem[];
  nameEditHistory?: OrderNameEditHistoryEntry[];
  itemCancellationHistory?: OrderItemCancellationHistoryEntry[];
}

export interface CreateOrderItemInput {
  productId: number;
  quantity: number;
}

export interface CreateOrderInput {
  customerName: string;
  customerPhone: string;
  customerEmail: string;
  shippingAddress: string;
  apartment?: string;
  city: string;
  state: string;
  pincode: string;
  paymentMethod: PaymentMethod;
  items: CreateOrderItemInput[];
}

function getBackendUrl(): string {
  return process.env.NEXT_PUBLIC_BACKEND_URL || "http://localhost:3000";
}

/**
 * Create a new customer order.
 * Endpoint: POST /orders
 */
export async function createOrder(
  payload: CreateOrderInput,
  explicitToken?: string
): Promise<Order> {
  const token = explicitToken || getStoredToken();
  if (!token) {
    throw new Error("Authentication required. Please sign in to place your order.");
  }

  const res = await fetch(`${getBackendUrl()}/orders`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(payload),
  });

  const data = await res.json();

  if (!res.ok) {
    const errorMsg = Array.isArray(data.message)
      ? data.message.join(", ")
      : data.message || "Failed to place order. Please try again.";
    throw new Error(errorMsg);
  }

  return data;
}

/**
 * Fetch all orders belonging to the currently authenticated customer.
 * Endpoint: GET /orders/my-orders
 */
export async function getMyOrders(explicitToken?: string): Promise<Order[]> {
  const token = explicitToken || getStoredToken();
  if (!token) {
    throw new Error("Authentication required. Please sign in to view your orders.");
  }

  const res = await fetch(`${getBackendUrl()}/orders/my-orders`, {
    method: "GET",
    headers: {
      Authorization: `Bearer ${token}`,
    },
    cache: "no-store",
  });

  const data = await res.json();

  if (!res.ok) {
    const errorMsg = Array.isArray(data.message)
      ? data.message.join(", ")
      : data.message || "Failed to load order history.";
    throw new Error(errorMsg);
  }

  return data;
}

/**
 * Fetch a single order by ID for the authenticated customer.
 * Endpoint: GET /orders/:id
 */
export async function getOrderById(
  id: number,
  explicitToken?: string
): Promise<Order> {
  const token = explicitToken || getStoredToken();
  if (!token) {
    throw new Error("Authentication required. Please sign in to view order details.");
  }

  const res = await fetch(`${getBackendUrl()}/orders/${id}`, {
    method: "GET",
    headers: {
      Authorization: `Bearer ${token}`,
    },
    cache: "no-store",
  });

  const data = await res.json();

  if (!res.ok) {
    const errorMsg = Array.isArray(data.message)
      ? data.message.join(", ")
      : data.message || "Order not found.";
    throw new Error(errorMsg);
  }

  return data;
}

/**
 * Update the recipient customerName on an eligible (PENDING or CONFIRMED) order:
 * PATCH /orders/:id/customer-name
 */
export async function updateOrderCustomerName(
  orderId: number,
  customerName: string,
  explicitToken?: string
): Promise<Order> {
  const token = explicitToken || getStoredToken();
  if (!token) {
    throw new Error(
      "Authentication required. Please sign in to update recipient details."
    );
  }
  return requestUpdateCustomerOrderName<Order>(
    getBackendUrl(),
    orderId,
    customerName,
    token
  );
}

/**
 * Cancel an authenticated customer's PENDING, CONFIRMED, or PROCESSING order:
 * PATCH /orders/:id/cancel
 */
export async function cancelMyOrder(
  orderId: number,
  reason: string,
  explicitToken?: string
): Promise<Order> {
  const token = explicitToken || getStoredToken();
  if (!token) {
    throw new Error(
      "Authentication required. Please sign in to cancel your order."
    );
  }
  return requestCancelMyOrder<Order>(getBackendUrl(), orderId, reason, token);
}

/**
 * Cancel part or all of a single item's quantity on an authenticated customer's
 * PENDING, CONFIRMED, or PROCESSING order:
 * PATCH /orders/:id/items/:itemId/cancel
 */
export async function cancelMyOrderItem(
  orderId: number,
  itemId: number,
  quantity: number,
  reason: string,
  explicitToken?: string
): Promise<Order> {
  const token = explicitToken || getStoredToken();
  if (!token) {
    throw new Error(
      "Authentication required. Please sign in to cancel order items."
    );
  }
  return requestCancelMyOrderItem<Order>(
    getBackendUrl(),
    orderId,
    itemId,
    quantity,
    reason,
    token
  );
}
