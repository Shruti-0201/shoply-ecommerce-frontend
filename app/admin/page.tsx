"use client";

import { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import { useAuth } from "@/context/AuthContext";
import ProductImage from "@/components/ProductImage";
import {
  Package,
  ShoppingBag,
  Users,
  DollarSign,
  TrendingUp,
  CheckCircle2,
  AlertCircle,
  Sparkles,
  RotateCw,
  ExternalLink,
} from "lucide-react";
import {
  getDashboardSummary,
  getRecentOrders,
  getTopProducts,
  DashboardSummary,
  RecentOrder,
  TopProduct,
} from "@/services/adminService";

export default function AdminDashboardPage() {
  const { user, token } = useAuth();

  // Summary State
  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [isSummaryLoading, setIsSummaryLoading] = useState<boolean>(true);
  const [summaryError, setSummaryError] = useState<string | null>(null);

  // Recent Orders State
  const [recentOrders, setRecentOrders] = useState<RecentOrder[] | null>(null);
  const [isOrdersLoading, setIsOrdersLoading] = useState<boolean>(true);
  const [ordersError, setOrdersError] = useState<string | null>(null);

  // Top Products State
  const [topProducts, setTopProducts] = useState<TopProduct[] | null>(null);
  const [isTopProductsLoading, setIsTopProductsLoading] = useState<boolean>(true);
  const [topProductsError, setTopProductsError] = useState<string | null>(null);

  // 1. Fetch Dashboard Summary
  const fetchSummary = useCallback(async () => {
    setIsSummaryLoading(true);
    setSummaryError(null);
    try {
      const data = await getDashboardSummary(token || undefined);
      setSummary(data);
    } catch (err: unknown) {
      setSummaryError(
        err instanceof Error ? err.message : "Failed to load dashboard metrics"
      );
    } finally {
      setIsSummaryLoading(false);
    }
  }, [token]);

  // 2. Fetch Recent Orders
  const fetchOrders = useCallback(async () => {
    setIsOrdersLoading(true);
    setOrdersError(null);
    try {
      const data = await getRecentOrders(token || undefined);
      setRecentOrders(data);
    } catch (err: unknown) {
      setOrdersError(
        err instanceof Error ? err.message : "Failed to load recent orders"
      );
    } finally {
      setIsOrdersLoading(false);
    }
  }, [token]);

  // 3. Fetch Top Products
  const fetchProducts = useCallback(async () => {
    setIsTopProductsLoading(true);
    setTopProductsError(null);
    try {
      const data = await getTopProducts(token || undefined);
      setTopProducts(data);
    } catch (err: unknown) {
      setTopProductsError(
        err instanceof Error ? err.message : "Failed to load top products"
      );
    } finally {
      setIsTopProductsLoading(false);
    }
  }, [token]);

  // Initial load on mount or when token changes
  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (active) {
        void fetchSummary();
        void fetchOrders();
        void fetchProducts();
      }
    });
    return () => {
      active = false;
    };
  }, [fetchSummary, fetchOrders, fetchProducts]);

  // Format currency in Indian Rupees (INR)
  function formatINR(amount: number | null | undefined): string {
    const val = typeof amount === "number" ? amount : 0;
    return new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: "INR",
      maximumFractionDigits: 0,
    }).format(val);
  }

  // Format Indian date
  function formatDate(dateString: string): string {
    try {
      const d = new Date(dateString);
      return d.toLocaleDateString("en-IN", {
        day: "numeric",
        month: "short",
        year: "numeric",
      });
    } catch {
      return dateString;
    }
  }

  // Order status badge styling
  function getOrderStatusBadge(status: string) {
    switch (status?.toUpperCase()) {
      case "DELIVERED":
      case "CONFIRMED":
        return "bg-emerald-500/10 text-emerald-400 border-emerald-500/20";
      case "SHIPPED":
      case "PROCESSING":
        return "bg-blue-500/10 text-blue-400 border-blue-500/20";
      case "CANCELLED":
        return "bg-red-500/10 text-red-400 border-red-500/20";
      case "PENDING":
      default:
        return "bg-amber-500/10 text-amber-400 border-amber-500/20";
    }
  }

  // Payment status badge styling
  function getPaymentStatusBadge(status: string) {
    switch (status?.toUpperCase()) {
      case "PAID":
        return "bg-emerald-500/10 text-emerald-400 border-emerald-500/20";
      case "FAILED":
        return "bg-red-500/10 text-red-400 border-red-500/20";
      case "REFUNDED":
        return "bg-purple-500/10 text-purple-400 border-purple-500/20";
      case "PENDING":
      default:
        return "bg-amber-500/10 text-amber-400 border-amber-500/20";
    }
  }

  // Metric card definitions
  const statCards = [
    {
      title: "Total Products",
      value: isSummaryLoading
        ? null
        : (summary?.totalProducts ?? 0).toLocaleString("en-IN"),
      description: "Active catalog items & inventory count",
      icon: Package,
      accent: "text-blue-400 bg-blue-500/10 border-blue-500/20",
    },
    {
      title: "Total Orders",
      value: isSummaryLoading
        ? null
        : (summary?.totalOrders ?? 0).toLocaleString("en-IN"),
      description: "Database customer order lifecycle",
      icon: ShoppingBag,
      accent: "text-amber-400 bg-amber-500/10 border-amber-500/20",
    },
    {
      title: "Total Customers",
      value: isSummaryLoading
        ? null
        : (summary?.totalCustomers ?? 0).toLocaleString("en-IN"),
      description: "Registered accounts in PostgreSQL",
      icon: Users,
      accent: "text-violet-400 bg-violet-500/10 border-violet-500/20",
    },
    {
      title: "Total Revenue",
      value: isSummaryLoading ? null : formatINR(summary?.totalRevenue ?? 0),
      description: "Cumulative confirmed paid earnings",
      icon: DollarSign,
      accent: "text-emerald-400 bg-emerald-500/10 border-emerald-500/20",
    },
  ];

  return (
    <div className="space-y-8">
      {/* Welcome Banner */}
      <div className="relative overflow-hidden rounded-2xl border border-slate-800 bg-gradient-to-r from-slate-900 via-slate-900 to-violet-950/40 p-6 sm:p-8">
        <div className="relative z-10 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-violet-500/20 border border-violet-500/40 px-3 py-1 text-xs font-semibold text-violet-300">
                <Sparkles size={13} />
                <span>Shoply Admin v1.0 • Stage 7.5B</span>
              </span>
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/20 border border-emerald-500/40 px-2.5 py-1 text-xs font-semibold text-emerald-300">
                <CheckCircle2 size={13} />
                <span>RBAC Live</span>
              </span>
            </div>

            <h1 className="mt-3 text-2xl font-black tracking-tight text-white sm:text-3xl">
              Welcome back, {user?.name || "Administrator"}
            </h1>
            <p className="mt-1 text-sm text-slate-400 max-w-2xl">
              System access confirmed. You are signed in with verified{" "}
              <span className="font-semibold text-violet-400">ADMIN</span> permissions.
              Dashboard analytics are connected live to PostgreSQL through secure NestJS APIs.
            </p>
          </div>

          <div className="flex shrink-0 items-center gap-2 rounded-xl bg-slate-950/80 border border-slate-800 p-3 text-xs">
            <div className="flex flex-col">
              <span className="text-[10px] uppercase font-bold text-slate-500">
                Security Session
              </span>
              <span className="font-semibold text-slate-200">
                ID: {user?.id} • {user?.email}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Overview Metric Cards Section */}
      <section>
        <div className="flex items-center justify-between mb-4">
          <div>
            <h2 className="text-base font-bold text-white tracking-tight">
              Store Metrics & Analytics
            </h2>
            <p className="text-xs text-slate-400">
              Real-time aggregated statistics from PostgreSQL database
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={fetchSummary}
              disabled={isSummaryLoading}
              title="Refresh store metrics"
              className="flex items-center gap-1 text-xs text-slate-400 hover:text-white transition p-1.5 rounded-lg hover:bg-slate-800 disabled:opacity-50"
            >
              <RotateCw size={14} className={isSummaryLoading ? "animate-spin text-violet-400" : ""} />
              <span className="hidden sm:inline">Refresh</span>
            </button>
            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 px-2 py-0.5 rounded-full">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
              Live Database
            </span>
          </div>
        </div>

        {/* Error Banner for Summary */}
        {summaryError && (
          <div className="mb-4 flex items-center justify-between rounded-xl border border-red-500/30 bg-red-500/10 p-4 text-xs text-red-300">
            <div className="flex items-center gap-2">
              <AlertCircle size={16} className="text-red-400 shrink-0" />
              <span>{summaryError}</span>
            </div>
            <button
              onClick={fetchSummary}
              className="rounded-lg bg-red-500/20 px-3 py-1 text-xs font-semibold text-red-200 hover:bg-red-500/30 transition"
            >
              Retry
            </button>
          </div>
        )}

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {statCards.map((card) => {
            const Icon = card.icon;
            return (
              <div
                key={card.title}
                className="rounded-2xl border border-slate-800 bg-slate-900/90 p-5 shadow-sm transition hover:border-slate-700"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                    {card.title}
                  </span>
                  <div
                    className={`flex h-9 w-9 items-center justify-center rounded-xl border ${card.accent}`}
                  >
                    <Icon size={18} />
                  </div>
                </div>

                <div className="mt-4 flex items-baseline gap-2">
                  {isSummaryLoading ? (
                    <div className="h-9 w-24 animate-pulse rounded-lg bg-slate-800" />
                  ) : summaryError ? (
                    <span className="text-xl font-bold text-red-400">Error</span>
                  ) : (
                    <span className="text-3xl font-black text-slate-100 tracking-tight">
                      {card.value}
                    </span>
                  )}
                </div>

                <div className="mt-3 flex items-center justify-between border-t border-slate-800/80 pt-3 text-[11px]">
                  <span className="text-slate-500">{card.description}</span>
                  <span className="rounded bg-slate-800 px-1.5 py-0.5 font-medium text-slate-400 text-[10px]">
                    {isSummaryLoading ? "Loading..." : "Verified"}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Lower Dashboard Sections */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Recent Orders Section */}
        <section className="lg:col-span-2 rounded-2xl border border-slate-800 bg-slate-900/90 p-6 shadow-sm flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between border-b border-slate-800 pb-4">
              <div>
                <h2 className="text-sm font-bold text-white tracking-tight flex items-center gap-2">
                  <ShoppingBag size={16} className="text-violet-400" />
                  <span>Recent Customer Orders</span>
                </h2>
                <p className="mt-0.5 text-xs text-slate-400">
                  Latest customer orders placed through checkout
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={fetchOrders}
                  disabled={isOrdersLoading}
                  title="Reload orders"
                  className="text-xs text-slate-400 hover:text-white p-1 rounded hover:bg-slate-800 transition disabled:opacity-50"
                >
                  <RotateCw size={13} className={isOrdersLoading ? "animate-spin text-violet-400" : ""} />
                </button>
                <Link
                  href="/admin/orders"
                  className="rounded-full bg-slate-800 px-2.5 py-1 text-[11px] font-semibold text-slate-300 border border-slate-700 hover:border-violet-500/50 hover:text-white transition flex items-center gap-1"
                >
                  <span>View All</span>
                  <ExternalLink size={10} />
                </Link>
              </div>
            </div>

            {/* Loading State */}
            {isOrdersLoading && (
              <div className="mt-6 space-y-3">
                {[1, 2, 3].map((i) => (
                  <div
                    key={i}
                    className="h-16 animate-pulse rounded-xl bg-slate-950/60 border border-slate-800/60 p-4"
                  />
                ))}
              </div>
            )}

            {/* Error State */}
            {!isOrdersLoading && ordersError && (
              <div className="mt-6 flex flex-col items-center justify-center rounded-xl border border-red-500/20 bg-red-500/5 p-6 text-center">
                <AlertCircle size={24} className="text-red-400" />
                <p className="mt-2 text-xs text-red-300">{ordersError}</p>
                <button
                  onClick={fetchOrders}
                  className="mt-3 rounded-lg bg-red-500/20 px-3 py-1 text-xs font-semibold text-red-200 hover:bg-red-500/30 transition"
                >
                  Try Again
                </button>
              </div>
            )}

            {/* Empty State */}
            {!isOrdersLoading && !ordersError && (!recentOrders || recentOrders.length === 0) && (
              <div className="mt-6 flex min-h-[200px] flex-col items-center justify-center rounded-xl border border-dashed border-slate-800 bg-slate-950/40 p-8 text-center">
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-800/80 text-slate-400">
                  <ShoppingBag size={22} />
                </div>
                <p className="mt-3 text-sm font-semibold text-slate-200">
                  No Customer Orders Found
                </p>
                <p className="mt-1 text-xs text-slate-400 max-w-sm">
                  Orders placed by customers through the checkout will automatically appear here.
                </p>
              </div>
            )}

            {/* Live Data Table */}
            {!isOrdersLoading && !ordersError && recentOrders && recentOrders.length > 0 && (
              <div className="mt-4 overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-800 text-slate-400 text-[11px] font-semibold uppercase tracking-wider">
                      <th className="py-3 px-2">Order #</th>
                      <th className="py-3 px-2">Customer</th>
                      <th className="py-3 px-2">Date</th>
                      <th className="py-3 px-2">Total</th>
                      <th className="py-3 px-2">Payment</th>
                      <th className="py-3 px-2 text-right">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/60">
                    {recentOrders.map((order) => (
                      <tr
                        key={order.id}
                        className="transition hover:bg-slate-800/30"
                      >
                        <td className="py-3 px-2 font-mono font-semibold text-violet-400">
                          <Link
                            href={`/admin/orders/${order.id}`}
                            className="hover:underline flex items-center gap-1"
                          >
                            {order.orderNumber}
                          </Link>
                        </td>
                        <td className="py-3 px-2">
                          <p className="font-semibold text-slate-200">
                            {order.customerName}
                          </p>
                          <p className="text-[11px] text-slate-400 truncate max-w-[160px]">
                            {order.customerEmail}
                          </p>
                        </td>
                        <td className="py-3 px-2 text-slate-400 whitespace-nowrap">
                          {formatDate(order.createdAt)}
                        </td>
                        <td className="py-3 px-2 font-semibold text-slate-100 whitespace-nowrap">
                          {formatINR(order.total)}
                        </td>
                        <td className="py-3 px-2 whitespace-nowrap">
                          <span
                            className={`inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-semibold border ${getPaymentStatusBadge(
                              order.paymentStatus
                            )}`}
                          >
                            {order.paymentStatus}
                          </span>
                        </td>
                        <td className="py-3 px-2 text-right whitespace-nowrap">
                          <span
                            className={`inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-semibold border ${getOrderStatusBadge(
                              order.status
                            )}`}
                          >
                            {order.status}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          <div className="mt-4 pt-3 border-t border-slate-800/80 flex items-center justify-between text-[11px] text-slate-500">
            <span>Aggregated directly from PostgreSQL Order records</span>
            <Link
              href="/admin/orders"
              className="text-violet-400 hover:text-violet-300 font-semibold transition"
            >
              Manage All Orders →
            </Link>
          </div>
        </section>

        {/* Top Selling Products Section */}
        <section className="rounded-2xl border border-slate-800 bg-slate-900/90 p-6 shadow-sm flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between border-b border-slate-800 pb-4">
              <div>
                <h2 className="text-sm font-bold text-white tracking-tight flex items-center gap-2">
                  <TrendingUp size={16} className="text-emerald-400" />
                  <span>Top Products</span>
                </h2>
                <p className="mt-0.5 text-xs text-slate-400">
                  By units sold (excluding cancelled)
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={fetchProducts}
                  disabled={isTopProductsLoading}
                  title="Reload top products"
                  className="text-xs text-slate-400 hover:text-white p-1 rounded hover:bg-slate-800 transition disabled:opacity-50"
                >
                  <RotateCw size={13} className={isTopProductsLoading ? "animate-spin text-emerald-400" : ""} />
                </button>
                <span className="rounded-full bg-slate-800 px-2.5 py-1 text-[11px] font-semibold text-slate-300 border border-slate-700">
                  Top 5
                </span>
              </div>
            </div>

            {/* Loading State */}
            {isTopProductsLoading && (
              <div className="mt-6 space-y-3">
                {[1, 2, 3].map((i) => (
                  <div
                    key={i}
                    className="h-16 animate-pulse rounded-xl bg-slate-950/60 border border-slate-800/60 p-4"
                  />
                ))}
              </div>
            )}

            {/* Error State */}
            {!isTopProductsLoading && topProductsError && (
              <div className="mt-6 flex flex-col items-center justify-center rounded-xl border border-red-500/20 bg-red-500/5 p-6 text-center">
                <AlertCircle size={24} className="text-red-400" />
                <p className="mt-2 text-xs text-red-300">{topProductsError}</p>
                <button
                  onClick={fetchProducts}
                  className="mt-3 rounded-lg bg-red-500/20 px-3 py-1 text-xs font-semibold text-red-200 hover:bg-red-500/30 transition"
                >
                  Try Again
                </button>
              </div>
            )}

            {/* Empty State */}
            {!isTopProductsLoading && !topProductsError && (!topProducts || topProducts.length === 0) && (
              <div className="mt-6 flex min-h-[200px] flex-col items-center justify-center rounded-xl border border-dashed border-slate-800 bg-slate-950/40 p-8 text-center">
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-800/80 text-slate-400">
                  <Package size={22} />
                </div>
                <p className="mt-3 text-sm font-semibold text-slate-200">
                  No Sales Data Yet
                </p>
                <p className="mt-1 text-xs text-slate-400 max-w-xs">
                  Products purchased by customers will be ranked here by units sold.
                </p>
              </div>
            )}

            {/* Live Data List */}
            {!isTopProductsLoading && !topProductsError && topProducts && topProducts.length > 0 && (
              <div className="mt-4 space-y-3">
                {topProducts.map((product, index) => (
                    <div
                      key={product.productId}
                      className="flex items-center justify-between rounded-xl border border-slate-800 bg-slate-950/60 p-3 transition hover:border-slate-700"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        {/* Rank Badge */}
                        <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-slate-800 text-[10px] font-bold text-slate-300">
                          {index + 1}
                        </span>

                        {/* Image / Fallback Thumbnail */}
                        <div className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-slate-800 border border-slate-700/60 overflow-hidden text-slate-500">
                          <ProductImage
                            src={product.imageUrl}
                            alt={product.name}
                            sizes="40px"
                            className="object-cover"
                          />
                        </div>

                        {/* Name & Units */}
                        <div className="min-w-0">
                          <p className="truncate text-xs font-semibold text-slate-200">
                            {product.name}
                          </p>
                          <p className="text-[11px] text-slate-400">
                            <span className="font-semibold text-emerald-400">
                              {product.totalUnitsSold}
                            </span>{" "}
                            {product.totalUnitsSold === 1 ? "unit" : "units"} sold
                          </p>
                        </div>
                      </div>

                      {/* Historical Sales Value */}
                      <div className="text-right shrink-0 pl-2">
                        <p className="text-xs font-bold text-slate-100">
                          {formatINR(product.totalSalesValue)}
                        </p>
                        <p className="text-[10px] text-slate-500">Total Sales</p>
                      </div>
                    </div>
                ))}
              </div>
            )}
          </div>

          <div className="mt-4 pt-3 border-t border-slate-800/80 flex items-center justify-between text-[11px] text-slate-500">
            <span>Historical checkout price snapshots</span>
            <span className="text-emerald-400 font-medium">Active Sales</span>
          </div>
        </section>
      </div>

      {/* Sales Overview Chart / Summary Section (Placeholder retained for visual continuity) */}
      <section className="rounded-2xl border border-slate-800 bg-slate-900/90 p-6 shadow-sm">
        <div className="flex items-center justify-between border-b border-slate-800 pb-4">
          <div>
            <h2 className="text-sm font-bold text-white tracking-tight flex items-center gap-2">
              <DollarSign size={16} className="text-amber-400" />
              <span>Sales Overview & Revenue Trends</span>
            </h2>
            <p className="mt-0.5 text-xs text-slate-400">
              Financial reporting and transaction aggregation
            </p>
          </div>
          <span className="rounded-full bg-slate-800 px-2.5 py-1 text-[11px] font-semibold text-slate-400 border border-slate-700">
            Awaiting Chart Engine
          </span>
        </div>

        <div className="flex min-h-[140px] flex-col items-center justify-center rounded-xl border border-dashed border-slate-800 bg-slate-950/40 p-8 text-center mt-6">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-slate-800/80 text-slate-400">
            <TrendingUp size={20} />
          </div>
          <p className="mt-3 text-sm font-semibold text-slate-200">
            Revenue Analytics Charts Coming in Next Iteration
          </p>
          <p className="mt-1 text-xs text-slate-400 max-w-lg leading-relaxed">
            Revenue charts and weekly/monthly trends will connect to historical order transactions. No simulated curves or synthetic figures are rendered.
          </p>
        </div>
      </section>
    </div>
  );
}
