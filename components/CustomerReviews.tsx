"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  ChevronLeft,
  ChevronRight,
  MessageSquare,
  Star,
  Trash2,
  Send,
  Lock,
} from "lucide-react";
import type { BackendReview, ProductRatingSummary } from "@/services/reviewService";
import {
  createProductReview,
  deleteProductReview,
} from "@/services/reviewService";
import {
  getInitials,
  getAvatarColor,
  formatReviewDate,
} from "@/services/reviewFormatters";
import { useAuth } from "@/context/AuthContext";

export interface CustomerReviewsProps {
  productId?: number;
  initialReviews: BackendReview[];
  summary: ProductRatingSummary | null;
  reviewsError: string | null;
}

const REVIEWS_PER_PAGE = 5;

export { getInitials, getAvatarColor, formatReviewDate };

export function StarRating({
  rating,
  size = 16,
}: {
  rating: number;
  size?: number;
}) {
  const rounded = Math.round(rating);
  return (
    <div className="flex items-center gap-0.5">
      {[1, 2, 3, 4, 5].map((star) => (
        <Star
          key={star}
          size={size}
          className={
            star <= rounded
              ? "fill-amber-400 text-amber-400"
              : "fill-gray-100 text-gray-200"
          }
        />
      ))}
    </div>
  );
}

export default function CustomerReviews({
  productId,
  initialReviews,
  summary,
  reviewsError,
}: CustomerReviewsProps) {
  const { user, token, isAuthenticated } = useAuth();

  // Local reviews and summary state to allow optimistic updates upon review submission or deletion
  const [reviewsList, setReviewsList] = useState<BackendReview[]>(initialReviews);
  const [localSummary, setLocalSummary] = useState<ProductRatingSummary | null>(summary);

  const [sortBy, setSortBy] = useState<"recent" | "highest" | "lowest">("recent");
  const [currentPage, setCurrentPage] = useState<number>(1);

  // Review submission state
  const [newRating, setNewRating] = useState<number>(5);
  const [hoverRating, setHoverRating] = useState<number | null>(null);
  const [newComment, setNewComment] = useState<string>("");
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [formSuccess, setFormSuccess] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<number | null>(null);

  // Determine if the current customer already reviewed this product
  const customerExistingReview = useMemo(() => {
    if (!user) return null;
    return reviewsList.find((r) => r.userId === user.id);
  }, [user, reviewsList]);

  // Overall database rating summary (reusing Stage 6.3 backend aggregation)
  const reviewCount = localSummary !== null ? localSummary.reviewCount : reviewsList.length;
  const averageRating =
    localSummary !== null && localSummary.averageRating !== null
      ? localSummary.averageRating
      : reviewCount > 0
        ? reviewsList.reduce((sum, r) => sum + r.rating, 0) / reviewsList.length
        : null;
  const distribution = localSummary?.ratingDistribution || null;
  const hasReviews = reviewCount > 0;

  // Client-side sorting (does not modify database or overall summary)
  const sortedReviews = useMemo(() => {
    const list = [...reviewsList];
    switch (sortBy) {
      case "highest":
        list.sort((a, b) => {
          if (b.rating !== a.rating) return b.rating - a.rating;
          const timeA = new Date(a.createdAt).getTime() || 0;
          const timeB = new Date(b.createdAt).getTime() || 0;
          return timeB - timeA;
        });
        break;
      case "lowest":
        list.sort((a, b) => {
          if (a.rating !== b.rating) return a.rating - b.rating;
          const timeA = new Date(a.createdAt).getTime() || 0;
          const timeB = new Date(b.createdAt).getTime() || 0;
          return timeB - timeA;
        });
        break;
      case "recent":
      default:
        list.sort((a, b) => {
          const timeA = new Date(a.createdAt).getTime() || 0;
          const timeB = new Date(b.createdAt).getTime() || 0;
          return timeB - timeA;
        });
        break;
    }
    return list;
  }, [reviewsList, sortBy]);

  // Client-side pagination (5 reviews per page)
  const totalPages = Math.max(1, Math.ceil(sortedReviews.length / REVIEWS_PER_PAGE));
  const startIndex = (currentPage - 1) * REVIEWS_PER_PAGE;
  const endIndex = Math.min(startIndex + REVIEWS_PER_PAGE, sortedReviews.length);
  const paginatedReviews = sortedReviews.slice(startIndex, endIndex);

  const handleSortChange = (newSort: "recent" | "highest" | "lowest") => {
    setSortBy(newSort);
    setCurrentPage(1);
  };

  // Handle Review Submission
  async function handleSubmitReview(e: React.FormEvent) {
    e.preventDefault();
    if (!productId || !token || !user) return;

    setFormError(null);
    setFormSuccess(null);
    setIsSubmitting(true);

    try {
      const createdReview = await createProductReview(
        productId,
        {
          rating: newRating,
          comment: newComment.trim() || undefined,
        },
        token
      );

      // Optimistically append new review to list
      const updatedList = [createdReview, ...reviewsList];
      setReviewsList(updatedList);

      // Recalculate local summary
      const newCount = reviewCount + 1;
      const newTotal =
        (averageRating !== null ? averageRating * reviewCount : 0) + createdReview.rating;
      const newAvg = Number((newTotal / newCount).toFixed(1));

      const newDist = distribution
        ? {
            ...distribution,
            [String(createdReview.rating)]:
              (distribution[String(createdReview.rating) as keyof typeof distribution] || 0) + 1,
          }
        : { '1': 0, '2': 0, '3': 0, '4': 0, '5': 0, [String(createdReview.rating)]: 1 };

      setLocalSummary({
        productId,
        averageRating: newAvg,
        reviewCount: newCount,
        ratingDistribution: newDist,
      });

      setNewComment("");
      setFormSuccess("Thank you! Your verified customer review has been posted.");
    } catch (err: unknown) {
      setFormError(err instanceof Error ? err.message : "Failed to submit review.");
    } finally {
      setIsSubmitting(false);
    }
  }

  // Handle Review Deletion by owner
  async function handleDeleteReview(reviewId: number) {
    if (!token || deletingId) return;

    const confirmed = window.confirm(
      "Are you sure you want to remove your customer review?"
    );
    if (!confirmed) return;

    setDeletingId(reviewId);

    try {
      await deleteProductReview(reviewId, token);

      const target = reviewsList.find((r) => r.id === reviewId);
      const updatedList = reviewsList.filter((r) => r.id !== reviewId);
      setReviewsList(updatedList);

      if (target) {
        const newCount = Math.max(0, reviewCount - 1);
        let newAvg: number | null = null;
        if (newCount > 0 && averageRating !== null) {
          const newTotal = averageRating * reviewCount - target.rating;
          newAvg = Number((newTotal / newCount).toFixed(1));
        }

        const newDist = distribution
          ? {
              ...distribution,
              [String(target.rating)]: Math.max(
                0,
                (distribution[String(target.rating) as keyof typeof distribution] || 0) - 1
              ),
            }
          : { '1': 0, '2': 0, '3': 0, '4': 0, '5': 0 };

        setLocalSummary({
          productId: productId || 0,
          averageRating: newAvg,
          reviewCount: newCount,
          ratingDistribution: newDist,
        });
      }

      setFormSuccess(null);
    } catch (err: unknown) {
      alert(err instanceof Error ? err.message : "Failed to delete review.");
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <section className="mt-8 rounded-3xl border border-gray-200 bg-white p-6 sm:p-8">
      {/* SECTION HEADER */}
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-gray-950">
            Customer reviews
          </h2>

          <p className="mt-1 text-sm text-gray-500">
            {hasReviews
              ? `Based on ${reviewCount} customer ${reviewCount === 1 ? "review" : "reviews"}`
              : "0 reviews"}
          </p>
        </div>

        {hasReviews && averageRating !== null && (
          <div className="text-left sm:text-right">
            <div className="flex items-center sm:justify-end gap-1.5">
              <span className="text-2xl font-bold text-gray-950">
                {averageRating.toFixed(1)}
              </span>
              <span className="text-sm font-semibold text-amber-500">★</span>
            </div>
            <p className="text-xs text-gray-500">Overall rating</p>
          </div>
        )}
      </div>

      {/* ERROR NOTICE (If review API failed) */}
      {reviewsError && (
        <div className="mt-6 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          <p className="font-semibold">Unable to load customer reviews</p>
          <p className="mt-1 text-xs text-red-600">
            {reviewsError}. Product specifications and ordering remain fully functional.
          </p>
        </div>
      )}

      {/* ================================================= */}
      {/* RATING SUMMARY AND DISTRIBUTION (Stage 6.3 Aggregation) */}
      {/* ================================================= */}
      <div className="mt-6 rounded-2xl border border-gray-100 bg-gray-50/70 p-6 sm:p-8">
        <div className="grid grid-cols-1 gap-8 md:grid-cols-[240px_1fr] md:items-center">
          {/* Left Column: Overall Rating */}
          <div className="flex flex-col items-center justify-center border-b border-gray-200/70 pb-6 text-center md:border-b-0 md:border-r md:pb-0 md:pr-8">
            {hasReviews && averageRating !== null ? (
              <>
                <div className="flex items-baseline gap-1.5">
                  <span className="text-4xl sm:text-5xl font-extrabold text-gray-950">
                    {averageRating.toFixed(1)}
                  </span>
                  <span className="text-base sm:text-lg font-semibold text-gray-400">
                    / 5
                  </span>
                </div>

                <div className="mt-2.5">
                  <StarRating rating={averageRating} size={20} />
                </div>

                <p className="mt-2 text-xs font-medium text-gray-500">
                  {reviewCount} customer {reviewCount === 1 ? "rating" : "ratings"}
                </p>
              </>
            ) : (
              <>
                <div className="text-2xl sm:text-3xl font-bold text-gray-400">
                  No ratings yet
                </div>
                <div className="mt-2.5">
                  <StarRating rating={0} size={20} />
                </div>
                <p className="mt-2 text-xs font-medium text-gray-400">
                  0 customer reviews
                </p>
              </>
            )}
          </div>

          {/* Right Column: Rating Distribution Bars (5 stars to 1 star) */}
          <div className="space-y-2.5">
            {[5, 4, 3, 2, 1].map((star) => {
              const count = distribution
                ? distribution[String(star) as keyof typeof distribution] || 0
                : 0;
              const percentage =
                reviewCount > 0 ? Math.round((count / reviewCount) * 100) : 0;

              return (
                <div key={star} className="flex items-center gap-3 text-xs sm:text-sm">
                  {/* Star Label */}
                  <div className="flex w-16 shrink-0 items-center gap-1 font-medium text-gray-600">
                    <span>{star}</span>
                    <Star size={13} className="fill-amber-400 text-amber-400" />
                    <span className="text-gray-400 text-xs">
                      star{star > 1 ? "s" : ""}
                    </span>
                  </div>

                  {/* Progress Bar Track & Fill */}
                  <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-gray-200/80">
                    <div
                      className={`h-full rounded-full transition-all duration-500 ${
                        percentage > 0 ? "bg-amber-400" : "bg-transparent"
                      }`}
                      style={{ width: `${percentage}%` }}
                    />
                  </div>

                  {/* Count & Percentage */}
                  <div className="w-20 shrink-0 text-right text-xs text-gray-500 font-medium">
                    <span className="text-gray-900 font-semibold">{count}</span>
                    <span className="text-gray-400 ml-1">({percentage}%)</span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* ================================================= */}
      {/* AUTHENTICATED REVIEW SUBMISSION / CALLOUT */}
      {/* ================================================= */}
      {productId && (
        <div className="mt-8 rounded-2xl border border-violet-100 bg-violet-50/40 p-6 sm:p-7">
          {isAuthenticated && user ? (
            customerExistingReview ? (
              /* Already reviewed by this customer */
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="rounded-full bg-violet-600 px-2.5 py-0.5 text-[11px] font-semibold text-white">
                      Your Feedback
                    </span>
                    <h3 className="text-sm font-bold text-gray-950">
                      You have reviewed this product
                    </h3>
                  </div>
                  <p className="mt-1 text-xs text-gray-600">
                    Rated {customerExistingReview.rating} ★ on{" "}
                    {formatReviewDate(customerExistingReview.createdAt)}.
                  </p>
                </div>

                <button
                  type="button"
                  disabled={deletingId === customerExistingReview.id}
                  onClick={() => handleDeleteReview(customerExistingReview.id)}
                  className="inline-flex items-center gap-1.5 self-start rounded-xl border border-red-200 bg-white px-3 py-1.5 text-xs font-semibold text-red-600 transition hover:bg-red-50 disabled:opacity-50"
                >
                  <Trash2 size={14} />
                  <span>
                    {deletingId === customerExistingReview.id
                      ? "Removing..."
                      : "Remove My Review"}
                  </span>
                </button>
              </div>
            ) : (
              /* Submission Form */
              <div>
                <h3 className="text-base font-bold text-gray-950">
                  Write a Customer Review
                </h3>
                <p className="mt-1 text-xs text-gray-500">
                  Share your authentic experience as{" "}
                  <strong className="text-gray-800">{user.name}</strong>.
                </p>

                {formError && (
                  <div className="mt-4 rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-700">
                    {formError}
                  </div>
                )}

                {formSuccess && (
                  <div className="mt-4 rounded-xl border border-green-200 bg-green-50 p-3 text-xs text-green-700">
                    {formSuccess}
                  </div>
                )}

                <form onSubmit={handleSubmitReview} className="mt-4 space-y-4">
                  {/* Rating Picker */}
                  <div>
                    <label className="block text-xs font-semibold text-gray-700 mb-1.5">
                      Your Rating:
                    </label>
                    <div className="flex items-center gap-1">
                      {[1, 2, 3, 4, 5].map((star) => (
                        <button
                          key={star}
                          type="button"
                          onMouseEnter={() => setHoverRating(star)}
                          onMouseLeave={() => setHoverRating(null)}
                          onClick={() => setNewRating(star)}
                          className="p-1 transition hover:scale-110"
                          aria-label={`Rate ${star} star${star > 1 ? "s" : ""}`}
                        >
                          <Star
                            size={24}
                            className={
                              star <= (hoverRating ?? newRating)
                                ? "fill-amber-400 text-amber-400"
                                : "fill-gray-100 text-gray-300"
                            }
                          />
                        </button>
                      ))}
                      <span className="ml-2 text-xs font-bold text-gray-700">
                        {hoverRating ?? newRating} of 5 stars
                      </span>
                    </div>
                  </div>

                  {/* Comment Textarea */}
                  <div>
                    <label
                      htmlFor="review-comment"
                      className="block text-xs font-semibold text-gray-700 mb-1.5"
                    >
                      Written Review (Optional):
                    </label>
                    <textarea
                      id="review-comment"
                      rows={3}
                      value={newComment}
                      onChange={(e) => setNewComment(e.target.value)}
                      placeholder="What did you like or dislike about this product? How was the build quality?"
                      className="w-full rounded-xl border border-gray-200 bg-white p-3 text-xs text-gray-900 outline-none transition focus:border-violet-600 focus:ring-1 focus:ring-violet-600"
                    />
                  </div>

                  {/* Submit Button */}
                  <div className="flex justify-end">
                    <button
                      type="submit"
                      disabled={isSubmitting}
                      className="inline-flex items-center gap-2 rounded-xl bg-violet-600 px-5 py-2.5 text-xs font-semibold text-white transition hover:bg-violet-700 disabled:opacity-50"
                    >
                      {isSubmitting ? (
                        <>
                          <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-white border-t-transparent" />
                          <span>Submitting...</span>
                        </>
                      ) : (
                        <>
                          <Send size={14} />
                          <span>Submit Review</span>
                        </>
                      )}
                    </button>
                  </div>
                </form>
              </div>
            )
          ) : (
            /* Logged Out Banner */
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white text-violet-600 shadow-sm border border-violet-100">
                  <Lock size={18} />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-gray-950">
                    Have you purchased or used this product?
                  </h3>
                  <p className="mt-0.5 text-xs text-gray-600">
                    Sign in to your Shoply account to submit a customer review and rating.
                  </p>
                </div>
              </div>

              <Link
                href={`/login?redirect=/products/${productId}`}
                className="inline-flex items-center justify-center rounded-xl bg-gray-950 px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-violet-600 shrink-0"
              >
                Sign in to review
              </Link>
            </div>
          )}
        </div>
      )}

      {/* ================================================= */}
      {/* SORTING CONTROLS */}
      {/* ================================================= */}
      <div className="mt-8 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between border-b border-gray-100 pb-5">
        <div>
          <h3 className="text-lg font-bold text-gray-950">
            Customer Feedback ({sortedReviews.length})
          </h3>
          <p className="text-xs text-gray-500 mt-0.5">
            {sortedReviews.length > 0
              ? `Showing page ${currentPage} of ${totalPages}`
              : "No reviews to display"}
          </p>
        </div>

        {sortedReviews.length > 0 && (
          <div className="flex items-center gap-2.5">
            <label
              htmlFor="review-sort"
              className="text-xs font-semibold text-gray-600 whitespace-nowrap"
            >
              Sort by:
            </label>
            <select
              id="review-sort"
              value={sortBy}
              onChange={(e) =>
                handleSortChange(e.target.value as "recent" | "highest" | "lowest")
              }
              className="rounded-xl border border-gray-200 bg-white px-3 py-2 text-xs font-semibold text-gray-800 shadow-sm outline-none transition focus:border-violet-500 focus:ring-1 focus:ring-violet-500"
            >
              <option value="recent">Most Recent</option>
              <option value="highest">Highest Rating</option>
              <option value="lowest">Lowest Rating</option>
            </select>
          </div>
        )}
      </div>

      {/* ================================================= */}
      {/* REVIEWS LIST OR EMPTY STATE */}
      {/* ================================================= */}
      <div className="mt-6 space-y-4">
        {paginatedReviews.length > 0 ? (
          paginatedReviews.map((review) => {
            const reviewerName = review.user?.name || "Customer";
            const initials = getInitials(reviewerName);
            const avatarColor = getAvatarColor(reviewerName);
            const formattedDate = formatReviewDate(review.createdAt);
            const isOwner = user && review.userId === user.id;

            return (
              <article
                key={review.id}
                className="rounded-2xl border border-gray-100 bg-gray-50/50 p-5 sm:p-6 transition hover:border-gray-200"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  {/* Reviewer Info with Initials Avatar */}
                  <div className="flex items-center gap-3">
                    <div
                      className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-xs font-bold ${avatarColor.bg} ${avatarColor.text}`}
                      aria-label={`${reviewerName} avatar`}
                    >
                      {initials}
                    </div>

                    <div>
                      <div className="flex items-center gap-2">
                        <h4 className="font-semibold text-gray-950 text-sm sm:text-base">
                          {reviewerName}
                        </h4>
                        {isOwner && (
                          <span className="rounded-full bg-violet-100 px-2 py-0.5 text-[10px] font-bold text-violet-700">
                            Your Review
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-gray-400 mt-0.5">
                        {formattedDate}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    {/* Star Rating Visualization */}
                    <div className="flex items-center gap-1.5 rounded-lg border border-amber-100 bg-amber-50/80 px-2.5 py-1">
                      <StarRating rating={review.rating} size={14} />
                      <span className="ml-1 text-xs font-bold text-amber-700">
                        {review.rating}.0
                      </span>
                    </div>

                    {/* Owner Delete Button */}
                    {isOwner && (
                      <button
                        type="button"
                        onClick={() => handleDeleteReview(review.id)}
                        disabled={deletingId === review.id}
                        aria-label="Delete your review"
                        className="flex h-8 w-8 items-center justify-center rounded-lg border border-gray-200 bg-white text-gray-400 transition hover:border-red-200 hover:text-red-500"
                      >
                        <Trash2 size={14} />
                      </button>
                    )}
                  </div>
                </div>

                {/* Review Comment */}
                {review.comment && (
                  <p className="mt-3.5 text-sm leading-6 text-gray-700 whitespace-pre-line">
                    {review.comment}
                  </p>
                )}
              </article>
            );
          })
        ) : !reviewsError ? (
          /* EMPTY STATE */
          <div className="rounded-2xl border border-dashed border-gray-200 bg-gray-50/60 p-8 sm:p-12 text-center">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-violet-50 text-violet-600 mb-4">
              <MessageSquare className="h-6 w-6" />
            </div>
            <h4 className="text-lg font-bold text-gray-900">No reviews yet</h4>
            <p className="mt-2 text-sm text-gray-500 max-w-md mx-auto">
              Be the first customer to share your experience with this product. Once customer reviews are submitted, they will appear here.
            </p>
            <div className="mt-4 inline-flex items-center gap-2 rounded-full bg-white px-3.5 py-1 border border-gray-200 text-xs font-medium text-gray-600 shadow-sm">
              <span>0 reviews</span>
              <span>•</span>
              <span>No ratings yet</span>
            </div>
          </div>
        ) : null}
      </div>

      {/* ================================================= */}
      {/* PAGINATION CONTROLS */}
      {/* ================================================= */}
      {totalPages > 1 && (
        <div className="mt-8 flex flex-col items-center justify-between gap-4 border-t border-gray-100 pt-6 sm:flex-row">
          <p className="text-xs text-gray-500">
            Showing <span className="font-semibold text-gray-900">{startIndex + 1}</span>–
            <span className="font-semibold text-gray-900">{endIndex}</span> of{" "}
            <span className="font-semibold text-gray-900">{sortedReviews.length}</span> reviews
          </p>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={currentPage === 1}
              onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
              aria-label="Previous page"
              className="flex h-9 w-9 items-center justify-center rounded-lg border border-gray-200 bg-white text-gray-700 transition hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-40"
            >
              <ChevronLeft size={16} />
            </button>

            {Array.from({ length: totalPages }, (_, i) => i + 1).map((page) => (
              <button
                key={page}
                type="button"
                onClick={() => setCurrentPage(page)}
                aria-label={`Page ${page}`}
                className={`h-9 min-w-[36px] rounded-lg px-2 text-xs font-semibold transition ${
                  currentPage === page
                    ? "bg-gray-950 text-white shadow-sm"
                    : "border border-gray-200 bg-white text-gray-700 hover:bg-gray-50"
                }`}
              >
                {page}
              </button>
            ))}

            <button
              type="button"
              disabled={currentPage === totalPages}
              onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
              aria-label="Next page"
              className="flex h-9 w-9 items-center justify-center rounded-lg border border-gray-200 bg-white text-gray-700 transition hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-40"
            >
              <ChevronRight size={16} />
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
