import { normalizeProductImageSrc } from "./imageHelpers";

export type Product = {
  id: number;
  name: string;
  title?: string;
  description?: string | null;
  category: string;
  categoryId?: number | null;
  price: number;
  originalPrice: number;
  discountPercentage?: number;
  rating: number;
  reviews: number;
  averageRating?: number | null;
  reviewCount?: number;
  image: string;
  imageUrl?: string | null;
  thumbnail?: string;
  images?: string[];
  stock: number;
  badge?: string;
  brand?: string | null;
  sku?: string | null;
  shippingInformation?: string | null;
  warrantyInformation?: string | null;
  returnPolicy?: string | null;
  minimumOrderQuantity?: number;
  dimensions?: {
    width: number;
    height: number;
    depth: number;
  } | null;
  weight?: number | null;
  tags?: string[];
};

function getBackendUrl(): string {
  return process.env.NEXT_PUBLIC_BACKEND_URL || "http://localhost:3000";
}

interface BackendCategoryPayload {
  id?: number | null;
  name?: string | null;
}

interface BackendProductPayload {
  id: number;
  name: string;
  description?: string | null;
  category?: BackendCategoryPayload | string | null;
  categoryId?: number | null;
  price: number | string;
  originalPrice?: number | string | null;
  averageRating?: number | null;
  reviewCount?: number | null;
  imageUrl?: string | null;
  stock?: number | null;
}

/**
 * Maps raw PostgreSQL Product record from NestJS API to frontend Product interface.
 * Preserves the actual database primary key `id` without modification.
 */
function mapBackendProduct(item: BackendProductPayload): Product {
  const numPrice =
    typeof item.price === "number"
      ? item.price
      : parseFloat(String(item.price || 0));

  const numOriginalPrice =
    item.originalPrice !== null && item.originalPrice !== undefined
      ? typeof item.originalPrice === "number"
        ? item.originalPrice
        : parseFloat(String(item.originalPrice))
      : numPrice;

  const categoryName =
    typeof item.category === "object" && item.category !== null
      ? item.category.name || "General"
      : item.category || "General";

  const avgRating =
    typeof item.averageRating === "number" ? item.averageRating : null;
  const count =
    typeof item.reviewCount === "number" ? item.reviewCount : 0;

  const discountPercentage =
    numOriginalPrice > numPrice
      ? Math.round(((numOriginalPrice - numPrice) / numOriginalPrice) * 100)
      : 0;

  const imgPath = normalizeProductImageSrc(item.imageUrl);
  const resolvedCategoryId =
    item.categoryId ??
    (typeof item.category === "object" && item.category !== null
      ? item.category.id ?? null
      : null);
  const resolvedStock = typeof item.stock === "number" ? item.stock : 0;

  return {
    id: item.id,
    name: item.name,
    title: item.name,
    category: categoryName,
    categoryId: resolvedCategoryId,
    price: numPrice,
    originalPrice: numOriginalPrice,
    discountPercentage,
    rating: avgRating ?? 0,
    reviews: count,
    averageRating: avgRating,
    reviewCount: count,
    image: imgPath,
    imageUrl: imgPath,
    thumbnail: imgPath,
    images: [imgPath],
    stock: resolvedStock,
    badge:
      resolvedStock === 0
        ? "Out of Stock"
        : resolvedStock <= 5
          ? "Almost Gone"
          : undefined,
    description:
      item.description ||
      "High-quality product crafted for durability and everyday use.",
    brand: categoryName,
    sku: `SHP-${item.id.toString().padStart(5, "0")}`,
    shippingInformation: "Free delivery within 2-4 business days across India.",
    warrantyInformation: "1 year manufacturer warranty included.",
    returnPolicy: "7-day return and exchange policy.",
    minimumOrderQuantity: 1,
    weight: 250,
    dimensions: { width: 15, height: 20, depth: 8 },
  };
}

/**
 * Fetch all products from PostgreSQL database via NestJS backend.
 * Reuses Stage 6.3 pre-aggregated averageRating and reviewCount.
 */
export async function getProducts(): Promise<Product[]> {
  try {
    const res = await fetch(`${getBackendUrl()}/products`, {
      cache: "no-store",
    });

    if (res.ok) {
      const data = await res.json();
      if (Array.isArray(data) && data.length > 0) {
        return data.map(mapBackendProduct);
      }
    }
  } catch (err) {
    console.error("Failed to fetch products from backend:", err);
  }

  return [];
}

/**
 * Fetch a single product from PostgreSQL database via NestJS backend by primary key `id`.
 * Returns null if the product does not exist in the database (never falls back to unrelated DummyJSON products).
 */
export async function getProductById(id: string | number): Promise<Product | null> {
  const numericId = typeof id === "number" ? id : parseInt(id, 10);
  if (isNaN(numericId)) {
    return null;
  }

  try {
    const res = await fetch(`${getBackendUrl()}/products/${numericId}`, {
      cache: "no-store",
    });

    if (res.ok) {
      const item = await res.json();
      return mapBackendProduct(item);
    }
  } catch (err) {
    console.error(`Failed to fetch product ${numericId} from backend:`, err);
  }

  return null;
}

export { getStoreCategories, type Category } from "./categoryService";
