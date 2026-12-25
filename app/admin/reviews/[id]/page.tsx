"use client";

import { useEffect, useState, useCallback, use } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import ProductImage from "@/components/ProductImage";
import {
  ArrowLeft,
  Star,
  User,
  Mail,
  Package,
  Calendar,
  Clock,
  RotateCw,
  AlertCircle,
  Trash2,
  AlertTriangle,
  X,
  MessageSquare,
  ExternalLink,
} from "lucide-react";
import {
  getAdminReviewById,
  deleteAdminReview,
  AdminReviewDetailResponse,
} from "@/services/adminService";
import { getAdminCustomerDetailsHref } from "@/services/customerDetailsHelpers";

interface PageProps {
  params: Promise<{ id: string }>;
}

function RatingStars({ rating, size = 16 }: { rating: number; size?: number }) {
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

export default function AdminReviewDetailsPage({ params }: PageProps) {
  const router = useRouter();
  const { token } = useAuth();
  const resolvedParams = use(params);
  const reviewId = parseInt(resolvedParams.id, 10);

  const [review, setReview] = useState<AdminReviewDetailResponse | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [errorStatus, setErrorStatus] = useState<number | null>(null);
  const [pageError, setPageError] = useState<string | null>(null);

  // Delete confirmation modal state
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState<boolean>(false);
  const [isDeleting, setIsDeleting] = useState<boolean>(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const fetchReview = useCallback(async () => {
    if (isNaN(reviewId) || reviewId <= 0) {
      setErrorStatus(404);
      setPageError("Invalid review ID provided.");
      setIsLoading(false);
      return;
    }

    setIsLoading(true);
    setPageError(null);
    setErrorStatus(null);

    try {
      const data = await getAdminReviewById(reviewId, token || undefined);
      setReview(data);
    } catch (err: unknown) {
      const typedErr = err as Error & { status?: number };
      setErrorStatus(typedErr?.status ?? null);
      setPageError(typedErr?.message || "Failed to load review details.");
    } finally {
      setIsLoading(false);
    }
  }, [reviewId, token]);

  useEffect(() => {
    let cancelled = false;
    Promise.resolve().then(() => {
      if (!cancelled) {
        void fetchReview();
      }
    });
    return () => {
      cancelled = true;
    };
  }, [fetchReview]);

  async function handleConfirmDelete() {
    if (!review || isDeleting) return;

    setIsDeleting(true);
    setDeleteError(null);

    try {
      const result = await deleteAdminReview(review.id, token || undefined);
      try {
        window.sessionStorage.setItem(
          "shoply_admin_review_deleted_msg",
          `${result.message}. Product rating updated (${
            result.updatedProductRating.averageRating !== null
              ? `${result.updatedProductRating.averageRating.toFixed(1)} ★ across ${
                  result.updatedProductRating.reviewCount
                } review(s)`
              : "0 reviews"
          }).`
        );
      } catch {
        // ignore storage errors
      }
      router.push("/admin/reviews");
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : "Failed to delete review";
      setDeleteError(message);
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

  function formatDateTime(dateStr: string | null | undefined): string {
    if (!dateStr) return "N/A";
    try {
      const d = new Date(dateStr);
      if (Number.isNaN(d.getTime())) return dateStr;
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

  return (
    <div className="space-y-6 max-w-5xl">
      {/* Top Navigation */}
      <div className="flex items-center justify-between">
        <Link
          href="/admin/reviews"
          className="inline-flex items-center gap-2 text-xs font-semibold text-slate-400 hover:text-white transition"
        >
          <ArrowLeft size={14} />
          <span>Back to Reviews</span>
        </Link>

        {review && (
          <button
            type="button"
            onClick={fetchReview}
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
          <div className="h-24 animate-pulse rounded-2xl bg-slate-900/80 border border-slate-800" />
          <div className="h-44 animate-pulse rounded-2xl bg-slate-900/80 border border-slate-800" />
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="h-44 animate-pulse rounded-2xl bg-slate-900/80 border border-slate-800" />
            <div className="h-44 animate-pulse rounded-2xl bg-slate-900/80 border border-slate-800" />
          </div>
        </div>
      )}

      {/* Error / Not Found State */}
      {!isLoading && pageError && (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-red-500/20 bg-red-500/5 p-12 text-center">
          <AlertCircle size={36} className="text-red-400" />
          <h2 className="mt-4 text-base font-bold text-slate-100">
            {errorStatus === 404
              ? "Review Not Found"
              : "Unable to Load Review Details"}
          </h2>
          <p className="mt-2 text-xs text-slate-400 max-w-md">{pageError}</p>
          <div className="mt-6 flex items-center gap-3">
            {errorStatus !== 404 && (
              <button
                type="button"
                onClick={fetchReview}
                className="rounded-xl border border-slate-700 bg-slate-800 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-700 transition"
              >
                Retry
              </button>
            )}
            <Link
              href="/admin/reviews"
              className="rounded-xl bg-violet-600 px-4 py-2 text-xs font-semibold text-white hover:bg-violet-500 transition"
            >
              Back to Reviews
            </Link>
          </div>
        </div>
      )}

      {/* Live Review Details */}
      {!isLoading && !pageError && review && (
        <>
          {/* Header Card */}
          <div className="rounded-2xl border border-slate-800 bg-slate-900/90 p-6 shadow-sm">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="space-y-2">
                <div className="flex flex-wrap items-center gap-3">
                  <h1 className="font-mono text-xl sm:text-2xl font-bold tracking-tight text-white">
                    Review #{review.id}
                  </h1>
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-500/10 px-3 py-1 text-xs font-bold text-amber-300 border border-amber-500/30">
                    <RatingStars rating={review.rating} size={13} />
                    <span>{review.rating}.0 / 5</span>
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-4 text-xs text-slate-400">
                  <span className="flex items-center gap-1.5">
                    <Calendar size={13} className="text-slate-500" />
                    Created: {formatDateTime(review.createdAt)}
                  </span>
                  <span className="flex items-center gap-1.5">
                    <Clock size={13} className="text-slate-500" />
                    Updated: {formatDateTime(review.updatedAt)}
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  setDeleteError(null);
                  setIsDeleteModalOpen(true);
                }}
                className="inline-flex items-center gap-2 self-start sm:self-center rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-2.5 text-xs font-semibold text-red-300 hover:bg-red-600 hover:text-white hover:border-red-500 transition"
              >
                <Trash2 size={14} />
                <span>Delete Review</span>
              </button>
            </div>
          </div>

          {/* Full Review Comment Card */}
          <div className="rounded-2xl border border-slate-800 bg-slate-900/90 p-6 shadow-sm space-y-3">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-400 border-b border-slate-800 pb-2.5">
              <MessageSquare size={14} className="text-violet-400" />
              <span>Full Review Feedback</span>
            </div>

            {review.comment && review.comment.trim() ? (
              <p className="text-sm leading-relaxed text-slate-200 whitespace-pre-line">
                {review.comment}
              </p>
            ) : (
              <p className="text-xs italic text-slate-500">
                No written review comment was provided by the customer.
              </p>
            )}
          </div>

          {/* Customer & Product Details Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Customer Card */}
            <div className="rounded-2xl border border-slate-800 bg-slate-900/90 p-5 shadow-sm flex flex-col justify-between space-y-4">
              <div className="space-y-3">
                <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-400 border-b border-slate-800 pb-2">
                  <User size={14} className="text-violet-400" />
                  <span>Customer Author</span>
                </div>

                <div className="space-y-2 text-xs">
                  <div>
                    <span className="text-[11px] text-slate-500 block">
                      Customer Name
                    </span>
                    <span className="text-sm font-semibold text-slate-100">
                      {review.customer.name}
                    </span>
                  </div>
                  <div>
                    <span className="text-[11px] text-slate-500 block">
                      Customer Email
                    </span>
                    <span className="flex items-center gap-1.5 text-slate-200 break-all">
                      <Mail size={12} className="text-slate-500 shrink-0" />
                      <span>{review.customer.email}</span>
                    </span>
                  </div>
                  <div>
                    <span className="text-[11px] text-slate-500 block">
                      Customer ID
                    </span>
                    <span className="font-mono text-violet-400 font-semibold">
                      #{review.customer.id}
                    </span>
                  </div>
                </div>
              </div>

              <div className="border-t border-slate-800 pt-3">
                <Link
                  href={getAdminCustomerDetailsHref(review.customer.id)}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-violet-400 hover:text-violet-300 transition"
                >
                  <span>View Customer Profile</span>
                  <ExternalLink size={12} />
                </Link>
              </div>
            </div>

            {/* Product & Rating Summary Card */}
            <div className="rounded-2xl border border-slate-800 bg-slate-900/90 p-5 shadow-sm space-y-4">
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-400 border-b border-slate-800 pb-2">
                <Package size={14} className="text-violet-400" />
                <span>Product & Rating Summary</span>
              </div>

              <div className="flex items-start gap-3">
                <div className="relative h-14 w-14 shrink-0 overflow-hidden rounded-xl border border-slate-800 bg-slate-950 flex items-center justify-center">
                  <ProductImage
                    src={review.product.imageUrl}
                    alt={review.product.name}
                    sizes="56px"
                    className="object-cover"
                  />
                </div>
                <div className="space-y-1 text-xs min-w-0">
                  <p className="text-sm font-semibold text-slate-100 truncate">
                    {review.product.name}
                  </p>
                  <p className="text-slate-400">
                    Product #{review.product.id}
                    {review.product.category
                      ? ` • ${review.product.category.name}`
                      : ""}
                  </p>
                  <p className="text-slate-300 font-medium">
                    {formatINR(review.product.price)} •{" "}
                    <span className="text-slate-400">
                      {review.product.stock} in stock
                    </span>
                  </p>
                </div>
              </div>

              {/* Product Rating Summary */}
              {review.product.ratingSummary && (
                <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-3.5 space-y-2.5 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-slate-300">
                      Overall Product Rating
                    </span>
                    <span className="font-bold text-amber-300">
                      {review.product.ratingSummary.averageRating !== null
                        ? `${review.product.ratingSummary.averageRating.toFixed(1)} ★`
                        : "No ratings"}
                      <span className="text-slate-400 font-normal ml-1.5">
                        ({review.product.ratingSummary.reviewCount}{" "}
                        {review.product.ratingSummary.reviewCount === 1
                          ? "review"
                          : "reviews"}
                        )
                      </span>
                    </span>
                  </div>

                  <div className="space-y-1.5">
                    {([5, 4, 3, 2, 1] as const).map((star) => {
                      const count =
                        review.product.ratingSummary.ratingDistribution[
                          String(star) as "1" | "2" | "3" | "4" | "5"
                        ] || 0;
                      const total = review.product.ratingSummary.reviewCount;
                      const pct =
                        total > 0 ? Math.round((count / total) * 100) : 0;

                      return (
                        <div key={star} className="flex items-center gap-2 text-[11px]">
                          <span className="w-7 text-slate-400">{star}★</span>
                          <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-800">
                            <div
                              className="h-full rounded-full bg-amber-400"
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                          <span className="w-10 text-right text-slate-400">
                            {count}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          </div>
        </>
      )}

      {/* Permanent Review Deletion Confirmation Modal */}
      {isDeleteModalOpen && review && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-review-detail-title"
        >
          <div className="relative w-full max-w-lg rounded-2xl border border-red-500/30 bg-slate-900 p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div className="flex items-center gap-2 text-red-400">
                <Trash2 size={20} />
                <h2
                  id="delete-review-detail-title"
                  className="text-base font-bold text-white"
                >
                  Confirm Permanent Review Deletion
                </h2>
              </div>
              <button
                type="button"
                onClick={() => !isDeleting && setIsDeleteModalOpen(false)}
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
                  #{review.id}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-slate-400 shrink-0">Product:</span>
                <span className="font-semibold text-slate-100 text-right">
                  {review.product.name}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-slate-400 shrink-0">Customer:</span>
                <span className="text-slate-200 text-right">
                  {review.customer.name} ({review.customer.email})
                </span>
              </div>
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
                  Deleting Review #{review.id} for{" "}
                  <strong>{review.product.name}</strong> will permanently remove
                  it from PostgreSQL and update the product rating summary.{" "}
                  <strong className="text-white">
                    This operation cannot be undone.
                  </strong>
                </p>
              </div>
            </div>

            {deleteError && (
              <div className="rounded-xl border border-red-500/30 bg-red-500/15 p-3 text-xs text-red-200 flex items-center gap-2">
                <AlertCircle size={15} className="text-red-400 shrink-0" />
                <span>{deleteError}</span>
              </div>
            )}

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setIsDeleteModalOpen(false)}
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
