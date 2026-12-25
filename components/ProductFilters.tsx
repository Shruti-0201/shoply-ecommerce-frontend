"use client";

import { useEffect } from "react";
import { ChevronDown, X } from "lucide-react";

type ProductFiltersProps = {
  categories: string[];
  selectedCategories: string[];
  onCategoryChange: (category: string) => void;

  maxPrice: number;
  price: number;
  onPriceChange: (price: number) => void;

  minRating: number;
  onRatingChange: (rating: number) => void;

  onClear: () => void;

  isMobileOpen?: boolean;
  onCloseMobile?: () => void;
  activeFilterCount?: number;
  resultCount?: number;
};

function FilterFormContent({
  categories,
  selectedCategories,
  onCategoryChange,
  maxPrice,
  price,
  onPriceChange,
  minRating,
  onRatingChange,
  onClear,
  activeFilterCount = 0,
  radioGroupName,
}: Omit<ProductFiltersProps, "isMobileOpen" | "onCloseMobile" | "resultCount"> & {
  radioGroupName: string;
}) {
  return (
    <>
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <h2 className="font-semibold text-gray-900">Filters</h2>
          {activeFilterCount > 0 && (
            <span className="rounded-full bg-violet-100 px-2 py-0.5 text-xs font-semibold text-violet-700">
              {activeFilterCount}
            </span>
          )}
        </div>

        <button
          type="button"
          onClick={onClear}
          className="text-xs font-medium text-violet-600 hover:text-violet-700"
        >
          Clear all
        </button>
      </div>

      {/* Category */}
      <div className="mt-6 border-t border-gray-100 pt-5">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold text-gray-900">Category</h3>
          <ChevronDown size={16} className="text-gray-400" />
        </div>

        {categories.length === 0 ? (
          <p className="mt-3 text-xs text-gray-400">No categories available</p>
        ) : (
          <div className="mt-4 max-h-52 space-y-3 overflow-y-auto pr-1">
            {categories.map((category) => (
              <label
                key={category}
                className="flex cursor-pointer items-center gap-3 text-sm text-gray-600 hover:text-gray-900"
              >
                <input
                  type="checkbox"
                  checked={selectedCategories.some(
                    (item) => item.toLowerCase() === category.toLowerCase()
                  )}
                  onChange={() => onCategoryChange(category)}
                  className="h-4 w-4 accent-violet-600"
                />

                <span className="capitalize">{category}</span>
              </label>
            ))}
          </div>
        )}
      </div>

      {/* Price */}
      <div className="mt-6 border-t border-gray-100 pt-5">
        <h3 className="text-sm font-semibold text-gray-900">Maximum price</h3>

        <input
          type="range"
          min="0"
          max={maxPrice}
          value={price}
          disabled={maxPrice <= 0}
          aria-label="Maximum price filter"
          onChange={(event) => onPriceChange(Number(event.target.value))}
          className="mt-5 w-full accent-violet-600 disabled:opacity-40"
        />

        <div className="mt-3 flex justify-between text-xs text-gray-500">
          <span>₹0</span>

          <span>₹{price.toLocaleString("en-IN")}</span>
        </div>
      </div>

      {/* Rating */}
      <div className="mt-6 border-t border-gray-100 pt-5">
        <h3 className="text-sm font-semibold text-gray-900">Customer rating</h3>

        <div className="mt-4 space-y-3">
          <label className="flex cursor-pointer items-center gap-3 text-sm text-gray-600">
            <input
              type="radio"
              name={radioGroupName}
              checked={minRating === 0}
              onChange={() => onRatingChange(0)}
              className="accent-violet-600"
            />
            <span>All ratings</span>
          </label>

          {[4, 3, 2].map((rating) => (
            <label
              key={rating}
              className="flex cursor-pointer items-center gap-3 text-sm"
            >
              <input
                type="radio"
                name={radioGroupName}
                checked={minRating === rating}
                onChange={() => onRatingChange(rating)}
                className="accent-violet-600"
              />

              <span className="text-yellow-500">{"★".repeat(rating)}</span>

              <span className="text-gray-500">& above</span>
            </label>
          ))}
        </div>
      </div>
    </>
  );
}

export default function ProductFilters({
  categories,
  selectedCategories,
  onCategoryChange,
  maxPrice,
  price,
  onPriceChange,
  minRating,
  onRatingChange,
  onClear,
  isMobileOpen = false,
  onCloseMobile,
  activeFilterCount = 0,
  resultCount,
}: ProductFiltersProps) {
  useEffect(() => {
    if (!isMobileOpen || !onCloseMobile) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        onCloseMobile();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isMobileOpen, onCloseMobile]);

  return (
    <>
      {/* Desktop Sticky Sidebar */}
      <aside className="hidden w-60 shrink-0 lg:block">
        <div className="sticky top-36 rounded-2xl border border-gray-200 bg-white p-5">
          <FilterFormContent
            categories={categories}
            selectedCategories={selectedCategories}
            onCategoryChange={onCategoryChange}
            maxPrice={maxPrice}
            price={price}
            onPriceChange={onPriceChange}
            minRating={minRating}
            onRatingChange={onRatingChange}
            onClear={onClear}
            activeFilterCount={activeFilterCount}
            radioGroupName="rating-desktop"
          />
        </div>
      </aside>

      {/* Mobile & Tablet Filter Drawer */}
      {isMobileOpen && onCloseMobile && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Product filters"
          className="fixed inset-0 z-50 flex lg:hidden"
        >
          {/* Backdrop */}
          <div
            onClick={onCloseMobile}
            className="fixed inset-0 bg-black/40 backdrop-blur-xs"
            aria-hidden="true"
          />

          {/* Slide-over Panel */}
          <div className="relative z-10 flex h-full w-full max-w-xs flex-col bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-gray-100 px-5 py-4">
              <span className="text-base font-bold text-gray-900">
                Filter Products
              </span>
              <button
                type="button"
                onClick={onCloseMobile}
                aria-label="Close filters"
                className="flex h-8 w-8 items-center justify-center rounded-lg text-gray-500 hover:bg-gray-100 hover:text-gray-900"
              >
                <X size={18} />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5">
              <FilterFormContent
                categories={categories}
                selectedCategories={selectedCategories}
                onCategoryChange={onCategoryChange}
                maxPrice={maxPrice}
                price={price}
                onPriceChange={onPriceChange}
                minRating={minRating}
                onRatingChange={onRatingChange}
                onClear={onClear}
                activeFilterCount={activeFilterCount}
                radioGroupName="rating-mobile"
              />
            </div>

            <div className="flex items-center gap-3 border-t border-gray-100 bg-gray-50 p-4">
              <button
                type="button"
                onClick={onClear}
                className="flex-1 rounded-xl border border-gray-200 bg-white py-2.5 text-sm font-semibold text-gray-700 hover:bg-gray-100"
              >
                Reset
              </button>
              <button
                type="button"
                onClick={onCloseMobile}
                className="flex-1 rounded-xl bg-gray-950 py-2.5 text-sm font-semibold text-white hover:bg-violet-600"
              >
                {typeof resultCount === "number"
                  ? `Show ${resultCount}`
                  : "Apply Filters"}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
