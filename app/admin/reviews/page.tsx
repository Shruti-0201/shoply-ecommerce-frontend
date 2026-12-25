"use client";

import { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import { useAuth } from "@/context/AuthContext";
import ProductImage from "@/components/ProductImage";
import {
  Star,
  Search,
  RotateCw,
  AlertCircle,
  Eye,
  Trash2,
  ChevronLeft,
  ChevronRight,
  Mail,
  AlertTriangle,
  CheckCircle2,
  X,
  MessageSquare,
} from "lucide-react";
import {
  getAdminReviews,
  getAdminProducts,
  deleteAdminReview,
  AdminReviewListItem,
  AdminReviewQueryParams,
  AdminReviewSortBy,
  AdminReviewSortOrder,
  AdminProduct,
} from "@/services/adminService";
import {
  getAdminReviewDetailsHref,
  getPostDeleteReviewPage,
  truncateReviewComment,
} from "@/services/adminReviewHelpers";

function RatingStars({ rating, size = 13 }: { rating: number; size?: number }) {
  return (
    <div className="inline-flex items-center gap-0.5" aria-label={`${rating} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map((star) => (
        <Star
          key={star}
          size={size}
          className={
            star <= rating
              ? "fill-amber-400 text-amber-400"
              : "fill-slate-800 text-slate-700"
          }
        />
      ))}
    </div>
  );
}

export default function AdminReviewsPage() {
  const { token } = useAuth();

  // Reviews Table State
  const [reviews, setReviews] = useState<AdminReviewListItem[]>([]);
  const [totalReviews, setTotalReviews] = useState<number>(0);
  const [totalPages, setTotalPages] = useState<number>(1);
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [tableError, setTableError] = useState<string | null>(null);

  // Filter & Sort State
  const [searchInput, setSearchInput] = useState<string>("");
  const [appliedSearch, setAppliedSearch] = useState<string>("");
  const [ratingFilter, setRatingFilter] = useState<string>("ALL");
  const [productFilter, setProductFilter] = useState<string>("ALL");
  const [sortBy, setSortBy] = useState<AdminReviewSortBy>("createdAt");
  const [sortOrder, setSortOrder] = useState<AdminReviewSortOrder>("desc");

  // Products list for product dropdown filter
  const [productsOptions, setProductsOptions] = useState<AdminProduct[]>([]);

  // Feedback Banner State
  const [actionFeedback, setActionFeedback] = useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);

  // Delete Review Confirmation Modal State
  const [deletingReview, setDeletingReview] =
    useState<AdminReviewListItem | null>(null);
  const [isDeleting, setIsDeleting] = useState<boolean>(false);
  const [deleteModalError, setDeleteModalError] = useState<string | null>(null);

  // Check for post-redirect deletion message from /admin/reviews/[id]
  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (!active) return;
      try {
        const msg = window.sessionStorage.getItem(
          "shoply_admin_review_deleted_msg"
        );
        if (msg) {
          window.sessionStorage.removeItem("shoply_admin_review_deleted_msg");
          setActionFeedback({ type: "success", message: msg });
        }
      } catch {
        // ignore storage errors
      }
    });
    return () => {
      active = false;
    };
  }, []);

  // Load products once for product filter dropdown
  const fetchProductOptions = useCallback(async () => {
    try {
      const data = await getAdminProducts(
        {
          page: 1,
          limit: 100,
          sortBy: "name",
          sortOrder: "asc",
        },
        token || undefined
      );
      setProductsOptions(data.products || []);
    } catch {
      // Product dropdown fallback: filter simply shows "All Products" if catalog request fails
    }
  }, [token]);

  useEffect(() => {
    let cancelled = false;
    Promise.resolve().then(() => {
      if (!cancelled) {
        void fetchProductOptions();
      }
    });
    return () => {
      cancelled = true;
    };
  }, [fetchProductOptions]);

  // Fetch paginated reviews
  const fetchReviews = useCallback(async () => {
    setIsLoading(true);
    setTableError(null);
    try {
      const params: AdminReviewQueryParams = {
        page: currentPage,
        limit: 10,
        sortBy,
        sortOrder,
      };

      if (appliedSearch.trim()) {
        params.search = appliedSearch.trim();
      }
      if (ratingFilter !== "ALL") {
        const parsedRating = parseInt(ratingFilter, 10);
        if (!isNaN(parsedRating)) {
          params.rating = parsedRating;
        }
      }
      if (productFilter !== "ALL") {
        const parsedProductId = parseInt(productFilter, 10);
        if (!isNaN(parsedProductId)) {
          params.productId = parsedProductId;
        }
      }

      const data = await getAdminReviews(params, token || undefined);
      setReviews(data.reviews);
      setTotalReviews(data.total);
      setTotalPages(data.totalPages);
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : "Failed to load customer reviews";
      setTableError(message);
    } finally {
      setIsLoading(false);
    }
  }, [
    currentPage,
    appliedSearch,
    ratingFilter,
    productFilter,
    sortBy,
    sortOrder,
    token,
  ]);

  useEffect(() => {
    let cancelled = false;
    Promise.resolve().then(() => {
      if (!cancelled) {
        void fetchReviews();
      }
    });
    return () => {
      cancelled = true;
    };
  }, [fetchReviews]);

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
    setRatingFilter("ALL");
    setProductFilter("ALL");
    setSortBy("createdAt");
    setSortOrder("desc");
    setCurrentPage(1);
  }

  function openDeleteModal(review: AdminReviewListItem) {
    setDeletingReview(review);
    setDeleteModalError(null);
  }

  function closeDeleteModal() {
    if (isDeleting) return;
    setDeletingReview(null);
    setDeleteModalError(null);
  }

  async function handleConfirmDelete() {
    if (!deletingReview || isDeleting) return;

    setIsDeleting(true);
    setDeleteModalError(null);

    try {
      const result = await deleteAdminReview(
        deletingReview.id,
        token || undefined
      );
      setDeletingReview(null);
      setActionFeedback({
        type: "success",
        message: `${result.message}. Product rating updated (${
          result.updatedProductRating.averageRating !== null
            ? `${result.updatedProductRating.averageRating.toFixed(1)} ★ across ${
                result.updatedProductRating.reviewCount
              } review(s)`
            : "0 reviews"
        }).`,
      });

      const nextPage = getPostDeleteReviewPage(currentPage, reviews.length);
      if (nextPage !== currentPage) {
        setCurrentPage(nextPage);
      } else {
        await fetchReviews();
      }
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : "Failed to delete review";
      setDeleteModalError(message);
    } finally {
      setIsDeleting(false);
    }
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
    Boolean(appliedSearch) ||
    ratingFilter !== "ALL" ||
    productFilter !== "ALL";

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-bold tracking-tight text-white">
              Customer Reviews
            </h1>
            <span className="inline-flex items-center rounded-full bg-violet-500/10 px-2.5 py-0.5 text-xs font-semibold text-violet-400 border border-violet-500/20">
              {totalReviews} {totalReviews === 1 ? "review" : "reviews"}
            </span>
          </div>
          <p className="mt-1 text-sm text-slate-400">
            Moderate customer ratings and review feedback across Shoply products.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={fetchReviews}
            disabled={isLoading}
            className="flex items-center gap-2 rounded-xl border border-slate-800 bg-slate-900/80 px-3.5 py-2 text-xs font-semibold text-slate-300 hover:bg-slate-800 hover:text-white transition disabled:opacity-50"
            title="Refresh Reviews"
          >
            <RotateCw
              size={14}
              className={isLoading ? "animate-spin text-violet-400" : ""}
            />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {/* Feedback Banner */}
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

      {/* Filter & Search Bar */}
      <div className="rounded-2xl border border-slate-800 bg-slate-900/90 p-4 shadow-sm">
        <div className="flex flex-col gap-4 xl:flex-row xl:items-center xl:justify-between">
          {/* Search Input */}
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
              placeholder="Search customer, email, product, or comment..."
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
            {/* Rating Filter */}
            <div className="flex items-center gap-1.5 text-xs">
              <span className="text-slate-500 font-medium hidden sm:inline">
                Rating:
              </span>
              <select
                value={ratingFilter}
                onChange={(e) => {
                  setRatingFilter(e.target.value);
                  setCurrentPage(1);
                }}
                aria-label="Filter by rating"
                className="rounded-xl border border-slate-800 bg-slate-950/70 px-2.5 py-1.5 text-xs text-slate-200 focus:border-violet-500 focus:outline-none"
              >
                <option value="ALL">All ratings</option>
                <option value="5">5 stars</option>
                <option value="4">4 stars</option>
                <option value="3">3 stars</option>
                <option value="2">2 stars</option>
                <option value="1">1 star</option>
              </select>
            </div>

            {/* Product Filter */}
            <div className="flex items-center gap-1.5 text-xs">
              <span className="text-slate-500 font-medium hidden sm:inline">
                Product:
              </span>
              <select
                value={productFilter}
                onChange={(e) => {
                  setProductFilter(e.target.value);
                  setCurrentPage(1);
                }}
                aria-label="Filter by product"
                className="max-w-[200px] rounded-xl border border-slate-800 bg-slate-950/70 px-2.5 py-1.5 text-xs text-slate-200 focus:border-violet-500 focus:outline-none"
              >
                <option value="ALL">All products</option>
                {productsOptions.map((prod) => (
                  <option key={prod.id} value={String(prod.id)}>
                    {prod.name}
                  </option>
                ))}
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
                    AdminReviewSortBy,
                    AdminReviewSortOrder
                  ];
                  setSortBy(sb);
                  setSortOrder(so);
                  setCurrentPage(1);
                }}
                aria-label="Sort reviews"
                className="rounded-xl border border-slate-800 bg-slate-950/70 px-2.5 py-1.5 text-xs text-slate-200 focus:border-violet-500 focus:outline-none"
              >
                <option value="createdAt-desc">Newest first</option>
                <option value="createdAt-asc">Oldest first</option>
                <option value="rating-desc">Highest rating</option>
                <option value="rating-asc">Lowest rating</option>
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

      {/* Table Error Banner */}
      {tableError && (
        <div className="flex items-center justify-between rounded-xl border border-red-500/20 bg-red-500/10 p-4 text-xs text-red-300">
          <div className="flex items-center gap-2">
            <AlertCircle size={16} className="text-red-400 shrink-0" />
            <span>{tableError}</span>
          </div>
          <button
            type="button"
            onClick={fetchReviews}
            className="rounded-lg bg-red-500/20 px-3 py-1 font-semibold text-red-200 hover:bg-red-500/30 transition"
          >
            Retry
          </button>
        </div>
      )}

      {/* Reviews Table Card */}
      <div className="overflow-hidden rounded-2xl border border-slate-800 bg-slate-900/90 shadow-sm">
        {/* Loading Skeleton */}
        {isLoading && (
          <div className="p-6 space-y-4">
            {[1, 2, 3, 4].map((i) => (
              <div
                key={i}
                className="h-16 animate-pulse rounded-xl bg-slate-950/60 border border-slate-800/60"
              />
            ))}
          </div>
        )}

        {/* Empty State */}
        {!isLoading && !tableError && reviews.length === 0 && (
          <div className="flex min-h-[300px] flex-col items-center justify-center p-8 text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-800/80 text-slate-400">
              <MessageSquare size={24} />
            </div>
            <h3 className="mt-4 text-sm font-semibold text-slate-200">
              No Reviews Found
            </h3>
            <p className="mt-1 text-xs text-slate-400 max-w-sm">
              {hasActiveFilters
                ? "No customer reviews matched your search or filter criteria."
                : "No customer reviews exist in the database yet."}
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

        {/* Live Data Table */}
        {!isLoading && !tableError && reviews.length > 0 && (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-800 bg-slate-950/40 text-slate-400 text-[11px] font-semibold uppercase tracking-wider">
                  <th className="py-3.5 px-3">ID</th>
                  <th className="py-3.5 px-3">Customer</th>
                  <th className="py-3.5 px-3">Product</th>
                  <th className="py-3.5 px-3">Rating</th>
                  <th className="py-3.5 px-3">Comment</th>
                  <th className="py-3.5 px-3">Date</th>
                  <th className="py-3.5 px-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60">
                {reviews.map((review) => (
                  <tr
                    key={review.id}
                    className="transition hover:bg-slate-800/30"
                  >
                    {/* Review ID */}
                    <td className="py-3.5 px-3 font-mono font-semibold text-violet-400 whitespace-nowrap">
                      #{review.id}
                    </td>

                    {/* Customer */}
                    <td className="py-3.5 px-3">
                      <p className="font-semibold text-slate-200 truncate max-w-[150px]">
                        {review.customer.name}
                      </p>
                      <p className="mt-0.5 flex items-center gap-1 text-[11px] text-slate-400 truncate max-w-[155px]">
                        <Mail size={11} className="text-slate-500 shrink-0" />
                        <span className="truncate">{review.customer.email}</span>
                      </p>
                    </td>

                    {/* Product */}
                    <td className="py-3.5 px-3">
                      <div className="flex items-center gap-2">
                        <div className="relative h-8 w-8 shrink-0 overflow-hidden rounded-lg border border-slate-800 bg-slate-950 flex items-center justify-center">
                          <ProductImage
                            src={review.product.imageUrl}
                            alt={review.product.name}
                            sizes="32px"
                            className="object-cover"
                          />
                        </div>
                        <span className="font-medium text-slate-200 max-w-[140px] truncate">
                          {review.product.name}
                        </span>
                      </div>
                    </td>

                    {/* Rating */}
                    <td className="py-3.5 px-3 whitespace-nowrap">
                      <div className="flex items-center gap-1">
                        <RatingStars rating={review.rating} size={12} />
                        <span className="font-semibold text-amber-300">
                          {review.rating}.0
                        </span>
                      </div>
                    </td>

                    {/* Truncated Comment */}
                    <td className="py-3.5 px-3 max-w-[180px]">
                      <span
                        className={
                          review.comment?.trim()
                            ? "text-slate-300 block truncate"
                            : "text-slate-500 italic block truncate"
                        }
                        title={review.comment || undefined}
                      >
                        {truncateReviewComment(review.comment, 55)}
                      </span>
                    </td>

                    {/* Date */}
                    <td className="py-3.5 px-3 text-slate-400 whitespace-nowrap">
                      {formatDate(review.createdAt)}
                    </td>

                    {/* Actions */}
                    <td className="py-3.5 px-3 text-right whitespace-nowrap">
                      <div className="inline-flex items-center justify-end gap-1.5">
                        <Link
                          href={getAdminReviewDetailsHref(review.id)}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-800 bg-slate-800/60 px-2.5 py-1.5 text-xs font-semibold text-slate-200 hover:border-violet-500/50 hover:bg-violet-600 hover:text-white transition"
                        >
                          <Eye size={13} />
                          <span>View Details</span>
                        </Link>
                        <button
                          type="button"
                          onClick={() => openDeleteModal(review)}
                          className="inline-flex items-center gap-1 rounded-lg border border-red-500/30 bg-red-500/10 px-2.5 py-1.5 text-xs font-semibold text-red-300 hover:bg-red-600 hover:text-white hover:border-red-500 transition"
                        >
                          <Trash2 size={13} />
                          <span>Delete</span>
                        </button>
                      </div>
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
              Showing page{" "}
              <span className="font-semibold text-slate-200">
                {currentPage}
              </span>{" "}
              of{" "}
              <span className="font-semibold text-slate-200">{totalPages}</span>{" "}
              ({totalReviews} total reviews)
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

      {/* Permanent Review Deletion Confirmation Modal */}
      {deletingReview && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-review-modal-title"
        >
          <div className="relative w-full max-w-lg rounded-2xl border border-red-500/30 bg-slate-900 p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div className="flex items-center gap-2 text-red-400">
                <Trash2 size={20} />
                <h2
                  id="delete-review-modal-title"
                  className="text-base font-bold text-white"
                >
                  Confirm Permanent Review Deletion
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

            <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-4 text-xs space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-slate-400">Review ID:</span>
                <span className="font-mono font-semibold text-violet-400">
                  #{deletingReview.id}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-slate-400 shrink-0">Product:</span>
                <span className="font-semibold text-slate-100 text-right">
                  {deletingReview.product.name}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-slate-400 shrink-0">Customer:</span>
                <span className="text-slate-200 text-right">
                  {deletingReview.customer.name} ({deletingReview.customer.email})
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-400">Rating:</span>
                <div className="flex items-center gap-1.5">
                  <RatingStars rating={deletingReview.rating} size={12} />
                  <span className="font-semibold text-amber-300">
                    {deletingReview.rating}.0
                  </span>
                </div>
              </div>
              {deletingReview.comment && (
                <div className="pt-1 border-t border-slate-800/80 text-slate-300">
                  <span className="text-slate-500 block mb-0.5">Comment:</span>
                  <p className="italic">
                    &ldquo;{truncateReviewComment(deletingReview.comment, 140)}&rdquo;
                  </p>
                </div>
              )}
            </div>

            <div className="rounded-xl border border-red-500/30 bg-red-500/10 p-3.5 text-xs text-red-200 flex items-start gap-2.5">
              <AlertTriangle
                size={18}
                className="text-red-400 shrink-0 mt-0.5"
              />
              <div className="space-y-1">
                <p className="font-bold text-red-100">
                  Permanent Deletion Warning
                </p>
                <p className="text-[11px] text-red-200/90 leading-relaxed">
                  Review #{deletingReview.id} for{" "}
                  <strong>{deletingReview.product.name}</strong> will be
                  permanently removed from PostgreSQL and its product rating
                  summary will recalculate automatically.{" "}
                  <strong className="text-white">
                    This operation cannot be undone.
                  </strong>
                </p>
              </div>
            </div>

            {deleteModalError && (
              <div className="rounded-xl border border-red-500/30 bg-red-500/15 p-3 text-xs text-red-200 flex items-center gap-2">
                <AlertCircle size={15} className="text-red-400 shrink-0" />
                <span>{deleteModalError}</span>
              </div>
            )}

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
                type="button"
                onClick={handleConfirmDelete}
                disabled={isDeleting}
                className="rounded-xl bg-red-600 px-4 py-2 text-xs font-semibold text-white hover:bg-red-500 transition disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2 shadow-lg shadow-red-600/20"
              >
                {isDeleting && <RotateCw size={13} className="animate-spin" />}
                <span>
                  {isDeleting ? "Deleting Review..." : "Permanently Delete Review"}
                </span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
