"use client";

import { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import { useAuth } from "@/context/AuthContext";
import {
  ShoppingBag,
  Search,
  RotateCw,
  AlertCircle,
  Eye,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import {
  getAdminOrders,
  ADMIN_PAYMENT_METHOD_OPTIONS,
  AdminOrderListItem,
  AdminOrderStatus,
  AdminPaymentMethod,
  AdminPaymentStatus,
  AdminOrderQueryParams,
} from "@/services/adminService";

export default function AdminOrdersPage() {
  const { token } = useAuth();

  // Orders State
  const [orders, setOrders] = useState<AdminOrderListItem[]>([]);
  const [totalOrders, setTotalOrders] = useState<number>(0);
  const [totalPages, setTotalPages] = useState<number>(1);
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [tableError, setTableError] = useState<string | null>(null);

  // Filters State
  const [searchInput, setSearchInput] = useState<string>("");
  const [appliedSearch, setAppliedSearch] = useState<string>("");
  const [statusFilter, setStatusFilter] = useState<string>("ALL");
  const [paymentStatusFilter, setPaymentStatusFilter] = useState<string>("ALL");
  const [paymentMethodFilter, setPaymentMethodFilter] = useState<string>("ALL");
  const [sortBy, setSortBy] = useState<"createdAt" | "total">("createdAt");
  const [sortOrder, setSortOrder] = useState<"asc" | "desc">("desc");

  // Fetch orders
  const fetchOrders = useCallback(async () => {
    setIsLoading(true);
    setTableError(null);
    try {
      const params: AdminOrderQueryParams = {
        page: currentPage,
        limit: 10,
        sortBy,
        sortOrder,
      };

      if (appliedSearch.trim()) params.search = appliedSearch.trim();
      if (statusFilter !== "ALL") params.status = statusFilter as AdminOrderStatus;
      if (paymentStatusFilter !== "ALL")
        params.paymentStatus = paymentStatusFilter as AdminPaymentStatus;
      if (paymentMethodFilter !== "ALL")
        params.paymentMethod = paymentMethodFilter as AdminPaymentMethod;

      const data = await getAdminOrders(params, token || undefined);
      setOrders(data.orders);
      setTotalOrders(data.total);
      setTotalPages(data.totalPages);
    } catch (err: unknown) {
      setTableError(
        err instanceof Error ? err.message : "Failed to load orders"
      );
    } finally {
      setIsLoading(false);
    }
  }, [
    currentPage,
    appliedSearch,
    statusFilter,
    paymentStatusFilter,
    paymentMethodFilter,
    sortBy,
    sortOrder,
    token,
  ]);

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (active) {
        void fetchOrders();
      }
    });
    return () => {
      active = false;
    };
  }, [fetchOrders]);

  function handleSearchSubmit(e: React.FormEvent) {
    e.preventDefault();
    setCurrentPage(1);
    setAppliedSearch(searchInput);
  }

  function handleClearSearch() {
    setSearchInput("");
    setAppliedSearch("");
    setCurrentPage(1);
  }

  function handleResetFilters() {
    setSearchInput("");
    setAppliedSearch("");
    setStatusFilter("ALL");
    setPaymentStatusFilter("ALL");
    setPaymentMethodFilter("ALL");
    setSortBy("createdAt");
    setSortOrder("desc");
    setCurrentPage(1);
  }

  // Currency Formatter
  function formatINR(amount: number): string {
    return new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: "INR",
      maximumFractionDigits: 0,
    }).format(amount);
  }

  // Date Formatter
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

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-bold tracking-tight text-white">
              Customer Orders
            </h1>
            <span className="inline-flex items-center rounded-full bg-violet-500/10 px-2.5 py-0.5 text-xs font-semibold text-violet-400 border border-violet-500/20">
              {totalOrders} {totalOrders === 1 ? "order" : "orders"}
            </span>
          </div>
          <p className="mt-1 text-sm text-slate-400">
            Monitor, inspect, and update customer order fulfillment statuses in PostgreSQL.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={fetchOrders}
            disabled={isLoading}
            className="flex items-center gap-2 rounded-xl border border-slate-800 bg-slate-900/80 px-3.5 py-2 text-xs font-semibold text-slate-300 hover:bg-slate-800 hover:text-white transition disabled:opacity-50"
            title="Refresh Orders"
          >
            <RotateCw size={14} className={isLoading ? "animate-spin text-violet-400" : ""} />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="rounded-2xl border border-slate-800 bg-slate-900/90 p-4 shadow-sm">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          {/* Search Box */}
          <form onSubmit={handleSearchSubmit} className="relative flex-1 max-w-md">
            <Search
              size={16}
              className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500"
            />
            <input
              type="text"
              placeholder="Search by order #, customer, email..."
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              className="w-full rounded-xl border border-slate-800 bg-slate-950/70 py-2 pl-10 pr-20 text-xs text-slate-200 placeholder-slate-500 focus:border-violet-500 focus:outline-none focus:ring-1 focus:ring-violet-500"
            />
            {searchInput && (
              <button
                type="button"
                onClick={handleClearSearch}
                className="absolute right-12 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-300 text-xs"
              >
                Clear
              </button>
            )}
            <button
              type="submit"
              className="absolute right-1.5 top-1/2 -translate-y-1/2 rounded-lg bg-violet-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-violet-500 transition"
            >
              Go
            </button>
          </form>

          {/* Filter Dropdowns */}
          <div className="flex flex-wrap items-center gap-3">
            {/* Status Filter */}
            <div className="flex items-center gap-1.5 text-xs">
              <span className="text-slate-500 font-medium hidden sm:inline">Status:</span>
              <select
                value={statusFilter}
                onChange={(e) => {
                  setStatusFilter(e.target.value);
                  setCurrentPage(1);
                }}
                className="rounded-xl border border-slate-800 bg-slate-950/70 px-2.5 py-1.5 text-xs text-slate-200 focus:border-violet-500 focus:outline-none"
              >
                <option value="ALL">All Statuses</option>
                <option value="PENDING">Pending</option>
                <option value="CONFIRMED">Confirmed</option>
                <option value="PROCESSING">Processing</option>
                <option value="SHIPPED">Shipped</option>
                <option value="DELIVERED">Delivered</option>
                <option value="CANCELLED">Cancelled</option>
              </select>
            </div>

            {/* Payment Status Filter */}
            <div className="flex items-center gap-1.5 text-xs">
              <span className="text-slate-500 font-medium hidden sm:inline">Payment:</span>
              <select
                value={paymentStatusFilter}
                onChange={(e) => {
                  setPaymentStatusFilter(e.target.value);
                  setCurrentPage(1);
                }}
                className="rounded-xl border border-slate-800 bg-slate-950/70 px-2.5 py-1.5 text-xs text-slate-200 focus:border-violet-500 focus:outline-none"
              >
                <option value="ALL">All Payment</option>
                <option value="PENDING">Pending</option>
                <option value="PAID">Paid</option>
                <option value="FAILED">Failed</option>
                <option value="REFUNDED">Refunded</option>
              </select>
            </div>

            {/* Payment Method Filter */}
            <div className="flex items-center gap-1.5 text-xs">
              <span className="text-slate-500 font-medium hidden sm:inline">Method:</span>
              <select
                value={paymentMethodFilter}
                onChange={(e) => {
                  setPaymentMethodFilter(e.target.value);
                  setCurrentPage(1);
                }}
                className="rounded-xl border border-slate-800 bg-slate-950/70 px-2.5 py-1.5 text-xs text-slate-200 focus:border-violet-500 focus:outline-none"
              >
                <option value="ALL">All Methods</option>
                {ADMIN_PAYMENT_METHOD_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </div>

            {/* Sorting */}
            <div className="flex items-center gap-1.5 text-xs">
              <span className="text-slate-500 font-medium hidden sm:inline">Sort:</span>
              <select
                value={`${sortBy}-${sortOrder}`}
                onChange={(e) => {
                  const [sb, so] = e.target.value.split("-") as [
                    "createdAt" | "total",
                    "asc" | "desc"
                  ];
                  setSortBy(sb);
                  setSortOrder(so);
                  setCurrentPage(1);
                }}
                className="rounded-xl border border-slate-800 bg-slate-950/70 px-2.5 py-1.5 text-xs text-slate-200 focus:border-violet-500 focus:outline-none"
              >
                <option value="createdAt-desc">Newest First</option>
                <option value="createdAt-asc">Oldest First</option>
                <option value="total-desc">Highest Total</option>
                <option value="total-asc">Lowest Total</option>
              </select>
            </div>

            {(appliedSearch ||
              statusFilter !== "ALL" ||
              paymentStatusFilter !== "ALL" ||
              paymentMethodFilter !== "ALL") && (
              <button
                onClick={handleResetFilters}
                className="rounded-xl border border-slate-800 bg-slate-800/50 px-2.5 py-1.5 text-xs text-slate-400 hover:text-white transition"
              >
                Reset
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Error State */}
      {tableError && (
        <div className="flex items-center justify-between rounded-xl border border-red-500/20 bg-red-500/10 p-4 text-xs text-red-300">
          <div className="flex items-center gap-2">
            <AlertCircle size={16} className="text-red-400" />
            <span>{tableError}</span>
          </div>
          <button
            onClick={fetchOrders}
            className="rounded-lg bg-red-500/20 px-3 py-1 font-semibold text-red-200 hover:bg-red-500/30 transition"
          >
            Retry
          </button>
        </div>
      )}

      {/* Orders Table Container */}
      <div className="overflow-hidden rounded-2xl border border-slate-800 bg-slate-900/90 shadow-sm">
        {/* Loading State */}
        {isLoading && (
          <div className="p-6 space-y-4">
            {[1, 2, 3, 4, 5].map((i) => (
              <div
                key={i}
                className="h-16 animate-pulse rounded-xl bg-slate-950/60 border border-slate-800/60"
              />
            ))}
          </div>
        )}

        {/* Empty State */}
        {!isLoading && !tableError && orders.length === 0 && (
          <div className="flex min-h-[320px] flex-col items-center justify-center p-8 text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-800/80 text-slate-400">
              <ShoppingBag size={24} />
            </div>
            <h3 className="mt-4 text-sm font-semibold text-slate-200">
              No Orders Found
            </h3>
            <p className="mt-1 text-xs text-slate-400 max-w-sm">
              {appliedSearch ||
              statusFilter !== "ALL" ||
              paymentStatusFilter !== "ALL" ||
              paymentMethodFilter !== "ALL"
                ? "No customer orders matched your applied filter criteria. Try resetting your search."
                : "No customer orders exist in the database yet. When customers complete checkout, their orders will appear here."}
            </p>
            {(appliedSearch ||
              statusFilter !== "ALL" ||
              paymentStatusFilter !== "ALL" ||
              paymentMethodFilter !== "ALL") && (
              <button
                onClick={handleResetFilters}
                className="mt-4 rounded-xl bg-violet-600 px-4 py-2 text-xs font-semibold text-white hover:bg-violet-500 transition"
              >
                Clear All Filters
              </button>
            )}
          </div>
        )}

        {/* Live Orders Table */}
        {!isLoading && !tableError && orders.length > 0 && (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-800 bg-slate-950/40 text-slate-400 text-[11px] font-semibold uppercase tracking-wider">
                  <th className="py-3.5 px-4">Order Number</th>
                  <th className="py-3.5 px-4">Customer</th>
                  <th className="py-3.5 px-4">Date</th>
                  <th className="py-3.5 px-4">Items</th>
                  <th className="py-3.5 px-4">Total</th>
                  <th className="py-3.5 px-4">Payment</th>
                  <th className="py-3.5 px-4">Fulfillment</th>
                  <th className="py-3.5 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60">
                {orders.map((order) => (
                  <tr
                    key={order.id}
                    className="transition hover:bg-slate-800/30 group"
                  >
                    {/* Order Number */}
                    <td className="py-3.5 px-4 font-mono font-semibold text-violet-400">
                      <Link
                        href={`/admin/orders/${order.id}`}
                        className="hover:underline flex items-center gap-1.5"
                      >
                        {order.orderNumber}
                      </Link>
                    </td>

                    {/* Customer */}
                    <td className="py-3.5 px-4">
                      <p className="font-semibold text-slate-200">
                        {order.customerName}
                      </p>
                      <p className="text-[11px] text-slate-400 truncate max-w-[180px]">
                        {order.customerEmail}
                      </p>
                    </td>

                    {/* Date */}
                    <td className="py-3.5 px-4 text-slate-400 whitespace-nowrap">
                      {formatDate(order.createdAt)}
                    </td>

                    {/* Items Count */}
                    <td className="py-3.5 px-4 text-slate-300 whitespace-nowrap">
                      <span className="font-medium text-slate-200">
                        {order.totalItems}
                      </span>{" "}
                      <span className="text-slate-500 text-[11px]">
                        ({order.uniqueItemCount} unique)
                      </span>
                    </td>

                    {/* Total Amount */}
                    <td className="py-3.5 px-4 font-semibold text-slate-100 whitespace-nowrap">
                      {formatINR(order.total)}
                    </td>

                    {/* Payment Info */}
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <div className="flex flex-col gap-1 items-start">
                        <span className="text-[11px] font-medium text-slate-400">
                          {order.paymentMethod}
                        </span>
                        <span
                          className={`inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-semibold border ${getPaymentStatusBadge(
                            order.paymentStatus
                          )}`}
                        >
                          {order.paymentStatus}
                        </span>
                      </div>
                    </td>

                    {/* Fulfillment Status */}
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <span
                        className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-semibold border ${getOrderStatusBadge(
                          order.status
                        )}`}
                      >
                        {order.status}
                      </span>
                    </td>

                    {/* Actions */}
                    <td className="py-3.5 px-4 text-right whitespace-nowrap">
                      <Link
                        href={`/admin/orders/${order.id}`}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-800 bg-slate-800/60 px-3 py-1.5 text-xs font-semibold text-slate-200 hover:border-violet-500/50 hover:bg-violet-600 hover:text-white transition"
                      >
                        <Eye size={13} />
                        <span>View</span>
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination Bar */}
        {!isLoading && totalPages > 1 && (
          <div className="flex items-center justify-between border-t border-slate-800 px-4 py-3 sm:px-6">
            <div className="text-xs text-slate-400">
              Showing page <span className="font-semibold text-slate-200">{currentPage}</span> of{" "}
              <span className="font-semibold text-slate-200">{totalPages}</span> (
              {totalOrders} total orders)
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                disabled={currentPage === 1}
                className="flex items-center gap-1 rounded-xl border border-slate-800 bg-slate-950 px-3 py-1.5 text-xs font-semibold text-slate-300 hover:bg-slate-800 disabled:opacity-40 disabled:cursor-not-allowed transition"
              >
                <ChevronLeft size={14} />
                <span>Prev</span>
              </button>
              <button
                onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                disabled={currentPage === totalPages}
                className="flex items-center gap-1 rounded-xl border border-slate-800 bg-slate-950 px-3 py-1.5 text-xs font-semibold text-slate-300 hover:bg-slate-800 disabled:opacity-40 disabled:cursor-not-allowed transition"
              >
                <span>Next</span>
                <ChevronRight size={14} />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
