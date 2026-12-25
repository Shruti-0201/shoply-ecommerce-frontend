"use client";

import { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";

import Navbar from "@/components/Navbar";
import ProductFilters from "@/components/ProductFilters";
import ProductToolbar from "@/components/ProductToolbar";
import CatalogueGrid from "@/components/CatalogueGrid";
import Pagination from "@/components/Pagination";

import {
  getProducts,
  getStoreCategories,
  type Product,
  type Category,
} from "@/services/productService";
import {
  buildProductsUrlQuery,
  filterAndSortProducts,
  getActiveFilterCount,
  parseProductsUrlState,
  type ProductSortOption,
} from "@/services/productFilterHelpers";

const PRODUCTS_PER_PAGE = 9;

function ProductsPageContent() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const searchParamsKey = searchParams.toString();
  const [prevSearchParamsKey, setPrevSearchParamsKey] =
    useState(searchParamsKey);

  const [initialParsed] = useState(() =>
    parseProductsUrlState(new URLSearchParams(searchParamsKey))
  );

  // API data
  const [products, setProducts] = useState<Product[]>([]);
  const [storeCategories, setStoreCategories] = useState<Category[]>([]);

  // Loading / error
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [reloadTick, setReloadTick] = useState(0);

  // Filter / Search / Sort / Pagination state
  const [searchTerm, setSearchTerm] = useState(initialParsed.searchTerm);
  const view = parseProductsUrlState(searchParams).view;
  const [selectedCategories, setSelectedCategories] = useState<string[]>(
    initialParsed.selectedCategories
  );
  const [maxPrice, setMaxPrice] = useState(0);
  const [selectedMaxPrice, setSelectedMaxPrice] = useState(
    initialParsed.selectedMaxPrice ?? 0
  );
  const [minRating, setMinRating] = useState(initialParsed.minRating);
  const [sort, setSort] = useState<ProductSortOption>(initialParsed.sort);
  const [currentPage, setCurrentPage] = useState(initialParsed.currentPage);
  const [isMobileFiltersOpen, setIsMobileFiltersOpen] = useState(false);

  // Sync external URL navigation (Navbar links, browser back/forward) cleanly
  if (prevSearchParamsKey !== searchParamsKey) {
    setPrevSearchParamsKey(searchParamsKey);
    const currentExpectedQuery = buildProductsUrlQuery({
      searchTerm,
      selectedCategories,
      selectedMaxPrice,
      maxPrice,
      minRating,
      sort,
      view,
      currentPage,
    });

    if (searchParamsKey !== currentExpectedQuery) {
      const nextParsed = parseProductsUrlState(searchParams);
      setSearchTerm(nextParsed.searchTerm);
      setSelectedCategories(nextParsed.selectedCategories);
      setMinRating(nextParsed.minRating);
      setSort(nextParsed.sort);
      setCurrentPage(nextParsed.currentPage);
      if (maxPrice > 0) {
        setSelectedMaxPrice(
          nextParsed.selectedMaxPrice !== null
            ? Math.min(nextParsed.selectedMaxPrice, maxPrice)
            : maxPrice
        );
      }
    }
  }

  // Fetch products & categories on mount or manual retry
  useEffect(() => {
    let active = true;

    Promise.all([getProducts(), getStoreCategories()])
      .then(([productsData, categoriesData]) => {
        if (!active) return;

        setProducts(productsData);
        setStoreCategories(categoriesData);

        const highestPrice =
          productsData.length > 0
            ? Math.max(...productsData.map((product) => product.price))
            : 0;

        const urlMaxPrice = parseProductsUrlState(
          new URLSearchParams(window.location.search)
        ).selectedMaxPrice;

        setMaxPrice(highestPrice);
        setSelectedMaxPrice(
          urlMaxPrice !== null && highestPrice > 0
            ? Math.min(urlMaxPrice, highestPrice)
            : highestPrice
        );
        setError("");
      })
      .catch(() => {
        if (!active) return;
        setError("Unable to load products.");
      })
      .finally(() => {
        if (active) {
          setLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, [reloadTick]);

  const replaceUrlFromState = useCallback(
    (overrides?: {
      searchTerm?: string;
      selectedCategories?: string[];
      selectedMaxPrice?: number;
      minRating?: number;
      sort?: ProductSortOption;
      currentPage?: number;
    }) => {
      const nextQuery = buildProductsUrlQuery({
        searchTerm: overrides?.searchTerm ?? searchTerm,
        selectedCategories:
          overrides?.selectedCategories ?? selectedCategories,
        selectedMaxPrice: overrides?.selectedMaxPrice ?? selectedMaxPrice,
        maxPrice,
        minRating: overrides?.minRating ?? minRating,
        sort: overrides?.sort ?? sort,
        view,
        currentPage: overrides?.currentPage ?? currentPage,
      });

      if (nextQuery !== searchParamsKey) {
        router.replace(nextQuery ? `${pathname}?${nextQuery}` : pathname, {
          scroll: false,
        });
      }
    },
    [
      currentPage,
      maxPrice,
      minRating,
      pathname,
      router,
      searchParamsKey,
      searchTerm,
      selectedCategories,
      selectedMaxPrice,
      sort,
      view,
    ]
  );

  // Debounce URL updates for typing in search or dragging price slider
  useEffect(() => {
    const expected = buildProductsUrlQuery({
      searchTerm,
      selectedCategories,
      selectedMaxPrice,
      maxPrice,
      minRating,
      sort,
      view,
      currentPage,
    });

    if (expected === searchParamsKey) return;

    const timer = setTimeout(() => {
      router.replace(expected ? `${pathname}?${expected}` : pathname, {
        scroll: false,
      });
    }, 250);

    return () => clearTimeout(timer);
  }, [
    currentPage,
    maxPrice,
    minRating,
    pathname,
    router,
    searchParamsKey,
    searchTerm,
    selectedCategories,
    selectedMaxPrice,
    sort,
    view,
  ]);

  // Categories
  const categories = useMemo(() => {
    if (storeCategories.length > 0) {
      return storeCategories.map((c) => c.name);
    }
    return Array.from(
      new Set(products.map((product) => product.category))
    ).sort();
  }, [storeCategories, products]);

  // Filtering + sorting
  const filteredProducts = useMemo(
    () =>
      filterAndSortProducts(products, {
        searchTerm,
        selectedCategories,
        selectedMaxPrice,
        maxPrice,
        minRating,
        sort,
        view,
      }),
    [
      products,
      searchTerm,
      selectedCategories,
      selectedMaxPrice,
      maxPrice,
      minRating,
      sort,
      view,
    ]
  );

  // Pagination (clamp cleanly if filter shrinks result set or URL has out-of-range page)
  const totalPages = Math.ceil(filteredProducts.length / PRODUCTS_PER_PAGE);
  const safeCurrentPage =
    totalPages > 0 ? Math.min(Math.max(1, currentPage), totalPages) : 1;

  const paginatedProducts = useMemo(() => {
    const start = (safeCurrentPage - 1) * PRODUCTS_PER_PAGE;
    const end = start + PRODUCTS_PER_PAGE;
    return filteredProducts.slice(start, end);
  }, [filteredProducts, safeCurrentPage]);

  const activeFilterCount = getActiveFilterCount({
    selectedCategories,
    selectedMaxPrice,
    maxPrice,
    minRating,
  });

  const hasActiveFiltersOrSearch =
    activeFilterCount > 0 || searchTerm.trim().length > 0 || sort !== "featured";

  function handleCategoryChange(category: string) {
    const exists = selectedCategories.some(
      (item) => item.toLowerCase() === category.toLowerCase()
    );
    const nextCategories = exists
      ? selectedCategories.filter(
          (item) => item.toLowerCase() !== category.toLowerCase()
        )
      : [...selectedCategories, category];

    setSelectedCategories(nextCategories);
    setCurrentPage(1);
    replaceUrlFromState({
      selectedCategories: nextCategories,
      currentPage: 1,
    });
  }

  function handleSearchChange(value: string) {
    setSearchTerm(value);
    setCurrentPage(1);
  }

  function handleClearSearch() {
    setSearchTerm("");
    setCurrentPage(1);
    replaceUrlFromState({ searchTerm: "", currentPage: 1 });
  }

  function handlePriceChange(value: number) {
    setSelectedMaxPrice(value);
    setCurrentPage(1);
  }

  function handleRatingChange(value: number) {
    setMinRating(value);
    setCurrentPage(1);
    replaceUrlFromState({ minRating: value, currentPage: 1 });
  }

  function handleSortChange(value: ProductSortOption) {
    setSort(value);
    setCurrentPage(1);
    replaceUrlFromState({ sort: value, currentPage: 1 });
  }

  function handlePageChange(nextPage: number) {
    setCurrentPage(nextPage);
    replaceUrlFromState({ currentPage: nextPage });
  }

  function clearFilters() {
    setSearchTerm("");
    setSelectedCategories([]);
    setSelectedMaxPrice(maxPrice);
    setMinRating(0);
    setSort("featured");
    setCurrentPage(1);
    replaceUrlFromState({
      searchTerm: "",
      selectedCategories: [],
      selectedMaxPrice: maxPrice,
      minRating: 0,
      sort: "featured",
      currentPage: 1,
    });
  }

  function handleRetryLoad() {
    setLoading(true);
    setError("");
    setReloadTick((n) => n + 1);
  }

  const pageHeading =
    view === "deals"
      ? "Featured Deals"
      : view === "new"
        ? "New Arrivals"
        : view === "trending"
          ? "Trending Products"
          : "Discover products";

  if (loading) {
    return (
      <>
        <Navbar />

        <main className="min-h-screen bg-gray-50 px-6 py-16">
          <div className="mx-auto max-w-7xl">
            <div className="h-8 w-64 animate-pulse rounded bg-gray-200" />

            <div className="mt-8 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {Array.from({ length: 6 }).map((_, index) => (
                <div
                  key={index}
                  className="aspect-[3/4] animate-pulse rounded-2xl bg-gray-200"
                />
              ))}
            </div>
          </div>
        </main>
      </>
    );
  }

  if (error) {
    return (
      <>
        <Navbar />

        <main className="flex min-h-screen flex-col items-center justify-center bg-gray-50 px-6 text-center">
          <p className="font-medium text-red-600">{error}</p>
          <button
            type="button"
            onClick={handleRetryLoad}
            className="mt-4 rounded-xl bg-gray-950 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-violet-600"
          >
            Try Again
          </button>
        </main>
      </>
    );
  }

  return (
    <>
      <Navbar />

      <main className="min-h-screen bg-gray-50">
        <div className="mx-auto max-w-7xl px-6 py-10">
          {/* Header */}
          <div className="mb-8">
            <p className="text-sm font-medium text-violet-600">Shop</p>

            <h1 className="mt-1 text-3xl font-bold tracking-tight text-gray-900">
              {pageHeading}
            </h1>

            <p className="mt-2 text-sm text-gray-500">
              Explore products from our marketplace.
            </p>
          </div>

          {/* Catalogue */}
          <div className="flex gap-8">
            <ProductFilters
              categories={categories}
              selectedCategories={selectedCategories}
              onCategoryChange={handleCategoryChange}
              maxPrice={maxPrice}
              price={selectedMaxPrice}
              onPriceChange={handlePriceChange}
              minRating={minRating}
              onRatingChange={handleRatingChange}
              onClear={clearFilters}
              isMobileOpen={isMobileFiltersOpen}
              onCloseMobile={() => setIsMobileFiltersOpen(false)}
              activeFilterCount={activeFilterCount}
              resultCount={filteredProducts.length}
            />

            <div className="min-w-0 flex-1">
              <ProductToolbar
                searchTerm={searchTerm}
                onSearchChange={handleSearchChange}
                onClearSearch={handleClearSearch}
                sort={sort}
                onSortChange={handleSortChange}
                productCount={filteredProducts.length}
                onOpenFilters={() => setIsMobileFiltersOpen(true)}
                activeFilterCount={activeFilterCount}
              />

              <div className="mt-6">
                <CatalogueGrid
                  products={paginatedProducts}
                  hasActiveFilters={hasActiveFiltersOrSearch}
                  onClearFilters={clearFilters}
                />
              </div>

              <Pagination
                currentPage={safeCurrentPage}
                totalPages={totalPages}
                onPageChange={handlePageChange}
              />
            </div>
          </div>
        </div>
      </main>
    </>
  );
}

export default function ProductsPage() {
  return (
    <Suspense
      fallback={
        <>
          <Navbar />
          <main className="min-h-screen bg-gray-50 px-6 py-16">
            <div className="mx-auto max-w-7xl">
              <div className="h-8 w-64 animate-pulse rounded bg-gray-200" />
              <div className="mt-8 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
                {Array.from({ length: 6 }).map((_, index) => (
                  <div
                    key={index}
                    className="aspect-[3/4] animate-pulse rounded-2xl bg-gray-200"
                  />
                ))}
              </div>
            </div>
          </main>
        </>
      }
    >
      <ProductsPageContent />
    </Suspense>
  );
}
