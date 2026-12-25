"use client";

import { useEffect, useState, useCallback, use } from "react";
import Link from "next/link";
import Image from "next/image";
import { useAuth } from "@/context/AuthContext";
import {
  ArrowLeft,
  User,
  Mail,
  Shield,
  Calendar,
  ShoppingBag,
  Ban,
  IndianRupee,
  RotateCw,
  AlertCircle,
  Package,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  MapPin,
  Phone,
  History,
  RotateCcw,
  CreditCard,
} from "lucide-react";
import {
  getAdminCustomerById,
  AdminCustomerDetailResponse,
  AdminCustomerOrderDetail,
  AdminOrderStatus,
  AdminPaymentStatus,
} from "@/services/adminService";
import {
  buildOrderPartyLabels,
  getAdminOrderDetailsHref,
} from "@/services/customerDetailsHelpers";

interface PageProps {
  params: Promise<{ id: string }>;
}

export default function AdminCustomerDetailsPage({ params }: PageProps) {
  const { token } = useAuth();
  const resolvedParams = use(params);
  const customerId = parseInt(resolvedParams.id, 10);

  const [customer, setCustomer] = useState<AdminCustomerDetailResponse | null>(
    null
  );
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [errorStatus, setErrorStatus] = useState<number | null>(null);
  const [pageError, setPageError] = useState<string | null>(null);
  const [expandedOrders, setExpandedOrders] = useState<Record<number, boolean>>(
    {}
  );
  const [failedImages, setFailedImages] = useState<Record<number, boolean>>({});

  const fetchCustomer = useCallback(async () => {
    if (isNaN(customerId) || customerId <= 0) {
      setErrorStatus(404);
      setPageError("Invalid customer ID provided.");
      setIsLoading(false);
      return;
    }

    setIsLoading(true);
    setPageError(null);
    setErrorStatus(null);

    try {
      const data = await getAdminCustomerById(customerId, token || undefined);
      setCustomer(data);
      // Automatically expand the newest order if available so details are immediately inspectable
      if (data.orders.length > 0) {
        setExpandedOrders((prev) =>
          Object.keys(prev).length === 0 ? { [data.orders[0].id]: true } : prev
        );
      }
    } catch (err: unknown) {
      const typedErr = err as Error & { status?: number };
      setErrorStatus(typedErr?.status ?? null);
      setPageError(typedErr?.message || "Failed to load customer details.");
    } finally {
      setIsLoading(false);
    }
  }, [customerId, token]);

  useEffect(() => {
    let cancelled = false;
    Promise.resolve().then(() => {
      if (!cancelled) {
        void fetchCustomer();
      }
    });
    return () => {
      cancelled = true;
    };
  }, [fetchCustomer]);

  function toggleOrderExpanded(orderId: number) {
    setExpandedOrders((prev) => ({
      ...prev,
      [orderId]: !prev[orderId],
    }));
  }

  function formatINR(amount: number): string {
    return new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: "INR",
      maximumFractionDigits: 0,
    }).format(amount);
  }

  function formatDate(dateStr: string | null | undefined, withTime = false): string {
    if (!dateStr) return "N/A";
    try {
      const d = new Date(dateStr);
      if (Number.isNaN(d.getTime())) return dateStr;
      if (withTime) {
        return d.toLocaleDateString("en-IN", {
          day: "numeric",
          month: "short",
          year: "numeric",
          hour: "2-digit",
          minute: "2-digit",
        });
      }
      return d.toLocaleDateString("en-IN", {
        day: "numeric",
        month: "short",
        year: "numeric",
      });
    } catch {
      return dateStr;
    }
  }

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

  function renderOrderCard(
    order: AdminCustomerOrderDetail,
    owner: { name: string; email: string }
  ) {
    const isExpanded = Boolean(expandedOrders[order.id]);
    const partyLabels = buildOrderPartyLabels(owner, order.shippingRecipient);
    const totalUnits = order.items.reduce((sum, item) => sum + item.quantity, 0);

    return (
      <div
        key={order.id}
        className="rounded-2xl border border-slate-800 bg-slate-900/90 shadow-sm overflow-hidden transition hover:border-slate-700"
      >
        {/* Summary Header Row */}
        <div className="p-4 sm:p-5 flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="font-mono text-sm font-bold text-violet-400">
                {order.orderNumber}
              </span>
              <span
                className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-bold border ${getOrderStatusBadge(
                  order.status
                )}`}
              >
                {order.status}
              </span>
              <span
                className={`inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-semibold border ${getPaymentStatusBadge(
                  order.paymentStatus
                )}`}
              >
                {order.paymentMethod} • {order.paymentStatus}
              </span>
              {order.isStockRestored && (
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/10 px-2 py-0.5 text-[10px] font-semibold text-emerald-400 border border-emerald-500/20">
                  <RotateCcw size={10} />
                  <span>Stock Restored</span>
                </span>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-4 text-xs text-slate-400">
              <span>Placed on {formatDate(order.createdAt, true)}</span>
              <span>
                {totalUnits} {totalUnits === 1 ? "item" : "items"} (
                {order.items.length} unique)
              </span>
              <span>
                Ship To:{" "}
                <strong className="text-slate-200">
                  {partyLabels.shippingRecipientName}
                </strong>
                {partyLabels.recipientDiffersFromOwner && (
                  <span className="ml-1.5 rounded bg-slate-800 px-1.5 py-0.5 text-[10px] text-amber-300 border border-amber-500/20">
                    Different Recipient
                  </span>
                )}
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between lg:justify-end gap-3">
            <div className="text-left lg:text-right mr-2">
              <span className="block text-[10px] uppercase tracking-wider text-slate-500">
                Order Total
              </span>
              <span className="text-base font-bold text-white">
                {formatINR(order.total)}
              </span>
            </div>

            <button
              type="button"
              onClick={() => toggleOrderExpanded(order.id)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-800 bg-slate-950/80 px-3 py-1.5 text-xs font-semibold text-slate-200 hover:bg-slate-800 transition"
            >
              {isExpanded ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
              <span>{isExpanded ? "Hide Details" : "Expand Details"}</span>
            </button>

            <Link
              href={getAdminOrderDetailsHref(order.id)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-violet-600/90 px-3 py-1.5 text-xs font-semibold text-white hover:bg-violet-500 transition"
            >
              <span>View Order Details</span>
              <ExternalLink size={12} />
            </Link>
          </div>
        </div>

        {/* Expanded Order Details */}
        {isExpanded && (
          <div className="border-t border-slate-800 bg-slate-950/50 p-4 sm:p-6 space-y-5">
            {/* Account Owner vs Delivery Recipient + Shipping Address */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {/* Account Owner Card */}
              <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-4 space-y-1.5 text-xs">
                <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-400 border-b border-slate-800 pb-2">
                  <User size={13} className="text-violet-400" />
                  <span>{partyLabels.accountOwnerLabel}</span>
                </div>
                <p className="font-semibold text-slate-100 pt-1">
                  {partyLabels.accountOwnerName}
                </p>
                <p className="text-slate-300 break-all">
                  {partyLabels.accountOwnerEmail}
                </p>
                <p className="text-[11px] text-slate-500">
                  Account ID: #{customer?.id}
                </p>
              </div>

              {/* Delivery Recipient Card */}
              <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-4 space-y-1.5 text-xs">
                <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-400 border-b border-slate-800 pb-2">
                  <MapPin size={13} className="text-violet-400" />
                  <span>{partyLabels.shippingRecipientLabel}</span>
                </div>
                <p className="font-semibold text-slate-100 pt-1">
                  {partyLabels.shippingRecipientName}
                </p>
                {partyLabels.shippingRecipientPhone && (
                  <p className="text-slate-300 flex items-center gap-1.5">
                    <Phone size={11} className="text-slate-500" />
                    <span>{partyLabels.shippingRecipientPhone}</span>
                  </p>
                )}
                {partyLabels.shippingRecipientEmail && (
                  <p className="text-slate-400 break-all text-[11px]">
                    Delivery Email: {partyLabels.shippingRecipientEmail}
                  </p>
                )}
                <div className="pt-1 text-slate-300 leading-relaxed">
                  <p>{order.shippingRecipient.address}</p>
                  {order.shippingRecipient.apartment && (
                    <p>{order.shippingRecipient.apartment}</p>
                  )}
                  <p>
                    {order.shippingRecipient.city},{" "}
                    {order.shippingRecipient.state} -{" "}
                    {order.shippingRecipient.postalCode}
                  </p>
                  <p className="text-slate-500 text-[11px]">
                    {order.shippingRecipient.country}
                  </p>
                </div>
              </div>

              {/* Payment, Cancellation & Inventory Status Card */}
              <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-4 space-y-2 text-xs">
                <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-400 border-b border-slate-800 pb-2">
                  <CreditCard size={13} className="text-violet-400" />
                  <span>Billing & Fulfillment Status</span>
                </div>
                <div className="flex justify-between pt-1">
                  <span className="text-slate-400">Subtotal:</span>
                  <span className="text-slate-200">{formatINR(order.subtotal)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Delivery Fee:</span>
                  <span className="text-slate-200">
                    {order.deliveryFee > 0
                      ? formatINR(order.deliveryFee)
                      : "Free"}
                  </span>
                </div>
                <div className="flex justify-between font-bold text-white border-t border-slate-800 pt-1.5">
                  <span>Grand Total:</span>
                  <span className="text-violet-400">{formatINR(order.total)}</span>
                </div>

                {order.status === "CANCELLED" && (
                  <div className="mt-2 rounded-lg border border-red-500/30 bg-red-500/10 p-2.5 text-[11px] text-red-200 space-y-1">
                    <p className="font-semibold text-red-100">
                      Cancelled Order Details
                    </p>
                    <p>
                      <span className="text-red-300">Reason:</span>{" "}
                      {order.cancellationReason ||
                        "No cancellation reason recorded."}
                    </p>
                    <p>
                      <span className="text-red-300">Cancelled At:</span>{" "}
                      {order.cancelledAt
                        ? formatDate(order.cancelledAt, true)
                        : "Not recorded"}
                    </p>
                    <p>
                      <span className="text-red-300">Inventory:</span>{" "}
                      {order.isStockRestored
                        ? "Stock Restored"
                        : "Not Restored"}
                    </p>
                  </div>
                )}
              </div>
            </div>

            {/* Ordered Items Table */}
            <div className="rounded-xl border border-slate-800 bg-slate-900/70 overflow-hidden">
              <div className="border-b border-slate-800 px-4 py-2.5 flex items-center justify-between text-xs font-semibold text-slate-300">
                <span>Ordered Products (Historical Prices)</span>
                <span className="text-[11px] text-slate-500">
                  {order.items.length} line{" "}
                  {order.items.length === 1 ? "item" : "items"}
                </span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-800 text-[11px] uppercase tracking-wider text-slate-400">
                      <th className="py-2.5 px-4">Product</th>
                      <th className="py-2.5 px-4">Historical Price</th>
                      <th className="py-2.5 px-4">Qty</th>
                      <th className="py-2.5 px-4 text-right">Line Subtotal</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/60">
                    {order.items.map((item) => (
                      <tr key={item.id} className="hover:bg-slate-800/20">
                        <td className="py-3 px-4">
                          <div className="flex items-center gap-3">
                            <div className="relative h-10 w-10 shrink-0 overflow-hidden rounded-lg border border-slate-800 bg-slate-950">
                              {item.thumbnail && !failedImages[item.id] ? (
                                <Image
                                  src={item.thumbnail}
                                  alt={item.productName}
                                  fill
                                  sizes="40px"
                                  className="object-cover"
                                  onError={() =>
                                    setFailedImages((prev) => ({
                                      ...prev,
                                      [item.id]: true,
                                    }))
                                  }
                                />
                              ) : (
                                <div className="flex h-full w-full items-center justify-center text-slate-600">
                                  <Package size={15} />
                                </div>
                              )}
                            </div>
                            <div>
                              <p className="font-semibold text-slate-200">
                                {item.productName}
                              </p>
                              <span className="text-[11px] text-slate-500">
                                Product ID: #{item.productId}
                              </span>
                            </div>
                          </div>
                        </td>
                        <td className="py-3 px-4 text-slate-300 whitespace-nowrap">
                          {formatINR(item.price)}
                        </td>
                        <td className="py-3 px-4 font-semibold text-slate-200 whitespace-nowrap">
                          × {item.quantity}
                        </td>
                        <td className="py-3 px-4 text-right font-semibold text-slate-100 whitespace-nowrap">
                          {formatINR(item.price * item.quantity)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Order Lifecycle History (Real records only, never fabricated) */}
            <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-4 space-y-3">
              <div className="flex items-center justify-between border-b border-slate-800 pb-2">
                <div className="flex items-center gap-1.5 text-xs font-bold text-slate-200">
                  <History size={14} className="text-violet-400" />
                  <span>Order Lifecycle History</span>
                </div>
                <span className="text-[11px] text-slate-500">
                  {order.statusHistory.length}{" "}
                  {order.statusHistory.length === 1 ? "entry" : "entries"}
                </span>
              </div>

              {order.statusHistory.length === 0 ? (
                <p className="text-xs text-slate-500 italic">
                  No lifecycle transition audit entries are recorded for this
                  order.
                </p>
              ) : (
                <div className="space-y-3">
                  {order.statusHistory.map((entry) => (
                    <div
                      key={entry.id}
                      className="rounded-lg border border-slate-800 bg-slate-950/60 p-3 text-xs space-y-1"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className={`rounded px-2 py-0.5 text-[10px] font-semibold border ${getOrderStatusBadge(
                              entry.previousStatus
                            )}`}
                          >
                            {entry.previousStatus}
                          </span>
                          <span className="text-slate-500">→</span>
                          <span
                            className={`rounded px-2 py-0.5 text-[10px] font-bold border ${getOrderStatusBadge(
                              entry.newStatus
                            )}`}
                          >
                            {entry.newStatus}
                          </span>
                          {entry.actor && (
                            <span className="text-[11px] text-slate-400">
                              by{" "}
                              <strong className="text-slate-200">
                                {entry.actor.name}
                              </strong>{" "}
                              ({entry.actor.email})
                            </span>
                          )}
                        </div>
                        <span className="text-[11px] text-slate-500">
                          {formatDate(entry.changedAt, true)}
                        </span>
                      </div>
                      {entry.reason && (
                        <p className="text-[11px] text-slate-300">
                          Reason: {entry.reason}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-6xl">
      {/* Top Navigation */}
      <div className="flex items-center justify-between">
        <Link
          href="/admin/customers"
          className="inline-flex items-center gap-2 text-xs font-semibold text-slate-400 hover:text-white transition"
        >
          <ArrowLeft size={14} />
          <span>Back to Customers</span>
        </Link>

        {customer && (
          <button
            type="button"
            onClick={fetchCustomer}
            disabled={isLoading}
            className="flex items-center gap-1.5 rounded-lg border border-slate-800 bg-slate-900/80 px-3 py-1.5 text-xs font-medium text-slate-300 hover:bg-slate-800 hover:text-white transition disabled:opacity-50"
          >
            <RotateCw
              size={12}
              className={isLoading ? "animate-spin text-violet-400" : ""}
            />
            <span>Refresh</span>
          </button>
        )}
      </div>

      {/* Loading Skeleton */}
      {isLoading && (
        <div className="space-y-6">
          <div className="h-28 animate-pulse rounded-2xl bg-slate-900/80 border border-slate-800" />
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="h-28 animate-pulse rounded-2xl bg-slate-900/80 border border-slate-800" />
            <div className="h-28 animate-pulse rounded-2xl bg-slate-900/80 border border-slate-800" />
            <div className="h-28 animate-pulse rounded-2xl bg-slate-900/80 border border-slate-800" />
          </div>
          <div className="h-64 animate-pulse rounded-2xl bg-slate-900/80 border border-slate-800" />
        </div>
      )}

      {/* Not Found / Error State */}
      {!isLoading && pageError && (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-red-500/20 bg-red-500/5 p-12 text-center">
          <AlertCircle size={36} className="text-red-400" />
          <h2 className="mt-4 text-base font-bold text-slate-100">
            {errorStatus === 404
              ? "Customer Not Found"
              : "Unable to Load Customer Details"}
          </h2>
          <p className="mt-2 text-xs text-slate-400 max-w-md">{pageError}</p>
          <div className="mt-6 flex items-center gap-3">
            {errorStatus !== 404 && (
              <button
                type="button"
                onClick={fetchCustomer}
                className="rounded-xl border border-slate-700 bg-slate-800 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-700 transition"
              >
                Retry
              </button>
            )}
            <Link
              href="/admin/customers"
              className="rounded-xl bg-violet-600 px-4 py-2 text-xs font-semibold text-white hover:bg-violet-500 transition"
            >
              Back to Customers
            </Link>
          </div>
        </div>
      )}

      {/* Live Customer Details View */}
      {!isLoading && !pageError && customer && (
        <>
          {/* Header Card */}
          <div className="rounded-2xl border border-slate-800 bg-slate-900/90 p-6 shadow-sm">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-4">
                <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-violet-600/20 border border-violet-500/30 text-xl font-black text-violet-300">
                  {customer.name ? customer.name.charAt(0).toUpperCase() : "C"}
                </div>
                <div>
                  <div className="flex flex-wrap items-center gap-2.5">
                    <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-white">
                      {customer.name}
                    </h1>
                    <span className="font-mono rounded-full bg-violet-500/10 px-2.5 py-0.5 text-xs font-semibold text-violet-400 border border-violet-500/20">
                      Customer #{customer.id}
                    </span>
                  </div>
                  <div className="mt-1.5 flex flex-wrap items-center gap-4 text-xs text-slate-400">
                    <span className="flex items-center gap-1.5">
                      <Calendar size={13} className="text-slate-500" />
                      Registered on {formatDate(customer.createdAt)}
                    </span>
                  </div>
                </div>
              </div>

              <span className="inline-flex items-center gap-1.5 self-start sm:self-center rounded-full bg-slate-800 px-3 py-1 text-xs font-semibold text-slate-300 border border-slate-700">
                <Shield size={12} className="text-violet-400" />
                <span>Read-Only Inspection</span>
              </span>
            </div>
          </div>

          {/* Profile & Statistics Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
            {/* Customer Profile Card */}
            <div className="lg:col-span-1 rounded-2xl border border-slate-800 bg-slate-900/90 p-5 shadow-sm space-y-3">
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-400 border-b border-slate-800 pb-2">
                <User size={14} className="text-violet-400" />
                <span>Account Profile</span>
              </div>
              <div className="space-y-2.5 text-xs">
                <div>
                  <span className="text-[11px] text-slate-500 block">Name</span>
                  <span className="font-semibold text-slate-100">
                    {customer.name}
                  </span>
                </div>
                <div>
                  <span className="text-[11px] text-slate-500 block">
                    Email
                  </span>
                  <span className="text-slate-200 flex items-center gap-1.5 break-all">
                    <Mail size={12} className="text-slate-500 shrink-0" />
                    <span>{customer.email}</span>
                  </span>
                </div>
                <div>
                  <span className="text-[11px] text-slate-500 block">
                    Account Role
                  </span>
                  <span className="inline-flex items-center rounded-md bg-slate-800 px-2 py-0.5 text-[11px] font-semibold text-slate-200 border border-slate-700">
                    {customer.role}
                  </span>
                </div>
                <div>
                  <span className="text-[11px] text-slate-500 block">
                    Registration Date
                  </span>
                  <span className="text-slate-300">
                    {formatDate(customer.createdAt)}
                  </span>
                </div>
              </div>
            </div>

            {/* Statistics Cards */}
            <div className="lg:col-span-3 grid grid-cols-1 sm:grid-cols-3 gap-6">
              {/* Total Orders */}
              <div className="rounded-2xl border border-slate-800 bg-slate-900/90 p-5 shadow-sm flex flex-col justify-between">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-400">
                    Total Orders
                  </span>
                  <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-violet-500/10 text-violet-400 border border-violet-500/20">
                    <ShoppingBag size={18} />
                  </div>
                </div>
                <div className="mt-4">
                  <p className="text-3xl font-black text-white">
                    {customer.orderCount}
                  </p>
                  <p className="mt-1 text-[11px] text-slate-500">
                    All orders placed by this account
                  </p>
                </div>
              </div>

              {/* Cancelled Orders */}
              <div className="rounded-2xl border border-slate-800 bg-slate-900/90 p-5 shadow-sm flex flex-col justify-between">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-400">
                    Cancelled Orders
                  </span>
                  <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-red-500/10 text-red-400 border border-red-500/20">
                    <Ban size={18} />
                  </div>
                </div>
                <div className="mt-4">
                  <p className="text-3xl font-black text-white">
                    {customer.cancelledOrderCount}
                  </p>
                  <p className="mt-1 text-[11px] text-slate-500">
                    Excluded from active total spent
                  </p>
                </div>
              </div>

              {/* Total Spent */}
              <div className="rounded-2xl border border-slate-800 bg-slate-900/90 p-5 shadow-sm flex flex-col justify-between">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-400">
                    Total Spent
                  </span>
                  <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                    <IndianRupee size={18} />
                  </div>
                </div>
                <div className="mt-4">
                  <p className="text-3xl font-black text-white">
                    {formatINR(customer.totalSpent)}
                  </p>
                  <p className="mt-1 text-[11px] text-slate-500">
                    Non-cancelled order value
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Order History Section */}
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-lg font-bold text-white">Order History</h2>
                <p className="text-xs text-slate-400">
                  Orders owned by this customer account (sorted newest first).
                </p>
              </div>
              <span className="rounded-full bg-slate-800 px-3 py-1 text-xs font-semibold text-slate-300 border border-slate-700">
                {customer.orders.length}{" "}
                {customer.orders.length === 1 ? "order" : "orders"}
              </span>
            </div>

            {/* Empty Order History */}
            {customer.orders.length === 0 ? (
              <div className="flex min-h-[220px] flex-col items-center justify-center rounded-2xl border border-dashed border-slate-800 bg-slate-900/50 p-8 text-center">
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-800/80 text-slate-400">
                  <ShoppingBag size={24} />
                </div>
                <h3 className="mt-4 text-sm font-semibold text-slate-200">
                  No Order History
                </h3>
                <p className="mt-1 text-xs text-slate-400 max-w-sm">
                  This customer account has not placed any orders yet.
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                {customer.orders.map((order) =>
                  renderOrderCard(order, {
                    name: customer.name,
                    email: customer.email,
                  })
                )}
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
