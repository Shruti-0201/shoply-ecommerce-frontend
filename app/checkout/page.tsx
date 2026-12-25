"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Navbar from "@/components/Navbar";
import ProductImage from "@/components/ProductImage";
import { useCart } from "@/context/CartContext";
import { useAuth } from "@/context/AuthContext";
import { createOrder } from "@/services/orderService";
import { getProducts } from "@/services/productService";
import {
  getPublicStoreSettings,
  type PublicStoreSettings,
  type StorePaymentMethod,
} from "@/services/storeSettingsService";
import {
  buildCreateOrderPayload,
  calculateDeliveryPreview,
  getEnabledPaymentOptions,
  resolveSelectedPaymentMethod,
} from "@/services/storeSettingsHelpers";
import {
  CHECKOUT_LOGIN_REDIRECT,
  evaluateCartItemsAgainstLiveStock,
} from "@/services/cartStockHelpers";

export default function CheckoutPage() {
  const router = useRouter();
  const { cartItems, clearCart } = useCart();
  const { user, token, isAuthenticated, isLoading: isAuthLoading } = useAuth();

  const [formData, setFormData] = useState({
    fullName: null as string | null,
    phone: "",
    email: null as string | null,
    address: "",
    apartment: "",
    city: "",
    state: "",
    pincode: "",
  });

  const [storeSettings, setStoreSettings] =
    useState<PublicStoreSettings | null>(null);
  const [isLoadingSettings, setIsLoadingSettings] = useState<boolean>(true);
  const [settingsError, setSettingsError] = useState<string | null>(null);
  const [selectedPaymentMethod, setSelectedPaymentMethod] =
    useState<StorePaymentMethod | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [liveProducts, setLiveProducts] = useState<
    Array<{ id: number; stock: number }> | null
  >(null);
  const [reloadTick, setReloadTick] = useState(0);

  useEffect(() => {
    let active = true;

    Promise.allSettled([getPublicStoreSettings(), getProducts()]).then(
      ([settingsOutcome, productsOutcome]) => {
        if (!active) return;

        if (settingsOutcome.status === "fulfilled") {
          const settings = settingsOutcome.value;
          setStoreSettings(settings);
          setSettingsError(null);
          setSelectedPaymentMethod((prev) =>
            resolveSelectedPaymentMethod(prev, settings.enabledPaymentMethods)
          );
        } else {
          const err = settingsOutcome.reason;
          const msg =
            err instanceof Error && err.message
              ? err.message
              : "Unable to load store delivery and payment settings.";
          setStoreSettings(null);
          setSettingsError(msg);
        }

        if (productsOutcome.status === "fulfilled") {
          setLiveProducts(
            productsOutcome.value.map((p) => ({
              id: p.id,
              stock: typeof p.stock === "number" ? p.stock : 0,
            }))
          );
        }

        setIsLoadingSettings(false);
      }
    );

    return () => {
      active = false;
    };
  }, [reloadTick]);

  function loadStoreSettings() {
    setIsLoadingSettings(true);
    setSettingsError(null);
    setReloadTick((n) => n + 1);
  }

  const resolvedFullName = formData.fullName ?? user?.name ?? "";
  const resolvedEmail = formData.email ?? user?.email ?? "";

  const subtotal = cartItems.reduce(
    (total, item) => total + item.price * item.quantity,
    0
  );

  const deliveryPreview = storeSettings
    ? calculateDeliveryPreview(subtotal, storeSettings)
    : null;
  const enabledPaymentOptions = storeSettings
    ? getEnabledPaymentOptions(storeSettings.enabledPaymentMethods)
    : [];
  const stockAudit = liveProducts
    ? evaluateCartItemsAgainstLiveStock(cartItems, liveProducts)
    : null;

  // If cart is empty
  if (cartItems.length === 0) {
    return (
      <div className="min-h-screen bg-gray-50">
        <Navbar />
        <main className="mx-auto max-w-6xl px-6 py-16">
          <div className="rounded-3xl border border-gray-200 bg-white px-6 py-16 text-center">
            <div className="text-6xl">🛒</div>

            <h1 className="mt-6 text-3xl font-bold text-gray-900">
              Your cart is empty
            </h1>

            <p className="mt-3 text-gray-500">
              Add some products before going to checkout.
            </p>

            <Link
              href="/products"
              className="mt-8 inline-block rounded-xl bg-gray-950 px-6 py-3 font-semibold text-white transition hover:bg-violet-600"
            >
              Continue Shopping
            </Link>
          </div>
        </main>
      </div>
    );
  }

  function handleInputChange(field: keyof typeof formData, value: string) {
    setFormData((current) => ({
      ...current,
      [field]: value,
    }));
    if (errorMessage) {
      setErrorMessage(null);
    }
  }

  async function handlePlaceOrder() {
    if (isSubmitting) return;
    setErrorMessage(null);

    // 1. Verify authentication
    if (!isAuthenticated || !token) {
      setErrorMessage("Please sign in or create an account to place your order.");
      router.push(CHECKOUT_LOGIN_REDIRECT);
      return;
    }

    // 2. Validate form fields
    if (!resolvedFullName.trim()) {
      setErrorMessage("Please enter your full name.");
      return;
    }

    const phoneRegex = /^(?:\+91|0)?[6-9]\d{9}$/;
    if (!formData.phone.trim() || !phoneRegex.test(formData.phone.trim())) {
      setErrorMessage(
        "Please enter a valid 10-digit Indian phone number (e.g., 9876543210)."
      );
      return;
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!resolvedEmail.trim() || !emailRegex.test(resolvedEmail.trim())) {
      setErrorMessage("Please enter a valid email address.");
      return;
    }

    if (!formData.address.trim()) {
      setErrorMessage("Please enter your delivery street address.");
      return;
    }

    if (!formData.city.trim()) {
      setErrorMessage("Please enter your city.");
      return;
    }

    if (!formData.state.trim()) {
      setErrorMessage("Please enter your state.");
      return;
    }

    const pincodeRegex = /^[1-9][0-9]{5}$/;
    if (!formData.pincode.trim() || !pincodeRegex.test(formData.pincode.trim())) {
      setErrorMessage("Please enter a valid 6-digit Indian postal pincode.");
      return;
    }

    // 3. Ensure live store settings and enabled payment method are ready
    if (!storeSettings || settingsError) {
      setErrorMessage(
        "Store delivery and payment settings are unavailable. Please retry loading settings before placing your order."
      );
      return;
    }

    if (
      !selectedPaymentMethod ||
      !storeSettings.enabledPaymentMethods.includes(selectedPaymentMethod)
    ) {
      setErrorMessage("Please select an available payment method.");
      return;
    }

    if (stockAudit?.hasStockIssues) {
      setErrorMessage(
        stockAudit.blockingErrorMessages[0] ||
          "Some items in your cart exceed available stock. Please update your cart."
      );
      return;
    }

    // 4. Build strict backend-accepted payload (never send deliveryFee, total, or prices)
    const orderPayload = buildCreateOrderPayload({
      customerName: resolvedFullName,
      customerPhone: formData.phone,
      customerEmail: resolvedEmail,
      shippingAddress: formData.address,
      apartment: formData.apartment,
      city: formData.city,
      state: formData.state,
      pincode: formData.pincode,
      paymentMethod: selectedPaymentMethod,
      items: cartItems.map((item) => ({
        productId: Number(item.id),
        quantity: item.quantity,
      })),
    });

    setIsSubmitting(true);

    try {
      const order = await createOrder(orderPayload, token);

      // Clear cart ONLY after successful backend order creation
      clearCart();

      // Redirect to Order Success with real order ID and order number
      router.push(
        `/order-success?orderId=${order.id}&orderNumber=${encodeURIComponent(
          order.orderNumber
        )}`
      );
    } catch (err: unknown) {
      const msg =
        err instanceof Error && err.message
          ? err.message
          : "Failed to place order. Please review your details and try again.";
      setErrorMessage(msg);
      // Re-sync live product stock in case another customer purchased remaining units concurrently
      getProducts()
        .then((prods) =>
          setLiveProducts(
            prods.map((p) => ({
              id: p.id,
              stock: typeof p.stock === "number" ? p.stock : 0,
            }))
          )
        )
        .catch(() => {});
      setIsSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <Navbar />
      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        {/* Header */}
        <div className="mb-8">
          <Link
            href="/cart"
            className="text-sm font-medium text-gray-500 hover:text-gray-950"
          >
            ← Back to Cart
          </Link>

          <h1 className="mt-4 text-3xl font-bold text-gray-950">Checkout</h1>

          <p className="mt-1 text-gray-500">
            Complete your order details below.
          </p>
        </div>

        {/* Guest Warning Banner if not logged in */}
        {!isAuthLoading && !isAuthenticated && (
          <div className="mb-6 flex flex-col items-start justify-between gap-4 rounded-2xl border border-amber-200 bg-amber-50 p-5 sm:flex-row sm:items-center">
            <div>
              <p className="font-semibold text-amber-900">
                You are currently checking out as a guest
              </p>
              <p className="mt-1 text-sm text-amber-700">
                Sign in to automatically save this order to your account and track its status.
              </p>
            </div>
            <Link
              href={CHECKOUT_LOGIN_REDIRECT}
              className="inline-flex shrink-0 items-center justify-center rounded-xl bg-amber-900 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-amber-800"
            >
              Sign In to Checkout
            </Link>
          </div>
        )}

        {/* Live Stock Warning Banner */}
        {stockAudit?.hasStockIssues && (
          <div
            role="alert"
            className="mb-6 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-800"
          >
            <p className="font-semibold">
              Stock availability changed since adding to cart:
            </p>
            <ul className="mt-1 list-disc space-y-1 pl-5 text-xs text-red-700">
              {stockAudit.blockingErrorMessages.map((msg) => (
                <li key={msg}>{msg}</li>
              ))}
            </ul>
            <Link
              href="/cart"
              className="mt-3 inline-block rounded-lg bg-red-700 px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-red-800"
            >
              Return to Cart to Update Quantities
            </Link>
          </div>
        )}

        {/* Error Alert Banner */}
        {errorMessage && (
          <div className="mb-6 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">
            <div className="flex items-center gap-2">
              <span className="text-base font-bold">⚠️</span>
              <span>{errorMessage}</span>
            </div>
          </div>
        )}

        <div className="grid gap-8 lg:grid-cols-[1fr_380px]">
          {/* LEFT SIDE */}
          <div className="space-y-6">
            {/* Delivery Details */}
            <section className="rounded-2xl border border-gray-200 bg-white p-6">
              <h2 className="text-xl font-bold text-gray-950">
                Delivery Details
              </h2>

              <div className="mt-6 grid gap-5 sm:grid-cols-2">
                {/* Full Name */}
                <div>
                  <label className="text-sm font-medium text-gray-700">
                    Full Name <span className="text-red-500">*</span>
                  </label>

                  <input
                    type="text"
                    value={resolvedFullName}
                    onChange={(event) =>
                      handleInputChange("fullName", event.target.value)
                    }
                    placeholder="Enter your full name"
                    disabled={isSubmitting}
                    className="mt-2 w-full rounded-xl border border-gray-300 px-4 py-3 outline-none transition focus:border-violet-500 disabled:bg-gray-100"
                  />
                </div>

                {/* Phone */}
                <div>
                  <label className="text-sm font-medium text-gray-700">
                    Phone Number <span className="text-red-500">*</span>
                  </label>

                  <input
                    type="tel"
                    value={formData.phone}
                    onChange={(event) =>
                      handleInputChange("phone", event.target.value)
                    }
                    placeholder="10-digit mobile number"
                    disabled={isSubmitting}
                    className="mt-2 w-full rounded-xl border border-gray-300 px-4 py-3 outline-none transition focus:border-violet-500 disabled:bg-gray-100"
                  />
                </div>

                {/* Email */}
                <div className="sm:col-span-2">
                  <label className="text-sm font-medium text-gray-700">
                    Email Address <span className="text-red-500">*</span>
                  </label>

                  <input
                    type="email"
                    value={resolvedEmail}
                    onChange={(event) =>
                      handleInputChange("email", event.target.value)
                    }
                    placeholder="Enter your email"
                    disabled={isSubmitting}
                    className="mt-2 w-full rounded-xl border border-gray-300 px-4 py-3 outline-none transition focus:border-violet-500 disabled:bg-gray-100"
                  />
                </div>

                {/* Address */}
                <div className="sm:col-span-2">
                  <label className="text-sm font-medium text-gray-700">
                    Address <span className="text-red-500">*</span>
                  </label>

                  <textarea
                    value={formData.address}
                    onChange={(event) =>
                      handleInputChange("address", event.target.value)
                    }
                    placeholder="House number, street, area"
                    rows={3}
                    disabled={isSubmitting}
                    className="mt-2 w-full resize-none rounded-xl border border-gray-300 px-4 py-3 outline-none transition focus:border-violet-500 disabled:bg-gray-100"
                  />
                </div>

                {/* Apartment */}
                <div>
                  <label className="text-sm font-medium text-gray-700">
                    Apartment / Building{" "}
                    <span className="text-xs text-gray-400">(Optional)</span>
                  </label>

                  <input
                    type="text"
                    value={formData.apartment}
                    onChange={(event) =>
                      handleInputChange("apartment", event.target.value)
                    }
                    placeholder="Apartment, suite, landmark"
                    disabled={isSubmitting}
                    className="mt-2 w-full rounded-xl border border-gray-300 px-4 py-3 outline-none transition focus:border-violet-500 disabled:bg-gray-100"
                  />
                </div>

                {/* City */}
                <div>
                  <label className="text-sm font-medium text-gray-700">
                    City <span className="text-red-500">*</span>
                  </label>

                  <input
                    type="text"
                    value={formData.city}
                    onChange={(event) =>
                      handleInputChange("city", event.target.value)
                    }
                    placeholder="City"
                    disabled={isSubmitting}
                    className="mt-2 w-full rounded-xl border border-gray-300 px-4 py-3 outline-none transition focus:border-violet-500 disabled:bg-gray-100"
                  />
                </div>

                {/* State */}
                <div>
                  <label className="text-sm font-medium text-gray-700">
                    State <span className="text-red-500">*</span>
                  </label>

                  <input
                    type="text"
                    value={formData.state}
                    onChange={(event) =>
                      handleInputChange("state", event.target.value)
                    }
                    placeholder="State"
                    disabled={isSubmitting}
                    className="mt-2 w-full rounded-xl border border-gray-300 px-4 py-3 outline-none transition focus:border-violet-500 disabled:bg-gray-100"
                  />
                </div>

                {/* Pincode */}
                <div>
                  <label className="text-sm font-medium text-gray-700">
                    Pincode <span className="text-red-500">*</span>
                  </label>

                  <input
                    type="text"
                    value={formData.pincode}
                    onChange={(event) =>
                      handleInputChange("pincode", event.target.value)
                    }
                    placeholder="6-digit pincode"
                    disabled={isSubmitting}
                    className="mt-2 w-full rounded-xl border border-gray-300 px-4 py-3 outline-none transition focus:border-violet-500 disabled:bg-gray-100"
                  />
                </div>
              </div>
            </section>

            {/* Payment */}
            <section className="rounded-2xl border border-gray-200 bg-white p-6">
              <h2 className="text-xl font-bold text-gray-950">
                Payment Method
              </h2>

              {isLoadingSettings ? (
                <div className="mt-5 space-y-3" aria-live="polite">
                  <p className="text-sm text-gray-500">
                    Loading available payment methods...
                  </p>
                  <div className="h-16 animate-pulse rounded-xl bg-gray-100" />
                  <div className="h-16 animate-pulse rounded-xl bg-gray-100" />
                </div>
              ) : settingsError ? (
                <div
                  role="alert"
                  className="mt-5 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800"
                >
                  <p className="font-semibold">
                    Unable to load payment and delivery settings
                  </p>
                  <p className="mt-1 text-xs text-red-700">{settingsError}</p>
                  <button
                    type="button"
                    onClick={loadStoreSettings}
                    className="mt-3 rounded-lg bg-red-700 px-4 py-2 text-xs font-semibold text-white transition hover:bg-red-800"
                  >
                    Retry Loading Settings
                  </button>
                </div>
              ) : enabledPaymentOptions.length === 0 ? (
                <div className="mt-5 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
                  No payment methods are currently enabled by the store.
                </div>
              ) : (
                <div className="mt-5 space-y-3">
                  {enabledPaymentOptions.map((option) => (
                    <label
                      key={option.enumValue}
                      className="flex cursor-pointer items-center gap-3 rounded-xl border border-gray-200 p-4 transition hover:bg-gray-50"
                    >
                      <input
                        type="radio"
                        name="payment"
                        value={option.enumValue}
                        checked={selectedPaymentMethod === option.enumValue}
                        onChange={() =>
                          setSelectedPaymentMethod(option.enumValue)
                        }
                        disabled={isSubmitting}
                      />

                      <div>
                        <p className="font-semibold text-gray-900">
                          {option.label}
                        </p>
                        <p className="text-sm text-gray-500">
                          {option.description}
                        </p>
                      </div>
                    </label>
                  ))}
                </div>
              )}
            </section>
          </div>

          {/* RIGHT SIDE */}
          <aside className="h-fit rounded-2xl border border-gray-200 bg-white p-6">
            <h2 className="text-xl font-bold text-gray-950">Order Summary</h2>

            {/* Products */}
            <div className="mt-6 space-y-4">
              {cartItems.map((item) => (
                <div key={item.id} className="flex gap-3">
                  <div className="relative h-16 w-16 shrink-0 overflow-hidden rounded-xl bg-gray-50">
                    <ProductImage
                      src={item.thumbnail}
                      alt={item.title}
                      sizes="64px"
                      className="object-contain p-2"
                    />
                  </div>

                  <div className="min-w-0 flex-1">
                    <p className="line-clamp-2 text-sm font-medium text-gray-900">
                      {item.title}
                    </p>

                    <p className="mt-1 text-sm text-gray-500">
                      Qty: {item.quantity}
                    </p>
                  </div>

                  <p className="text-sm font-semibold text-gray-900">
                    ₹{(item.price * item.quantity).toLocaleString("en-IN")}
                  </p>
                </div>
              ))}
            </div>

            {/* Price Summary */}
            <div className="mt-6 space-y-4 border-t border-gray-100 pt-6">
              <div className="flex justify-between text-sm">
                <span className="text-gray-500">Subtotal</span>
                <span className="font-medium">
                  ₹{subtotal.toLocaleString("en-IN")}
                </span>
              </div>

              <div className="flex justify-between text-sm">
                <span className="text-gray-500">Delivery</span>
                <span className="font-medium">
                  {isLoadingSettings
                    ? "Loading..."
                    : settingsError || !deliveryPreview
                      ? "Unavailable"
                      : deliveryPreview.isFreeDelivery
                        ? "FREE"
                        : `₹${deliveryPreview.deliveryFee.toLocaleString("en-IN")}`}
                </span>
              </div>

              {storeSettings &&
                deliveryPreview &&
                !deliveryPreview.isFreeDelivery && (
                  <p className="text-xs text-violet-700">
                    Add ₹
                    {(
                      storeSettings.freeDeliveryThreshold - subtotal
                    ).toLocaleString("en-IN")}{" "}
                    more for free delivery (threshold: ₹
                    {storeSettings.freeDeliveryThreshold.toLocaleString(
                      "en-IN"
                    )}
                    ).
                  </p>
                )}

              <div className="border-t border-gray-100 pt-4">
                <div className="flex justify-between">
                  <span className="font-semibold">Total</span>
                  <span className="text-xl font-bold">
                    {isLoadingSettings
                      ? "Loading..."
                      : settingsError || !deliveryPreview
                        ? "—"
                        : `₹${deliveryPreview.total.toLocaleString("en-IN")}`}
                  </span>
                </div>
                {storeSettings && (
                  <p className="mt-1 text-[11px] text-gray-400">
                    Currency: {storeSettings.currency} (₹) · Final total
                    verified on server
                  </p>
                )}
              </div>
            </div>

            {/* Place Order Button */}
            <button
              type="button"
              onClick={handlePlaceOrder}
              disabled={
                isSubmitting ||
                isLoadingSettings ||
                !!settingsError ||
                !storeSettings ||
                !selectedPaymentMethod ||
                !!stockAudit?.hasStockIssues
              }
              className="mt-6 flex w-full items-center justify-center rounded-xl bg-gray-950 py-4 font-semibold text-white transition hover:bg-violet-600 disabled:cursor-not-allowed disabled:bg-gray-400"
            >
              {isSubmitting ? (
                <div className="flex items-center gap-2">
                  <div className="h-5 w-5 animate-spin rounded-full border-2 border-white border-t-transparent" />
                  <span>Processing Order...</span>
                </div>
              ) : (
                "Place Order"
              )}
            </button>

            <p className="mt-4 text-center text-xs text-gray-500">
              By placing your order, you agree to{" "}
              {storeSettings?.storeName || "Shoply"}&apos;s terms and
              conditions.
            </p>
            {(storeSettings?.supportEmail || storeSettings?.supportPhone) && (
              <p className="mt-2 text-center text-[11px] text-gray-400">
                Need help?{" "}
                {[storeSettings.supportEmail, storeSettings.supportPhone]
                  .filter(Boolean)
                  .join(" · ")}
              </p>
            )}
          </aside>
        </div>
      </main>
    </div>
  );
}
