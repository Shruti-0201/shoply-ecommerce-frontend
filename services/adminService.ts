import { getStoredToken } from "./authService";
import {
  ADMIN_PAYMENT_METHOD_OPTIONS,
  assertValidAdminPaymentMethod,
  VALID_ADMIN_PAYMENT_METHODS,
  type AdminPaymentMethod,
} from "./orderFormatters";
import { buildAdminReviewsQueryString } from "./adminReviewHelpers";
import {
  requestChangeAdminPassword,
  requestGetAdminProfile,
  requestUpdateAdminProfile,
  type AdminProfileResponseDto,
  type ChangeAdminPasswordRequestDto,
  type ChangeAdminPasswordResponseDto,
  type UpdateAdminProfileRequestDto,
} from "./adminSettingsHelpers";
import {
  requestGetAdminStoreSettings,
  requestUpdateAdminStoreSettings,
  type AdminStoreSettings,
  type StorePaymentMethod,
  type UpdateStoreSettingsPayload,
} from "./storeSettingsHelpers";
import {
  requestUpdateAdminOrderCustomerName,
  type OrderNameEditHistoryEntry,
} from "./orderNameEditHelpers";
import { type OrderItemCancellationHistoryEntry } from "./orderCancellationHelpers";

export type {
  OrderNameEditHistoryEntry,
  OrderItemCancellationHistoryEntry,
};

export interface DashboardSummary {
  totalProducts: number;
  totalOrders: number;
  totalCustomers: number;
  totalRevenue: number;
}

export interface RecentOrder {
  id: number;
  orderNumber: string;
  customerName: string;
  customerEmail: string;
  total: number;
  status: string;
  paymentMethod: string;
  paymentStatus: string;
  createdAt: string;
}

export interface TopProduct {
  productId: number;
  name: string;
  imageUrl: string | null;
  currentPrice: number | null;
  totalUnitsSold: number;
  totalSalesValue: number;
}

export interface AdminProductCategory {
  id: number;
  name: string;
  description?: string | null;
  createdAt?: string;
  _count?: {
    products?: number;
  };
}

export interface CreateAdminCategoryInput {
  name: string;
  description?: string | null;
}

export interface UpdateAdminCategoryInput {
  name?: string;
  description?: string | null;
}

export interface AdminCategoryDetail extends AdminProductCategory {
  products?: {
    id: number;
    name: string;
    price: number | string;
    stock: number;
    imageUrl: string | null;
  }[];
}

export interface DeleteCategoryResult {
  success: boolean;
  message: string;
  id: number;
}

export interface AdminProduct {
  id: number;
  name: string;
  description: string | null;
  price: number | string;
  originalPrice: number | string | null;
  imageUrl: string | null;
  stock: number;
  categoryId: number | null;
  createdAt: string;
  updatedAt: string;
  category: {
    id: number;
    name: string;
  } | null;
}

export interface AdminProductsResponse {
  products: AdminProduct[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface CreateAdminProductInput {
  name: string;
  price: number;
  originalPrice?: number | null;
  description?: string | null;
  imageUrl?: string | null;
  stock?: number;
  categoryId?: number | null;
}

export interface UpdateAdminProductInput {
  name?: string;
  price?: number;
  originalPrice?: number | null;
  description?: string | null;
  imageUrl?: string | null;
  stock?: number;
  categoryId?: number | null;
}

export interface AdminProductQueryParams {
  page?: number;
  limit?: number;
  search?: string;
  categoryId?: number;
  minPrice?: number;
  maxPrice?: number;
  sortBy?: "createdAt" | "price" | "name" | "stock";
  sortOrder?: "asc" | "desc";
}

export interface DeleteProductResult {
  success: boolean;
  message: string;
  id: number;
}

function getBackendUrl(): string {
  return process.env.NEXT_PUBLIC_BACKEND_URL || "http://localhost:3000";
}

function getAuthHeaders(explicitToken?: string): HeadersInit {
  const token = explicitToken || getStoredToken();
  if (!token) {
    throw new Error(
      "Authentication required. Please sign in as an administrator."
    );
  }
  return {
    "Content-Type": "application/json",
    Authorization: `Bearer ${token}`,
  };
}

/**
 * Fetch high-level store metrics:
 * GET /admin/dashboard/summary
 */
export async function getDashboardSummary(
  explicitToken?: string
): Promise<DashboardSummary> {
  const headers = getAuthHeaders(explicitToken);
  const res = await fetch(`${getBackendUrl()}/admin/dashboard/summary`, {
    method: "GET",
    headers,
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const errorMsg = Array.isArray(data.message)
      ? data.message.join(", ")
      : data.message || `Failed to fetch dashboard summary (${res.status})`;
    throw new Error(errorMsg);
  }
  return data as DashboardSummary;
}

/**
 * Fetch latest customer orders:
 * GET /admin/dashboard/recent-orders
 */
export async function getRecentOrders(
  explicitToken?: string
): Promise<RecentOrder[]> {
  const headers = getAuthHeaders(explicitToken);
  const res = await fetch(`${getBackendUrl()}/admin/dashboard/recent-orders`, {
    method: "GET",
    headers,
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const errorMsg = Array.isArray(data.message)
      ? data.message.join(", ")
      : data.message || `Failed to fetch recent orders (${res.status})`;
    throw new Error(errorMsg);
  }
  return data as RecentOrder[];
}

/**
 * Fetch top products ranked by units sold (excluding cancelled orders):
 * GET /admin/dashboard/top-products
 */
export async function getTopProducts(
  explicitToken?: string
): Promise<TopProduct[]> {
  const headers = getAuthHeaders(explicitToken);
  const res = await fetch(`${getBackendUrl()}/admin/dashboard/top-products`, {
    method: "GET",
    headers,
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const errorMsg = Array.isArray(data.message)
      ? data.message.join(", ")
      : data.message || `Failed to fetch top products (${res.status})`;
    throw new Error(errorMsg);
  }
  return data as TopProduct[];
}

/**
 * Fetch all categories for product forms and filtering:
 * GET /categories
 */
export async function getCategories(): Promise<AdminProductCategory[]> {
  const res = await fetch(`${getBackendUrl()}/categories`, {
    method: "GET",
    headers: { "Content-Type": "application/json" },
  });

  const data = await res.json().catch(() => []);
  if (!res.ok) {
    const errorMsg = Array.isArray(data.message)
      ? data.message.join(", ")
      : data.message || `Failed to fetch categories (${res.status})`;
    throw new Error(errorMsg);
  }
  return data as AdminProductCategory[];
}

/**
 * Fetch paginated & filtered products for admin catalog management:
 * GET /admin/products
 */
export async function getAdminProducts(
  query?: AdminProductQueryParams,
  explicitToken?: string
): Promise<AdminProductsResponse> {
  const headers = getAuthHeaders(explicitToken);
  const params = new URLSearchParams();

  if (query?.page) params.append("page", String(query.page));
  if (query?.limit) params.append("limit", String(query.limit));
  if (query?.search && query.search.trim().length > 0) {
    params.append("search", query.search.trim());
  }
  if (query?.categoryId !== undefined && query.categoryId !== null) {
    params.append("categoryId", String(query.categoryId));
  }
  if (query?.minPrice !== undefined && query.minPrice !== null) {
    params.append("minPrice", String(query.minPrice));
  }
  if (query?.maxPrice !== undefined && query.maxPrice !== null) {
    params.append("maxPrice", String(query.maxPrice));
  }
  if (query?.sortBy) params.append("sortBy", query.sortBy);
  if (query?.sortOrder) params.append("sortOrder", query.sortOrder);

  const queryString = params.toString();
  const url = `${getBackendUrl()}/admin/products${queryString ? `?${queryString}` : ""}`;

  const res = await fetch(url, {
    method: "GET",
    headers,
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const errorMsg = Array.isArray(data.message)
      ? data.message.join(", ")
      : data.message || `Failed to fetch admin products (${res.status})`;
    throw new Error(errorMsg);
  }
  return data as AdminProductsResponse;
}

/**
 * Fetch a single product by ID for admin details/edit:
 * GET /admin/products/:id
 */
export async function getAdminProductById(
  id: number,
  explicitToken?: string
): Promise<AdminProduct> {
  const headers = getAuthHeaders(explicitToken);
  const res = await fetch(`${getBackendUrl()}/admin/products/${id}`, {
    method: "GET",
    headers,
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const errorMsg = Array.isArray(data.message)
      ? data.message.join(", ")
      : data.message || `Failed to fetch product ${id} (${res.status})`;
    throw new Error(errorMsg);
  }
  return data as AdminProduct;
}

/**
 * Create a new product:
 * POST /admin/products
 */
export async function createAdminProduct(
  payload: CreateAdminProductInput,
  explicitToken?: string
): Promise<AdminProduct> {
  const headers = getAuthHeaders(explicitToken);
  const res = await fetch(`${getBackendUrl()}/admin/products`, {
    method: "POST",
    headers,
    body: JSON.stringify(payload),
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const errorMsg = Array.isArray(data.message)
      ? data.message.join(", ")
      : data.message || `Failed to create product (${res.status})`;
    throw new Error(errorMsg);
  }
  return data as AdminProduct;
}

/**
 * Update an existing product:
 * PATCH /admin/products/:id
 */
export async function updateAdminProduct(
  id: number,
  payload: UpdateAdminProductInput,
  explicitToken?: string
): Promise<AdminProduct> {
  const headers = getAuthHeaders(explicitToken);
  const res = await fetch(`${getBackendUrl()}/admin/products/${id}`, {
    method: "PATCH",
    headers,
    body: JSON.stringify(payload),
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const errorMsg = Array.isArray(data.message)
      ? data.message.join(", ")
      : data.message || `Failed to update product (${res.status})`;
    throw new Error(errorMsg);
  }
  return data as AdminProduct;
}

/**
 * Delete a product safely:
 * DELETE /admin/products/:id
 * Note: If the product is referenced in order items or reviews, the backend
 * returns HTTP 409 Conflict with a detailed explanation message.
 */
export async function deleteAdminProduct(
  id: number,
  explicitToken?: string
): Promise<DeleteProductResult> {
  const headers = getAuthHeaders(explicitToken);
  const res = await fetch(`${getBackendUrl()}/admin/products/${id}`, {
    method: "DELETE",
    headers,
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const errorMsg = Array.isArray(data.message)
      ? data.message.join(", ")
      : data.message || `Failed to delete product (${res.status})`;
    // Preserve HTTP status on error object if needed
    const error = new Error(errorMsg) as Error & { status?: number };
    error.status = res.status;
    throw error;
  }
  return data as DeleteProductResult;
}

/**
 * Fetch all categories with optional search (Admin API):
 * GET /admin/categories
 */
export async function getAdminCategories(
  search?: string,
  explicitToken?: string
): Promise<AdminProductCategory[]> {
  const headers = getAuthHeaders(explicitToken);
  const params = new URLSearchParams();
  if (search && search.trim().length > 0) {
    params.append("search", search.trim());
  }

  const queryString = params.toString();
  const url = `${getBackendUrl()}/admin/categories${queryString ? `?${queryString}` : ""}`;

  const res = await fetch(url, {
    method: "GET",
    headers,
  });

  const data = await res.json().catch(() => []);
  if (!res.ok) {
    const errorMsg = Array.isArray(data.message)
      ? data.message.join(", ")
      : data.message || `Failed to fetch categories (${res.status})`;
    throw new Error(errorMsg);
  }
  return data as AdminProductCategory[];
}

/**
 * Fetch a single category by ID with associated products (Admin API):
 * GET /admin/categories/:id
 */
export async function getAdminCategoryById(
  id: number,
  explicitToken?: string
): Promise<AdminCategoryDetail> {
  const headers = getAuthHeaders(explicitToken);
  const res = await fetch(`${getBackendUrl()}/admin/categories/${id}`, {
    method: "GET",
    headers,
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const errorMsg = Array.isArray(data.message)
      ? data.message.join(", ")
      : data.message || `Failed to fetch category ${id} (${res.status})`;
    throw new Error(errorMsg);
  }
  return data as AdminCategoryDetail;
}

/**
 * Create a new category (Admin API):
 * POST /admin/categories
 */
export async function createAdminCategory(
  payload: CreateAdminCategoryInput,
  explicitToken?: string
): Promise<AdminProductCategory> {
  const headers = getAuthHeaders(explicitToken);
  const res = await fetch(`${getBackendUrl()}/admin/categories`, {
    method: "POST",
    headers,
    body: JSON.stringify(payload),
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const errorMsg = Array.isArray(data.message)
      ? data.message.join(", ")
      : data.message || `Failed to create category (${res.status})`;
    const error = new Error(errorMsg) as Error & { status?: number };
    error.status = res.status;
    throw error;
  }
  return data as AdminProductCategory;
}

/**
 * Update an existing category (Admin API):
 * PATCH /admin/categories/:id
 */
export async function updateAdminCategory(
  id: number,
  payload: UpdateAdminCategoryInput,
  explicitToken?: string
): Promise<AdminProductCategory> {
  const headers = getAuthHeaders(explicitToken);
  const res = await fetch(`${getBackendUrl()}/admin/categories/${id}`, {
    method: "PATCH",
    headers,
    body: JSON.stringify(payload),
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const errorMsg = Array.isArray(data.message)
      ? data.message.join(", ")
      : data.message || `Failed to update category (${res.status})`;
    const error = new Error(errorMsg) as Error & { status?: number };
    error.status = res.status;
    throw error;
  }
  return data as AdminProductCategory;
}

/**
 * Delete a category safely (Admin API):
 * DELETE /admin/categories/:id
 * If products exist in this category, backend returns HTTP 409 Conflict.
 */
export async function deleteAdminCategory(
  id: number,
  explicitToken?: string
): Promise<DeleteCategoryResult> {
  const headers = getAuthHeaders(explicitToken);
  const res = await fetch(`${getBackendUrl()}/admin/categories/${id}`, {
    method: "DELETE",
    headers,
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const errorMsg = Array.isArray(data.message)
      ? data.message.join(", ")
      : data.message || `Failed to delete category (${res.status})`;
    const error = new Error(errorMsg) as Error & { status?: number };
    error.status = res.status;
    throw error;
  }
  return data as DeleteCategoryResult;
}

/**
 * Admin Order Interfaces & Types
 */
export type AdminOrderStatus =
  | "PENDING"
  | "CONFIRMED"
  | "PROCESSING"
  | "SHIPPED"
  | "DELIVERED"
  | "CANCELLED";

export {
  ADMIN_PAYMENT_METHOD_OPTIONS,
  VALID_ADMIN_PAYMENT_METHODS,
  assertValidAdminPaymentMethod,
  type AdminPaymentMethod,
};

export type AdminPaymentStatus = "PENDING" | "PAID" | "FAILED" | "REFUNDED";

export interface AdminOrderItem {
  id: number;
  productId: number;
  productName: string;
  thumbnail: string | null;
  price: number;
  quantity: number;
  cancelledQuantity?: number;
  activeQuantity?: number;
  itemTotal: number;
  currentStock?: number | null;
}

export interface AdminOrderListItem {
  id: number;
  orderNumber: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  shippingAddress: string;
  city: string;
  state: string;
  pincode: string;
  subtotal: number;
  deliveryFee: number;
  total: number;
  status: AdminOrderStatus;
  paymentMethod: AdminPaymentMethod;
  paymentStatus: AdminPaymentStatus;
  createdAt: string;
  updatedAt: string;
  totalItems: number;
  uniqueItemCount: number;
  items: AdminOrderItem[];
}

export interface AdminOrdersResponse {
  orders: AdminOrderListItem[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface OrderStatusHistoryItem {
  id: number;
  orderId: number;
  previousStatus: AdminOrderStatus;
  newStatus: AdminOrderStatus;
  reason?: string | null;
  createdAt: string;
  changedBy?: {
    id: number;
    name: string;
    email: string;
    role?: string;
  } | null;
}

export interface AdminOrderDetail {
  id: number;
  orderNumber: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  shippingAddress: string;
  apartment?: string | null;
  city: string;
  state: string;
  pincode: string;
  subtotal: number;
  deliveryFee: number;
  total: number;
  status: AdminOrderStatus;
  paymentMethod: AdminPaymentMethod;
  paymentStatus: AdminPaymentStatus;
  cancellationReason?: string | null;
  cancelledAt?: string | null;
  isStockRestored?: boolean;
  cancelledByUser?: {
    id: number;
    name: string;
    email: string;
    role?: string;
  } | null;
  createdAt: string;
  updatedAt: string;
  user?: {
    id: number;
    name: string;
    email: string;
    role?: string;
  } | null;
  items: AdminOrderItem[];
  statusHistory?: OrderStatusHistoryItem[];
  nameEditHistory?: OrderNameEditHistoryEntry[];
  itemCancellationHistory?: OrderItemCancellationHistoryEntry[];
}

export interface AdminOrderQueryParams {
  search?: string;
  status?: AdminOrderStatus;
  paymentStatus?: AdminPaymentStatus;
  paymentMethod?: AdminPaymentMethod;
  page?: number;
  limit?: number;
  sortBy?: "createdAt" | "total";
  sortOrder?: "asc" | "desc";
}

/**
 * Fetch paginated list of all customer orders (Admin API):
 * GET /admin/orders
 */
export async function getAdminOrders(
  params?: AdminOrderQueryParams,
  explicitToken?: string
): Promise<AdminOrdersResponse> {
  const headers = getAuthHeaders(explicitToken);
  const queryParams = new URLSearchParams();

  if (params?.search) queryParams.set("search", params.search);
  if (params?.status) queryParams.set("status", params.status);
  if (params?.paymentStatus) queryParams.set("paymentStatus", params.paymentStatus);
  if (params?.paymentMethod) {
    assertValidAdminPaymentMethod(params.paymentMethod);
    queryParams.set("paymentMethod", params.paymentMethod);
  }
  if (params?.page) queryParams.set("page", params.page.toString());
  if (params?.limit) queryParams.set("limit", params.limit.toString());
  if (params?.sortBy) queryParams.set("sortBy", params.sortBy);
  if (params?.sortOrder) queryParams.set("sortOrder", params.sortOrder);

  const qs = queryParams.toString();
  const url = `${getBackendUrl()}/admin/orders${qs ? `?${qs}` : ""}`;

  const res = await fetch(url, { headers });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const errorMsg = Array.isArray(data.message)
      ? data.message.join(", ")
      : data.message || `Failed to fetch admin orders (${res.status})`;
    const error = new Error(errorMsg) as Error & { status?: number };
    error.status = res.status;
    throw error;
  }
  return data as AdminOrdersResponse;
}

/**
 * Fetch single order details by ID (Admin API):
 * GET /admin/orders/:id
 */
export async function getAdminOrderById(
  id: number,
  explicitToken?: string
): Promise<AdminOrderDetail> {
  const headers = getAuthHeaders(explicitToken);
  const res = await fetch(`${getBackendUrl()}/admin/orders/${id}`, { headers });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const errorMsg = Array.isArray(data.message)
      ? data.message.join(", ")
      : data.message || `Failed to fetch order details (${res.status})`;
    const error = new Error(errorMsg) as Error & { status?: number };
    error.status = res.status;
    throw error;
  }
  return data as AdminOrderDetail;
}

/**
 * Update order lifecycle status (Admin API):
 * PATCH /admin/orders/:id/status
 */
export async function updateAdminOrderStatus(
  id: number,
  status: AdminOrderStatus,
  reason?: string,
  explicitToken?: string
): Promise<AdminOrderDetail> {
  const headers = getAuthHeaders(explicitToken);
  const payload: { status: AdminOrderStatus; reason?: string } = { status };
  if (reason && reason.trim()) {
    payload.reason = reason.trim();
  }

  const res = await fetch(`${getBackendUrl()}/admin/orders/${id}/status`, {
    method: "PATCH",
    headers,
    body: JSON.stringify(payload),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const errorMsg = Array.isArray(data.message)
      ? data.message.join(", ")
      : data.message || `Failed to update order status (${res.status})`;
    const error = new Error(errorMsg) as Error & { status?: number };
    error.status = res.status;
    throw error;
  }
  return data as AdminOrderDetail;
}

/**
 * Fetch chronological audit history of order status changes (Admin API):
 * GET /admin/orders/:id/history
 */
export async function getAdminOrderHistory(
  id: number,
  explicitToken?: string
): Promise<OrderStatusHistoryItem[]> {
  const headers = getAuthHeaders(explicitToken);
  const res = await fetch(`${getBackendUrl()}/admin/orders/${id}/history`, {
    headers,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const errorMsg = Array.isArray(data.message)
      ? data.message.join(", ")
      : data.message || `Failed to fetch order history (${res.status})`;
    const error = new Error(errorMsg) as Error & { status?: number };
    error.status = res.status;
    throw error;
  }
  return data as OrderStatusHistoryItem[];
}

/**
 * Update the recipient customerName on an eligible (PENDING or CONFIRMED) order (Admin API):
 * PATCH /admin/orders/:id/customer-name
 */
export async function updateAdminOrderCustomerName(
  orderId: number,
  customerName: string,
  explicitToken?: string
): Promise<AdminOrderDetail> {
  return requestUpdateAdminOrderCustomerName<AdminOrderDetail>(
    getBackendUrl(),
    orderId,
    customerName,
    resolveAdminToken(explicitToken)
  );
}

/**
 * Admin Customer Interfaces & Types
 */
export type AdminCustomerHasOrdersFilter = "ALL" | "WITH_ORDERS" | "NO_ORDERS";

export type AdminCustomerSortBy =
  | "createdAt"
  | "name"
  | "orderCount"
  | "totalSpent";

export type AdminCustomerSortOrder = "asc" | "desc";

export interface AdminCustomerListItem {
  id: number;
  name: string;
  email: string;
  createdAt: string;
  orderCount: number;
  totalSpent: number;
  cancelledOrderCount?: number;
  isTestCleanupEligible?: boolean;
}

export interface DeleteTestCustomerResult {
  success: boolean;
  message: string;
  deletedCustomerId: number;
  deletedEmail: string;
  deletedOrdersCount: number;
}

export interface AdminCustomersResponse {
  customers: AdminCustomerListItem[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface AdminCustomerQueryParams {
  search?: string;
  hasOrders?: AdminCustomerHasOrdersFilter;
  page?: number;
  limit?: number;
  sortBy?: AdminCustomerSortBy;
  sortOrder?: AdminCustomerSortOrder;
}

/**
 * Fetch paginated list of customer accounts (Admin API):
 * GET /admin/customers
 */
export async function getAdminCustomers(
  params?: AdminCustomerQueryParams,
  explicitToken?: string
): Promise<AdminCustomersResponse> {
  const headers = getAuthHeaders(explicitToken);
  const queryParams = new URLSearchParams();

  if (params?.search && params.search.trim()) {
    queryParams.set("search", params.search.trim());
  }
  if (params?.hasOrders) queryParams.set("hasOrders", params.hasOrders);
  if (params?.page) queryParams.set("page", params.page.toString());
  if (params?.limit) queryParams.set("limit", params.limit.toString());
  if (params?.sortBy) queryParams.set("sortBy", params.sortBy);
  if (params?.sortOrder) queryParams.set("sortOrder", params.sortOrder);

  const qs = queryParams.toString();
  const url = `${getBackendUrl()}/admin/customers${qs ? `?${qs}` : ""}`;

  const res = await fetch(url, { headers });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const errorMsg = Array.isArray(data.message)
      ? data.message.join(", ")
      : data.message || `Failed to fetch admin customers (${res.status})`;
    const error = new Error(errorMsg) as Error & { status?: number };
    error.status = res.status;
    throw error;
  }
  return data as AdminCustomersResponse;
}

/**
 * Permanently delete an eligible test customer account and its cancelled orders (Admin API):
 * DELETE /admin/customers/:id
 */
export async function deleteAdminTestCustomer(
  id: number,
  explicitToken?: string
): Promise<DeleteTestCustomerResult> {
  const headers = getAuthHeaders(explicitToken);
  const res = await fetch(`${getBackendUrl()}/admin/customers/${id}`, {
    method: "DELETE",
    headers,
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const errorMsg = Array.isArray(data.message)
      ? data.message.join(", ")
      : data.message || `Failed to delete test customer (${res.status})`;
    const error = new Error(errorMsg) as Error & { status?: number };
    error.status = res.status;
    throw error;
  }

  return data as DeleteTestCustomerResult;
}

/**
 * Admin Customer Details & Order History Interfaces (Stage 7.7D)
 */
export interface AdminCustomerOrderItemDetail {
  id: number;
  productId: number;
  productName: string;
  thumbnail: string | null;
  price: number;
  quantity: number;
  cancelledQuantity?: number;
  activeQuantity?: number;
}

export interface AdminCustomerShippingRecipient {
  name: string;
  phone: string;
  email: string;
  address: string;
  apartment: string | null;
  city: string;
  state: string;
  postalCode: string;
  country: string;
}

export interface AdminCustomerOrderStatusHistoryItem {
  id: number;
  previousStatus: AdminOrderStatus;
  newStatus: AdminOrderStatus;
  reason: string | null;
  changedAt: string;
  actor: {
    id: number;
    name: string;
    email: string;
    role: string;
  } | null;
}

export interface AdminCustomerOrderDetail {
  id: number;
  orderNumber: string;
  createdAt: string;
  updatedAt: string;
  status: AdminOrderStatus;
  paymentMethod: AdminPaymentMethod;
  paymentStatus: AdminPaymentStatus;
  subtotal: number;
  deliveryFee: number;
  total: number;
  cancellationReason: string | null;
  cancelledAt: string | null;
  isStockRestored: boolean;
  shippingRecipient: AdminCustomerShippingRecipient;
  items: AdminCustomerOrderItemDetail[];
  statusHistory: AdminCustomerOrderStatusHistoryItem[];
  itemCancellationHistory?: OrderItemCancellationHistoryEntry[];
}

export interface AdminCustomerDetailResponse {
  id: number;
  name: string;
  email: string;
  role: string;
  createdAt: string;
  orderCount: number;
  cancelledOrderCount: number;
  totalSpent: number;
  orders: AdminCustomerOrderDetail[];
}

/**
 * Fetch complete read-only customer details and order history (Admin API):
 * GET /admin/customers/:id
 */
export async function getAdminCustomerById(
  id: number,
  explicitToken?: string
): Promise<AdminCustomerDetailResponse> {
  const headers = getAuthHeaders(explicitToken);
  const res = await fetch(`${getBackendUrl()}/admin/customers/${id}`, {
    headers,
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const errorMsg = Array.isArray(data.message)
      ? data.message.join(", ")
      : data.message || `Failed to fetch customer details (${res.status})`;
    const error = new Error(errorMsg) as Error & { status?: number };
    error.status = res.status;
    throw error;
  }

  return data as AdminCustomerDetailResponse;
}

/**
 * Fetch lifecycle history for a specific order owned by a customer (Admin API):
 * GET /admin/customers/:id/orders/:orderId/history
 */
export async function getAdminCustomerOrderHistory(
  customerId: number,
  orderId: number,
  explicitToken?: string
): Promise<AdminCustomerOrderStatusHistoryItem[]> {
  const headers = getAuthHeaders(explicitToken);
  const res = await fetch(
    `${getBackendUrl()}/admin/customers/${customerId}/orders/${orderId}/history`,
    { headers }
  );

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const errorMsg = Array.isArray(data.message)
      ? data.message.join(", ")
      : data.message || `Failed to fetch customer order history (${res.status})`;
    const error = new Error(errorMsg) as Error & { status?: number };
    error.status = res.status;
    throw error;
  }

  return data as AdminCustomerOrderStatusHistoryItem[];
}

/**
 * Admin Review Management Interfaces & APIs (Stage 7.8C)
 */
export type AdminReviewSortBy = "createdAt" | "rating";
export type AdminReviewSortOrder = "asc" | "desc";

export interface AdminReviewCustomer {
  id: number;
  name: string;
  email: string;
}

export interface AdminReviewProductSummary {
  id: number;
  name: string;
  imageUrl: string | null;
}

export interface AdminReviewProductRatingSummary {
  productId: number;
  averageRating: number | null;
  reviewCount: number;
  ratingDistribution: {
    "1": number;
    "2": number;
    "3": number;
    "4": number;
    "5": number;
  };
}

export interface AdminReviewListItem {
  id: number;
  rating: number;
  comment: string | null;
  productId: number;
  userId: number;
  createdAt: string;
  updatedAt: string;
  customer: AdminReviewCustomer;
  product: AdminReviewProductSummary;
}

export interface AdminReviewsResponse {
  reviews: AdminReviewListItem[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface AdminReviewQueryParams {
  page?: number;
  limit?: number;
  search?: string;
  rating?: number;
  productId?: number;
  sortBy?: AdminReviewSortBy;
  sortOrder?: AdminReviewSortOrder;
}

export interface AdminReviewDetailResponse {
  id: number;
  rating: number;
  comment: string | null;
  productId: number;
  userId: number;
  createdAt: string;
  updatedAt: string;
  customer: AdminReviewCustomer;
  product: {
    id: number;
    name: string;
    imageUrl: string | null;
    price: number;
    stock: number;
    category: {
      id: number;
      name: string;
    } | null;
    ratingSummary: AdminReviewProductRatingSummary;
  };
}

export interface DeleteAdminReviewResult {
  success: boolean;
  message: string;
  deletedReviewId: number;
  productId: number;
  updatedProductRating: AdminReviewProductRatingSummary;
}

/**
 * Fetch paginated customer reviews with filters and sorting (Admin API):
 * GET /admin/reviews
 */
export async function getAdminReviews(
  params?: AdminReviewQueryParams,
  explicitToken?: string
): Promise<AdminReviewsResponse> {
  const headers = getAuthHeaders(explicitToken);
  const qs = buildAdminReviewsQueryString(params);
  const url = `${getBackendUrl()}/admin/reviews${qs ? `?${qs}` : ""}`;

  const res = await fetch(url, { headers });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const errorMsg = Array.isArray(data.message)
      ? data.message.join(", ")
      : data.message || `Failed to fetch admin reviews (${res.status})`;
    const error = new Error(errorMsg) as Error & { status?: number };
    error.status = res.status;
    throw error;
  }

  return data as AdminReviewsResponse;
}

/**
 * Fetch complete single review details with product rating summary (Admin API):
 * GET /admin/reviews/:id
 */
export async function getAdminReviewById(
  id: number,
  explicitToken?: string
): Promise<AdminReviewDetailResponse> {
  const headers = getAuthHeaders(explicitToken);
  const res = await fetch(`${getBackendUrl()}/admin/reviews/${id}`, {
    headers,
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const errorMsg = Array.isArray(data.message)
      ? data.message.join(", ")
      : data.message || `Failed to fetch review details (${res.status})`;
    const error = new Error(errorMsg) as Error & { status?: number };
    error.status = res.status;
    throw error;
  }

  return data as AdminReviewDetailResponse;
}

/**
 * Permanently delete a review (Admin API):
 * DELETE /admin/reviews/:id
 */
export async function deleteAdminReview(
  id: number,
  explicitToken?: string
): Promise<DeleteAdminReviewResult> {
  const headers = getAuthHeaders(explicitToken);
  const res = await fetch(`${getBackendUrl()}/admin/reviews/${id}`, {
    method: "DELETE",
    headers,
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const errorMsg = Array.isArray(data.message)
      ? data.message.join(", ")
      : data.message || `Failed to delete review (${res.status})`;
    const error = new Error(errorMsg) as Error & { status?: number };
    error.status = res.status;
    throw error;
  }

  return data as DeleteAdminReviewResult;
}

/**
 * Admin Profile & Password Management Interfaces & APIs (Stage 7.9C)
 */
export type AdminProfile = AdminProfileResponseDto;
export type UpdateAdminProfileInput = UpdateAdminProfileRequestDto;
export type ChangeAdminPasswordInput = ChangeAdminPasswordRequestDto;
export type ChangeAdminPasswordResult = ChangeAdminPasswordResponseDto;

function resolveAdminToken(explicitToken?: string): string {
  const token = explicitToken || getStoredToken();
  if (!token) {
    throw new Error(
      "Authentication required. Please sign in as an administrator."
    );
  }
  return token;
}

/**
 * Fetch the authenticated administrator's safe profile:
 * GET /admin/profile
 */
export async function getAdminProfile(
  explicitToken?: string
): Promise<AdminProfile> {
  return requestGetAdminProfile(
    getBackendUrl(),
    resolveAdminToken(explicitToken)
  );
}

/**
 * Update the authenticated administrator's name and/or email:
 * PATCH /admin/profile
 */
export async function updateAdminProfile(
  input: UpdateAdminProfileInput,
  explicitToken?: string
): Promise<AdminProfile> {
  return requestUpdateAdminProfile(
    getBackendUrl(),
    resolveAdminToken(explicitToken),
    input
  );
}

/**
 * Change the authenticated administrator's password:
 * PATCH /admin/profile/password
 */
export async function changeAdminPassword(
  input: ChangeAdminPasswordInput,
  explicitToken?: string
): Promise<ChangeAdminPasswordResult> {
  return requestChangeAdminPassword(
    getBackendUrl(),
    resolveAdminToken(explicitToken),
    input
  );
}

/**
 * Admin Store & Delivery Settings Interfaces & APIs (Stage 7.9E)
 */
export type { AdminStoreSettings, StorePaymentMethod };
export type UpdateAdminStoreSettingsInput = UpdateStoreSettingsPayload;

/**
 * Fetch the singleton store configuration for administrators:
 * GET /admin/settings/store
 */
export async function getAdminStoreSettings(
  explicitToken?: string
): Promise<AdminStoreSettings> {
  return requestGetAdminStoreSettings(
    getBackendUrl(),
    resolveAdminToken(explicitToken)
  );
}

/**
 * Update the singleton store configuration:
 * PATCH /admin/settings/store
 */
export async function updateAdminStoreSettings(
  input: UpdateAdminStoreSettingsInput,
  explicitToken?: string
): Promise<AdminStoreSettings> {
  return requestUpdateAdminStoreSettings(
    getBackendUrl(),
    resolveAdminToken(explicitToken),
    input
  );
}
