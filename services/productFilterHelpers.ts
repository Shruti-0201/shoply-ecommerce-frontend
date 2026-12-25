export type ProductSortOption =
  | "featured"
  | "price-low"
  | "price-high"
  | "rating"
  | "name"
  | "newest";

export type ProductViewOption = "" | "deals" | "new" | "trending";

export interface FilterableProduct {
  id: number;
  name: string;
  description?: string | null;
  category: string;
  price: number;
  originalPrice: number;
  rating: number;
  reviews: number;
}

export interface ProductsUrlState {
  searchTerm: string;
  selectedCategories: string[];
  selectedMaxPrice: number | null;
  minRating: number;
  sort: ProductSortOption;
  view: ProductViewOption;
  currentPage: number;
}

const VALID_SORTS: ReadonlySet<ProductSortOption> = new Set([
  "featured",
  "price-low",
  "price-high",
  "rating",
  "name",
  "newest",
]);

const VALID_VIEWS: ReadonlySet<ProductViewOption> = new Set([
  "",
  "deals",
  "new",
  "trending",
]);

export function parseProductsUrlState(
  searchParams: Pick<URLSearchParams, "get" | "getAll">
): ProductsUrlState {
  const rawSearch = searchParams.get("search") || "";

  const rawCategories = searchParams.getAll("category");
  const categorySet = new Set<string>();
  const selectedCategories: string[] = [];
  for (const entry of rawCategories) {
    for (const part of entry.split(",")) {
      const cleaned = part.trim();
      if (cleaned && !categorySet.has(cleaned.toLowerCase())) {
        categorySet.add(cleaned.toLowerCase());
        selectedCategories.push(cleaned);
      }
    }
  }

  const rawMaxPrice = searchParams.get("maxPrice");
  let selectedMaxPrice: number | null = null;
  if (rawMaxPrice !== null && rawMaxPrice.trim() !== "") {
    const parsedPrice = Number(rawMaxPrice);
    if (Number.isFinite(parsedPrice) && parsedPrice >= 0) {
      selectedMaxPrice = parsedPrice;
    }
  }

  const rawMinRating = searchParams.get("minRating");
  let minRating = 0;
  if (rawMinRating !== null && rawMinRating.trim() !== "") {
    const parsedRating = Number(rawMinRating);
    if ([2, 3, 4].includes(parsedRating)) {
      minRating = parsedRating;
    }
  }

  const rawSort = (searchParams.get("sort") || "featured") as ProductSortOption;
  const sort: ProductSortOption = VALID_SORTS.has(rawSort)
    ? rawSort
    : "featured";

  const rawView = (searchParams.get("view") || "") as ProductViewOption;
  const view: ProductViewOption = VALID_VIEWS.has(rawView) ? rawView : "";

  const rawPage = searchParams.get("page");
  let currentPage = 1;
  if (rawPage !== null && rawPage.trim() !== "") {
    const parsedPage = Number.parseInt(rawPage, 10);
    if (Number.isFinite(parsedPage) && parsedPage >= 1) {
      currentPage = parsedPage;
    }
  }

  return {
    searchTerm: rawSearch,
    selectedCategories,
    selectedMaxPrice,
    minRating,
    sort,
    view,
    currentPage,
  };
}

export function buildProductsUrlQuery(
  state: {
    searchTerm: string;
    selectedCategories: string[];
    selectedMaxPrice: number;
    maxPrice: number;
    minRating: number;
    sort: ProductSortOption;
    view: ProductViewOption;
    currentPage: number;
  }
): string {
  const params = new URLSearchParams();

  if (state.view) {
    params.set("view", state.view);
  }

  const trimmedSearch = state.searchTerm.trim();
  if (trimmedSearch) {
    params.set("search", trimmedSearch);
  }

  for (const category of state.selectedCategories) {
    const trimmed = category.trim();
    if (trimmed) {
      params.append("category", trimmed);
    }
  }

  if (state.maxPrice > 0 && state.selectedMaxPrice < state.maxPrice) {
    params.set("maxPrice", String(Math.round(state.selectedMaxPrice)));
  }

  if (state.minRating > 0) {
    params.set("minRating", String(state.minRating));
  }

  if (state.sort && state.sort !== "featured") {
    params.set("sort", state.sort);
  }

  if (state.currentPage > 1) {
    params.set("page", String(state.currentPage));
  }

  return params.toString();
}

export function filterAndSortProducts<T extends FilterableProduct>(
  products: T[],
  options: {
    searchTerm: string;
    selectedCategories: string[];
    selectedMaxPrice: number;
    maxPrice: number;
    minRating: number;
    sort: ProductSortOption;
    view: ProductViewOption;
  }
): T[] {
  let result = [...products];

  if (options.view === "deals") {
    result = result.filter(
      (product) => product.originalPrice > product.price
    );
  }

  if (options.view === "trending") {
    result.sort((a, b) => {
      const scoreA = a.rating * Math.log10(a.reviews + 1);
      const scoreB = b.rating * Math.log10(b.reviews + 1);
      return scoreB - scoreA;
    });
  }

  if (options.view === "new") {
    result.sort((a, b) => b.id - a.id);
  }

  const trimmedSearch = options.searchTerm.trim().toLowerCase();
  if (trimmedSearch) {
    result = result.filter((product) =>
      `${product.name} ${product.category} ${product.description || ""}`
        .toLowerCase()
        .includes(trimmedSearch)
    );
  }

  if (options.selectedCategories.length > 0) {
    const lowerSelected = new Set(
      options.selectedCategories.map((c) => c.trim().toLowerCase())
    );
    result = result.filter((product) =>
      lowerSelected.has((product.category || "").trim().toLowerCase())
    );
  }

  if (options.maxPrice > 0) {
    result = result.filter(
      (product) => product.price <= options.selectedMaxPrice
    );
  }

  if (options.minRating > 0) {
    result = result.filter((product) => product.rating >= options.minRating);
  }

  switch (options.sort) {
    case "price-low":
      result.sort((a, b) => a.price - b.price);
      break;
    case "price-high":
      result.sort((a, b) => b.price - a.price);
      break;
    case "rating":
      result.sort((a, b) => b.rating - a.rating);
      break;
    case "name":
      result.sort((a, b) => a.name.localeCompare(b.name));
      break;
    case "newest":
      result.sort((a, b) => b.id - a.id);
      break;
    default:
      break;
  }

  return result;
}

export function getActiveFilterCount(options: {
  selectedCategories: string[];
  selectedMaxPrice: number;
  maxPrice: number;
  minRating: number;
}): number {
  let count = options.selectedCategories.length;
  if (options.maxPrice > 0 && options.selectedMaxPrice < options.maxPrice) {
    count += 1;
  }
  if (options.minRating > 0) {
    count += 1;
  }
  return count;
}
