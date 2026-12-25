"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import Navbar from "@/components/Navbar";
import ProductImage from "@/components/ProductImage";
import { useCart } from "@/context/CartContext";
import { getProducts } from "@/services/productService";
import {
  getPublicStoreSettings,
  type PublicStoreSettings,
} from "@/services/storeSettingsService";
import { calculateDeliveryPreview } from "@/services/storeSettingsHelpers";
import { evaluateCartItemsAgainstLiveStock } from "@/services/cartStockHelpers";

export default function CartPage() {
  const {
    cartItems,
    increaseQuantity,
    decreaseQuantity,
    setItemQuantity,
    removeFromCart,
    clearCart,
  } = useCart();

  const [storeSettings, setStoreSettings] =
    useState<PublicStoreSettings | null>(null);
  const [isLoadingSettings, setIsLoadingSettings] = useState<boolean>(true);
  const [settingsError, setSettingsError] = useState<string | null>(null);

  const [liveProducts, setLiveProducts] = useState<
    Array<{ id: number; stock: number }> | null
  >(null);
  const [cartFeedback, setCartFeedback] = useState<string | null>(null);
  const [reloadTick, setReloadTick] = useState(0);

  useEffect(() => {
    let active = true;

    Promise.allSettled([getPublicStoreSettings(), getProducts()]).then(
      ([settingsOutcome, productsOutcome]) => {
        if (!active) return;

        if (settingsOutcome.status === "fulfilled") {
          setStoreSettings(settingsOutcome.value);
          setSettingsError(null);
        } else {
          const reason = settingsOutcome.reason;
          const msg =
            reason instanceof Error && reason.message
              ? reason.message
              : "Unable to load store delivery settings.";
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

  function handleRetryLoad() {
    setIsLoadingSettings(true);
    setSettingsError(null);
    setReloadTick((n) => n + 1);
  }

  const subtotal = cartItems.reduce(
    (total, item) => total + item.price * item.quantity,
    0
  );

  const deliveryPreview = storeSettings
    ? calculateDeliveryPreview(subtotal, storeSettings)
    : null;

  const stockAudit = useMemo(() => {
    if (!liveProducts) {
      return null;
    }
    return evaluateCartItemsAgainstLiveStock(cartItems, liveProducts);
  }, [cartItems, liveProducts]);

  function handleIncreaseQuantity(itemId: number, currentStock?: number) {
    setCartFeedback(null);
    const result = increaseQuantity(itemId, currentStock);
    if (!result.added && result.error) {
      setCartFeedback(result.error);
    }
  }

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
              Looks like you haven&apos;t added anything to your cart yet.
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

  return (
    <div className="min-h-screen bg-gray-50">
      <Navbar />
      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        {/* Header */}
        <div className="mb-8 flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold text-gray-950">Shopping Cart</h1>

            <p className="mt-1 text-sm text-gray-500">
              {cartItems.length} {cartItems.length === 1 ? "item" : "items"} in
              your cart
            </p>
          </div>

          <button
            type="button"
            onClick={() => {
              setCartFeedback(null);
              clearCart();
            }}
            className="text-sm font-semibold text-red-500 hover:text-red-700"
          >
            Clear Cart
          </button>
        </div>

        {cartFeedback && (
          <div
            role="alert"
            className="mb-6 flex items-center justify-between gap-4 rounded-2xl border border-amber-200 bg-amber-50 px-5 py-3 text-sm text-amber-800"
          >
            <span>{cartFeedback}</span>
            <button
              type="button"
              onClick={() => setCartFeedback(null)}
              className="text-xs font-semibold text-amber-900 hover:underline"
            >
              Dismiss
            </button>
          </div>
        )}

        {stockAudit?.hasStockIssues && (
          <div
            role="alert"
            className="mb-6 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-800"
          >
            <p className="font-semibold">
              Stock availability changed for one or more items in your cart:
            </p>
            <ul className="mt-1.5 list-disc space-y-1 pl-5 text-xs text-red-700">
              {stockAudit.blockingErrorMessages.map((msg) => (
                <li key={msg}>{msg}</li>
              ))}
            </ul>
          </div>
        )}

        {/* Layout */}
        <div className="grid gap-8 lg:grid-cols-[1fr_380px]">
          {/* Cart Items */}
          <div className="space-y-4">
            {cartItems.map((item) => {
              const liveIssue = stockAudit?.issuesByItemId[item.id];
              const effectiveStock =
                liveIssue !== undefined
                  ? (liveIssue.availableStock ?? 0)
                  : item.stock;
              const atOrOverStock =
                typeof effectiveStock === "number" &&
                item.quantity >= effectiveStock;

              return (
                <div
                  key={item.id}
                  className="rounded-2xl border border-gray-200 bg-white p-4 sm:p-5"
                >
                  <div className="flex gap-4">
                    {/* Image */}
                    <div className="relative flex h-28 w-28 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-gray-50 sm:h-36 sm:w-36">
                      <ProductImage
                        src={item.thumbnail}
                        alt={item.title}
                        sizes="(max-width: 640px) 112px, 144px"
                        className="object-contain p-3"
                      />
                    </div>

                    {/* Product */}
                    <div className="flex min-w-0 flex-1 flex-col">
                      <div className="flex justify-between gap-4">
                        <div>
                          <Link
                            href={`/products/${item.id}`}
                            className="font-semibold text-gray-950 hover:text-violet-600"
                          >
                            {item.title}
                          </Link>

                          <p className="mt-1 text-sm text-gray-500">
                            Product ID: {item.id}
                          </p>
                        </div>

                        <button
                          type="button"
                          onClick={() => removeFromCart(item.id)}
                          className="text-sm text-gray-400 hover:text-red-500"
                        >
                          Remove
                        </button>
                      </div>

                      {/* Price */}
                      <p className="mt-3 text-lg font-bold text-gray-950">
                        ₹{item.price.toLocaleString("en-IN")}
                      </p>

                      {liveIssue?.issueMessage && (
                        <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-red-600">
                          <span>{liveIssue.issueMessage}</span>
                          {typeof liveIssue.availableStock === "number" &&
                            liveIssue.availableStock > 0 && (
                              <button
                                type="button"
                                onClick={() =>
                                  setItemQuantity(
                                    item.id,
                                    liveIssue.availableStock!,
                                    liveIssue.availableStock!
                                  )
                                }
                                className="rounded-md border border-red-200 bg-red-50 px-2 py-0.5 font-semibold text-red-700 hover:bg-red-100"
                              >
                                Set qty to {liveIssue.availableStock}
                              </button>
                            )}
                        </div>
                      )}

                      {/* Quantity */}
                      <div className="mt-auto flex flex-wrap items-center gap-3 pt-4">
                        <div className="flex w-fit overflow-hidden rounded-lg border border-gray-300">
                          <button
                            type="button"
                            onClick={() => {
                              setCartFeedback(null);
                              decreaseQuantity(item.id);
                            }}
                            aria-label={`Decrease quantity for ${item.title}`}
                            className="px-4 py-2 hover:bg-gray-50"
                          >
                            −
                          </button>

                          <span className="flex min-w-12 items-center justify-center border-x border-gray-300 px-3 text-sm font-semibold">
                            {item.quantity}
                          </span>

                          <button
                            type="button"
                            disabled={atOrOverStock}
                            onClick={() =>
                              handleIncreaseQuantity(item.id, effectiveStock)
                            }
                            aria-label={`Increase quantity for ${item.title}`}
                            className="px-4 py-2 hover:bg-gray-50 disabled:cursor-not-allowed disabled:bg-gray-100 disabled:text-gray-400"
                          >
                            +
                          </button>
                        </div>

                        {typeof effectiveStock === "number" && (
                          <span className="text-xs text-gray-500">
                            {effectiveStock > 0
                              ? `${effectiveStock} in stock`
                              : "Out of stock"}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Summary */}
          <aside className="h-fit rounded-2xl border border-gray-200 bg-white p-6">
            <h2 className="text-xl font-bold text-gray-950">Order Summary</h2>

            <div className="mt-6 space-y-4 text-sm">
              <div className="flex justify-between">
                <span className="text-gray-500">Subtotal</span>

                <span className="font-medium">
                  ₹{subtotal.toLocaleString("en-IN")}
                </span>
              </div>

              <div className="flex justify-between">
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
              </div>
            </div>

            {settingsError && (
              <div
                role="alert"
                className="mt-5 rounded-xl border border-red-200 bg-red-50 p-3.5 text-xs text-red-700"
              >
                <p className="font-semibold">
                  Unable to load live delivery rules
                </p>
                <p className="mt-1">{settingsError}</p>
                <button
                  type="button"
                  onClick={handleRetryLoad}
                  className="mt-2 rounded-lg bg-red-700 px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-red-800"
                >
                  Retry Loading Delivery Rules
                </button>
              </div>
            )}

            {/* Dynamic Free Delivery Banner */}
            {storeSettings &&
              deliveryPreview &&
              !deliveryPreview.isFreeDelivery && (
                <div className="mt-5 rounded-xl bg-violet-50 p-4 text-sm text-violet-700">
                  Add ₹
                  {(
                    storeSettings.freeDeliveryThreshold - subtotal
                  ).toLocaleString("en-IN")}{" "}
                  more to get free delivery (threshold: ₹
                  {storeSettings.freeDeliveryThreshold.toLocaleString("en-IN")}).
                </div>
              )}

            {storeSettings &&
              deliveryPreview &&
              deliveryPreview.isFreeDelivery && (
                <div className="mt-5 rounded-xl bg-green-50 p-4 text-sm font-medium text-green-700">
                  🎉 You unlocked free delivery!
                </div>
              )}

            {/* Checkout */}
            {stockAudit?.hasStockIssues ? (
              <button
                type="button"
                disabled
                className="mt-6 block w-full cursor-not-allowed rounded-xl bg-gray-400 py-4 text-center font-semibold text-white"
              >
                Resolve Stock Issues to Checkout
              </button>
            ) : (
              <Link
                href="/checkout"
                className="mt-6 block w-full rounded-xl bg-gray-950 py-4 text-center font-semibold text-white transition hover:bg-violet-600"
              >
                Proceed to Checkout
              </Link>
            )}

            <Link
              href="/products"
              className="mt-3 block text-center text-sm font-semibold text-gray-600 hover:text-gray-950"
            >
              Continue Shopping
            </Link>
          </aside>
        </div>
      </main>
    </div>
  );
}
