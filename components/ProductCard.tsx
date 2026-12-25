"use client";

import { useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { Heart, ShoppingCart, Star } from "lucide-react";
import { useWishlist } from "@/context/Wishlist";
import { useCart } from "@/context/CartContext";
import type { Product } from "@/data/products";
import { normalizeProductImageSrc, PRODUCT_PLACEHOLDER_IMAGE } from "@/services/imageHelpers";

type ProductCardProps = {
  product: Product;
};

export default function ProductCard({ product }: ProductCardProps) {
  const { addToWishlist, removeFromWishlist, isInWishlist } = useWishlist();
  const { addToCart } = useCart();

  const [isAddedToCart, setIsAddedToCart] = useState(false);
  const [stockError, setStockError] = useState<string | null>(null);
  const [wishlistNotice, setWishlistNotice] = useState<string | null>(null);
  const wishlisted = isInWishlist(product.id);

  // 1. Image handling with graceful fallback
  const initialImage = normalizeProductImageSrc(product.imageUrl || product.image);
  const [failedImageSrc, setFailedImageSrc] = useState<string | null>(null);
  const imgSrc =
    failedImageSrc === initialImage ? PRODUCT_PLACEHOLDER_IMAGE : initialImage;

  const handleImageError = () => {
    setFailedImageSrc(initialImage);
  };

  // 2. Category parsing (supports both string and { name: string } object from backend)
  const categoryName =
    typeof product.category === "object" && product.category !== null
      ? product.category.name
      : product.category || "";

  // 3. Price & Discount calculation
  const numPrice =
    typeof product.price === "number"
      ? product.price
      : parseFloat(String(product.price || 0));

  const numOriginalPrice =
    product.originalPrice !== null && product.originalPrice !== undefined
      ? typeof product.originalPrice === "number"
        ? product.originalPrice
        : parseFloat(String(product.originalPrice))
      : null;

  const hasValidOriginalPrice =
    numOriginalPrice !== null && !isNaN(numOriginalPrice) && numOriginalPrice > 0;
  const hasDiscount = hasValidOriginalPrice && numOriginalPrice > numPrice;

  let discountPercentage = 0;
  if (hasDiscount && numOriginalPrice > 0) {
    discountPercentage = Math.round(
      ((numOriginalPrice - numPrice) / numOriginalPrice) * 100
    );
  }

  // 4. Badges (genuine stock or verified non-fabricated badge)
  let displayBadge: string | null = null;
  if (product.badge && product.badge !== "Popular") {
    displayBadge = product.badge;
  } else if (typeof product.stock === "number") {
    if (product.stock === 0) {
      displayBadge = "Out of Stock";
    } else if (product.stock > 0 && product.stock <= 5) {
      displayBadge = "Almost Gone";
    }
  }

  // 5. Rating & Reviews (Reusing Stage 6.3 backend fields: averageRating and reviewCount)
  const hasBackendRatingFields =
    product.averageRating !== undefined || product.reviewCount !== undefined;

  const ratingValue: number | null = hasBackendRatingFields
    ? typeof product.averageRating === "number" && product.averageRating > 0
      ? product.averageRating
      : null
    : typeof product.rating === "number" && product.rating > 0
      ? product.rating
      : null;

  const reviewCount: number = hasBackendRatingFields
    ? typeof product.reviewCount === "number"
      ? product.reviewCount
      : 0
    : typeof product.reviews === "number"
      ? product.reviews
      : Array.isArray(product.reviews)
        ? (product.reviews as unknown[]).length
        : 0;

  // Genuine rating is valid only when ratingValue > 0 and reviewCount > 0
  const hasRating = ratingValue !== null && ratingValue > 0 && reviewCount > 0;

  // 6. Action handlers
  const handleWishlistToggle = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();

    if (wishlisted) {
      removeFromWishlist(product.id);
      setWishlistNotice("Removed from wishlist");
    } else {
      addToWishlist({
        id: product.id,
        title: product.name,
        price: numPrice,
        thumbnail: imgSrc,
      });
      setWishlistNotice("Saved to wishlist");
    }

    setTimeout(() => {
      setWishlistNotice(null);
    }, 1500);
  };

  const handleAddToCart = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();

    setStockError(null);
    const result = addToCart({
      id: product.id,
      title: product.name,
      price: numPrice,
      thumbnail: imgSrc,
      stock: typeof product.stock === "number" ? product.stock : undefined,
    });

    if (!result.added) {
      setStockError(result.error || "Cannot add more than available stock.");
      setTimeout(() => {
        setStockError(null);
      }, 2500);
      return;
    }

    setIsAddedToCart(true);
    setTimeout(() => {
      setIsAddedToCart(false);
    }, 1500);
  };

  const isOutOfStock = typeof product.stock === "number" && product.stock === 0;

  return (
    <article className="group relative overflow-hidden rounded-2xl border border-gray-200 bg-white transition duration-300 hover:-translate-y-1 hover:shadow-xl">
      {/* Wishlist Button */}
      <button
        type="button"
        aria-label={wishlisted ? "Remove from wishlist" : "Add to wishlist"}
        title={wishlisted ? "Remove from wishlist" : "Add to wishlist"}
        onClick={handleWishlistToggle}
        className={`absolute right-3 top-3 z-10 flex h-9 w-9 items-center justify-center rounded-full bg-white/90 shadow-sm backdrop-blur transition ${
          wishlisted
            ? "text-red-500"
            : "text-gray-700 hover:bg-white hover:text-red-500"
        }`}
      >
        <Heart size={18} className={wishlisted ? "fill-current" : ""} />
      </button>

      {wishlistNotice && (
        <span
          role="status"
          aria-live="polite"
          className="absolute right-14 top-4 z-10 rounded-full bg-gray-900/90 px-2.5 py-1 text-[11px] font-medium text-white shadow-sm"
        >
          {wishlistNotice}
        </span>
      )}

      {/* Badge */}
      {displayBadge && (
        <span className="absolute left-3 top-3 z-10 rounded-full bg-gray-950 px-3 py-1 text-xs font-semibold text-white">
          {displayBadge}
        </span>
      )}

      {/* Clickable Product Area */}
      <Link href={`/products/${product.id}`}>
        {/* Square Image Container */}
        <div className="relative aspect-square overflow-hidden bg-gray-100">
          <Image
            src={imgSrc}
            alt={product.name}
            fill
            sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 25vw"
            unoptimized
            onError={handleImageError}
            className="object-cover transition duration-500 group-hover:scale-105"
          />
        </div>

        {/* Content */}
        <div className="p-4">
          {/* Category */}
          {categoryName && (
            <p className="text-xs font-medium uppercase tracking-wide text-gray-400">
              {categoryName}
            </p>
          )}

          {/* Product Name */}
          <h3 className="mt-1 line-clamp-1 font-semibold text-gray-900">
            {product.name}
          </h3>

          {/* Rating & Reviews */}
          {hasRating && ratingValue !== null ? (
            <div className="mt-2 flex items-center gap-1 text-sm">
              <Star size={15} className="fill-yellow-400 text-yellow-400" />
              <span className="font-medium">{ratingValue.toFixed(1)}</span>
              {reviewCount > 0 && (
                <span className="text-gray-400">
                  ({reviewCount.toLocaleString("en-IN")})
                </span>
              )}
            </div>
          ) : (
            <div className="mt-2 flex items-center gap-1 text-xs text-gray-400">
              <span>No reviews yet</span>
            </div>
          )}

          {/* Price */}
          <div className="mt-3 flex items-center gap-2">
            <span className="text-lg font-bold text-gray-950">
              ₹{numPrice.toLocaleString("en-IN")}
            </span>

            {hasDiscount && (
              <>
                <span className="text-sm text-gray-400 line-through">
                  ₹{numOriginalPrice!.toLocaleString("en-IN")}
                </span>

                <span className="text-xs font-semibold text-green-600">
                  {discountPercentage}% off
                </span>
              </>
            )}
          </div>
        </div>
      </Link>

      {/* Add to Cart Button */}
      <div className="px-4 pb-4">
        {stockError && (
          <p className="mb-2 text-[11px] font-medium text-red-600">
            {stockError}
          </p>
        )}
        <button
          type="button"
          onClick={handleAddToCart}
          disabled={isOutOfStock}
          className={`flex w-full items-center justify-center gap-2 rounded-xl py-3 text-sm font-semibold text-white transition ${
            isOutOfStock
              ? "cursor-not-allowed bg-gray-400"
              : isAddedToCart
                ? "bg-green-600"
                : "bg-gray-950 hover:bg-violet-600"
          }`}
        >
          <ShoppingCart size={17} />
          {isOutOfStock
            ? "Out of stock"
            : isAddedToCart
              ? "Added to cart"
              : "Add to cart"}
        </button>
      </div>
    </article>
  );
}
