/**
 * Pure helper utilities for Stage 7.8C: Admin Review Management UI.
 * Kept free of Next.js/browser globals so they can be unit-tested in Node.
 */

export function getAdminReviewDetailsHref(reviewId: number): string {
  return `/admin/reviews/${reviewId}`;
}

export function truncateReviewComment(
  comment: string | null | undefined,
  maxLength = 80
): string {
  const normalized = comment?.trim() ?? "";
  if (!normalized) {
    return "No comment provided";
  }
  if (normalized.length <= maxLength) {
    return normalized;
  }
  return `${normalized.slice(0, maxLength).trimEnd()}…`;
}

export interface AdminReviewQueryBuilderInput {
  page?: number;
  limit?: number;
  search?: string;
  rating?: number;
  productId?: number;
  sortBy?: "createdAt" | "rating";
  sortOrder?: "asc" | "desc";
}

export function buildAdminReviewsQueryString(
  params?: AdminReviewQueryBuilderInput
): string {
  const searchParams = new URLSearchParams();

  if (params?.page) searchParams.set("page", String(params.page));
  if (params?.limit) searchParams.set("limit", String(params.limit));
  if (params?.search && params.search.trim()) {
    searchParams.set("search", params.search.trim());
  }
  if (params?.rating !== undefined && params.rating !== null) {
    searchParams.set("rating", String(params.rating));
  }
  if (params?.productId !== undefined && params.productId !== null) {
    searchParams.set("productId", String(params.productId));
  }
  if (params?.sortBy) searchParams.set("sortBy", params.sortBy);
  if (params?.sortOrder) searchParams.set("sortOrder", params.sortOrder);

  return searchParams.toString();
}

export function getPostDeleteReviewPage(
  currentPage: number,
  currentPageItemCount: number
): number {
  if (currentPage > 1 && currentPageItemCount <= 1) {
    return currentPage - 1;
  }
  return currentPage;
}
