export interface Category {
  id: number;
  name: string;
  description?: string | null;
  createdAt?: string;
  _count?: {
    products?: number;
  };
}

function getBackendUrl(): string {
  return process.env.NEXT_PUBLIC_BACKEND_URL || "http://localhost:3000";
}

/**
 * Fetch all categories from PostgreSQL database via NestJS public API.
 * Uses cache: "no-store" to ensure newly added, updated, or deleted categories
 * in PostgreSQL are immediately reflected without stale client/server caching.
 */
export async function getStoreCategories(): Promise<Category[]> {
  try {
    const res = await fetch(`${getBackendUrl()}/categories`, {
      cache: "no-store",
    });

    if (res.ok) {
      const data = await res.json();
      if (Array.isArray(data)) {
        return data;
      }
    }
  } catch (err) {
    console.error("Failed to fetch store categories from backend:", err);
  }

  return [];
}
