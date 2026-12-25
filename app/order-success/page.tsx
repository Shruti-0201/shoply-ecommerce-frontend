"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import Navbar from "@/components/Navbar";
import ProductImage from "@/components/ProductImage";
import { useAuth } from "@/context/AuthContext";
import { getOrderById, Order } from "@/services/orderService";

function OrderSuccessContent() {
  const searchParams = useSearchParams();
  const { token, isAuthenticated } = useAuth();

  const orderIdParam = searchParams.get("orderId");
  const orderNumberParam = searchParams.get("orderNumber");

  const [order, setOrder] = useState<Order | null>(null);
  const [isLoadingOrder, setIsLoadingOrder] = useState<boolean>(true);

  useEffect(() => {
    async function loadOrder() {
      if (!orderIdParam || !token || !isAuthenticated) {
        setIsLoadingOrder(false);
        return;
      }

      try {
        const orderData = await getOrderById(Number(orderIdParam), token);
        setOrder(orderData);
      } catch {
        // Fall back gracefully to query params display
      } finally {
        setIsLoadingOrder(false);
      }
    }

    loadOrder();
  }, [orderIdParam, token, isAuthenticated]);

  function formatPaymentMethod(method: string | undefined) {
    switch (method?.toUpperCase()) {
      case "COD":
        return "Cash on Delivery";
      case "UPI":
        return "UPI";
      case "CARD":
        return "Credit / Debit Card";
      default:
        return method || "Standard Payment";
    }
  }

  const displayOrderNumber =
    order?.orderNumber || orderNumberParam || (orderIdParam ? `#${orderIdParam}` : null);

  return (
    <main className="min-h-screen bg-gray-50 py-12 sm:py-16">
      <div className="mx-auto max-w-3xl px-4 sm:px-6">
        <div className="overflow-hidden rounded-3xl border border-gray-200 bg-white p-6 shadow-sm sm:p-10">
          {/* Success Icon */}
          <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-full bg-green-100">
            <span className="text-4xl font-bold text-green-600">✓</span>
          </div>

          {/* Heading */}
          <div className="mt-6 text-center">
            <h1 className="text-3xl font-bold text-gray-950">
              Order Placed Successfully!
            </h1>
            <p className="mt-2 text-gray-500">
              Thank you for shopping with Shoply. Your order has been registered and is being processed.
            </p>
          </div>

          {/* Order Reference Number Banner */}
          {displayOrderNumber && (
            <div className="mx-auto mt-6 max-w-md rounded-2xl border border-gray-100 bg-gray-50 p-4 text-center">
              <span className="text-xs font-semibold uppercase tracking-wider text-gray-400">
                Order Reference Number
              </span>
              <p className="mt-1 text-xl font-bold tracking-tight text-gray-950">
                {displayOrderNumber}
              </p>
            </div>
          )}

          {/* Real Backend Order Details */}
          {isLoadingOrder ? (
            <div className="mt-8 flex items-center justify-center py-8">
              <div className="h-7 w-7 animate-spin rounded-full border-2 border-violet-600 border-t-transparent" />
            </div>
          ) : order ? (
            <div className="mt-8 space-y-6 border-t border-gray-100 pt-6">
              {/* Status and Items */}
              <div>
                <div className="flex items-center justify-between pb-3">
                  <h2 className="text-base font-semibold text-gray-900">
                    Order Summary
                  </h2>
                  <span className="rounded-full bg-amber-100 px-3 py-1 text-xs font-bold uppercase tracking-wider text-amber-800">
                    Status: {order.status}
                  </span>
                </div>

                <div className="divide-y divide-gray-100 rounded-2xl border border-gray-100 p-4">
                  {order.items.map((item) => (
                    <div
                      key={item.id}
                      className="flex items-center gap-4 py-3 first:pt-0 last:pb-0"
                    >
                      <div className="relative h-14 w-14 shrink-0 overflow-hidden rounded-xl bg-gray-50 p-1">
                        <ProductImage
                          src={item.thumbnail}
                          alt={item.productName}
                          sizes="56px"
                          className="object-contain p-1"
                        />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="line-clamp-1 text-sm font-semibold text-gray-900">
                          {item.productName}
                        </p>
                        <p className="text-xs text-gray-500">
                          Qty: {item.quantity} × ₹
                          {Number(item.price).toLocaleString("en-IN")}
                        </p>
                      </div>
                      <p className="text-sm font-semibold text-gray-900">
                        ₹{(Number(item.price) * item.quantity).toLocaleString("en-IN")}
                      </p>
                    </div>
                  ))}
                </div>
              </div>

              {/* Delivery and Payment Details */}
              <div className="grid gap-4 rounded-2xl border border-gray-100 bg-gray-50/70 p-5 text-sm sm:grid-cols-2">
                <div>
                  <h3 className="font-semibold text-gray-900">
                    Shipping Details
                  </h3>
                  <p className="mt-1 font-medium text-gray-800">
                    {order.customerName}
                  </p>
                  <p className="text-xs text-gray-500">
                    {order.shippingAddress}
                    {order.apartment ? `, ${order.apartment}` : ""}
                  </p>
                  <p className="text-xs text-gray-500">
                    {order.city}, {order.state} - {order.pincode}
                  </p>
                  <p className="mt-1 text-xs text-gray-500">
                    Phone: {order.customerPhone}
                  </p>
                </div>

                <div>
                  <h3 className="font-semibold text-gray-900">
                    Payment Information
                  </h3>
                  <p className="mt-1 font-medium text-gray-800">
                    {formatPaymentMethod(order.paymentMethod)}
                  </p>
                  <p className="mt-0.5 text-xs text-gray-500">
                    Payment Status:{" "}
                    <span className="font-semibold uppercase text-gray-700">
                      {order.paymentStatus}
                    </span>
                  </p>
                  <div className="mt-3 space-y-1 text-xs text-gray-600">
                    <div className="flex justify-between">
                      <span>Subtotal</span>
                      <span>₹{Number(order.subtotal).toLocaleString("en-IN")}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Delivery Fee</span>
                      <span>
                        {Number(order.deliveryFee) === 0
                          ? "FREE"
                          : `₹${Number(order.deliveryFee).toLocaleString("en-IN")}`}
                      </span>
                    </div>
                    <div className="flex justify-between border-t border-gray-200 pt-1 font-bold text-gray-950">
                      <span>Total Paid/Payable</span>
                      <span>₹{Number(order.total).toLocaleString("en-IN")}</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          ) : null}

          {/* Action Buttons */}
          <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:justify-center">
            <Link
              href="/account/orders"
              className="rounded-xl bg-gray-950 px-6 py-3.5 text-center font-semibold text-white transition hover:bg-violet-600"
            >
              View My Orders
            </Link>

            <Link
              href="/products"
              className="rounded-xl border border-gray-300 px-6 py-3.5 text-center font-semibold text-gray-700 transition hover:bg-gray-50"
            >
              Continue Shopping
            </Link>
          </div>
        </div>
      </div>
    </main>
  );
}

export default function OrderSuccessPage() {
  return (
    <div className="min-h-screen bg-gray-50">
      <Navbar />
      <Suspense
        fallback={
          <main className="flex min-h-screen items-center justify-center bg-gray-50">
            <div className="h-8 w-8 animate-spin rounded-full border-4 border-violet-600 border-t-transparent" />
          </main>
        }
      >
        <OrderSuccessContent />
      </Suspense>
    </div>
  );
}
