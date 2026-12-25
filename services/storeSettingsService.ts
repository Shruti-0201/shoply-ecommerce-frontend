import {
  requestPublicStoreSettings,
  type PublicStoreSettings,
  type StorePaymentMethod,
} from "./storeSettingsHelpers";

export type { PublicStoreSettings, StorePaymentMethod };

function getBackendUrl(): string {
  return process.env.NEXT_PUBLIC_BACKEND_URL || "http://localhost:3000";
}

/**
 * Fetch public store branding, delivery, and enabled payment settings:
 * GET /store/settings
 */
export async function getPublicStoreSettings(): Promise<PublicStoreSettings> {
  return requestPublicStoreSettings(getBackendUrl());
}
