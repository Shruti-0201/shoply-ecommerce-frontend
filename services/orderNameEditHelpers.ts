/**
 * Pure helper utilities for Stage 7.10C: Order Customer Name Editing Frontend.
 * Kept free of Next.js/browser globals so they can be unit-tested in Node.
 */

export const EDITABLE_CUSTOMER_NAME_STATUSES = [
  "PENDING",
  "CONFIRMED",
] as const;

export interface OrderNameEditHistoryActor {
  id: number;
  name: string;
  email: string;
  role?: string;
}

export interface OrderNameEditHistoryEntry {
  id: number;
  orderId: number;
  previousName: string;
  newName: string;
  createdAt: string;
  changedByUser?: OrderNameEditHistoryActor | null;
}

export function canEditOrderCustomerName(
  status: string | undefined | null
): boolean {
  if (!status) return false;
  return (EDITABLE_CUSTOMER_NAME_STATUSES as readonly string[]).includes(
    status
  );
}

export function normalizeOrderCustomerNameInput(rawName: string): string {
  return rawName.trim().replace(/\s+/g, " ");
}

export function validateOrderCustomerNameInput(
  rawNextName: string,
  currentName: string
): { valid: boolean; normalized: string; error: string | null } {
  const normalized = normalizeOrderCustomerNameInput(rawNextName);
  const normalizedCurrent = normalizeOrderCustomerNameInput(currentName || "");

  if (!normalized) {
    return {
      valid: false,
      normalized,
      error: "Customer name cannot be empty.",
    };
  }

  if (normalized.length < 2) {
    return {
      valid: false,
      normalized,
      error: "Customer name must be at least 2 characters long.",
    };
  }

  if (normalized.length > 100) {
    return {
      valid: false,
      normalized,
      error: "Customer name cannot exceed 100 characters.",
    };
  }

  if (normalized === normalizedCurrent) {
    return {
      valid: false,
      normalized,
      error: "Please enter a different name from the current recipient name.",
    };
  }

  return { valid: true, normalized, error: null };
}

export function formatNameEditDateTime(dateStr?: string | null): string {
  if (!dateStr) return "—";
  const parsed = new Date(dateStr);
  if (Number.isNaN(parsed.getTime())) return "—";
  return parsed.toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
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

async function sendCustomerNamePatch<TResponse>(
  url: string,
  customerName: string,
  token: string,
  fallbackError: string
): Promise<TResponse> {
  if (!token) {
    throw new Error("Authentication required. Please sign in to continue.");
  }

  const normalized = normalizeOrderCustomerNameInput(customerName);

  const res = await fetch(url, {
    method: "PATCH",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ customerName: normalized }),
  });

  const data = (await res.json().catch(() => ({}))) as { message?: unknown };
  if (!res.ok) {
    const errorMsg = extractApiErrorMessage(data, fallbackError);
    const error = new Error(errorMsg) as Error & { status?: number };
    error.status = res.status;
    throw error;
  }

  return data as TResponse;
}

export async function requestUpdateCustomerOrderName<TResponse>(
  baseUrl: string,
  orderId: number,
  customerName: string,
  token: string
): Promise<TResponse> {
  return sendCustomerNamePatch<TResponse>(
    `${baseUrl}/orders/${orderId}/customer-name`,
    customerName,
    token,
    "Failed to update recipient name."
  );
}

export async function requestUpdateAdminOrderCustomerName<TResponse>(
  baseUrl: string,
  orderId: number,
  customerName: string,
  token: string
): Promise<TResponse> {
  return sendCustomerNamePatch<TResponse>(
    `${baseUrl}/admin/orders/${orderId}/customer-name`,
    customerName,
    token,
    "Failed to update customer name."
  );
}
