"use client";

import Link from "next/link";
import { useEffect, useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import Navbar from "@/components/Navbar";
import ProductImage from "@/components/ProductImage";
import { useAuth } from "@/context/AuthContext";
import {
  getMyOrders,
  updateOrderCustomerName,
  cancelMyOrder,
  cancelMyOrderItem,
  Order,
  OrderItem,
} from "@/services/orderService";
import {
  formatOrderDate,
  getCancelledOrderDisplay,
  MY_ORDERS_LOGIN_REDIRECT,
} from "@/services/orderFormatters";
import {
  canEditOrderCustomerName,
  formatNameEditDateTime,
  validateOrderCustomerNameInput,
} from "@/services/orderNameEditHelpers";
import {
  canCustomerCancelOrder,
  canCustomerCancelOrderItem,
  formatItemCancellationActorLabel,
  getOnlinePaymentCancellationNotice,
  getOrderItemQuantities,
  getPartialItemOnlinePaymentNotice,
  validateCustomerCancellationReason,
  validateOrderItemCancellationQuantity,
} from "@/services/orderCancellationHelpers";

export default function OrdersPage() {
  const router = useRouter();
  const { token, isAuthenticated, isLoading: isAuthLoading } = useAuth();
  const [orders, setOrders] = useState<Order[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  // Edit Recipient Name Modal State
  const [editingOrder, setEditingOrder] = useState<Order | null>(null);
  const [editNameInput, setEditNameInput] = useState<string>("");
  const [editNameError, setEditNameError] = useState<string | null>(null);
  const [isSavingName, setIsSavingName] = useState<boolean>(false);

  // Cancel Order Confirmation Modal State (Stage 7.11C)
  const [cancellingOrder, setCancellingOrder] = useState<Order | null>(null);
  const [cancelReasonInput, setCancelReasonInput] = useState<string>("");
  const [cancelError, setCancelError] = useState<string | null>(null);
  const [isCancelling, setIsCancelling] = useState<boolean>(false);

  // Cancel Order Item Modal State (Stage 7.12C)
  const [cancellingItemState, setCancellingItemState] = useState<{
    order: Order;
    item: OrderItem;
  } | null>(null);
  const [cancelItemQuantity, setCancelItemQuantity] = useState<number>(1);
  const [cancelItemReason, setCancelItemReason] = useState<string>("");
  const [cancelItemError, setCancelItemError] = useState<string | null>(null);
  const [isCancellingItem, setIsCancellingItem] = useState<boolean>(false);

  const refreshOrdersList = useCallback(async (activeToken: string) => {
    const fetchedOrders = await getMyOrders(activeToken);
    setOrders(fetchedOrders);
  }, []);

  useEffect(() => {
    async function fetchOrders() {
      if (isAuthLoading) return;

      if (!isAuthenticated || !token) {
        setIsLoading(false);
        router.replace(MY_ORDERS_LOGIN_REDIRECT);
        return;
      }

      setIsLoading(true);
      setErrorMessage(null);

      try {
        await refreshOrdersList(token);
      } catch (err: unknown) {
        const msg =
          err instanceof Error && err.message
            ? err.message
            : "Failed to load your orders. Please try again later.";
        setErrorMessage(msg);
      } finally {
        setIsLoading(false);
      }
    }

    fetchOrders();
  }, [token, isAuthenticated, isAuthLoading, router, refreshOrdersList]);

  function openEditNameModal(order: Order) {
    setEditingOrder(order);
    setEditNameInput(order.customerName);
    setEditNameError(null);
    setSuccessMessage(null);
  }

  function closeEditNameModal() {
    if (isSavingName) return;
    setEditingOrder(null);
    setEditNameInput("");
    setEditNameError(null);
  }

  async function handleSaveCustomerName(e: React.FormEvent) {
    e.preventDefault();
    if (!editingOrder || !token || isSavingName) return;

    const validation = validateOrderCustomerNameInput(
      editNameInput,
      editingOrder.customerName
    );
    if (!validation.valid) {
      setEditNameError(validation.error);
      return;
    }

    setIsSavingName(true);
    setEditNameError(null);
    try {
      const updatedOrder = await updateOrderCustomerName(
        editingOrder.id,
        validation.normalized,
        token
      );
      setOrders((prev) =>
        prev.map((item) => (item.id === updatedOrder.id ? updatedOrder : item))
      );
      await refreshOrdersList(token).catch(() => {});
      setEditingOrder(null);
      setEditNameInput("");
      setSuccessMessage(
        `Recipient name updated to "${updatedOrder.customerName}" for order ${updatedOrder.orderNumber}.`
      );
    } catch (err: unknown) {
      const errorObj = err as Error & { status?: number };
      setEditNameError(
        errorObj?.message || "Failed to update recipient name. Please try again."
      );
      if (errorObj?.status === 400 || errorObj?.status === 409) {
        refreshOrdersList(token).catch(() => {});
      }
    } finally {
      setIsSavingName(false);
    }
  }

  function openCancelOrderModal(order: Order) {
    setCancellingOrder(order);
    setCancelReasonInput("");
    setCancelError(null);
    setSuccessMessage(null);
  }

  function closeCancelOrderModal() {
    if (isCancelling) return;
    setCancellingOrder(null);
    setCancelReasonInput("");
    setCancelError(null);
  }

  async function handleConfirmCancelOrder(e: React.FormEvent) {
    e.preventDefault();
    if (!cancellingOrder || !token || isCancelling) return;

    const validation = validateCustomerCancellationReason(cancelReasonInput);
    if (!validation.valid) {
      setCancelError(validation.error);
      return;
    }

    setIsCancelling(true);
    setCancelError(null);
    try {
      const updatedOrder = await cancelMyOrder(
        cancellingOrder.id,
        validation.normalized,
        token
      );
      setOrders((prev) =>
        prev.map((item) => (item.id === updatedOrder.id ? updatedOrder : item))
      );
      await refreshOrdersList(token).catch(() => {});
      setCancellingOrder(null);
      setCancelReasonInput("");
      setSuccessMessage(
        `Order ${updatedOrder.orderNumber} has been cancelled.`
      );
    } catch (err: unknown) {
      const errorObj = err as Error & { status?: number };
      setCancelError(
        errorObj?.message || "Failed to cancel order. Please try again."
      );
      // Refresh orders so any concurrent admin status update is reflected
      refreshOrdersList(token).catch(() => {});
    } finally {
      setIsCancelling(false);
    }
  }

  function openCancelItemModal(order: Order, item: OrderItem) {
    setCancellingItemState({ order, item });
    setCancelItemQuantity(1);
    setCancelItemReason("");
    setCancelItemError(null);
    setSuccessMessage(null);
  }

  function closeCancelItemModal() {
    if (isCancellingItem) return;
    setCancellingItemState(null);
    setCancelItemQuantity(1);
    setCancelItemReason("");
    setCancelItemError(null);
  }

  async function handleConfirmCancelOrderItem(e: React.FormEvent) {
    e.preventDefault();
    if (!cancellingItemState || !token || isCancellingItem) return;

    const { order, item } = cancellingItemState;
    const { activeQuantity } = getOrderItemQuantities(item);

    const qtyValidation = validateOrderItemCancellationQuantity(
      cancelItemQuantity,
      activeQuantity
    );
    if (!qtyValidation.valid) {
      setCancelItemError(qtyValidation.error);
      return;
    }

    const reasonValidation =
      validateCustomerCancellationReason(cancelItemReason);
    if (!reasonValidation.valid) {
      setCancelItemError(reasonValidation.error);
      return;
    }

    setIsCancellingItem(true);
    setCancelItemError(null);
    try {
      const updatedOrder = await cancelMyOrderItem(
        order.id,
        item.id,
        qtyValidation.quantity,
        reasonValidation.normalized,
        token
      );
      setOrders((prev) =>
        prev.map((existing) =>
          existing.id === updatedOrder.id ? updatedOrder : existing
        )
      );
      await refreshOrdersList(token).catch(() => {});
      setCancellingItemState(null);
      setCancelItemQuantity(1);
      setCancelItemReason("");
      setSuccessMessage(
        updatedOrder.status === "CANCELLED"
          ? `Cancelled ${qtyValidation.quantity} unit(s) of "${item.productName}". All items in order ${updatedOrder.orderNumber} are now cancelled.`
          : `Cancelled ${qtyValidation.quantity} unit(s) of "${item.productName}" in order ${updatedOrder.orderNumber}. Updated total: ₹${Number(
              updatedOrder.total
            ).toLocaleString("en-IN")}.`
      );
    } catch (err: unknown) {
      const errorObj = err as Error & { status?: number };
      setCancelItemError(
        errorObj?.message || "Failed to cancel order item. Please try again."
      );
      // Preserve reason/quantity inputs while refreshing orders to reflect concurrent updates
      refreshOrdersList(token).catch(() => {});
    } finally {
      setIsCancellingItem(false);
    }
  }

  function getStatusBadgeClass(status: string) {
    switch (status) {
      case "DELIVERED":
      case "CONFIRMED":
        return "bg-green-100 text-green-700 border-green-200";
      case "SHIPPED":
      case "PROCESSING":
        return "bg-blue-100 text-blue-700 border-blue-200";
      case "CANCELLED":
        return "bg-red-100 text-red-700 border-red-200";
      case "PENDING":
      default:
        return "bg-amber-100 text-amber-700 border-amber-200";
    }
  }

  function formatPaymentMethod(method: string) {
    switch (method?.toUpperCase()) {
      case "COD":
        return "Cash on Delivery";
      case "UPI":
        return "UPI";
      case "CARD":
        return "Credit / Debit Card";
      default:
        return method || "Standard";
    }
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <Navbar />
      <main>
        <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8">
        {/* Header */}
        <div className="mb-8">
          <Link
            href="/account"
            className="text-sm font-medium text-gray-500 hover:text-gray-950"
          >
            ← Back to Account
          </Link>

          <h1 className="mt-4 text-3xl font-bold text-gray-950">My Orders</h1>

          <p className="mt-1 text-gray-500">
            View and track your verified Shoply customer orders.
          </p>
        </div>

        {/* Success Feedback Banner */}
        {successMessage && (
          <div
            role="status"
            className="mb-6 flex items-center justify-between gap-4 rounded-2xl border border-emerald-200 bg-emerald-50 px-5 py-3.5 text-sm text-emerald-800"
          >
            <span>{successMessage}</span>
            <button
              type="button"
              onClick={() => setSuccessMessage(null)}
              className="text-xs font-semibold text-emerald-700 hover:text-emerald-900"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* Not Logged In State */}
        {!isAuthLoading && !isAuthenticated ? (
          <div className="rounded-3xl border border-gray-200 bg-white px-6 py-16 text-center">
            <div className="text-6xl">🔒</div>

            <h2 className="mt-6 text-2xl font-bold text-gray-950">
              Sign in to view your orders
            </h2>

            <p className="mt-3 text-gray-500">
              Please log in to your Shoply account to access your purchase history.
            </p>

            <Link
              href={MY_ORDERS_LOGIN_REDIRECT}
              className="mt-8 inline-block rounded-xl bg-gray-950 px-6 py-3 font-semibold text-white transition hover:bg-violet-600"
            >
              Sign In
            </Link>
          </div>
        ) : isLoading ? (
          /* Loading State Skeleton */
          <div className="space-y-4">
            {[1, 2].map((n) => (
              <div
                key={n}
                className="animate-pulse rounded-2xl border border-gray-200 bg-white p-6"
              >
                <div className="flex justify-between border-b border-gray-100 pb-4">
                  <div className="h-4 w-40 rounded bg-gray-200" />
                  <div className="h-6 w-20 rounded-full bg-gray-200" />
                </div>
                <div className="mt-4 flex gap-4">
                  <div className="h-16 w-16 rounded-xl bg-gray-200" />
                  <div className="flex-1 space-y-2">
                    <div className="h-4 w-3/4 rounded bg-gray-200" />
                    <div className="h-3 w-1/4 rounded bg-gray-200" />
                  </div>
                </div>
              </div>
            ))}
          </div>
        ) : errorMessage ? (
          /* Error State */
          <div className="rounded-3xl border border-red-200 bg-white px-6 py-12 text-center">
            <div className="text-5xl">⚠️</div>
            <h2 className="mt-4 text-xl font-bold text-gray-900">
              Unable to load orders
            </h2>
            <p className="mt-2 text-sm text-gray-600">{errorMessage}</p>
            <button
              onClick={() => window.location.reload()}
              className="mt-6 rounded-xl bg-gray-950 px-6 py-2.5 text-sm font-semibold text-white transition hover:bg-violet-600"
            >
              Try Again
            </button>
          </div>
        ) : orders.length === 0 ? (
          /* Empty Orders State */
          <div className="rounded-3xl border border-gray-200 bg-white px-6 py-16 text-center">
            <div className="text-6xl">📦</div>

            <h2 className="mt-6 text-2xl font-bold text-gray-950">
              No orders yet
            </h2>

            <p className="mt-3 text-gray-500">
              Once you place an order, it will appear here with live tracking and status updates.
            </p>

            <Link
              href="/products"
              className="mt-8 inline-block rounded-xl bg-gray-950 px-6 py-3 font-semibold text-white transition hover:bg-violet-600"
            >
              Start Shopping
            </Link>
          </div>
        ) : (
          /* Real PostgreSQL Orders List */
          <div className="space-y-6">
            {orders.map((order) => {
              const cancelledInfo = getCancelledOrderDisplay(order);

              return (
              <div
                key={order.id}
                className="overflow-hidden rounded-2xl border border-gray-200 bg-white transition hover:shadow-sm"
              >
                {/* Order Header */}
                <div className="flex flex-col justify-between gap-4 border-b border-gray-100 bg-gray-50/50 p-6 sm:flex-row sm:items-center">
                  <div>
                    <span className="text-xs font-semibold uppercase tracking-wider text-gray-400">
                      Order Reference
                    </span>
                    <h2 className="mt-1 text-lg font-bold text-gray-950">
                      {order.orderNumber}
                    </h2>
                    <p className="mt-1 text-xs text-gray-500">
                      Placed on {formatOrderDate(order.createdAt)}
                    </p>
                  </div>

                  <div className="flex items-center gap-3">
                    {canCustomerCancelOrder(order.status) && (
                      <button
                        type="button"
                        onClick={() => openCancelOrderModal(order)}
                        className="rounded-xl border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-semibold text-red-700 transition hover:bg-red-100"
                      >
                        Cancel Order
                      </button>
                    )}
                    <span
                      className={`rounded-full border px-3.5 py-1 text-xs font-bold uppercase tracking-wider ${getStatusBadgeClass(
                        order.status
                      )}`}
                    >
                      {order.status}
                    </span>
                  </div>
                </div>

                {/* Cancelled Banner */}
                {cancelledInfo && (
                  <div className="flex flex-col gap-1 border-b border-red-100 bg-red-50/60 px-6 py-3 text-xs text-red-700">
                    <div>
                      <span className="font-semibold">
                        Order {cancelledInfo.statusLabel}:{" "}
                      </span>
                      <span>{cancelledInfo.reason}</span>
                    </div>
                    {cancelledInfo.cancelledDate && (
                      <p className="font-medium text-red-600">
                        Cancelled on: {cancelledInfo.cancelledDate}
                      </p>
                    )}
                    {getOnlinePaymentCancellationNotice(order.paymentMethod) && (
                      <p className="text-[11px] text-amber-800">
                        {getOnlinePaymentCancellationNotice(order.paymentMethod)}
                      </p>
                    )}
                  </div>
                )}

                <div className="p-6">
                  {/* Products Snapshot List */}
                  <div className="space-y-4">
                    {order.items.map((item) => {
                      const {
                        quantity,
                        cancelledQuantity,
                        activeQuantity,
                        isPartiallyCancelled,
                        isFullyCancelled,
                      } = getOrderItemQuantities(item);
                      const unitPrice = Number(item.price);
                      const activeLineTotal = unitPrice * activeQuantity;
                      const originalLineTotal = unitPrice * quantity;
                      const itemCanCancel = canCustomerCancelOrderItem(
                        order.status,
                        item
                      );

                      return (
                        <div
                          key={item.id}
                          className="flex flex-col gap-3 border-b border-gray-50 pb-4 last:border-b-0 last:pb-0 sm:flex-row sm:items-center"
                        >
                          <div className="flex min-w-0 flex-1 items-center gap-4">
                            <div className="relative h-16 w-16 shrink-0 overflow-hidden rounded-xl border border-gray-100 bg-gray-50">
                              <ProductImage
                                src={item.thumbnail}
                                alt={item.productName}
                                sizes="64px"
                                className={`object-contain p-2 ${
                                  isFullyCancelled ? "opacity-50" : ""
                                }`}
                              />
                            </div>

                            <div className="min-w-0 flex-1">
                              <div className="flex flex-wrap items-center gap-2">
                                <p
                                  className={`line-clamp-2 text-sm font-semibold ${
                                    isFullyCancelled
                                      ? "text-gray-400 line-through"
                                      : "text-gray-900"
                                  }`}
                                >
                                  {item.productName}
                                </p>
                                {isFullyCancelled ? (
                                  <span className="rounded-full border border-red-200 bg-red-50 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-red-700">
                                    Fully Cancelled
                                  </span>
                                ) : isPartiallyCancelled ? (
                                  <span className="rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-amber-700">
                                    {cancelledQuantity} Cancelled
                                  </span>
                                ) : null}
                              </div>

                              <p className="mt-1 text-xs text-gray-500">
                                Unit Price: ₹{unitPrice.toLocaleString("en-IN")}
                              </p>
                              <p className="mt-0.5 text-[11px] text-gray-500">
                                Ordered: <span className="font-semibold text-gray-700">{quantity}</span>
                                {" · "}
                                Active: <span className="font-semibold text-gray-900">{activeQuantity}</span>
                                {" · "}
                                Cancelled:{" "}
                                <span
                                  className={`font-semibold ${
                                    cancelledQuantity > 0
                                      ? "text-red-600"
                                      : "text-gray-500"
                                  }`}
                                >
                                  {cancelledQuantity}
                                </span>
                              </p>
                            </div>
                          </div>

                          <div className="flex items-center justify-between gap-3 sm:justify-end">
                            {itemCanCancel && (
                              <button
                                type="button"
                                onClick={() => openCancelItemModal(order, item)}
                                className="rounded-lg border border-red-200 bg-red-50 px-2.5 py-1 text-[11px] font-semibold text-red-700 transition hover:bg-red-100"
                              >
                                Cancel Item
                              </button>
                            )}

                            <div className="text-right">
                              <p
                                className={`text-sm font-semibold ${
                                  isFullyCancelled
                                    ? "text-gray-400"
                                    : "text-gray-900"
                                }`}
                              >
                                ₹{activeLineTotal.toLocaleString("en-IN")}
                              </p>
                              {cancelledQuantity > 0 && (
                                <p className="text-[11px] text-gray-400 line-through">
                                  ₹{originalLineTotal.toLocaleString("en-IN")}
                                </p>
                              )}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Order Footer Details */}
                  <div className="mt-6 grid gap-6 border-t border-gray-100 pt-5 sm:grid-cols-3">
                    {/* Shipping Address Snapshot */}
                    <div className="text-xs text-gray-600 sm:col-span-1">
                      <div className="flex items-center justify-between gap-2">
                        <p className="font-semibold text-gray-900">
                          Delivery Address
                        </p>
                        {canEditOrderCustomerName(order.status) && (
                          <button
                            type="button"
                            onClick={() => openEditNameModal(order)}
                            className="rounded-lg border border-violet-200 bg-violet-50 px-2.5 py-1 text-[11px] font-semibold text-violet-700 transition hover:bg-violet-100"
                          >
                            Edit Name
                          </button>
                        )}
                      </div>
                      <p className="mt-1 font-medium text-gray-800">
                        {order.customerName}
                      </p>
                      <p className="mt-0.5 text-gray-500">
                        {order.shippingAddress}
                        {order.apartment ? `, ${order.apartment}` : ""}
                      </p>
                      <p className="text-gray-500">
                        {order.city}, {order.state} - {order.pincode}
                      </p>
                    </div>

                    {/* Payment Info */}
                    <div className="text-xs text-gray-600 sm:col-span-1">
                      <p className="font-semibold text-gray-900">
                        Payment Method
                      </p>
                      <p className="mt-1 font-medium text-gray-800">
                        {formatPaymentMethod(order.paymentMethod)}
                      </p>
                      <span className="mt-1 inline-block rounded-md bg-gray-100 px-2 py-0.5 text-[10px] font-semibold uppercase text-gray-600">
                        Payment: {order.paymentStatus}
                      </span>
                    </div>

                    {/* Financial Summary */}
                    <div className="text-right sm:col-span-1">
                      <div className="text-xs text-gray-500">
                        Subtotal: ₹
                        {Number(order.subtotal).toLocaleString("en-IN")}
                      </div>
                      <div className="text-xs text-gray-500">
                        Delivery:{" "}
                        {Number(order.deliveryFee) === 0
                          ? "FREE"
                          : `₹${Number(order.deliveryFee).toLocaleString(
                            "en-IN"
                          )}`}
                      </div>
                      <div className="mt-2 text-lg font-bold text-gray-950">
                        Total: ₹{Number(order.total).toLocaleString("en-IN")}
                      </div>
                    </div>
                  </div>

                  {/* Recipient Name Edit History (Rendered Only When Records Exist) */}
                  {order.nameEditHistory &&
                    order.nameEditHistory.length > 0 && (
                      <div className="mt-5 rounded-xl border border-gray-100 bg-gray-50/70 p-4 text-xs">
                        <p className="font-semibold text-gray-800">
                          Recipient Name Edit History
                        </p>
                        <ul className="mt-2 space-y-1.5 text-gray-600">
                          {order.nameEditHistory.map((entry) => (
                            <li
                              key={entry.id}
                              className="flex flex-col justify-between gap-1 sm:flex-row sm:items-center"
                            >
                              <span>
                                <span className="line-through text-gray-400">
                                  {entry.previousName}
                                </span>{" "}
                                →{" "}
                                <span className="font-semibold text-gray-900">
                                  {entry.newName}
                                </span>
                                {entry.changedByUser?.role === "ADMIN" && (
                                  <span className="ml-2 rounded bg-violet-100 px-1.5 py-0.5 text-[10px] font-semibold text-violet-700">
                                    Support Update
                                  </span>
                                )}
                              </span>
                              <span className="text-[11px] text-gray-400">
                                {formatNameEditDateTime(entry.createdAt)}
                              </span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}

                  {/* Partial Item Cancellation History (Rendered Only When Records Exist) */}
                  {order.itemCancellationHistory &&
                    order.itemCancellationHistory.length > 0 && (
                      <div className="mt-4 rounded-xl border border-red-100/80 bg-red-50/40 p-4 text-xs">
                        <p className="font-semibold text-gray-800">
                          Item Cancellation History
                        </p>
                        <ul className="mt-2 space-y-2 text-gray-600">
                          {order.itemCancellationHistory.map((entry) => (
                            <li
                              key={entry.id}
                              className="flex flex-col justify-between gap-1 border-b border-red-100/60 pb-2 last:border-b-0 last:pb-0 sm:flex-row sm:items-start"
                            >
                              <div className="space-y-0.5">
                                <p className="text-gray-800">
                                  <span className="font-semibold">
                                    {entry.productNameSnapshot}
                                  </span>
                                  {" · "}
                                  <span className="font-semibold text-red-700">
                                    Cancelled {entry.cancelledQuantity} unit
                                    {entry.cancelledQuantity === 1 ? "" : "s"}
                                  </span>
                                  {" · "}
                                  <span className="text-[11px] text-gray-500">
                                    by{" "}
                                    {formatItemCancellationActorLabel(
                                      entry.changedByUser
                                    )}
                                  </span>
                                </p>
                                <p className="text-[11px] text-gray-500">
                                  Reason: {entry.reason}
                                </p>
                              </div>
                              <span className="shrink-0 text-[11px] text-gray-400">
                                {formatNameEditDateTime(entry.createdAt)}
                              </span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                </div>
              </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Edit Recipient Name Modal */}
      {editingOrder && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="edit-recipient-name-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
        >
          <div className="w-full max-w-md rounded-2xl border border-gray-200 bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between border-b border-gray-100 pb-3">
              <h2
                id="edit-recipient-name-title"
                className="text-lg font-bold text-gray-950"
              >
                Edit Recipient Name
              </h2>
              <button
                type="button"
                onClick={closeEditNameModal}
                disabled={isSavingName}
                className="rounded-lg px-2 py-1 text-xs font-semibold text-gray-500 hover:bg-gray-100 disabled:opacity-50"
              >
                Close
              </button>
            </div>

            <p className="mt-3 text-xs text-gray-500">
              Order{" "}
              <span className="font-mono font-semibold text-gray-900">
                {editingOrder.orderNumber}
              </span>{" "}
              ({editingOrder.status}). Updating the recipient name does not
              alter your account profile, shipping address, items, or totals.
            </p>

            {editNameError && (
              <div
                role="alert"
                className="mt-4 rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-700"
              >
                {editNameError}
              </div>
            )}

            <form onSubmit={handleSaveCustomerName} className="mt-4 space-y-4">
              <div>
                <label
                  htmlFor="customer-order-recipient-name"
                  className="block text-xs font-semibold uppercase tracking-wider text-gray-700"
                >
                  Recipient Name
                </label>
                <input
                  id="customer-order-recipient-name"
                  type="text"
                  value={editNameInput}
                  disabled={isSavingName}
                  onChange={(e) => {
                    setEditNameInput(e.target.value);
                    if (editNameError) setEditNameError(null);
                  }}
                  placeholder="Enter recipient name"
                  className="mt-1.5 h-11 w-full rounded-xl border border-gray-300 px-3.5 text-sm text-gray-900 outline-none transition focus:border-violet-500 disabled:bg-gray-100"
                />
                <p className="mt-1 text-[11px] text-gray-400">
                  2–100 characters. Extra spaces are trimmed automatically.
                </p>
              </div>

              <div className="flex items-center justify-end gap-3 pt-1">
                <button
                  type="button"
                  onClick={closeEditNameModal}
                  disabled={isSavingName}
                  className="rounded-xl border border-gray-300 px-4 py-2.5 text-xs font-semibold text-gray-700 transition hover:bg-gray-50 disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSavingName}
                  className="rounded-xl bg-gray-950 px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-violet-600 disabled:cursor-not-allowed disabled:bg-gray-400"
                >
                  {isSavingName ? "Saving..." : "Save Name"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Cancel Order Confirmation Modal (Stage 7.11C) */}
      {cancellingOrder && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="cancel-order-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
        >
          <div className="w-full max-w-md rounded-2xl border border-red-200 bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between border-b border-gray-100 pb-3">
              <h2
                id="cancel-order-modal-title"
                className="text-lg font-bold text-gray-950"
              >
                Cancel Order
              </h2>
              <button
                type="button"
                onClick={closeCancelOrderModal}
                disabled={isCancelling}
                className="rounded-lg px-2 py-1 text-xs font-semibold text-gray-500 hover:bg-gray-100 disabled:opacity-50"
              >
                Close
              </button>
            </div>

            <div className="mt-3 space-y-2.5 text-xs text-gray-600">
              <p>
                Are you sure you want to cancel order{" "}
                <span className="font-mono font-semibold text-gray-900">
                  {cancellingOrder.orderNumber}
                </span>
                ? This action cannot be undone.
              </p>

              {getOnlinePaymentCancellationNotice(
                cancellingOrder.paymentMethod
              ) && (
                <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-amber-800">
                  {getOnlinePaymentCancellationNotice(
                    cancellingOrder.paymentMethod
                  )}
                </div>
              )}
            </div>

            {cancelError && (
              <div
                role="alert"
                className="mt-4 rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-700"
              >
                {cancelError}
              </div>
            )}

            <form
              onSubmit={handleConfirmCancelOrder}
              className="mt-4 space-y-4"
            >
              <div>
                <label
                  htmlFor="customer-cancel-reason"
                  className="block text-xs font-semibold uppercase tracking-wider text-gray-700"
                >
                  Cancellation Reason <span className="text-red-500">*</span>
                </label>
                <textarea
                  id="customer-cancel-reason"
                  rows={3}
                  value={cancelReasonInput}
                  disabled={isCancelling}
                  onChange={(e) => {
                    setCancelReasonInput(e.target.value);
                    if (cancelError) setCancelError(null);
                  }}
                  placeholder="Tell us why you are cancelling this order (3–500 characters)..."
                  className="mt-1.5 w-full resize-none rounded-xl border border-gray-300 p-3 text-sm text-gray-900 outline-none transition focus:border-red-500 disabled:bg-gray-100"
                />
                <p className="mt-1 text-[11px] text-gray-400">
                  Minimum 3 characters, maximum 500 characters.
                </p>
              </div>

              <div className="flex items-center justify-end gap-3 pt-1">
                <button
                  type="button"
                  onClick={closeCancelOrderModal}
                  disabled={isCancelling}
                  className="rounded-xl border border-gray-300 px-4 py-2.5 text-xs font-semibold text-gray-700 transition hover:bg-gray-50 disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isCancelling}
                  className="rounded-xl bg-red-600 px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-red-700 disabled:cursor-not-allowed disabled:bg-red-300"
                >
                  {isCancelling ? "Cancelling..." : "Confirm Cancellation"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Cancel Order Item Modal (Stage 7.12C) */}
      {cancellingItemState && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="cancel-order-item-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
        >
          <div className="w-full max-w-md rounded-2xl border border-red-200 bg-white p-6 shadow-xl">
            {(() => {
              const { order, item } = cancellingItemState;
              const { quantity, activeQuantity } = getOrderItemQuantities(item);
              const quantityOptions = Array.from(
                { length: Math.max(0, activeQuantity) },
                (_, idx) => idx + 1
              );
              const onlineNotice = getPartialItemOnlinePaymentNotice(
                order.paymentMethod
              );

              return (
                <>
                  <div className="flex items-center justify-between border-b border-gray-100 pb-3">
                    <h2
                      id="cancel-order-item-modal-title"
                      className="text-lg font-bold text-gray-950"
                    >
                      Cancel Order Item
                    </h2>
                    <button
                      type="button"
                      onClick={closeCancelItemModal}
                      disabled={isCancellingItem}
                      className="rounded-lg px-2 py-1 text-xs font-semibold text-gray-500 hover:bg-gray-100 disabled:opacity-50"
                    >
                      Close
                    </button>
                  </div>

                  {/* Product Snapshot */}
                  <div className="mt-4 flex items-center gap-3 rounded-xl border border-gray-100 bg-gray-50/70 p-3">
                    <div className="relative h-14 w-14 shrink-0 overflow-hidden rounded-lg border border-gray-200 bg-white">
                      <ProductImage
                        src={item.thumbnail}
                        alt={item.productName}
                        sizes="56px"
                        className="object-contain p-1.5"
                      />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="line-clamp-2 text-sm font-semibold text-gray-900">
                        {item.productName}
                      </p>
                      <p className="mt-0.5 text-xs text-gray-500">
                        Order{" "}
                        <span className="font-mono font-semibold text-gray-800">
                          {order.orderNumber}
                        </span>
                        {" · "}₹{Number(item.price).toLocaleString("en-IN")} each
                      </p>
                      <p className="mt-0.5 text-[11px] font-medium text-gray-600">
                        Available to cancel: {activeQuantity} of {quantity}{" "}
                        ordered
                      </p>
                    </div>
                  </div>

                  <div className="mt-3 space-y-2 text-xs text-gray-600">
                    <div className="rounded-xl border border-gray-200 bg-gray-50 p-3 text-gray-700">
                      After cancellation, your order subtotal, applicable
                      delivery fee (including free-delivery threshold
                      eligibility), and grand total will be recalculated by the
                      server. Cancelling all remaining active items will cancel
                      the entire order.
                    </div>

                    {onlineNotice && (
                      <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-amber-800">
                        {onlineNotice}
                      </div>
                    )}
                  </div>

                  {cancelItemError && (
                    <div
                      role="alert"
                      className="mt-4 rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-700"
                    >
                      {cancelItemError}
                    </div>
                  )}

                  <form
                    onSubmit={handleConfirmCancelOrderItem}
                    className="mt-4 space-y-4"
                  >
                    <div>
                      <label
                        htmlFor="cancel-order-item-quantity"
                        className="block text-xs font-semibold uppercase tracking-wider text-gray-700"
                      >
                        Quantity to Cancel <span className="text-red-500">*</span>
                      </label>
                      <select
                        id="cancel-order-item-quantity"
                        value={cancelItemQuantity}
                        disabled={isCancellingItem || quantityOptions.length === 0}
                        onChange={(e) => {
                          setCancelItemQuantity(Number(e.target.value));
                          if (cancelItemError) setCancelItemError(null);
                        }}
                        className="mt-1.5 h-10 w-full rounded-xl border border-gray-300 bg-white px-3 text-sm text-gray-900 outline-none transition focus:border-red-500 disabled:bg-gray-100"
                      >
                        {quantityOptions.map((qty) => (
                          <option key={qty} value={qty}>
                            {qty} unit{qty === 1 ? "" : "s"}
                          </option>
                        ))}
                      </select>
                      <p className="mt-1 text-[11px] text-gray-400">
                        Select between 1 and {activeQuantity} unit
                        {activeQuantity === 1 ? "" : "s"}.
                      </p>
                    </div>

                    <div>
                      <label
                        htmlFor="cancel-order-item-reason"
                        className="block text-xs font-semibold uppercase tracking-wider text-gray-700"
                      >
                        Cancellation Reason <span className="text-red-500">*</span>
                      </label>
                      <textarea
                        id="cancel-order-item-reason"
                        rows={3}
                        value={cancelItemReason}
                        disabled={isCancellingItem}
                        onChange={(e) => {
                          setCancelItemReason(e.target.value);
                          if (cancelItemError) setCancelItemError(null);
                        }}
                        placeholder="Explain why you are cancelling this item quantity (3–500 characters)..."
                        className="mt-1.5 w-full resize-none rounded-xl border border-gray-300 p-3 text-sm text-gray-900 outline-none transition focus:border-red-500 disabled:bg-gray-100"
                      />
                      <p className="mt-1 text-[11px] text-gray-400">
                        Minimum 3 characters, maximum 500 characters.
                      </p>
                    </div>

                    <div className="flex items-center justify-end gap-3 pt-1">
                      <button
                        type="button"
                        onClick={closeCancelItemModal}
                        disabled={isCancellingItem}
                        className="rounded-xl border border-gray-300 px-4 py-2.5 text-xs font-semibold text-gray-700 transition hover:bg-gray-50 disabled:opacity-50"
                      >
                        Keep Item
                      </button>
                      <button
                        type="submit"
                        disabled={isCancellingItem || quantityOptions.length === 0}
                        className="rounded-xl bg-red-600 px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-red-700 disabled:cursor-not-allowed disabled:bg-red-300"
                      >
                        {isCancellingItem
                          ? "Cancelling Item..."
                          : "Confirm Item Cancellation"}
                      </button>
                    </div>
                  </form>
                </>
              );
            })()}
          </div>
        </div>
      )}
      </main>
    </div>
  );
}
