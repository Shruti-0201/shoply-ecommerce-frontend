import Link from "next/link";
import ProductCard from "./ProductCard";
import { getProducts } from "@/services/productService";

export default async function ProductGrid() {
  const allProducts = await getProducts();
  const products = allProducts.slice(0, 8);

  return (
    <section className="bg-gray-50 px-6 pb-20">
      <div className="mx-auto max-w-7xl">

        {/* Heading */}
        <div className="mb-7 flex items-end justify-between">
          <div>
            <p className="text-sm font-semibold uppercase tracking-wider text-violet-600">
              Trending
            </p>

            <h2 className="mt-1 text-2xl font-bold tracking-tight text-gray-900 md:text-3xl">
              Trending right now
            </h2>

            <p className="mt-2 text-sm text-gray-500">
              Products people are loving this week.
            </p>
          </div>

          <Link
            href="/products"
            className="hidden text-sm font-semibold text-violet-600 hover:text-violet-700 sm:block"
          >
            View all →
          </Link>
        </div>

        {/* Products */}
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {products.map((product) => (
            <ProductCard
              key={product.id}
              product={product}
            />
          ))}
        </div>
      </div>
    </section>
  );
}