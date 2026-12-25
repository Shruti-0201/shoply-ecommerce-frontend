import ProductCard from "./ProductCard";
import type { Product } from "@/services/productService";

type CatalogueGridProps = {
  products: Product[];
  hasActiveFilters?: boolean;
  onClearFilters?: () => void;
};

export default function CatalogueGrid({
  products,
  hasActiveFilters = false,
  onClearFilters,
}: CatalogueGridProps) {
  if (products.length === 0) {
    return (
      <div className="rounded-2xl border border-gray-200 bg-white p-12 text-center">
        <h3 className="text-lg font-semibold text-gray-900">
          No products found
        </h3>

        <p className="mt-2 text-sm text-gray-500">
          Try changing your search or filters.
        </p>

        {hasActiveFilters && onClearFilters && (
          <button
            type="button"
            onClick={onClearFilters}
            className="mt-5 inline-flex items-center rounded-xl bg-gray-950 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-violet-600"
          >
            Clear all filters
          </button>
        )}
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3">
      {products.map((product) => (
        <ProductCard key={product.id} product={product} />
      ))}
    </div>
  );
}
