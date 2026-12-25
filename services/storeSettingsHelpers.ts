/**
 * Pure helper utilities for Stage 7.9E: Store & Delivery Settings Frontend Integration.
 * Kept free of Next.js/browser globals so they can be unit-tested in Node.
 */

export type StorePaymentMethod = "COD" | "UPI" | "CARD";

export interface PublicStoreSettings {
  storeName: string;
  supportEmail: string | null;
  supportPhone: string | null;
  storeAddress: string | null;
  deliveryFee: number;
  freeDeliveryThreshold: number;
  enabledPaymentMethods: StorePaymentMethod[];
  currency: string;
}

export interface AdminStoreSettings extends PublicStoreSettings {
  id: number;
  createdAt: string;
  updatedAt: string;
}

export interface UpdateStoreSettingsPayload {
  storeName?: string;
  supportEmail?: string | null;
  supportPhone?: string | null;
  storeAddress?: string | null;
  deliveryFee?: number;
  freeDeliveryThreshold?: number;
  enabledPaymentMethods?: StorePaymentMethod[];
}

export interface StoreSettingsFormInput {
  storeName: string;
  supportEmail: string;
  supportPhone: string;
  storeAddress: string;
  deliveryFee: string;
  freeDeliveryThreshold: string;
  enabledPaymentMethods: StorePaymentMethod[];
}

export interface PaymentMethodDisplayOption {
  enumValue: StorePaymentMethod;
  radioValue: "cod" | "upi" | "card";
  label: string;
  description: string;
}

export const ALL_PAYMENT_METHOD_OPTIONS: PaymentMethodDisplayOption[] = [
  {
    enumValue: "COD",
    radioValue: "cod",
    label: "Cash on Delivery",
    description: "Pay cash when your order arrives.",
  },
  {
    enumValue: "UPI",
    radioValue: "upi",
    label: "UPI",
    description: "Instant payment via Google Pay, PhonePe, or Paytm.",
  },
  {
    enumValue: "CARD",
    radioValue: "card",
    label: "Credit / Debit Card",
    description: "Pay securely with Visa, Mastercard, or RuPay.",
  },
];

const SIMPLE_EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const VALID_PHONE_REGEX = /^(?=.*\d)[0-9+\-\s()]{7,20}$/;

export function parseStoreSettingsApiError(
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

export function mapAdminStoreToFormInput(
  settings: Pick<
    AdminStoreSettings,
    | "storeName"
    | "supportEmail"
    | "supportPhone"
    | "storeAddress"
    | "deliveryFee"
    | "freeDeliveryThreshold"
    | "enabledPaymentMethods"
  >
): StoreSettingsFormInput {
  return {
    storeName: settings.storeName ?? "",
    supportEmail: settings.supportEmail ?? "",
    supportPhone: settings.supportPhone ?? "",
    storeAddress: settings.storeAddress ?? "",
    deliveryFee: String(settings.deliveryFee ?? 0),
    freeDeliveryThreshold: String(settings.freeDeliveryThreshold ?? 0),
    enabledPaymentMethods: [...(settings.enabledPaymentMethods ?? [])],
  };
}

function parseNonNegativeIntegerField(raw: string): number | null {
  const trimmed = raw.trim();
  if (!trimmed || !/^\d+$/.test(trimmed)) {
    return null;
  }
  const num = Number(trimmed);
  if (!Number.isInteger(num) || num < 0) {
    return null;
  }
  return num;
}

export function hasStoreSettingsChanges(
  original: Pick<
    AdminStoreSettings,
    | "storeName"
    | "supportEmail"
    | "supportPhone"
    | "storeAddress"
    | "deliveryFee"
    | "freeDeliveryThreshold"
    | "enabledPaymentMethods"
  >,
  form: StoreSettingsFormInput
): boolean {
  const origMethods = [...original.enabledPaymentMethods];
  const nextMethods = [...form.enabledPaymentMethods];
  const methodsEqual =
    origMethods.length === nextMethods.length &&
    origMethods.every((m, idx) => m === nextMethods[idx]);

  return (
    form.storeName.trim() !== (original.storeName ?? "").trim() ||
    (form.supportEmail.trim().toLowerCase() || null) !==
      (original.supportEmail ?? null) ||
    (form.supportPhone.trim() || null) !== (original.supportPhone ?? null) ||
    (form.storeAddress.trim() || null) !== (original.storeAddress ?? null) ||
    form.deliveryFee.trim() !== String(original.deliveryFee) ||
    form.freeDeliveryThreshold.trim() !==
      String(original.freeDeliveryThreshold) ||
    !methodsEqual
  );
}

export function validateStoreSettingsForm(
  form: StoreSettingsFormInput
): Record<string, string> {
  const errors: Record<string, string> = {};

  const trimmedName = form.storeName.trim();
  if (!trimmedName) {
    errors.storeName = "Store name is required.";
  } else if (trimmedName.length > 120) {
    errors.storeName = "Store name cannot exceed 120 characters.";
  }

  const trimmedEmail = form.supportEmail.trim().toLowerCase();
  if (trimmedEmail && !SIMPLE_EMAIL_REGEX.test(trimmedEmail)) {
    errors.supportEmail = "Please enter a valid support email address.";
  } else if (trimmedEmail.length > 160) {
    errors.supportEmail = "Support email cannot exceed 160 characters.";
  }

  const trimmedPhone = form.supportPhone.trim();
  if (trimmedPhone && !VALID_PHONE_REGEX.test(trimmedPhone)) {
    errors.supportPhone =
      "Support phone must be 7-20 characters and contain valid digits.";
  }

  const trimmedAddress = form.storeAddress.trim();
  if (trimmedAddress.length > 300) {
    errors.storeAddress = "Store address cannot exceed 300 characters.";
  }

  const parsedDeliveryFee = parseNonNegativeIntegerField(form.deliveryFee);
  if (parsedDeliveryFee === null) {
    errors.deliveryFee = "Delivery fee must be a non-negative whole number.";
  } else if (parsedDeliveryFee > 100000) {
    errors.deliveryFee = "Delivery fee cannot exceed 100000.";
  }

  const parsedThreshold = parseNonNegativeIntegerField(
    form.freeDeliveryThreshold
  );
  if (parsedThreshold === null) {
    errors.freeDeliveryThreshold =
      "Free delivery threshold must be a non-negative whole number.";
  } else if (parsedThreshold > 1000000) {
    errors.freeDeliveryThreshold =
      "Free delivery threshold cannot exceed 1000000.";
  }

  const uniqueMethods = Array.from(new Set(form.enabledPaymentMethods));
  if (uniqueMethods.length === 0) {
    errors.enabledPaymentMethods =
      "At least one payment method must remain enabled.";
  }

  return errors;
}

/**
 * Construct a strict PATCH /admin/settings/store payload omitting
 * server-controlled fields (id, createdAt, updatedAt, currency).
 */
export function buildUpdateStoreSettingsPayload(
  form: StoreSettingsFormInput
): UpdateStoreSettingsPayload {
  const deliveryFee = parseNonNegativeIntegerField(form.deliveryFee);
  const freeDeliveryThreshold = parseNonNegativeIntegerField(
    form.freeDeliveryThreshold
  );

  return {
    storeName: form.storeName.trim(),
    supportEmail: form.supportEmail.trim().toLowerCase() || null,
    supportPhone: form.supportPhone.trim() || null,
    storeAddress: form.storeAddress.trim() || null,
    deliveryFee: deliveryFee ?? 0,
    freeDeliveryThreshold: freeDeliveryThreshold ?? 0,
    enabledPaymentMethods: Array.from(new Set(form.enabledPaymentMethods)),
  };
}

export function calculateDeliveryPreview(
  subtotal: number,
  settings: Pick<PublicStoreSettings, "deliveryFee" | "freeDeliveryThreshold">
): { deliveryFee: number; total: number; isFreeDelivery: boolean } {
  const safeSubtotal = Number.isFinite(subtotal) && subtotal > 0 ? subtotal : 0;
  const safeThreshold = Math.max(0, Number(settings.freeDeliveryThreshold) || 0);
  const safeFee = Math.max(0, Number(settings.deliveryFee) || 0);
  const isFreeDelivery = safeSubtotal >= safeThreshold;
  const deliveryFee = isFreeDelivery ? 0 : safeFee;
  return {
    deliveryFee,
    total: safeSubtotal + deliveryFee,
    isFreeDelivery,
  };
}

export function getEnabledPaymentOptions(
  enabledMethods: StorePaymentMethod[]
): PaymentMethodDisplayOption[] {
  const enabledSet = new Set(enabledMethods);
  return ALL_PAYMENT_METHOD_OPTIONS.filter((opt) =>
    enabledSet.has(opt.enumValue)
  );
}

export function resolveSelectedPaymentMethod(
  current: StorePaymentMethod | null | undefined,
  enabledMethods: StorePaymentMethod[]
): StorePaymentMethod | null {
  if (!enabledMethods || enabledMethods.length === 0) {
    return null;
  }
  if (current && enabledMethods.includes(current)) {
    return current;
  }
  return enabledMethods[0];
}

export function buildCreateOrderPayload(input: {
  customerName: string;
  customerPhone: string;
  customerEmail: string;
  shippingAddress: string;
  apartment?: string;
  city: string;
  state: string;
  pincode: string;
  paymentMethod: StorePaymentMethod;
  items: Array<{ productId: number; quantity: number }>;
}) {
  return {
    customerName: input.customerName.trim(),
    customerPhone: input.customerPhone.trim(),
    customerEmail: input.customerEmail.trim(),
    shippingAddress: input.shippingAddress.trim(),
    apartment: input.apartment?.trim() || undefined,
    city: input.city.trim(),
    state: input.state.trim(),
    pincode: input.pincode.trim(),
    paymentMethod: input.paymentMethod,
    items: input.items.map((item) => ({
      productId: Number(item.productId),
      quantity: item.quantity,
    })),
  };
}

async function parseJsonOrThrow<T>(
  res: Response,
  fallbackError: string
): Promise<T> {
  const data = (await res.json().catch(() => ({}))) as { message?: unknown };
  if (!res.ok) {
    const errorMsg = parseStoreSettingsApiError(data, fallbackError);
    const error = new Error(errorMsg) as Error & { status?: number };
    error.status = res.status;
    throw error;
  }
  return data as T;
}

export async function requestPublicStoreSettings(
  baseUrl: string
): Promise<PublicStoreSettings> {
  const res = await fetch(`${baseUrl}/store/settings`, {
    method: "GET",
    headers: { "Content-Type": "application/json" },
    cache: "no-store",
  });
  return parseJsonOrThrow<PublicStoreSettings>(
    res,
    `Failed to load store settings (${res.status})`
  );
}

export async function requestGetAdminStoreSettings(
  baseUrl: string,
  token: string
): Promise<AdminStoreSettings> {
  if (!token) {
    throw new Error(
      "Authentication required. Please sign in as an administrator."
    );
  }
  const res = await fetch(`${baseUrl}/admin/settings/store`, {
    method: "GET",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    cache: "no-store",
  });
  return parseJsonOrThrow<AdminStoreSettings>(
    res,
    `Failed to load store configuration (${res.status})`
  );
}

export async function requestUpdateAdminStoreSettings(
  baseUrl: string,
  token: string,
  input: UpdateStoreSettingsPayload
): Promise<AdminStoreSettings> {
  if (!token) {
    throw new Error(
      "Authentication required. Please sign in as an administrator."
    );
  }

  // Whitelist strictly editable fields; never forward id, createdAt, updatedAt, or currency
  const safeBody: UpdateStoreSettingsPayload = {};
  if (input.storeName !== undefined) safeBody.storeName = input.storeName.trim();
  if (input.supportEmail !== undefined) {
    safeBody.supportEmail =
      input.supportEmail === null
        ? null
        : input.supportEmail.trim().toLowerCase() || null;
  }
  if (input.supportPhone !== undefined) {
    safeBody.supportPhone =
      input.supportPhone === null ? null : input.supportPhone.trim() || null;
  }
  if (input.storeAddress !== undefined) {
    safeBody.storeAddress =
      input.storeAddress === null ? null : input.storeAddress.trim() || null;
  }
  if (input.deliveryFee !== undefined) safeBody.deliveryFee = input.deliveryFee;
  if (input.freeDeliveryThreshold !== undefined) {
    safeBody.freeDeliveryThreshold = input.freeDeliveryThreshold;
  }
  if (input.enabledPaymentMethods !== undefined) {
    safeBody.enabledPaymentMethods = Array.from(
      new Set(input.enabledPaymentMethods)
    );
  }

  const res = await fetch(`${baseUrl}/admin/settings/store`, {
    method: "PATCH",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(safeBody),
  });
  return parseJsonOrThrow<AdminStoreSettings>(
    res,
    `Failed to update store configuration (${res.status})`
  );
}
