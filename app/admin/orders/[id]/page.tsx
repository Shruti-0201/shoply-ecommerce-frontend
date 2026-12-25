"use client";

import { useEffect, useState, useCallback, use } from "react";
import Link from "next/link";
import { useAuth } from "@/context/AuthContext";
import ProductImage from "@/components/ProductImage";
import {
  ArrowLeft,
  User,
  MapPin,
  CreditCard,
  Package,
  Calendar,
  AlertCircle,
  CheckCircle2,
  Clock,
  RotateCw,
  ShieldCheck,
  AlertTriangle,
  Ban,
  History,
  X,
  RotateCcw,
  Pencil,
} from "lucide-react";
import {
  getAdminOrderById,
  updateAdminOrderStatus,
  updateAdminOrderCustomerName,
  getAdminOrderHistory,
  AdminOrderDetail,
  AdminOrderStatus,
  AdminPaymentStatus,
  OrderStatusHistoryItem,
} from "@/services/adminService";
import {
  canEditOrderCustomerName,
  formatNameEditDateTime,
  validateOrderCustomerNameInput,
} from "@/services/orderNameEditHelpers";
import {
  formatItemCancellationActorLabel,
  getOrderItemQuantities,
} from "@/services/orderCancellationHelpers";

interface PageProps {
  params: Promise<{ id: string }>;
}

export default function AdminOrderDetailPage({ params }: PageProps) {
  const { token } = useAuth();
  const resolvedParams = use(params);
  const orderId = parseInt(resolvedParams.id, 10);

  // Order State
  const [order, setOrder] = useState<AdminOrderDetail | null>(null);
  const [history, setHistory] = useState<OrderStatusHistoryItem[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [pageError, setPageError] = useState<string | null>(null);

  // Status Update State (Normal progression)
  const [selectedStatus, setSelectedStatus] = useState<AdminOrderStatus | "">("");
  const [isUpdating, setIsUpdating] = useState<boolean>(false);
  const [updateError, setUpdateError] = useState<string | null>(null);
  const [updateSuccess, setUpdateSuccess] = useState<string | null>(null);

  // Cancellation Modal State
  const [isCancelModalOpen, setIsCancelModalOpen] = useState<boolean>(false);
  const [cancelReason, setCancelReason] = useState<string>("");
  const [cancelReasonError, setCancelReasonError] = useState<string | null>(null);
  const [isCancelling, setIsCancelling] = useState<boolean>(false);
  const [cancelModalError, setCancelModalError] = useState<string | null>(null);

  // Edit Customer Name Modal State (Stage 7.10C)
  const [isEditNameModalOpen, setIsEditNameModalOpen] = useState<boolean>(false);
  const [editNameInput, setEditNameInput] = useState<string>("");
  const [editNameModalError, setEditNameModalError] = useState<string | null>(
    null
  );
  const [isSavingCustomerName, setIsSavingCustomerName] =
    useState<boolean>(false);

  // Permitted lifecycle fulfillment transitions (Phase 2)
  const allowedTransitions: Record<AdminOrderStatus, AdminOrderStatus[]> = {
    PENDING: ["CONFIRMED"],
    CONFIRMED: ["PROCESSING"],
    PROCESSING: ["SHIPPED"],
    SHIPPED: ["DELIVERED"],
    DELIVERED: [], // Terminal
    CANCELLED: [], // Terminal
  };

  // Fetch Order Details and History
  const fetchOrder = useCallback(async () => {
    if (isNaN(orderId)) {
      setPageError("Invalid order ID provided");
      setIsLoading(false);
      return;
    }

    setIsLoading(true);
    setPageError(null);
    try {
      const [orderData, historyData] = await Promise.all([
        getAdminOrderById(orderId, token || undefined),
        getAdminOrderHistory(orderId, token || undefined).catch(() => []),
      ]);
      setOrder(orderData);
      setHistory(historyData.length > 0 ? historyData : orderData.statusHistory || []);
      setSelectedStatus("");
    } catch (err: unknown) {
      setPageError(
        err instanceof Error ? err.message : "Failed to load order details"
      );
    } finally {
      setIsLoading(false);
    }
  }, [orderId, token]);

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (active) {
        void fetchOrder();
      }
    });
    return () => {
      active = false;
    };
  }, [fetchOrder]);

  // Handle Normal Status Advance
  async function handleStatusUpdate(e: React.FormEvent) {
    e.preventDefault();
    if (!order || !selectedStatus || selectedStatus === order.status) return;

    setIsUpdating(true);
    setUpdateError(null);
    setUpdateSuccess(null);

    try {
      const updated = await updateAdminOrderStatus(
        order.id,
        selectedStatus,
        undefined,
        token || undefined
      );
      setOrder(updated);
      setSelectedStatus("");
      setUpdateSuccess(`Order status successfully updated to ${updated.status}`);
      // Refresh history
      getAdminOrderHistory(order.id, token || undefined)
        .then(setHistory)
        .catch(() => {});
      setTimeout(() => setUpdateSuccess(null), 6000);
    } catch (err: unknown) {
      setUpdateError(
        err instanceof Error ? err.message : "Failed to update order status"
      );
    } finally {
      setIsUpdating(false);
    }
  }

  // Handle Order Cancellation with Inventory Restoration
  async function handleConfirmCancel(e: React.FormEvent) {
    e.preventDefault();
    if (!order) return;

    const trimmedReason = cancelReason.trim();
    if (!trimmedReason) {
      setCancelReasonError("A cancellation explanation is required.");
      return;
    }
    if (trimmedReason.length < 3) {
      setCancelReasonError("Reason must be at least 3 characters long.");
      return;
    }

    setIsCancelling(true);
    setCancelModalError(null);

    try {
      const updated = await updateAdminOrderStatus(
        order.id,
        "CANCELLED",
        trimmedReason,
        token || undefined
      );
      setOrder(updated);
      setIsCancelModalOpen(false);
      setCancelReason("");
      setCancelReasonError(null);

      // Refresh history
      getAdminOrderHistory(order.id, token || undefined)
        .then(setHistory)
        .catch(() => {});

      if (updated.isStockRestored) {
        setUpdateSuccess(
          "Order cancelled successfully. Inventory has been restored."
        );
      } else {
        setUpdateSuccess("Order cancelled successfully.");
      }
      setTimeout(() => setUpdateSuccess(null), 8000);
    } catch (err: unknown) {
      setCancelModalError(
        err instanceof Error ? err.message : "Failed to cancel order"
      );
    } finally {
      setIsCancelling(false);
    }
  }

  function openEditNameModal() {
    if (!order) return;
    setEditNameInput(order.customerName);
    setEditNameModalError(null);
    setIsEditNameModalOpen(true);
  }

  function closeEditNameModal() {
    if (isSavingCustomerName) return;
    setIsEditNameModalOpen(false);
    setEditNameInput("");
    setEditNameModalError(null);
  }

  async function handleSaveCustomerName(e: React.FormEvent) {
    e.preventDefault();
    if (!order || isSavingCustomerName) return;

    const validation = validateOrderCustomerNameInput(
      editNameInput,
      order.customerName
    );
    if (!validation.valid) {
      setEditNameModalError(validation.error);
      return;
    }

    setIsSavingCustomerName(true);
    setEditNameModalError(null);
    setUpdateError(null);
    try {
      const updated = await updateAdminOrderCustomerName(
        order.id,
        validation.normalized,
        token || undefined
      );
      setOrder(updated);
      setIsEditNameModalOpen(false);
      setEditNameInput("");
      await fetchOrder().catch(() => {});
      setUpdateSuccess(
        `Customer name updated to "${updated.customerName}".`
      );
      setTimeout(() => setUpdateSuccess(null), 6000);
    } catch (err: unknown) {
      const errorObj = err as Error & { status?: number };
      setEditNameModalError(
        errorObj?.message || "Failed to update customer name."
      );
      if (errorObj?.status === 400 || errorObj?.status === 409) {
        fetchOrder().catch(() => {});
      }
    } finally {
      setIsSavingCustomerName(false);
    }
  }

  // Format INR Currency
  function formatINR(amount: number): string {
    return new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: "INR",
      maximumFractionDigits: 0,
    }).format(amount);
  }

  // Format Date
  function formatDate(dateStr: string): string {
    try {
      const d = new Date(dateStr);
      return d.toLocaleDateString("en-IN", {
        day: "numeric",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      });
    } catch {
      return dateStr;
    }
  }

  // Order Status Badges
  function getOrderStatusBadge(status: AdminOrderStatus) {
    switch (status) {
      case "PENDING":
        return "bg-amber-500/10 text-amber-400 border-amber-500/30";
      case "CONFIRMED":
        return "bg-blue-500/10 text-blue-400 border-blue-500/30";
      case "PROCESSING":
        return "bg-indigo-500/10 text-indigo-400 border-indigo-500/30";
      case "SHIPPED":
        return "bg-cyan-500/10 text-cyan-400 border-cyan-500/30";
      case "DELIVERED":
        return "bg-emerald-500/10 text-emerald-400 border-emerald-500/30";
      case "CANCELLED":
        return "bg-red-500/10 text-red-400 border-red-500/30";
      default:
        return "bg-slate-800 text-slate-300 border-slate-700";
    }
  }

  // Payment Status Badges
  function getPaymentStatusBadge(status: AdminPaymentStatus) {
    switch (status) {
      case "PAID":
        return "bg-emerald-500/10 text-emerald-400 border-emerald-500/30";
      case "PENDING":
        return "bg-amber-500/10 text-amber-400 border-amber-500/30";
      case "FAILED":
        return "bg-red-500/10 text-red-400 border-red-500/30";
      case "REFUNDED":
        return "bg-purple-500/10 text-purple-400 border-purple-500/30";
      default:
        return "bg-slate-800 text-slate-300 border-slate-700";
    }
  }

  const currentTransitions = order ? allowedTransitions[order.status] || [] : [];
  const isTerminal = order ? ["DELIVERED", "CANCELLED"].includes(order.status) : false;
  const canCancel = order && ["PENDING", "CONFIRMED", "PROCESSING"].includes(order.status);

  return (
    <div className="space-y-6 max-w-6xl">
      {/* Top Navigation */}
      <div className="flex items-center justify-between">
        <Link
          href="/admin/orders"
          className="inline-flex items-center gap-2 text-xs font-semibold text-slate-400 hover:text-white transition"
        >
          <ArrowLeft size={14} />
          <span>Back to All Orders</span>
        </Link>

        {order && (
          <button
            onClick={fetchOrder}
            disabled={isLoading}
            className="flex items-center gap-1.5 rounded-lg border border-slate-800 bg-slate-900/80 px-3 py-1.5 text-xs font-medium text-slate-300 hover:bg-slate-800 hover:text-white transition"
          >
            <RotateCw size={12} className={isLoading ? "animate-spin text-violet-400" : ""} />
            <span>Refresh</span>
          </button>
        )}
      </div>

      {/* Loading Skeleton */}
      {isLoading && (
        <div className="space-y-6">
          <div className="h-24 animate-pulse rounded-2xl bg-slate-900/80 border border-slate-800" />
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="h-48 animate-pulse rounded-2xl bg-slate-900/80 border border-slate-800" />
            <div className="h-48 animate-pulse rounded-2xl bg-slate-900/80 border border-slate-800" />
            <div className="h-48 animate-pulse rounded-2xl bg-slate-900/80 border border-slate-800" />
          </div>
          <div className="h-64 animate-pulse rounded-2xl bg-slate-900/80 border border-slate-800" />
        </div>
      )}

      {/* Error State */}
      {!isLoading && pageError && (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-red-500/20 bg-red-500/5 p-12 text-center">
          <AlertCircle size={36} className="text-red-400" />
          <h2 className="mt-4 text-base font-bold text-slate-100">Order Not Found</h2>
          <p className="mt-2 text-xs text-slate-400 max-w-md">{pageError}</p>
          <Link
            href="/admin/orders"
            className="mt-6 rounded-xl bg-violet-600 px-4 py-2 text-xs font-semibold text-white hover:bg-violet-500 transition"
          >
            Return to Orders List
          </Link>
        </div>
      )}

      {/* Live Order Detail View */}
      {!isLoading && !pageError && order && (
        <>
          {/* Order Header Card */}
          <div className="rounded-2xl border border-slate-800 bg-slate-900/90 p-6 shadow-sm">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <div className="flex flex-wrap items-center gap-3">
                  <h1 className="font-mono text-xl sm:text-2xl font-bold tracking-tight text-white">
                    {order.orderNumber}
                  </h1>
                  <span
                    className={`inline-flex items-center rounded-full px-3 py-1 text-xs font-bold border ${getOrderStatusBadge(
                      order.status
                    )}`}
                  >
                    {order.status}
                  </span>
                  <span
                    className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold border ${getPaymentStatusBadge(
                      order.paymentStatus
                    )}`}
                  >
                    Payment: {order.paymentStatus}
                  </span>
                  {order.isStockRestored && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/10 px-2.5 py-0.5 text-xs font-semibold text-emerald-400 border border-emerald-500/20">
                      <RotateCcw size={11} />
                      <span>Stock Restored</span>
                    </span>
                  )}
                </div>

                <div className="mt-2 flex flex-wrap items-center gap-4 text-xs text-slate-400">
                  <div className="flex items-center gap-1.5">
                    <Calendar size={13} className="text-slate-500" />
                    <span>Placed on {formatDate(order.createdAt)}</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <Clock size={13} className="text-slate-500" />
                    <span>Updated {formatDate(order.updatedAt)}</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <Package size={13} className="text-slate-500" />
                    <span>
                      {order.items.reduce(
                        (s, i) => s + getOrderItemQuantities(i).activeQuantity,
                        0
                      )}{" "}
                      active items
                    </span>
                  </div>
                </div>
              </div>

              <div className="text-right sm:border-l sm:border-slate-800 sm:pl-6">
                <span className="text-[11px] font-medium text-slate-400 uppercase tracking-wider">
                  Grand Total
                </span>
                <p className="text-2xl font-black text-white">
                  {formatINR(order.total)}
                </p>
              </div>
            </div>
          </div>

          {/* Cancellation Info Banner (if cancelled) */}
          {order.status === "CANCELLED" && (
            <div className="rounded-2xl border border-red-500/30 bg-red-500/10 p-5 text-xs text-red-200">
              <div className="flex items-start gap-3">
                <Ban size={20} className="text-red-400 shrink-0 mt-0.5" />
                <div className="space-y-1.5 flex-1">
                  <div className="flex items-center justify-between">
                    <h3 className="font-bold text-red-100 text-sm">
                      Order Cancelled
                    </h3>
                    {order.cancelledAt && (
                      <span className="text-[11px] text-red-300">
                        Cancelled on {formatDate(order.cancelledAt)}
                      </span>
                    )}
                  </div>
                  <p className="text-red-300">
                    <strong>Reason:</strong>{" "}
                    {order.cancellationReason || "No specific reason recorded."}
                  </p>
                  {order.cancelledByUser && (
                    <p className="text-[11px] text-red-400">
                      Cancelled by: {order.cancelledByUser.name} ({order.cancelledByUser.email})
                    </p>
                  )}
                  {order.isStockRestored && (
                    <div className="mt-2 inline-flex items-center gap-1.5 rounded-lg bg-emerald-500/20 border border-emerald-500/30 px-2.5 py-1 text-[11px] font-semibold text-emerald-200">
                      <CheckCircle2 size={13} className="text-emerald-400" />
                      <span>Inventory has been safely restored to warehouse stock</span>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Status Update & Cancellation Controls */}
          <div className="rounded-2xl border border-violet-500/20 bg-slate-900/90 p-6 shadow-sm">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <ShieldCheck size={18} className="text-violet-400" />
                <h2 className="text-sm font-bold text-white">
                  Order Lifecycle & Fulfillment Control
                </h2>
              </div>
              <span className="text-[11px] text-slate-400">
                Current: <strong className="text-violet-300">{order.status}</strong>
              </span>
            </div>

            {/* Success Notification */}
            {updateSuccess && (
              <div className="mb-4 flex items-center gap-2 rounded-xl border border-emerald-500/20 bg-emerald-500/10 p-3 text-xs text-emerald-300">
                <CheckCircle2 size={16} className="text-emerald-400 shrink-0" />
                <span>{updateSuccess}</span>
              </div>
            )}

            {/* Error Notification */}
            {updateError && (
              <div className="mb-4 flex items-center gap-2 rounded-xl border border-red-500/20 bg-red-500/10 p-3 text-xs text-red-300">
                <AlertCircle size={16} className="text-red-400 shrink-0" />
                <span>{updateError}</span>
              </div>
            )}

            {isTerminal ? (
              <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-4 text-xs text-slate-400 flex items-center gap-3">
                <AlertTriangle size={18} className="text-amber-400 shrink-0" />
                <div>
                  <p className="font-semibold text-slate-200">
                    Terminal State Reached
                  </p>
                  <p className="mt-0.5 text-slate-400">
                    This order is marked as{" "}
                    <strong className="text-amber-300">{order.status}</strong>. In
                    accordance with e-commerce compliance rules, terminal orders cannot
                    transition to further states.
                  </p>
                </div>
              </div>
            ) : (
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4">
                {/* Advance fulfillment form */}
                {currentTransitions.length > 0 ? (
                  <form
                    onSubmit={handleStatusUpdate}
                    className="flex-1 flex flex-col sm:flex-row items-stretch sm:items-center gap-3"
                  >
                    <select
                      value={selectedStatus}
                      onChange={(e) =>
                        setSelectedStatus(e.target.value as AdminOrderStatus)
                      }
                      disabled={isUpdating}
                      className="flex-1 rounded-xl border border-slate-800 bg-slate-950 px-3.5 py-2.5 text-xs text-slate-200 focus:border-violet-500 focus:outline-none focus:ring-1 focus:ring-violet-500 disabled:opacity-50"
                    >
                      <option value="">Select next fulfillment step...</option>
                      {currentTransitions.map((st) => (
                        <option key={st} value={st}>
                          Advance to {st}
                        </option>
                      ))}
                    </select>

                    <button
                      type="submit"
                      disabled={!selectedStatus || isUpdating}
                      className="rounded-xl bg-violet-600 px-5 py-2.5 text-xs font-semibold text-white hover:bg-violet-500 transition disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                    >
                      {isUpdating && <RotateCw size={13} className="animate-spin" />}
                      <span>{isUpdating ? "Updating..." : "Advance Status"}</span>
                    </button>
                  </form>
                ) : (
                  <div className="text-xs text-slate-400">
                    No further forward fulfillment transitions available.
                  </div>
                )}

                {/* Cancel Order Action Button */}
                {canCancel && (
                  <button
                    type="button"
                    onClick={() => {
                      setCancelReason("");
                      setCancelReasonError(null);
                      setCancelModalError(null);
                      setIsCancelModalOpen(true);
                    }}
                    className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-2.5 text-xs font-semibold text-red-300 hover:bg-red-500/20 hover:text-red-200 transition flex items-center justify-center gap-2 shrink-0"
                  >
                    <Ban size={14} className="text-red-400" />
                    <span>Cancel Order & Restore Stock</span>
                  </button>
                )}
              </div>
            )}

            <div className="mt-3 text-[11px] text-slate-500">
              * Note: Advancing status preserves payment status. Cancellation immediately restores product inventory back to warehouse stock.
            </div>
          </div>

          {/* Three Column Info Section */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {/* Customer Information Card */}
            <div className="rounded-2xl border border-slate-800 bg-slate-900/90 p-5 shadow-sm space-y-3">
              <div className="flex items-center justify-between gap-2 border-b border-slate-800 pb-2">
                <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-400">
                  <User size={14} className="text-violet-400" />
                  <span>Customer Info</span>
                </div>
                {canEditOrderCustomerName(order.status) && (
                  <button
                    type="button"
                    onClick={openEditNameModal}
                    className="inline-flex items-center gap-1 rounded-lg border border-violet-500/30 bg-violet-500/10 px-2.5 py-1 text-[11px] font-semibold text-violet-300 transition hover:bg-violet-500/20"
                  >
                    <Pencil size={11} />
                    <span>Edit Customer Name</span>
                  </button>
                )}
              </div>
              <div className="space-y-1.5 text-xs">
                <p className="font-semibold text-slate-100 text-sm">
                  {order.customerName}
                </p>
                <p className="text-slate-300">{order.customerEmail}</p>
                <p className="text-slate-400">
                  Phone: {order.customerPhone || "Not provided"}
                </p>
                {order.user && (
                  <div className="mt-2 pt-2 border-t border-slate-800/80 text-[11px] text-slate-400">
                    <span className="text-slate-500">Account ID:</span> #{order.user.id}{" "}
                    ({order.user.role || "CUSTOMER"})
                  </div>
                )}
              </div>
            </div>

            {/* Shipping Address Card */}
            <div className="rounded-2xl border border-slate-800 bg-slate-900/90 p-5 shadow-sm space-y-3">
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-400 border-b border-slate-800 pb-2">
                <MapPin size={14} className="text-violet-400" />
                <span>Shipping Address</span>
              </div>
              <div className="space-y-1 text-xs text-slate-300">
                <p>{order.shippingAddress}</p>
                {order.apartment && <p>{order.apartment}</p>}
                <p>
                  {order.city}, {order.state} - {order.pincode}
                </p>
                <p className="text-slate-400 text-[11px]">India</p>
              </div>
            </div>

            {/* Payment Details Card */}
            <div className="rounded-2xl border border-slate-800 bg-slate-900/90 p-5 shadow-sm space-y-3">
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-400 border-b border-slate-800 pb-2">
                <CreditCard size={14} className="text-violet-400" />
                <span>Payment Summary</span>
              </div>
              <div className="space-y-2 text-xs">
                <div className="flex justify-between">
                  <span className="text-slate-400">Payment Method:</span>
                  <span className="font-medium text-slate-200">
                    {order.paymentMethod === "COD"
                      ? "Cash on Delivery (COD)"
                      : order.paymentMethod}
                  </span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-slate-400">Payment Status:</span>
                  <span
                    className={`inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-semibold border ${getPaymentStatusBadge(
                      order.paymentStatus
                    )}`}
                  >
                    {order.paymentStatus}
                  </span>
                </div>
                <div className="mt-2 pt-2 border-t border-slate-800/80 text-[11px] text-slate-500">
                  Payment processed via verified checkout channel.
                </div>
              </div>
            </div>
          </div>

          {/* Ordered Products Table */}
          <div className="rounded-2xl border border-slate-800 bg-slate-900/90 shadow-sm overflow-hidden">
            <div className="border-b border-slate-800 px-6 py-4 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Package size={16} className="text-violet-400" />
                <h2 className="text-sm font-bold text-white">Ordered Items</h2>
              </div>
              <span className="text-xs text-slate-400">
                {order.items.length} unique line {order.items.length === 1 ? "item" : "items"}
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-800 bg-slate-950/40 text-slate-400 text-[11px] font-semibold uppercase tracking-wider">
                    <th className="py-3 px-6">Product</th>
                    <th className="py-3 px-4">Unit Price</th>
                    <th className="py-3 px-4">Ordered Qty</th>
                    <th className="py-3 px-4">Cancelled Qty</th>
                    <th className="py-3 px-4">Active Qty</th>
                    <th className="py-3 px-4">Current Stock</th>
                    <th className="py-3 px-6 text-right">Active Subtotal</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60">
                  {order.items.map((item) => {
                    const {
                      quantity,
                      cancelledQuantity,
                      activeQuantity,
                      isPartiallyCancelled,
                      isFullyCancelled,
                    } = getOrderItemQuantities(item);
                    const activeLineSubtotal = Number(item.price) * activeQuantity;
                    const originalLineSubtotal = Number(item.price) * quantity;

                    return (
                      <tr
                        key={item.id}
                        className="transition hover:bg-slate-800/30"
                      >
                        {/* Product Thumbnail & Name */}
                        <td className="py-4 px-6">
                          <div className="flex items-center gap-3">
                            <div className="relative h-12 w-12 shrink-0 overflow-hidden rounded-xl border border-slate-800 bg-slate-950">
                              <ProductImage
                                src={item.thumbnail}
                                alt={item.productName}
                                sizes="48px"
                                className={`object-cover ${
                                  isFullyCancelled ? "opacity-50" : ""
                                }`}
                              />
                            </div>
                            <div>
                              <div className="flex flex-wrap items-center gap-2">
                                <p
                                  className={`font-semibold ${
                                    isFullyCancelled
                                      ? "text-slate-400 line-through"
                                      : "text-slate-200"
                                  }`}
                                >
                                  {item.productName}
                                </p>
                                {isFullyCancelled ? (
                                  <span className="rounded px-1.5 py-0.5 text-[10px] font-bold uppercase bg-red-500/20 text-red-300 border border-red-500/30">
                                    Fully Cancelled
                                  </span>
                                ) : isPartiallyCancelled ? (
                                  <span className="rounded px-1.5 py-0.5 text-[10px] font-bold uppercase bg-amber-500/20 text-amber-300 border border-amber-500/30">
                                    {cancelledQuantity} Cancelled
                                  </span>
                                ) : null}
                              </div>
                              <span className="text-[11px] text-slate-500">
                                Product ID: #{item.productId}
                              </span>
                            </div>
                          </div>
                        </td>

                        {/* Snapshot Price */}
                        <td className="py-4 px-4 font-medium text-slate-300 whitespace-nowrap">
                          {formatINR(item.price)}
                        </td>

                        {/* Original Ordered Quantity */}
                        <td className="py-4 px-4 text-slate-300 font-medium whitespace-nowrap">
                          × {quantity}
                        </td>

                        {/* Cancelled Quantity */}
                        <td className="py-4 px-4 whitespace-nowrap">
                          <span
                            className={
                              cancelledQuantity > 0
                                ? "font-semibold text-red-400"
                                : "text-slate-500"
                            }
                          >
                            {cancelledQuantity}
                          </span>
                        </td>

                        {/* Active Quantity */}
                        <td className="py-4 px-4 whitespace-nowrap">
                          <span
                            className={
                              activeQuantity > 0
                                ? "font-semibold text-emerald-300"
                                : "font-semibold text-slate-500"
                            }
                          >
                            {activeQuantity}
                          </span>
                        </td>

                        {/* Current Stock */}
                        <td className="py-4 px-4 text-slate-400 whitespace-nowrap">
                          {item.currentStock !== null && item.currentStock !== undefined ? (
                            <span
                              className={
                                item.currentStock > 10
                                  ? "text-emerald-400 font-semibold"
                                  : item.currentStock > 0
                                  ? "text-amber-400 font-semibold"
                                  : "text-red-400 font-semibold"
                              }
                            >
                              {item.currentStock} in stock
                            </span>
                          ) : (
                            <span className="text-slate-600">N/A</span>
                          )}
                        </td>

                        {/* Active Line Subtotal */}
                        <td className="py-4 px-6 text-right font-semibold text-slate-100 whitespace-nowrap">
                          <div>{formatINR(activeLineSubtotal)}</div>
                          {cancelledQuantity > 0 && (
                            <div className="text-[11px] font-normal text-slate-500 line-through">
                              {formatINR(originalLineSubtotal)}
                            </div>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Financial Summary */}
            <div className="border-t border-slate-800 bg-slate-950/40 p-6 flex justify-end">
              <div className="w-full max-w-xs space-y-2 text-xs">
                <div className="flex justify-between text-slate-400">
                  <span>Items Subtotal:</span>
                  <span className="font-medium text-slate-200">
                    {formatINR(order.subtotal)}
                  </span>
                </div>
                <div className="flex justify-between text-slate-400">
                  <span>Delivery Fee:</span>
                  <span className="font-medium text-slate-200">
                    {order.deliveryFee > 0
                      ? formatINR(order.deliveryFee)
                      : "Free Delivery"}
                  </span>
                </div>
                <div className="border-t border-slate-800 pt-2 flex justify-between text-sm font-bold text-white">
                  <span>Grand Total:</span>
                  <span className="text-violet-400">
                    {formatINR(order.total)}
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Order Status Audit History Timeline */}
          <div className="rounded-2xl border border-slate-800 bg-slate-900/90 p-6 shadow-sm">
            <div className="flex items-center justify-between border-b border-slate-800 pb-4 mb-6">
              <div className="flex items-center gap-2">
                <History size={16} className="text-violet-400" />
                <h2 className="text-sm font-bold text-white">
                  Order Status Audit History
                </h2>
              </div>
              <span className="text-xs text-slate-500">
                {history.length} audit {history.length === 1 ? "record" : "records"} recorded
              </span>
            </div>

            {history.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-800 bg-slate-950/30 p-6 text-center text-xs text-slate-500">
                No status transitions recorded yet for this order. Initial state: {order.status}.
              </div>
            ) : (
              <div className="relative pl-6 space-y-6 before:absolute before:left-2 before:top-2 before:bottom-2 before:w-0.5 before:bg-slate-800">
                {history.map((item, idx) => (
                  <div key={item.id || idx} className="relative group">
                    {/* Timeline bullet dot */}
                    <div
                      className={`absolute -left-[27px] top-1.5 h-3 w-3 rounded-full border-2 border-slate-900 ${
                        item.newStatus === "CANCELLED"
                          ? "bg-red-400 ring-2 ring-red-500/20"
                          : item.newStatus === "DELIVERED"
                          ? "bg-emerald-400 ring-2 ring-emerald-500/20"
                          : "bg-violet-400 ring-2 ring-violet-500/20"
                      }`}
                    />

                    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1 text-xs">
                      <div className="flex flex-wrap items-center gap-2">
                        {item.previousStatus === item.newStatus &&
                        item.newStatus === "PENDING" ? (
                          <span className="rounded px-2 py-0.5 text-[10px] font-semibold border bg-slate-800 text-slate-300 border-slate-700">
                            CREATED
                          </span>
                        ) : (
                          <span
                            className={`rounded px-2 py-0.5 text-[10px] font-semibold border ${getOrderStatusBadge(
                              item.previousStatus
                            )}`}
                          >
                            {item.previousStatus}
                          </span>
                        )}
                        <span className="text-slate-500 font-mono">→</span>
                        <span
                          className={`rounded px-2 py-0.5 text-[10px] font-bold border ${getOrderStatusBadge(
                            item.newStatus
                          )}`}
                        >
                          {item.newStatus}
                        </span>
                        {item.changedBy && (
                          <span className="text-slate-400 text-[11px]">
                            by <strong className="text-slate-200">{item.changedBy.name}</strong> ({item.changedBy.email})
                          </span>
                        )}
                      </div>

                      <span className="text-[11px] text-slate-500 whitespace-nowrap">
                        {formatDate(item.createdAt)}
                      </span>
                    </div>

                    {item.reason && (
                      <div className="mt-2 rounded-lg border border-slate-800 bg-slate-950/60 p-2.5 text-xs text-slate-300">
                        <span className="text-slate-500 font-medium">Note / Reason: </span>
                        {item.reason}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Customer Name Edit History Card (Rendered Only When Records Exist) */}
          {order.nameEditHistory && order.nameEditHistory.length > 0 && (
            <div className="rounded-2xl border border-slate-800 bg-slate-900/90 p-6 shadow-sm">
              <div className="flex items-center justify-between border-b border-slate-800 pb-4 mb-5">
                <div className="flex items-center gap-2">
                  <Pencil size={15} className="text-violet-400" />
                  <h2 className="text-sm font-bold text-white">
                    Customer Name Edit History
                  </h2>
                </div>
                <span className="text-xs text-slate-500">
                  {order.nameEditHistory.length}{" "}
                  {order.nameEditHistory.length === 1 ? "edit" : "edits"}{" "}
                  recorded
                </span>
              </div>

              <div className="space-y-3">
                {order.nameEditHistory.map((entry) => (
                  <div
                    key={entry.id}
                    className="flex flex-col gap-1.5 rounded-xl border border-slate-800/80 bg-slate-950/60 p-3.5 text-xs sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="line-through text-slate-500">
                          {entry.previousName}
                        </span>
                        <span className="font-mono text-slate-500">→</span>
                        <span className="font-semibold text-white">
                          {entry.newName}
                        </span>
                      </div>
                      {entry.changedByUser && (
                        <p className="text-[11px] text-slate-400">
                          Changed by{" "}
                          <strong className="text-slate-200">
                            {entry.changedByUser.name}
                          </strong>{" "}
                          ({entry.changedByUser.email}
                          {entry.changedByUser.role
                            ? ` · ${entry.changedByUser.role}`
                            : ""}
                          )
                        </p>
                      )}
                    </div>
                    <span className="text-[11px] text-slate-500 whitespace-nowrap">
                      {formatNameEditDateTime(entry.createdAt)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Partial Item Cancellation History (Rendered Only When Records Exist) */}
          {order.itemCancellationHistory &&
            order.itemCancellationHistory.length > 0 && (
              <div className="rounded-2xl border border-slate-800 bg-slate-900/90 p-6 shadow-sm">
                <div className="flex items-center justify-between border-b border-slate-800 pb-4 mb-5">
                  <div className="flex items-center gap-2">
                    <Ban size={15} className="text-red-400" />
                    <h2 className="text-sm font-bold text-white">
                      Partial Item Cancellation History
                    </h2>
                  </div>
                  <span className="text-xs text-slate-500">
                    {order.itemCancellationHistory.length}{" "}
                    {order.itemCancellationHistory.length === 1
                      ? "record"
                      : "records"}{" "}
                    recorded
                  </span>
                </div>

                <div className="space-y-3">
                  {order.itemCancellationHistory.map((entry) => (
                    <div
                      key={entry.id}
                      className="flex flex-col gap-1.5 rounded-xl border border-slate-800/80 bg-slate-950/60 p-3.5 text-xs sm:flex-row sm:items-start sm:justify-between"
                    >
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-semibold text-white">
                            {entry.productNameSnapshot}
                          </span>
                          <span className="rounded bg-red-500/15 px-2 py-0.5 text-[10px] font-bold text-red-300 border border-red-500/30">
                            Cancelled {entry.cancelledQuantity} unit
                            {entry.cancelledQuantity === 1 ? "" : "s"}
                          </span>
                          <span className="text-[11px] text-slate-400">
                            Unit Price:{" "}
                            <strong className="text-slate-200">
                              {formatINR(Number(entry.unitPrice))}
                            </strong>
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-300">
                          <span className="text-slate-500">Reason: </span>
                          {entry.reason}
                        </p>
                        <p className="text-[11px] text-slate-400">
                          Actor:{" "}
                          <strong className="text-slate-200">
                            {formatItemCancellationActorLabel(
                              entry.changedByUser
                            )}
                          </strong>
                          {entry.changedByUser?.email
                            ? ` (${entry.changedByUser.email})`
                            : ""}
                        </p>
                      </div>
                      <span className="text-[11px] text-slate-500 whitespace-nowrap">
                        {formatNameEditDateTime(entry.createdAt)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
        </>
      )}

      {/* Edit Customer Name Modal */}
      {isEditNameModalOpen && order && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="admin-edit-customer-name-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
        >
          <div className="relative w-full max-w-md rounded-2xl border border-violet-500/30 bg-slate-900 p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div className="flex items-center gap-2 text-violet-300">
                <Pencil size={17} />
                <h3
                  id="admin-edit-customer-name-title"
                  className="text-base font-bold text-white"
                >
                  Edit Customer Name
                </h3>
              </div>
              <button
                type="button"
                onClick={closeEditNameModal}
                disabled={isSavingCustomerName}
                className="text-slate-400 hover:text-white p-1 rounded-lg hover:bg-slate-800 transition disabled:opacity-50"
              >
                <X size={18} />
              </button>
            </div>

            <p className="text-xs text-slate-400">
              Update recipient name for order{" "}
              <strong className="font-mono text-violet-300">
                {order.orderNumber}
              </strong>{" "}
              ({order.status}). Account owner profile and order financials remain
              unchanged.
            </p>

            {editNameModalError && (
              <div
                role="alert"
                className="rounded-xl border border-red-500/20 bg-red-500/10 p-3 text-xs text-red-300 flex items-center gap-2"
              >
                <AlertCircle size={15} className="text-red-400 shrink-0" />
                <span>{editNameModalError}</span>
              </div>
            )}

            <form onSubmit={handleSaveCustomerName} className="space-y-4">
              <div>
                <label
                  htmlFor="admin-order-customer-name-input"
                  className="block text-xs font-semibold text-slate-300 mb-1.5"
                >
                  Customer / Recipient Name
                </label>
                <input
                  id="admin-order-customer-name-input"
                  type="text"
                  value={editNameInput}
                  disabled={isSavingCustomerName}
                  onChange={(e) => {
                    setEditNameInput(e.target.value);
                    if (editNameModalError) setEditNameModalError(null);
                  }}
                  placeholder="Enter customer name"
                  className="h-11 w-full rounded-xl border border-slate-800 bg-slate-950 px-3.5 text-sm text-slate-100 placeholder-slate-500 focus:border-violet-500 focus:outline-none focus:ring-1 focus:ring-violet-500 disabled:opacity-50"
                />
                <p className="mt-1 text-[11px] text-slate-500">
                  2–100 characters. Repeated whitespace is collapsed automatically.
                </p>
              </div>

              <div className="flex items-center justify-end gap-3 pt-1">
                <button
                  type="button"
                  onClick={closeEditNameModal}
                  disabled={isSavingCustomerName}
                  className="rounded-xl border border-slate-800 px-4 py-2 text-xs font-semibold text-slate-300 hover:bg-slate-800 transition disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSavingCustomerName}
                  className="rounded-xl bg-violet-600 px-4 py-2 text-xs font-semibold text-white hover:bg-violet-500 transition disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
                >
                  {isSavingCustomerName && (
                    <RotateCw size={13} className="animate-spin" />
                  )}
                  <span>
                    {isSavingCustomerName ? "Saving..." : "Save Name"}
                  </span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Order Cancellation Modal */}
      {isCancelModalOpen && order && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm animate-in fade-in duration-150">
          <div className="relative w-full max-w-lg rounded-2xl border border-red-500/30 bg-slate-900 p-6 shadow-2xl space-y-4">
            {/* Modal Header */}
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div className="flex items-center gap-2 text-red-400">
                <Ban size={20} />
                <h3 className="text-base font-bold text-white">
                  Confirm Order Cancellation
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setIsCancelModalOpen(false)}
                disabled={isCancelling}
                className="text-slate-400 hover:text-white p-1 rounded-lg hover:bg-slate-800 transition"
              >
                <X size={18} />
              </button>
            </div>

            {/* Modal Explanation */}
            <div className="space-y-2 text-xs text-slate-300">
              <p>
                You are about to cancel order{" "}
                <strong className="font-mono text-violet-400">{order.orderNumber}</strong>{" "}
                (Total: {formatINR(order.total)}).
              </p>
              <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-amber-200 flex items-start gap-2.5">
                <AlertTriangle size={16} className="text-amber-400 shrink-0 mt-0.5" />
                <div>
                  <p className="font-semibold">Automated Inventory Restoration</p>
                  <p className="mt-0.5 text-[11px] text-amber-300">
                    Cancelling this order will immediately restore all remaining{" "}
                    <strong>
                      {order.items.reduce(
                        (s, i) => s + getOrderItemQuantities(i).activeQuantity,
                        0
                      )}{" "}
                      units
                    </strong>{" "}
                    back to the available warehouse stock. This transition cannot be undone.
                  </p>
                </div>
              </div>
            </div>

            {/* Modal Error */}
            {cancelModalError && (
              <div className="rounded-xl border border-red-500/20 bg-red-500/10 p-3 text-xs text-red-300 flex items-center gap-2">
                <AlertCircle size={15} className="text-red-400 shrink-0" />
                <span>{cancelModalError}</span>
              </div>
            )}

            {/* Form */}
            <form onSubmit={handleConfirmCancel} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                  Cancellation Reason <span className="text-red-400">*</span>
                </label>
                <textarea
                  rows={3}
                  value={cancelReason}
                  onChange={(e) => {
                    setCancelReason(e.target.value);
                    if (cancelReasonError) setCancelReasonError(null);
                  }}
                  disabled={isCancelling}
                  placeholder="Provide a clear, detailed reason for cancellation (e.g. customer request, payment issue, address unreachable)..."
                  className="w-full rounded-xl border border-slate-800 bg-slate-950 p-3 text-xs text-slate-200 placeholder-slate-500 focus:border-red-500 focus:outline-none focus:ring-1 focus:ring-red-500 disabled:opacity-50"
                />
                {cancelReasonError && (
                  <p className="mt-1 text-[11px] text-red-400">
                    {cancelReasonError}
                  </p>
                )}
              </div>

              {/* Action Buttons */}
              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setIsCancelModalOpen(false)}
                  disabled={isCancelling}
                  className="rounded-xl border border-slate-800 px-4 py-2 text-xs font-semibold text-slate-300 hover:bg-slate-800 transition disabled:opacity-50"
                >
                  Keep Order Active
                </button>
                <button
                  type="submit"
                  disabled={isCancelling || !cancelReason.trim()}
                  className="rounded-xl bg-red-600 px-4 py-2 text-xs font-semibold text-white hover:bg-red-500 transition disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2 shadow-lg shadow-red-600/20"
                >
                  {isCancelling && <RotateCw size={13} className="animate-spin" />}
                  <span>
                    {isCancelling
                      ? "Cancelling & Restoring Stock..."
                      : "Confirm Cancellation & Restore Stock"}
                  </span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
