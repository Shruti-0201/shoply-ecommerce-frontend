import Link from "next/link";
import Navbar from "@/components/Navbar";
import ProductActions from "@/components/ProductActions";
import ProductImage from "@/components/ProductImage";
import ProductWishlistButton from "@/components/ProductWishlistButton";
import CustomerReviews from "@/components/CustomerReviews";
import { normalizeProductImageSrc } from "@/services/imageHelpers";
import {
  fetchProductReviews,
  fetchProductRatingSummary,
  type BackendReview,
  type ProductRatingSummary,
} from "@/services/reviewService";
import { getProductById, type Product } from "@/services/productService";

type ProductPageProps = {
  params: Promise<{
    id: string;
  }>;
};

export default async function ProductPage({
  params,
}: ProductPageProps) {
  const { id } = await params;
  const numericId = parseInt(id, 10);

  // 1. Validate numeric ID
  if (isNaN(numericId) || numericId <= 0) {
    return (
      <div className="min-h-screen bg-gray-50">
        <Navbar />
        <div className="mx-auto max-w-7xl px-6 py-20 text-center">
          <h1 className="text-3xl font-bold text-gray-900">
            Product not found
          </h1>
          <p className="mt-3 text-gray-500">
            Invalid product identifier.
          </p>
          <div className="mt-6">
            <Link
              href="/products"
              className="inline-flex items-center rounded-xl bg-violet-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-violet-700 transition"
            >
              Browse all products
            </Link>
          </div>
        </div>
      </div>
    );
  }

  // 2. Fetch genuine product details from NestJS backend / PostgreSQL database
  const product: Product | null = await getProductById(numericId);

  if (!product) {
    return (
      <div className="min-h-screen bg-gray-50">
        <Navbar />
        <div className="mx-auto max-w-7xl px-6 py-20 text-center">
          <h1 className="text-3xl font-bold text-gray-900">
            Product not found
          </h1>
          <p className="mt-3 text-gray-500">
            We couldn&apos;t find a product with ID #{numericId}.
          </p>
          <div className="mt-6">
            <Link
              href="/products"
              className="inline-flex items-center rounded-xl bg-violet-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-violet-700 transition"
            >
              Browse all products
            </Link>
          </div>
        </div>
      </div>
    );
  }

  // 3. Fetch genuine customer reviews and dynamic rating summary from PostgreSQL backend API
  const [reviewResult, summaryResult] = await Promise.all([
    fetchProductReviews(product.id),
    fetchProductRatingSummary(product.id),
  ]);

  const genuineReviews: BackendReview[] = reviewResult.reviews;
  const reviewsError: string | null = reviewResult.error;
  const backendSummary: ProductRatingSummary | null = summaryResult.summary;

  // 4. Dynamic Rating and Review Count
  const reviewCount =
    backendSummary !== null
      ? backendSummary.reviewCount
      : product.reviewCount ?? genuineReviews.length;
  const hasReviews = reviewCount > 0;
  const averageRating =
    backendSummary !== null && backendSummary.averageRating !== null
      ? backendSummary.averageRating
      : product.averageRating !== null && product.averageRating !== undefined
        ? product.averageRating
        : hasReviews
          ? genuineReviews.reduce((sum, r) => sum + r.rating, 0) / genuineReviews.length
          : null;
  const averageRatingFormatted =
    averageRating !== null ? averageRating.toFixed(1) : null;

  // 5. Pricing and Discount (real INR prices from PostgreSQL)
  const priceInr = product.price;
  const originalPriceInr = product.originalPrice || product.price;
  const discountPercentage =
    product.discountPercentage !== undefined && product.discountPercentage > 0
      ? product.discountPercentage
      : originalPriceInr > priceInr
        ? Math.round(((originalPriceInr - priceInr) / originalPriceInr) * 100)
        : 0;

  const mainImage = normalizeProductImageSrc(
    product.imageUrl || product.thumbnail || product.image
  );
  const galleryImages =
    product.images && product.images.length > 0
      ? product.images.map((img) => normalizeProductImageSrc(img))
      : [mainImage];

  return (
    <div className="min-h-screen bg-[#f7f7f8]">
      <Navbar />

      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        {/* Breadcrumb */}
        <div className="mb-7 text-sm text-gray-500">
          <Link href="/" className="hover:text-gray-900 transition">
            Home
          </Link>
          <span className="mx-2">/</span>
          <Link href="/products" className="capitalize hover:text-gray-900 transition">
            {product.category?.replaceAll("-", " ") || "All Products"}
          </Link>
          <span className="mx-2">/</span>
          <span className="font-medium text-gray-900">{product.name}</span>
        </div>

        {/* ================================================= */}
        {/* PRODUCT HERO */}
        {/* ================================================= */}
        <section className="grid gap-8 lg:grid-cols-[1.05fr_0.95fr]">
          {/* IMAGE GALLERY */}
          <div className="rounded-3xl border border-gray-200 bg-white p-4">
            {/* Main image */}
            <div className="relative flex aspect-square items-center justify-center overflow-hidden rounded-2xl bg-gray-50">
              {discountPercentage > 0 && (
                <span className="absolute left-4 top-4 z-10 rounded-full bg-black px-3 py-1.5 text-xs font-semibold text-white">
                  {discountPercentage}% OFF
                </span>
              )}

              <ProductImage
                src={mainImage}
                alt={product.name}
                sizes="(max-width: 1024px) 100vw, 50vw"
                className="object-contain p-8"
              />
            </div>

            {/* Thumbnails */}
            {galleryImages.length > 1 && (
              <div className="mt-4 grid grid-cols-5 gap-3">
                {galleryImages.slice(0, 5).map((image, index) => (
                  <div
                    key={`${image}-${index}`}
                    className={`relative aspect-square overflow-hidden rounded-xl border ${
                      index === 0
                        ? "border-violet-500 ring-2 ring-violet-100"
                        : "border-gray-200"
                    } bg-gray-50`}
                  >
                    <ProductImage
                      src={image}
                      alt={`${product.name} view ${index + 1}`}
                      sizes="100px"
                      className="object-contain p-2"
                    />
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* PRODUCT INFORMATION */}
          <div className="rounded-3xl border border-gray-200 bg-white p-6 sm:p-8">
            {/* Brand / category & Wishlist */}
            <div className="flex items-center justify-between">
              <span className="text-sm font-semibold uppercase tracking-wider text-violet-600">
                {product.brand || product.category}
              </span>

              <ProductWishlistButton
                product={{
                  id: product.id,
                  title: product.name,
                  price: priceInr,
                  thumbnail: mainImage,
                }}
              />
            </div>

            {/* Title */}
            <h1 className="mt-4 text-3xl font-bold leading-tight tracking-tight text-gray-950 sm:text-4xl">
              {product.name}
            </h1>

            {/* Rating - Reusing Stage 6.3 PostgreSQL Dynamic Aggregation */}
            <div className="mt-5 flex flex-wrap items-center gap-3">
              {hasReviews && averageRatingFormatted ? (
                <>
                  <div className="rounded-lg bg-green-600 px-2.5 py-1 text-sm font-semibold text-white">
                    {averageRatingFormatted} ★
                  </div>

                  <span className="text-sm text-gray-500">
                    {reviewCount} {reviewCount === 1 ? "customer review" : "customer reviews"}
                  </span>
                </>
              ) : (
                <div className="flex items-center gap-2 text-sm text-gray-500">
                  <span className="font-medium text-gray-700">No ratings yet</span>
                  <span>•</span>
                  <span>0 reviews</span>
                </div>
              )}
            </div>

            <div className="my-7 border-t border-gray-100" />

            {/* PRICE */}
            <div className="flex flex-wrap items-center gap-3">
              <span className="text-3xl font-bold text-gray-950">
                ₹{priceInr.toLocaleString("en-IN")}
              </span>

              {originalPriceInr > priceInr && (
                <>
                  <span className="text-lg text-gray-400 line-through">
                    ₹{originalPriceInr.toLocaleString("en-IN")}
                  </span>

                  <span className="rounded-md bg-green-50 px-2 py-1 text-sm font-bold text-green-600">
                    {discountPercentage}% off
                  </span>
                </>
              )}
            </div>

            <p className="mt-2 text-sm text-gray-500">
              Inclusive of all applicable taxes
            </p>

            {/* STOCK */}
            <div
              className={`mt-6 rounded-xl p-4 ${
                product.stock > 0 ? "bg-green-50" : "bg-red-50"
              }`}
            >
              <div className="flex items-center gap-2">
                <span
                  className={`h-2.5 w-2.5 rounded-full ${
                    product.stock > 0 ? "bg-green-500" : "bg-red-500"
                  }`}
                />

                <span
                  className={`font-semibold ${
                    product.stock > 0 ? "text-green-700" : "text-red-700"
                  }`}
                >
                  {product.stock > 0 ? "In stock" : "Out of stock"}
                </span>
              </div>

              <p
                className={`mt-1 text-sm ${
                  product.stock > 0 ? "text-green-700" : "text-red-700"
                }`}
              >
                {product.stock > 0
                  ? `${product.stock} units available`
                  : "Currently unavailable"}
              </p>
            </div>

            {/* DELIVERY */}
            <div className="mt-6">
              <div className="rounded-xl border border-gray-200 bg-gray-50 p-4 text-sm text-gray-600">
                <p className="font-semibold text-gray-900">Delivery Information</p>
                <p className="mt-1">
                  {product.shippingInformation ||
                    "Standard delivery within 2–4 business days across India. Final delivery fee and free-delivery eligibility are shown in your cart and checkout."}
                </p>
              </div>

              <div className="mt-4 grid grid-cols-3 gap-3 text-center text-xs text-gray-600">
                <div className="rounded-xl bg-gray-50 p-3">
                  🚚
                  <p className="mt-1 font-medium">Fast Delivery</p>
                </div>

                <div className="rounded-xl bg-gray-50 p-3">
                  ↩
                  <p className="mt-1 font-medium">Easy Returns</p>
                </div>

                <div className="rounded-xl bg-gray-50 p-3">
                  🔒
                  <p className="mt-1 font-medium">Secure Payment</p>
                </div>
              </div>
            </div>

            <ProductActions
              product={{
                id: product.id,
                title: product.name,
                price: priceInr,
                thumbnail: mainImage,
                stock: product.stock,
              }}
            />

            {/* EXTRA INFO */}
            <div className="mt-7 space-y-3 border-t border-gray-100 pt-6 text-sm text-gray-600">
              <div className="flex justify-between">
                <span>Shipping</span>
                <span className="font-medium text-gray-900">
                  {product.shippingInformation || "Free delivery across India"}
                </span>
              </div>

              <div className="flex justify-between">
                <span>Warranty</span>
                <span className="font-medium text-gray-900">
                  {product.warrantyInformation || "1 year manufacturer warranty"}
                </span>
              </div>

              <div className="flex justify-between">
                <span>Returns</span>
                <span className="font-medium text-gray-900">
                  {product.returnPolicy || "7-day easy return policy"}
                </span>
              </div>
            </div>
          </div>
        </section>

        {/* ================================================= */}
        {/* DESCRIPTION */}
        {/* ================================================= */}
        <section className="mt-8 rounded-3xl border border-gray-200 bg-white p-6 sm:p-8">
          <h2 className="text-2xl font-bold">About this product</h2>

          <p className="mt-4 max-w-4xl leading-7 text-gray-600">
            {product.description ||
              "High-quality product crafted for durability and everyday use."}
          </p>

          {/* Tags */}
          {product.tags && product.tags.length > 0 && (
            <div className="mt-5 flex flex-wrap gap-2">
              {product.tags.map((tag) => (
                <span
                  key={tag}
                  className="rounded-full bg-gray-100 px-3 py-1.5 text-xs font-medium capitalize text-gray-600"
                >
                  #{tag}
                </span>
              ))}
            </div>
          )}
        </section>

        {/* ================================================= */}
        {/* SPECIFICATIONS */}
        {/* ================================================= */}
        <section className="mt-8 rounded-3xl border border-gray-200 bg-white p-6 sm:p-8">
          <h2 className="text-2xl font-bold">Product specifications</h2>

          <div className="mt-6 grid gap-x-10 sm:grid-cols-2">
            <Specification
              label="Category"
              value={product.category}
            />

            <Specification
              label="Brand"
              value={product.brand || product.category || "Shoply"}
            />

            <Specification
              label="SKU"
              value={product.sku || `SHP-${product.id.toString().padStart(5, "0")}`}
            />

            <Specification
              label="Weight"
              value={
                product.weight
                  ? `${product.weight} g`
                  : "250 g"
              }
            />

            <Specification
              label="Minimum Order"
              value={`${product.minimumOrderQuantity || 1} item`}
            />

            <Specification
              label="Dimensions"
              value={
                product.dimensions
                  ? `${product.dimensions.width} × ${product.dimensions.height} × ${product.dimensions.depth} cm`
                  : "15 × 20 × 8 cm"
              }
            />
          </div>
        </section>

        {/* ================================================= */}
        {/* AI REVIEW SUMMARY */}
        {/* ================================================= */}
        <section className="mt-8 overflow-hidden rounded-3xl border border-violet-100 bg-gradient-to-br from-violet-50 to-white p-6 sm:p-8">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-violet-600 text-xl text-white">
              ✨
            </div>

            <div>
              <h2 className="text-xl font-bold">AI Review Summary</h2>
              <p className="text-sm text-gray-500">
                Smart insights from customer reviews
              </p>
            </div>
          </div>

          <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-2xl bg-white p-5">
              <p className="text-sm font-semibold">What customers like</p>
              <p className="mt-2 text-sm leading-6 text-gray-600">
                {hasReviews
                  ? "Customers have shared their genuine experiences through reviews below."
                  : "Customer impressions will be summarized once reviews are submitted."}
              </p>
            </div>

            <div className="rounded-2xl bg-white p-5">
              <p className="text-sm font-semibold">AI review insights</p>
              <p className="mt-2 text-sm leading-6 text-gray-600">
                {hasReviews
                  ? "Customers have shared their genuine experiences through reviews below."
                  : "AI review insights will appear once sufficient genuine customer feedback is available."}
              </p>
            </div>

            <div className="rounded-2xl bg-white p-5">
              <p className="text-sm font-semibold">Overall sentiment</p>
              <p className="mt-2 text-sm leading-6 text-gray-600">
                {hasReviews && averageRatingFormatted ? (
                  <>
                    Average customer rating is{" "}
                    <strong>{averageRatingFormatted}/5</strong> based on{" "}
                    <strong>{reviewCount}</strong> {reviewCount === 1 ? "review" : "reviews"}.
                  </>
                ) : (
                  "AI sentiment analysis will be generated once genuine customer reviews are available."
                )}
              </p>
            </div>

            <div className="rounded-2xl bg-white p-5">
              <p className="text-sm font-semibold">AI analysis</p>
              <p className="mt-2 text-sm leading-6 text-gray-600">
                {hasReviews
                  ? "Detailed sentiment extraction and feature breakdown will be connected in an upcoming stage."
                  : "AI-powered review analysis will be connected once sufficient customer feedback is collected."}
              </p>
            </div>
          </div>
        </section>

        {/* ================================================= */}
        {/* CUSTOMER REVIEWS (PostgreSQL Genuine Reviews & Summary) */}
        {/* ================================================= */}
        <CustomerReviews
          productId={product.id}
          initialReviews={genuineReviews}
          summary={backendSummary}
          reviewsError={reviewsError}
        />
      </main>
    </div>
  );
}

/* ================================================= */
/* SPECIFICATION COMPONENT */
/* ================================================= */

function Specification({
  label,
  value,
}: {
  label: string;
  value: string;
}) {
  return (
    <div className="flex justify-between gap-5 border-b border-gray-100 py-4 text-sm">
      <span className="text-gray-500">{label}</span>
      <span className="text-right font-medium capitalize text-gray-900">
        {value}
      </span>
    </div>
  );
}
