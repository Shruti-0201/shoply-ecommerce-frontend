/**
 * Centralized product image URL normalization and fallback helpers.
 * Ensures missing, bare-relative, or broken image paths cleanly resolve to
 * /products/placeholder.svg without triggering browser 404s or Next/Image errors.
 */

export const PRODUCT_PLACEHOLDER_IMAGE = "/products/placeholder.svg";

export function normalizeProductImageSrc(
  rawSrc: string | null | undefined
): string {
  if (typeof rawSrc !== "string") {
    return PRODUCT_PLACEHOLDER_IMAGE;
  }

  const trimmed = rawSrc.trim();
  if (!trimmed) {
    return PRODUCT_PLACEHOLDER_IMAGE;
  }

  if (
    trimmed.startsWith("https://") ||
    trimmed.startsWith("http://") ||
    trimmed.startsWith("data:image/")
  ) {
    return trimmed;
  }

  if (trimmed.startsWith("/products/")) {
    return trimmed;
  }

  if (trimmed.startsWith("products/")) {
    return `/${trimmed}`;
  }

  // Reject bare filenames or unmapped root paths (e.g., "smart-tv.jpg", "oil.jpg")
  return PRODUCT_PLACEHOLDER_IMAGE;
}
