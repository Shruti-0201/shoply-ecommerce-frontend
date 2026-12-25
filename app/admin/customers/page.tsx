"use client";

import { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import { useAuth } from "@/context/AuthContext";
import {
  Users,
  Search,
  RotateCw,
  AlertCircle,
  Eye,
  ChevronLeft,
  ChevronRight,
  Mail,
  ShoppingBag,
  Trash2,
  AlertTriangle,
  CheckCircle2,
  X,
} from "lucide-react";
import {
  getAdminCustomers,
  deleteAdminTestCustomer,
  AdminCustomerListItem,
  AdminCustomerHasOrdersFilter,
  AdminCustomerSortBy,
  AdminCustomerSortOrder,
  AdminCustomerQueryParams,
} from "@/services/adminService";
import {
  canDeleteTestCustomer,
  getCancelledOrderCountForCleanup,
  isTestCustomerEmailConfirmationValid,
} from "@/services/customerCleanupHelpers";
import { getAdminCustomerDetailsHref } from "@/services/customerDetailsHelpers";

export default function AdminCustomersPage() {
  const { token } = useAuth();

  // Customers State
  const [customers, setCustomers] = useState<AdminCustomerListItem[]>([]);
  const [totalCustomers, setTotalCustomers] = useState<number>(0);
  const [totalPages, setTotalPages] = useState<number>(1);
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [tableError, setTableError] = useState<string | null>(null);

  // Filters & Sorting State
  const [searchInput, setSearchInput] = useState<string>("");
  const [appliedSearch, setAppliedSearch] = useState<string>("");
  const [hasOrdersFilter, setHasOrdersFilter] =
    useState<AdminCustomerHasOrdersFilter>("ALL");
  const [sortBy, setSortBy] = useState<AdminCustomerSortBy>("createdAt");
  const [sortOrder, setSortOrder] = useState<AdminCustomerSortOrder>("desc");

  // Feedback Banner State
  const [actionFeedback, setActionFeedback] = useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);

  // Test Customer Deletion Modal State
  const [deletingCustomer, setDeletingCustomer] =
    useState<AdminCustomerListItem | null>(null);
  const [confirmEmailInput, setConfirmEmailInput] = useState<string>("");
  const [isDeleting, setIsDeleting] = useState<boolean>(false);
  const [deleteModalError, setDeleteModalError] = useState<string | null>(null);

  // Fetch customers
  const fetchCustomers = useCallback(async () => {
    setIsLoading(true);
    setTableError(null);
    try {
      const params: AdminCustomerQueryParams = {
        page: currentPage,
        limit: 10,
        hasOrders: hasOrdersFilter,
        sortBy,
        sortOrder,
      };

      if (appliedSearch.trim()) {
        params.search = appliedSearch.trim();
      }

      const data = await getAdminCustomers(params, token || undefined);
      setCustomers(data.customers);
      setTotalCustomers(data.total);
      setTotalPages(data.totalPages);
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : "Failed to load customers";
      setTableError(message);
    } finally {
      setIsLoading(false);
    }
  }, [
    currentPage,
    appliedSearch,
    hasOrdersFilter,
    sortBy,
    sortOrder,
    token,
  ]);

  useEffect(() => {
    let cancelled = false;
    Promise.resolve().then(() => {
      if (!cancelled) {
        void fetchCustomers();
      }
    });
    return () => {
      cancelled = true;
    };
  }, [fetchCustomers]);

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
    setHasOrdersFilter("ALL");
    setSortBy("createdAt");
    setSortOrder("desc");
    setCurrentPage(1);
  }

  function openDeleteModal(customer: AdminCustomerListItem) {
    if (!canDeleteTestCustomer(customer)) return;
    setDeletingCustomer(customer);
    setConfirmEmailInput("");
    setDeleteModalError(null);
  }

  function closeDeleteModal() {
    if (isDeleting) return;
    setDeletingCustomer(null);
    setConfirmEmailInput("");
    setDeleteModalError(null);
  }

  async function handleConfirmDelete(e: React.FormEvent) {
    e.preventDefault();
    if (!deletingCustomer) return;

    if (
      !isTestCustomerEmailConfirmationValid(
        confirmEmailInput,
        deletingCustomer.email
      )
    ) {
      setDeleteModalError(
        "Please type the exact customer email address to confirm deletion."
      );
      return;
    }

    setIsDeleting(true);
    setDeleteModalError(null);

    try {
      const result = await deleteAdminTestCustomer(
        deletingCustomer.id,
        token || undefined
      );
      setDeletingCustomer(null);
      setConfirmEmailInput("");
      setActionFeedback({
        type: "success",
        message: result.message,
      });
      await fetchCustomers();
    } catch (err: unknown) {
      const message =
        err instanceof Error
          ? err.message
          : "Failed to delete test customer account.";
      setDeleteModalError(message);
    } finally {
      setIsDeleting(false);
    }
  }

  function formatINR(amount: number): string {
    return new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: "INR",
      maximumFractionDigits: 0,
    }).format(amount);
  }

  function formatDate(dateStr: string): string {
    try {
      const d = new Date(dateStr);
      return d.toLocaleDateString("en-IN", {
        day: "numeric",
        month: "short",
        year: "numeric",
      });
    } catch {
      return dateStr;
    }
  }

  const hasActiveFilters =
    Boolean(appliedSearch) || hasOrdersFilter !== "ALL";

  const isEmailConfirmed = deletingCustomer
    ? isTestCustomerEmailConfirmationValid(
        confirmEmailInput,
        deletingCustomer.email
      )
    : false;

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-bold tracking-tight text-white">
              Customers
            </h1>
            <span className="inline-flex items-center rounded-full bg-violet-500/10 px-2.5 py-0.5 text-xs font-semibold text-violet-400 border border-violet-500/20">
              {totalCustomers}{" "}
              {totalCustomers === 1 ? "customer" : "customers"}
            </span>
          </div>
          <p className="mt-1 text-sm text-slate-400">
            Browse registered customer accounts, order activity, and lifetime spend in PostgreSQL.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={fetchCustomers}
            disabled={isLoading}
            className="flex items-center gap-2 rounded-xl border border-slate-800 bg-slate-900/80 px-3.5 py-2 text-xs font-semibold text-slate-300 hover:bg-slate-800 hover:text-white transition disabled:opacity-50"
            title="Refresh Customers"
          >
            <RotateCw
              size={14}
              className={isLoading ? "animate-spin text-violet-400" : ""}
            />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {/* Action Feedback Notification */}
      {actionFeedback && (
        <div
          className={`flex items-center justify-between rounded-xl border p-4 text-xs ${
            actionFeedback.type === "success"
              ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-300"
              : "border-red-500/30 bg-red-500/10 text-red-300"
          }`}
        >
          <div className="flex items-center gap-2">
            {actionFeedback.type === "success" ? (
              <CheckCircle2 size={16} className="text-emerald-400 shrink-0" />
            ) : (
              <AlertCircle size={16} className="text-red-400 shrink-0" />
            )}
            <span>{actionFeedback.message}</span>
          </div>
          <button
            type="button"
            onClick={() => setActionFeedback(null)}
            className="text-slate-400 hover:text-white p-1 rounded-lg transition"
            aria-label="Dismiss notification"
          >
            <X size={14} />
          </button>
        </div>
      )}

      {/* Filter and Search Bar */}
      <div className="rounded-2xl border border-slate-800 bg-slate-900/90 p-4 shadow-sm">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          {/* Search Box */}
          <form
            onSubmit={handleSearchSubmit}
            className="relative flex-1 max-w-md"
          >
            <Search
              size={16}
              className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500"
            />
            <input
              type="text"
              placeholder="Search by customer name or email..."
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

          {/* Filter & Sort Controls */}
          <div className="flex flex-wrap items-center gap-3">
            {/* Order Activity Filter */}
            <div className="flex items-center gap-1.5 text-xs">
              <span className="text-slate-500 font-medium hidden sm:inline">
                Activity:
              </span>
              <select
                value={hasOrdersFilter}
                onChange={(e) => {
                  setHasOrdersFilter(
                    e.target.value as AdminCustomerHasOrdersFilter
                  );
                  setCurrentPage(1);
                }}
                className="rounded-xl border border-slate-800 bg-slate-950/70 px-2.5 py-1.5 text-xs text-slate-200 focus:border-violet-500 focus:outline-none"
              >
                <option value="ALL">All customers</option>
                <option value="WITH_ORDERS">With orders</option>
                <option value="NO_ORDERS">Without orders</option>
              </select>
            </div>

            {/* Sorting */}
            <div className="flex items-center gap-1.5 text-xs">
              <span className="text-slate-500 font-medium hidden sm:inline">
                Sort:
              </span>
              <select
                value={`${sortBy}-${sortOrder}`}
                onChange={(e) => {
                  const [sb, so] = e.target.value.split("-") as [
                    AdminCustomerSortBy,
                    AdminCustomerSortOrder
                  ];
                  setSortBy(sb);
                  setSortOrder(so);
                  setCurrentPage(1);
                }}
                className="rounded-xl border border-slate-800 bg-slate-950/70 px-2.5 py-1.5 text-xs text-slate-200 focus:border-violet-500 focus:outline-none"
              >
                <option value="createdAt-desc">Newest first</option>
                <option value="createdAt-asc">Oldest first</option>
                <option value="name-asc">Name A–Z</option>
                <option value="name-desc">Name Z–A</option>
                <option value="orderCount-desc">Most orders</option>
                <option value="totalSpent-desc">Highest total spent</option>
              </select>
            </div>

            {hasActiveFilters && (
              <button
                type="button"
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
            <AlertCircle size={16} className="text-red-400 shrink-0" />
            <span>{tableError}</span>
          </div>
          <button
            type="button"
            onClick={fetchCustomers}
            className="rounded-lg bg-red-500/20 px-3 py-1 font-semibold text-red-200 hover:bg-red-500/30 transition"
          >
            Retry
          </button>
        </div>
      )}

      {/* Customers Table Container */}
      <div className="overflow-hidden rounded-2xl border border-slate-800 bg-slate-900/90 shadow-sm">
        {/* Loading Skeleton */}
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
        {!isLoading && !tableError && customers.length === 0 && (
          <div className="flex min-h-[320px] flex-col items-center justify-center p-8 text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-800/80 text-slate-400">
              <Users size={24} />
            </div>
            <h3 className="mt-4 text-sm font-semibold text-slate-200">
              No Customers Found
            </h3>
            <p className="mt-1 text-xs text-slate-400 max-w-sm">
              {hasActiveFilters
                ? "No customer accounts matched your search or filter criteria. Try resetting your filters."
                : "No registered customer accounts exist in the database yet."}
            </p>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={handleResetFilters}
                className="mt-4 rounded-xl bg-violet-600 px-4 py-2 text-xs font-semibold text-white hover:bg-violet-500 transition"
              >
                Clear All Filters
              </button>
            )}
          </div>
        )}

        {/* Live Customers Table */}
        {!isLoading && !tableError && customers.length > 0 && (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-800 bg-slate-950/40 text-slate-400 text-[11px] font-semibold uppercase tracking-wider">
                  <th className="py-3.5 px-4">Customer ID</th>
                  <th className="py-3.5 px-4">Customer Name</th>
                  <th className="py-3.5 px-4">Email</th>
                  <th className="py-3.5 px-4">Registration Date</th>
                  <th className="py-3.5 px-4">Total Orders</th>
                  <th className="py-3.5 px-4">Total Spent</th>
                  <th className="py-3.5 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60">
                {customers.map((customer) => {
                  const isEligibleForTestCleanup =
                    canDeleteTestCustomer(customer);

                  return (
                    <tr
                      key={customer.id}
                      className="transition hover:bg-slate-800/30 group"
                    >
                      {/* Customer ID */}
                      <td className="py-3.5 px-4 font-mono font-semibold text-violet-400 whitespace-nowrap">
                        #{customer.id}
                      </td>

                      {/* Customer Name */}
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-2.5">
                          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-violet-600/20 border border-violet-500/30 text-xs font-bold text-violet-300">
                            {customer.name
                              ? customer.name.charAt(0).toUpperCase()
                              : "C"}
                          </div>
                          <div className="flex items-center gap-2">
                            <span className="font-semibold text-slate-200">
                              {customer.name}
                            </span>
                            {isEligibleForTestCleanup && (
                              <span className="inline-flex items-center rounded-full bg-amber-500/10 px-2 py-0.5 text-[10px] font-semibold text-amber-300 border border-amber-500/30">
                                Test Account
                              </span>
                            )}
                          </div>
                        </div>
                      </td>

                      {/* Email */}
                      <td className="py-3.5 px-4 text-slate-300">
                        <div className="flex items-center gap-1.5 truncate max-w-[240px]">
                          <Mail size={12} className="text-slate-500 shrink-0" />
                          <span className="truncate">{customer.email}</span>
                        </div>
                      </td>

                      {/* Registration Date */}
                      <td className="py-3.5 px-4 text-slate-400 whitespace-nowrap">
                        {formatDate(customer.createdAt)}
                      </td>

                      {/* Total Orders */}
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold border ${
                            customer.orderCount > 0
                              ? "bg-violet-500/10 text-violet-300 border-violet-500/30"
                              : "bg-slate-800/70 text-slate-400 border-slate-700"
                          }`}
                        >
                          <ShoppingBag size={11} />
                          <span>{customer.orderCount}</span>
                        </span>
                      </td>

                      {/* Total Spent */}
                      <td className="py-3.5 px-4 font-semibold text-slate-100 whitespace-nowrap">
                        {formatINR(customer.totalSpent)}
                      </td>

                      {/* Action */}
                      <td className="py-3.5 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center justify-end gap-2">
                          <Link
                            href={getAdminCustomerDetailsHref(customer.id)}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-800 bg-slate-800/60 px-3 py-1.5 text-xs font-semibold text-slate-200 hover:border-violet-500/50 hover:bg-violet-600 hover:text-white transition"
                          >
                            <Eye size={13} />
                            <span>View Details</span>
                          </Link>

                          {isEligibleForTestCleanup && (
                            <button
                              type="button"
                              onClick={() => openDeleteModal(customer)}
                              className="inline-flex items-center gap-1.5 rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-1.5 text-xs font-semibold text-red-300 hover:bg-red-600 hover:text-white hover:border-red-500 transition"
                            >
                              <Trash2 size={13} />
                              <span>Delete Test Customer</span>
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination Bar */}
        {!isLoading && totalPages > 1 && (
          <div className="flex items-center justify-between border-t border-slate-800 px-4 py-3 sm:px-6">
            <div className="text-xs text-slate-400">
              Showing page{" "}
              <span className="font-semibold text-slate-200">
                {currentPage}
              </span>{" "}
              of{" "}
              <span className="font-semibold text-slate-200">{totalPages}</span>{" "}
              ({totalCustomers} total customers)
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                disabled={currentPage === 1}
                className="flex items-center gap-1 rounded-xl border border-slate-800 bg-slate-950 px-3 py-1.5 text-xs font-semibold text-slate-300 hover:bg-slate-800 disabled:opacity-40 disabled:cursor-not-allowed transition"
              >
                <ChevronLeft size={14} />
                <span>Prev</span>
              </button>
              <button
                type="button"
                onClick={() =>
                  setCurrentPage((p) => Math.min(totalPages, p + 1))
                }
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

      {/* Permanent Test Customer Deletion Confirmation Modal */}
      {deletingCustomer && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-test-customer-title"
        >
          <div className="relative w-full max-w-lg rounded-2xl border border-red-500/30 bg-slate-900 p-6 shadow-2xl space-y-4">
            {/* Modal Header */}
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div className="flex items-center gap-2 text-red-400">
                <Trash2 size={20} />
                <h2
                  id="delete-test-customer-title"
                  className="text-base font-bold text-white"
                >
                  Confirm Permanent Test Customer Deletion
                </h2>
              </div>
              <button
                type="button"
                onClick={closeDeleteModal}
                disabled={isDeleting}
                className="text-slate-400 hover:text-white p-1 rounded-lg hover:bg-slate-800 transition disabled:opacity-50"
                aria-label="Close modal"
              >
                <X size={18} />
              </button>
            </div>

            {/* Target Account Summary */}
            <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-4 text-xs space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-slate-400">Customer ID:</span>
                <span className="font-mono font-semibold text-violet-400">
                  #{deletingCustomer.id}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-400">Customer Name:</span>
                <span className="font-semibold text-slate-100">
                  {deletingCustomer.name}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-slate-400 shrink-0">Email:</span>
                <span className="font-mono text-slate-200 break-all text-right">
                  {deletingCustomer.email}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-400">
                  Associated Cancelled Orders:
                </span>
                <span className="inline-flex items-center rounded-full bg-red-500/10 px-2.5 py-0.5 font-semibold text-red-300 border border-red-500/30">
                  {getCancelledOrderCountForCleanup(deletingCustomer)}
                </span>
              </div>
            </div>

            {/* Permanent Deletion Warning */}
            <div className="rounded-xl border border-red-500/30 bg-red-500/10 p-3.5 text-xs text-red-200 flex items-start gap-2.5">
              <AlertTriangle
                size={18}
                className="text-red-400 shrink-0 mt-0.5"
              />
              <div className="space-y-1">
                <p className="font-bold text-red-100">
                  Warning: Permanent Account & Order History Removal
                </p>
                <p className="text-[11px] text-red-200/90 leading-relaxed">
                  This test customer account and all of its associated cancelled
                  order history (order status logs, order items, and cancelled
                  orders) will be permanently deleted from PostgreSQL.{" "}
                  <strong className="text-white">
                    This operation cannot be undone.
                  </strong>
                </p>
              </div>
            </div>

            {/* Backend Error inside Modal */}
            {deleteModalError && (
              <div className="rounded-xl border border-red-500/30 bg-red-500/15 p-3 text-xs text-red-200 flex items-center gap-2">
                <AlertCircle size={15} className="text-red-400 shrink-0" />
                <span>{deleteModalError}</span>
              </div>
            )}

            {/* Email Confirmation Form */}
            <form onSubmit={handleConfirmDelete} className="space-y-4">
              <div>
                <label
                  htmlFor="confirm-delete-email"
                  className="block text-xs font-semibold text-slate-300 mb-1.5"
                >
                  Type{" "}
                  <span className="font-mono text-red-300 select-all">
                    {deletingCustomer.email}
                  </span>{" "}
                  to confirm:
                </label>
                <input
                  id="confirm-delete-email"
                  type="email"
                  value={confirmEmailInput}
                  onChange={(e) => {
                    setConfirmEmailInput(e.target.value);
                    if (deleteModalError) setDeleteModalError(null);
                  }}
                  disabled={isDeleting}
                  placeholder={deletingCustomer.email}
                  autoComplete="off"
                  className="w-full rounded-xl border border-slate-800 bg-slate-950 px-3.5 py-2.5 text-xs font-mono text-slate-100 placeholder-slate-600 focus:border-red-500 focus:outline-none focus:ring-1 focus:ring-red-500 disabled:opacity-50"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={closeDeleteModal}
                  disabled={isDeleting}
                  className="rounded-xl border border-slate-800 px-4 py-2 text-xs font-semibold text-slate-300 hover:bg-slate-800 transition disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={!isEmailConfirmed || isDeleting}
                  className="rounded-xl bg-red-600 px-4 py-2 text-xs font-semibold text-white hover:bg-red-500 transition disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2 shadow-lg shadow-red-600/20"
                >
                  {isDeleting && (
                    <RotateCw size={13} className="animate-spin" />
                  )}
                  <span>
                    {isDeleting
                      ? "Deleting Test Customer..."
                      : "Permanently Delete Test Customer"}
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
