"use client";

import { useCallback, useEffect, useState } from "react";
import { useAuth } from "@/context/AuthContext";
import {
  Store,
  Mail,
  Phone,
  MapPin,
  Truck,
  CreditCard,
  Coins,
  Pencil,
  Save,
  X,
  RotateCw,
  CheckCircle2,
  AlertCircle,
} from "lucide-react";
import {
  AdminStoreSettings,
  getAdminStoreSettings,
  StorePaymentMethod,
  updateAdminStoreSettings,
} from "@/services/adminService";
import {
  ALL_PAYMENT_METHOD_OPTIONS,
  buildUpdateStoreSettingsPayload,
  hasStoreSettingsChanges,
  mapAdminStoreToFormInput,
  StoreSettingsFormInput,
  validateStoreSettingsForm,
} from "@/services/storeSettingsHelpers";

const EMPTY_STORE_FORM: StoreSettingsFormInput = {
  storeName: "",
  supportEmail: "",
  supportPhone: "",
  storeAddress: "",
  deliveryFee: "0",
  freeDeliveryThreshold: "0",
  enabledPaymentMethods: [],
};

export default function AdminStoreSettingsSection() {
  const { token } = useAuth();

  const [storeSettings, setStoreSettings] = useState<AdminStoreSettings | null>(
    null
  );
  const [isLoadingStore, setIsLoadingStore] = useState<boolean>(true);
  const [storeLoadError, setStoreLoadError] = useState<string | null>(null);

  const [isEditingStore, setIsEditingStore] = useState<boolean>(false);
  const [storeForm, setStoreForm] =
    useState<StoreSettingsFormInput>(EMPTY_STORE_FORM);
  const [storeFieldErrors, setStoreFieldErrors] = useState<
    Record<string, string>
  >({});
  const [storeSubmitError, setStoreSubmitError] = useState<string | null>(null);
  const [storeSuccessMsg, setStoreSuccessMsg] = useState<string | null>(null);
  const [isSavingStore, setIsSavingStore] = useState<boolean>(false);

  const loadStoreSettings = useCallback(async () => {
    setIsLoadingStore(true);
    setStoreLoadError(null);
    try {
      const data = await getAdminStoreSettings(token || undefined);
      setStoreSettings(data);
      setStoreForm(mapAdminStoreToFormInput(data));
      setStoreFieldErrors({});
      setStoreSubmitError(null);
      setIsEditingStore(false);
    } catch (err: unknown) {
      const msg =
        err instanceof Error && err.message
          ? err.message
          : "Failed to load store configuration.";
      setStoreLoadError(msg);
    } finally {
      setIsLoadingStore(false);
    }
  }, [token]);

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (active) {
        void loadStoreSettings();
      }
    });
    return () => {
      active = false;
    };
  }, [loadStoreSettings]);

  const storeDirty = storeSettings
    ? hasStoreSettingsChanges(storeSettings, storeForm)
    : false;

  function handleEnterStoreEdit() {
    if (!storeSettings) return;
    setStoreForm(mapAdminStoreToFormInput(storeSettings));
    setStoreFieldErrors({});
    setStoreSubmitError(null);
    setStoreSuccessMsg(null);
    setIsEditingStore(true);
  }

  function handleCancelStoreEdit() {
    if (storeSettings) {
      setStoreForm(mapAdminStoreToFormInput(storeSettings));
    }
    setStoreFieldErrors({});
    setStoreSubmitError(null);
    setIsEditingStore(false);
  }

  function updateField<K extends keyof StoreSettingsFormInput>(
    key: K,
    value: StoreSettingsFormInput[K]
  ) {
    setStoreForm((prev) => ({ ...prev, [key]: value }));
    if (storeFieldErrors[key] || storeSubmitError) {
      setStoreFieldErrors((prev) => ({ ...prev, [key]: "" }));
      setStoreSubmitError(null);
    }
  }

  function togglePaymentMethod(method: StorePaymentMethod) {
    setStoreForm((prev) => {
      const exists = prev.enabledPaymentMethods.includes(method);
      const next = exists
        ? prev.enabledPaymentMethods.filter((m) => m !== method)
        : [...prev.enabledPaymentMethods, method];
      return { ...prev, enabledPaymentMethods: next };
    });
    if (storeFieldErrors.enabledPaymentMethods || storeSubmitError) {
      setStoreFieldErrors((prev) => ({ ...prev, enabledPaymentMethods: "" }));
      setStoreSubmitError(null);
    }
  }

  async function handleSaveStoreSettings(e: React.FormEvent) {
    e.preventDefault();
    if (!storeSettings || isSavingStore) return;

    setStoreSubmitError(null);
    setStoreSuccessMsg(null);

    const errors = validateStoreSettingsForm(storeForm);
    setStoreFieldErrors(errors);
    if (Object.keys(errors).length > 0) {
      return;
    }

    if (!storeDirty) {
      setStoreSubmitError("No changes detected to update.");
      return;
    }

    const payload = buildUpdateStoreSettingsPayload(storeForm);
    setIsSavingStore(true);
    try {
      await updateAdminStoreSettings(payload, token || undefined);
      // Explicitly refresh from server to stay synchronized with PostgreSQL singleton state
      const refreshed = await getAdminStoreSettings(token || undefined);
      setStoreSettings(refreshed);
      setStoreForm(mapAdminStoreToFormInput(refreshed));
      setStoreFieldErrors({});
      setIsEditingStore(false);
      setStoreSuccessMsg("Store configuration updated successfully.");
    } catch (err: unknown) {
      const msg =
        err instanceof Error && err.message
          ? err.message
          : "Failed to update store configuration.";
      setStoreSubmitError(msg);
    } finally {
      setIsSavingStore(false);
    }
  }

  return (
    <section
      aria-labelledby="store-configuration-heading"
      className="rounded-2xl border border-slate-800 bg-slate-900/90 p-6 shadow-xl"
    >
      {/* Header */}
      <div className="flex flex-col gap-3 border-b border-slate-800 pb-5 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl border border-violet-500/25 bg-violet-500/15 text-violet-400">
              <Store size={16} />
            </span>
            <h2
              id="store-configuration-heading"
              className="text-base font-bold text-white"
            >
              Store Configuration
            </h2>
          </div>
          <p className="mt-1.5 text-xs text-slate-400">
            Configure storefront identity, customer support contact details,
            INR delivery fees, and enabled checkout payment methods.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <span className="inline-flex items-center gap-1 rounded-full border border-slate-700 bg-slate-800/80 px-2.5 py-1 text-[11px] font-semibold text-slate-300">
            <Coins size={12} className="text-violet-400" />
            Currency: {storeSettings?.currency || "INR"} (₹)
          </span>
          <button
            type="button"
            onClick={loadStoreSettings}
            disabled={isLoadingStore || isSavingStore}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs font-semibold text-slate-200 transition hover:bg-slate-800 hover:text-white disabled:cursor-not-allowed disabled:opacity-60"
          >
            <RotateCw
              size={13}
              className={isLoadingStore ? "animate-spin" : ""}
            />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {/* Loading Skeleton */}
      {isLoadingStore && (
        <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2 animate-pulse">
          {[0, 1, 2, 3].map((slot) => (
            <div
              key={slot}
              className="h-16 rounded-xl border border-slate-800 bg-slate-950/70"
            />
          ))}
        </div>
      )}

      {/* Initial Load Error */}
      {!isLoadingStore && storeLoadError && (
        <div className="mt-5 rounded-xl border border-red-500/30 bg-red-500/10 p-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-2.5 text-xs text-red-200">
              <AlertCircle
                size={17}
                className="shrink-0 text-red-400 mt-0.5"
              />
              <div>
                <p className="font-semibold">
                  Unable to Load Store Configuration
                </p>
                <p className="mt-0.5 text-slate-300">{storeLoadError}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={loadStoreSettings}
              className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl border border-red-500/30 bg-red-500/20 px-3.5 py-2 text-xs font-semibold text-red-200 transition hover:bg-red-500/30"
            >
              <RotateCw size={13} />
              <span>Retry</span>
            </button>
          </div>
        </div>
      )}

      {/* Success Banner */}
      {!isLoadingStore && !storeLoadError && storeSuccessMsg && (
        <div
          role="status"
          className="mt-5 flex items-start gap-2.5 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3.5 text-xs text-emerald-200"
        >
          <CheckCircle2
            size={17}
            className="shrink-0 text-emerald-400 mt-0.5"
          />
          <span>{storeSuccessMsg}</span>
        </div>
      )}

      {/* Submit Error Banner */}
      {!isLoadingStore && !storeLoadError && storeSubmitError && (
        <div
          role="alert"
          className="mt-5 flex items-start gap-2.5 rounded-xl border border-red-500/30 bg-red-500/10 p-3.5 text-xs text-red-200"
        >
          <AlertCircle size={17} className="shrink-0 text-red-400 mt-0.5" />
          <span>{storeSubmitError}</span>
        </div>
      )}

      {/* Default Read-Only Store View */}
      {!isLoadingStore && !storeLoadError && storeSettings && !isEditingStore && (
        <div className="mt-5 space-y-5">
          <div className="grid grid-cols-1 gap-4 rounded-xl border border-slate-800/80 bg-slate-950/70 p-4 sm:grid-cols-2 lg:grid-cols-3">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                Store Name
              </p>
              <p className="mt-1 text-sm font-semibold text-white">
                {storeSettings.storeName}
              </p>
            </div>

            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                Support Email
              </p>
              <p className="mt-1 truncate text-sm text-slate-200">
                {storeSettings.supportEmail || "Not configured"}
              </p>
            </div>

            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                Support Phone
              </p>
              <p className="mt-1 text-sm text-slate-200">
                {storeSettings.supportPhone || "Not configured"}
              </p>
            </div>

            <div className="sm:col-span-2 lg:col-span-3">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                Store Address
              </p>
              <p className="mt-1 text-sm text-slate-200">
                {storeSettings.storeAddress || "Not configured"}
              </p>
            </div>

            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                Delivery Fee
              </p>
              <p className="mt-1 text-sm font-semibold text-white">
                ₹{storeSettings.deliveryFee.toLocaleString("en-IN")}
              </p>
            </div>

            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                Free Delivery Threshold
              </p>
              <p className="mt-1 text-sm font-semibold text-white">
                ₹{storeSettings.freeDeliveryThreshold.toLocaleString("en-IN")}
              </p>
            </div>

            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                Currency (Read-Only)
              </p>
              <p className="mt-1 text-sm font-medium text-violet-300">
                {storeSettings.currency} (₹)
              </p>
            </div>

            <div className="sm:col-span-2 lg:col-span-3">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                Enabled Payment Methods
              </p>
              <div className="mt-2 flex flex-wrap gap-2">
                {ALL_PAYMENT_METHOD_OPTIONS.map((opt) => {
                  const enabled = storeSettings.enabledPaymentMethods.includes(
                    opt.enumValue
                  );
                  return (
                    <span
                      key={opt.enumValue}
                      className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-semibold ${
                        enabled
                          ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-300"
                          : "border-slate-800 bg-slate-900 text-slate-500 line-through"
                      }`}
                    >
                      <CreditCard size={12} />
                      <span>
                        {opt.enumValue} ({opt.label})
                      </span>
                    </span>
                  );
                })}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={handleEnterStoreEdit}
            className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-violet-600 px-5 text-sm font-semibold text-white shadow-lg shadow-violet-600/25 transition hover:bg-violet-500 sm:w-auto"
          >
            <Pencil size={15} />
            <span>Edit Store Settings</span>
          </button>
        </div>
      )}

      {/* Explicit Edit Store Settings Mode */}
      {!isLoadingStore && !storeLoadError && storeSettings && isEditingStore && (
        <form onSubmit={handleSaveStoreSettings} className="mt-5 space-y-5">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {/* Store Name */}
            <div>
              <label
                htmlFor="store-settings-name"
                className="block text-xs font-semibold uppercase tracking-wider text-slate-300"
              >
                Store Name
              </label>
              <div className="relative mt-2">
                <Store
                  size={16}
                  className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500"
                />
                <input
                  id="store-settings-name"
                  type="text"
                  value={storeForm.storeName}
                  disabled={isSavingStore}
                  onChange={(e) => updateField("storeName", e.target.value)}
                  placeholder="Shoply"
                  className={`h-11 w-full rounded-xl border bg-slate-950 pl-10 pr-4 text-sm text-white placeholder-slate-500 outline-none transition disabled:cursor-not-allowed disabled:opacity-60 ${
                    storeFieldErrors.storeName
                      ? "border-red-500/70 focus:border-red-500 focus:ring-2 focus:ring-red-500/20"
                      : "border-slate-700 focus:border-violet-500 focus:ring-2 focus:ring-violet-500/20"
                  }`}
                />
              </div>
              {storeFieldErrors.storeName && (
                <p className="mt-1.5 text-xs text-red-400">
                  {storeFieldErrors.storeName}
                </p>
              )}
            </div>

            {/* Support Email */}
            <div>
              <label
                htmlFor="store-settings-email"
                className="block text-xs font-semibold uppercase tracking-wider text-slate-300"
              >
                Support Email{" "}
                <span className="text-[10px] font-normal text-slate-500">
                  (Optional)
                </span>
              </label>
              <div className="relative mt-2">
                <Mail
                  size={16}
                  className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500"
                />
                <input
                  id="store-settings-email"
                  type="email"
                  value={storeForm.supportEmail}
                  disabled={isSavingStore}
                  onChange={(e) => updateField("supportEmail", e.target.value)}
                  placeholder="support@shoply.com"
                  className={`h-11 w-full rounded-xl border bg-slate-950 pl-10 pr-4 text-sm text-white placeholder-slate-500 outline-none transition disabled:cursor-not-allowed disabled:opacity-60 ${
                    storeFieldErrors.supportEmail
                      ? "border-red-500/70 focus:border-red-500 focus:ring-2 focus:ring-red-500/20"
                      : "border-slate-700 focus:border-violet-500 focus:ring-2 focus:ring-violet-500/20"
                  }`}
                />
              </div>
              {storeFieldErrors.supportEmail && (
                <p className="mt-1.5 text-xs text-red-400">
                  {storeFieldErrors.supportEmail}
                </p>
              )}
            </div>

            {/* Support Phone */}
            <div>
              <label
                htmlFor="store-settings-phone"
                className="block text-xs font-semibold uppercase tracking-wider text-slate-300"
              >
                Support Phone{" "}
                <span className="text-[10px] font-normal text-slate-500">
                  (Optional)
                </span>
              </label>
              <div className="relative mt-2">
                <Phone
                  size={16}
                  className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500"
                />
                <input
                  id="store-settings-phone"
                  type="text"
                  value={storeForm.supportPhone}
                  disabled={isSavingStore}
                  onChange={(e) => updateField("supportPhone", e.target.value)}
                  placeholder="+91 9876543210"
                  className={`h-11 w-full rounded-xl border bg-slate-950 pl-10 pr-4 text-sm text-white placeholder-slate-500 outline-none transition disabled:cursor-not-allowed disabled:opacity-60 ${
                    storeFieldErrors.supportPhone
                      ? "border-red-500/70 focus:border-red-500 focus:ring-2 focus:ring-red-500/20"
                      : "border-slate-700 focus:border-violet-500 focus:ring-2 focus:ring-violet-500/20"
                  }`}
                />
              </div>
              {storeFieldErrors.supportPhone && (
                <p className="mt-1.5 text-xs text-red-400">
                  {storeFieldErrors.supportPhone}
                </p>
              )}
            </div>

            {/* Read-only Currency */}
            <div>
              <label
                htmlFor="store-settings-currency"
                className="block text-xs font-semibold uppercase tracking-wider text-slate-300"
              >
                Currency (Read-Only)
              </label>
              <input
                id="store-settings-currency"
                type="text"
                readOnly
                disabled
                value={`${storeSettings.currency} (₹)`}
                className="mt-2 h-11 w-full rounded-xl border border-slate-800 bg-slate-950/60 px-4 text-sm font-medium text-slate-400 cursor-not-allowed"
              />
            </div>

            {/* Store Address */}
            <div className="sm:col-span-2">
              <label
                htmlFor="store-settings-address"
                className="block text-xs font-semibold uppercase tracking-wider text-slate-300"
              >
                Store Address{" "}
                <span className="text-[10px] font-normal text-slate-500">
                  (Optional)
                </span>
              </label>
              <div className="relative mt-2">
                <MapPin
                  size={16}
                  className="pointer-events-none absolute left-3.5 top-3.5 text-slate-500"
                />
                <textarea
                  id="store-settings-address"
                  rows={2}
                  value={storeForm.storeAddress}
                  disabled={isSavingStore}
                  onChange={(e) => updateField("storeAddress", e.target.value)}
                  placeholder="Registered store address"
                  className={`w-full resize-none rounded-xl border bg-slate-950 pl-10 pr-4 py-2.5 text-sm text-white placeholder-slate-500 outline-none transition disabled:cursor-not-allowed disabled:opacity-60 ${
                    storeFieldErrors.storeAddress
                      ? "border-red-500/70 focus:border-red-500 focus:ring-2 focus:ring-red-500/20"
                      : "border-slate-700 focus:border-violet-500 focus:ring-2 focus:ring-violet-500/20"
                  }`}
                />
              </div>
              {storeFieldErrors.storeAddress && (
                <p className="mt-1.5 text-xs text-red-400">
                  {storeFieldErrors.storeAddress}
                </p>
              )}
            </div>

            {/* Delivery Fee */}
            <div>
              <label
                htmlFor="store-settings-delivery-fee"
                className="block text-xs font-semibold uppercase tracking-wider text-slate-300"
              >
                Delivery Fee (₹)
              </label>
              <div className="relative mt-2">
                <Truck
                  size={16}
                  className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500"
                />
                <input
                  id="store-settings-delivery-fee"
                  type="number"
                  min={0}
                  step={1}
                  value={storeForm.deliveryFee}
                  disabled={isSavingStore}
                  onChange={(e) => updateField("deliveryFee", e.target.value)}
                  className={`h-11 w-full rounded-xl border bg-slate-950 pl-10 pr-4 text-sm text-white placeholder-slate-500 outline-none transition disabled:cursor-not-allowed disabled:opacity-60 ${
                    storeFieldErrors.deliveryFee
                      ? "border-red-500/70 focus:border-red-500 focus:ring-2 focus:ring-red-500/20"
                      : "border-slate-700 focus:border-violet-500 focus:ring-2 focus:ring-violet-500/20"
                  }`}
                />
              </div>
              {storeFieldErrors.deliveryFee && (
                <p className="mt-1.5 text-xs text-red-400">
                  {storeFieldErrors.deliveryFee}
                </p>
              )}
            </div>

            {/* Free Delivery Threshold */}
            <div>
              <label
                htmlFor="store-settings-free-threshold"
                className="block text-xs font-semibold uppercase tracking-wider text-slate-300"
              >
                Free Delivery Threshold (₹)
              </label>
              <div className="relative mt-2">
                <Truck
                  size={16}
                  className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500"
                />
                <input
                  id="store-settings-free-threshold"
                  type="number"
                  min={0}
                  step={1}
                  value={storeForm.freeDeliveryThreshold}
                  disabled={isSavingStore}
                  onChange={(e) =>
                    updateField("freeDeliveryThreshold", e.target.value)
                  }
                  className={`h-11 w-full rounded-xl border bg-slate-950 pl-10 pr-4 text-sm text-white placeholder-slate-500 outline-none transition disabled:cursor-not-allowed disabled:opacity-60 ${
                    storeFieldErrors.freeDeliveryThreshold
                      ? "border-red-500/70 focus:border-red-500 focus:ring-2 focus:ring-red-500/20"
                      : "border-slate-700 focus:border-violet-500 focus:ring-2 focus:ring-violet-500/20"
                  }`}
                />
              </div>
              {storeFieldErrors.freeDeliveryThreshold && (
                <p className="mt-1.5 text-xs text-red-400">
                  {storeFieldErrors.freeDeliveryThreshold}
                </p>
              )}
            </div>
          </div>

          {/* Enabled Payment Methods */}
          <div>
            <span className="block text-xs font-semibold uppercase tracking-wider text-slate-300">
              Enabled Payment Methods
            </span>
            <p className="mt-1 text-[11px] text-slate-400">
              Select which payment options are available at customer checkout
              (at least one must remain enabled).
            </p>
            <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-3">
              {ALL_PAYMENT_METHOD_OPTIONS.map((opt) => {
                const checked = storeForm.enabledPaymentMethods.includes(
                  opt.enumValue
                );
                return (
                  <label
                    key={opt.enumValue}
                    className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3.5 transition ${
                      checked
                        ? "border-violet-500/50 bg-violet-500/10"
                        : "border-slate-800 bg-slate-950 hover:border-slate-700"
                    } ${isSavingStore ? "opacity-60 cursor-not-allowed" : ""}`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      disabled={isSavingStore}
                      onChange={() => togglePaymentMethod(opt.enumValue)}
                      className="mt-0.5 h-4 w-4 accent-violet-500"
                    />
                    <div>
                      <p className="text-xs font-bold text-white">
                        {opt.enumValue} – {opt.label}
                      </p>
                      <p className="mt-0.5 text-[11px] text-slate-400">
                        {opt.description}
                      </p>
                    </div>
                  </label>
                );
              })}
            </div>
            {storeFieldErrors.enabledPaymentMethods && (
              <p className="mt-2 text-xs text-red-400">
                {storeFieldErrors.enabledPaymentMethods}
              </p>
            )}
          </div>

          <div className="flex flex-col-reverse gap-3 pt-1 sm:flex-row sm:items-center sm:justify-end">
            <button
              type="button"
              onClick={handleCancelStoreEdit}
              disabled={isSavingStore}
              className="flex h-11 items-center justify-center gap-2 rounded-xl border border-slate-700 bg-slate-800/80 px-4 text-sm font-semibold text-slate-200 transition hover:bg-slate-800 hover:text-white disabled:cursor-not-allowed disabled:opacity-60"
            >
              <X size={15} />
              <span>Cancel</span>
            </button>

            <button
              type="submit"
              disabled={isSavingStore || !storeDirty}
              className="flex h-11 items-center justify-center gap-2 rounded-xl bg-violet-600 px-5 text-sm font-semibold text-white shadow-lg shadow-violet-600/25 transition hover:bg-violet-500 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isSavingStore ? (
                <>
                  <span className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
                  <span>Saving Store Settings...</span>
                </>
              ) : (
                <>
                  <Save size={15} />
                  <span>Save Changes</span>
                </>
              )}
            </button>
          </div>
        </form>
      )}
    </section>
  );
}
