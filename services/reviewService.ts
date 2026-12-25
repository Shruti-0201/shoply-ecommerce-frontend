export interface BackendUser {
  id: number;
  name: string;
  email: string;
  createdAt: string;
}

export interface BackendReview {
  id: number;
  rating: number;
  comment: string | null;
  productId: number;
  userId: number;
  createdAt: string;
  updatedAt: string;
  user: BackendUser;
}

export interface RatingDistribution {
  '1': number;
  '2': number;
  '3': number;
  '4': number;
  '5': number;
}

export interface ProductRatingSummary {
  productId: number;
  averageRating: number | null;
  reviewCount: number;
  ratingDistribution: RatingDistribution;
}

export interface ReviewFetchResult {
  reviews: BackendReview[];
  error: string | null;
}

export interface SummaryFetchResult {
  summary: ProductRatingSummary | null;
  error: string | null;
}

function getBackendUrl(): string {
  return process.env.NEXT_PUBLIC_BACKEND_URL || "http://localhost:3000";
}

/**
 * Fetch genuine customer reviews for a product from PostgreSQL via the NestJS Review API.
 * Endpoint: GET /reviews/products/:productId
 */
export async function fetchProductReviews(
  productId: string | number
): Promise<ReviewFetchResult> {
  const numericId = typeof productId === "string" ? parseInt(productId, 10) : productId;
  if (!numericId || isNaN(numericId)) {
    return { reviews: [], error: "Invalid product ID" };
  }

  try {
    const res = await fetch(`${getBackendUrl()}/reviews/products/${numericId}`, {
      cache: "no-store",
    });

    if (res.ok) {
      const data = await res.json();
      if (Array.isArray(data)) {
        return { reviews: data, error: null };
      }
      return { reviews: [], error: null };
    }

    if (res.status === 404) {
      // Product may not exist yet in PostgreSQL database or has no reviews
      return { reviews: [], error: null };
    }

    return {
      reviews: [],
      error: `Failed to load reviews (Server responded with status ${res.status})`,
    };
  } catch (err: unknown) {
    return {
      reviews: [],
      error: err instanceof Error ? err.message : "Failed to reach review service",
    };
  }
}

/**
 * Fetch dynamic product rating summary from PostgreSQL aggregation via the Stage 6.3 summary endpoint.
 * Endpoint: GET /reviews/products/:productId/summary
 */
export async function fetchProductRatingSummary(
  productId: string | number
): Promise<SummaryFetchResult> {
  const numericId = typeof productId === "string" ? parseInt(productId, 10) : productId;
  if (!numericId || isNaN(numericId)) {
    return { summary: null, error: "Invalid product ID" };
  }

  try {
    const res = await fetch(`${getBackendUrl()}/reviews/products/${numericId}/summary`, {
      cache: "no-store",
    });

    if (res.ok) {
      const data: ProductRatingSummary = await res.json();
      return { summary: data, error: null };
    }

    if (res.status === 404) {
      return { summary: null, error: null };
    }

    return {
      summary: null,
      error: `Failed to load rating summary (Server responded with status ${res.status})`,
    };
  } catch (err: unknown) {
    return {
      summary: null,
      error:
        err instanceof Error
          ? err.message
          : "Failed to reach review summary service",
    };
  }
}

export interface CreateReviewPayload {
  rating: number;
  comment?: string;
}

/**
 * Submit a customer review for a product.
 * Requires authenticated customer JWT Bearer token.
 * Never sends userId from client: identity is extracted by backend from verified JWT.
 * Endpoint: POST /reviews/products/:productId
 */
export async function createProductReview(
  productId: number,
  payload: CreateReviewPayload,
  token: string
): Promise<BackendReview> {
  const res = await fetch(`${getBackendUrl()}/reviews/products/${productId}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({
      rating: payload.rating,
      comment: payload.comment ? payload.comment.trim() : undefined,
    }),
  });

  const data = await res.json();

  if (!res.ok) {
    const errorMsg =
      Array.isArray(data.message)
        ? data.message.join(", ")
        : data.message || "Failed to submit review.";
    throw new Error(errorMsg);
  }

  return data as BackendReview;
}

/**
 * Delete a customer review.
 * Requires authenticated customer JWT Bearer token.
 * Backend verifies review ownership.
 * Endpoint: DELETE /reviews/:id
 */
export async function deleteProductReview(
  reviewId: number,
  token: string
): Promise<{ message: string }> {
  const res = await fetch(`${getBackendUrl()}/reviews/${reviewId}`, {
    method: "DELETE",
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });

  const data = await res.json();

  if (!res.ok) {
    const errorMsg = data.message || "Failed to delete review.";
    throw new Error(errorMsg);
  }

  return data;
}
