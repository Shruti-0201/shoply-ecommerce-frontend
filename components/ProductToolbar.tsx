"use client";

import { Search, SlidersHorizontal, X } from "lucide-react";
import type { ProductSortOption } from "@/services/productFilterHelpers";

type ProductToolbarProps = {
  searchTerm: string;
  onSearchChange: (value: string) => void;
  onClearSearch?: () => void;

  sort: ProductSortOption;
  onSortChange: (value: ProductSortOption) => void;

  productCount: number;

  onOpenFilters?: () => void;
  activeFilterCount?: number;
};

export default function ProductToolbar({
  searchTerm,
  onSearchChange,
  onClearSearch,
  sort,
  onSortChange,
  productCount,
  onOpenFilters,
  activeFilterCount = 0,
}: ProductToolbarProps) {
  return (
    <div className="space-y-4">
      {/* Search */}
      <div className="relative">
        <Search
          size={18}
          className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400"
        />

        <input
          type="text"
          value={searchTerm}
          onChange={(event) => onSearchChange(event.target.value)}
          placeholder="Search products..."
          aria-label="Search products"
          className="h-12 w-full rounded-xl border border-gray-200 bg-white pl-11 pr-10 text-sm outline-none transition focus:border-violet-500"
        />

        {searchTerm && (
          <button
            type="button"
            onClick={() => {
              if (onClearSearch) {
                onClearSearch();
              } else {
                onSearchChange("");
              }
            }}
            aria-label="Clear search"
            className="absolute right-3 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-full text-gray-400 transition hover:bg-gray-100 hover:text-gray-700"
          >
            <X size={16} />
          </button>
        )}
      </div>

      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-sm font-medium text-gray-900">
            {productCount} {productCount === 1 ? "product" : "products"}
          </p>

          <p className="text-xs text-gray-500">
            Showing products matching your preferences
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {onOpenFilters && (
            <button
              type="button"
              onClick={onOpenFilters}
              aria-label="Open product filters"
              className="flex items-center gap-2 rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm font-medium text-gray-800 transition hover:border-gray-300 hover:bg-gray-50 lg:hidden"
            >
              <SlidersHorizontal size={16} />
              <span>Filters</span>
              {activeFilterCount > 0 && (
                <span className="rounded-full bg-violet-600 px-1.5 py-0.5 text-[11px] font-bold text-white">
                  {activeFilterCount}
                </span>
              )}
            </button>
          )}

          <label htmlFor="product-sort" className="sr-only">
            Sort products
          </label>
          <select
            id="product-sort"
            value={sort}
            onChange={(event) =>
              onSortChange(event.target.value as ProductSortOption)
            }
            className="rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm text-gray-800 outline-none focus:border-violet-500"
          >
            <option value="featured">Featured</option>
            <option value="newest">Newest First</option>
            <option value="price-low">Price: Low to High</option>
            <option value="price-high">Price: High to Low</option>
            <option value="rating">Highest Rated</option>
            <option value="name">Name: A-Z</option>
          </select>
        </div>
      </div>
    </div>
  );
}
