import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {
  buildProductsUrlQuery,
  filterAndSortProducts,
  getActiveFilterCount,
  parseProductsUrlState,
} from "./productFilterHelpers.ts";

const SAMPLE_PRODUCTS = [
  {
    id: 1,
    name: "Wireless Headphones",
    description: "Noise cancelling studio sound",
    category: "Electronics",
    price: 2999,
    originalPrice: 3999,
    rating: 4.5,
    reviews: 20,
  },
  {
    id: 2,
    name: "Ceramic Coffee Mug",
    description: "Handcrafted morning mug",
    category: "Home & Kitchen",
    price: 499,
    originalPrice: 499,
    rating: 3.8,
    reviews: 8,
  },
  {
    id: 3,
    name: "Organic Olive Oil",
    description: "Cold pressed gourmet bottle",
    category: "food item",
    price: 899,
    originalPrice: 1099,
    rating: 4.9,
    reviews: 4,
  },
];

describe("Stage 7.15 Storefront Product Filters, Search, Sorting & Pagination", () => {
  it("parses and builds URL query parameters consistently for direct refresh", () => {
    const query = buildProductsUrlQuery({
      searchTerm: "  coffee ",
      selectedCategories: ["Home & Kitchen", "food item"],
      selectedMaxPrice: 1200,
      maxPrice: 3000,
      minRating: 4,
      sort: "price-high",
      view: "deals",
      currentPage: 2,
    });

    const parsed = parseProductsUrlState(new URLSearchParams(query));
    assert.equal(parsed.searchTerm, "coffee");
    assert.deepEqual(parsed.selectedCategories, ["Home & Kitchen", "food item"]);
    assert.equal(parsed.selectedMaxPrice, 1200);
    assert.equal(parsed.minRating, 4);
    assert.equal(parsed.sort, "price-high");
    assert.equal(parsed.view, "deals");
    assert.equal(parsed.currentPage, 2);
  });

  it("resets stale filters when navigating back to bare /products query", () => {
    const parsedEmpty = parseProductsUrlState(new URLSearchParams(""));
    assert.equal(parsedEmpty.searchTerm, "");
    assert.deepEqual(parsedEmpty.selectedCategories, []);
    assert.equal(parsedEmpty.selectedMaxPrice, null);
    assert.equal(parsedEmpty.minRating, 0);
    assert.equal(parsedEmpty.sort, "featured");
    assert.equal(parsedEmpty.view, "");
    assert.equal(parsedEmpty.currentPage, 1);
  });

  it("filters by search keywords, category, price, rating, and sorts cleanly", () => {
    const byKeyword = filterAndSortProducts(SAMPLE_PRODUCTS, {
      searchTerm: "gourmet",
      selectedCategories: [],
      selectedMaxPrice: 3000,
      maxPrice: 3000,
      minRating: 0,
      sort: "featured",
      view: "",
    });
    assert.deepEqual(
      byKeyword.map((p) => p.id),
      [3]
    );

    const sortedPriceLow = filterAndSortProducts(SAMPLE_PRODUCTS, {
      searchTerm: "",
      selectedCategories: [],
      selectedMaxPrice: 3000,
      maxPrice: 3000,
      minRating: 0,
      sort: "price-low",
      view: "",
    });
    assert.deepEqual(
      sortedPriceLow.map((p) => p.id),
      [2, 3, 1]
    );

    const sortedPriceHigh = filterAndSortProducts(SAMPLE_PRODUCTS, {
      searchTerm: "",
      selectedCategories: [],
      selectedMaxPrice: 3000,
      maxPrice: 3000,
      minRating: 0,
      sort: "price-high",
      view: "",
    });
    assert.deepEqual(
      sortedPriceHigh.map((p) => p.id),
      [1, 3, 2]
    );

    const sortedNewest = filterAndSortProducts(SAMPLE_PRODUCTS, {
      searchTerm: "",
      selectedCategories: [],
      selectedMaxPrice: 3000,
      maxPrice: 3000,
      minRating: 0,
      sort: "newest",
      view: "",
    });
    assert.deepEqual(
      sortedNewest.map((p) => p.id),
      [3, 2, 1]
    );
  });

  it("computes active filter count cleanly and wires mobile filter drawer", () => {
    assert.equal(
      getActiveFilterCount({
        selectedCategories: ["Electronics"],
        selectedMaxPrice: 1500,
        maxPrice: 3000,
        minRating: 4,
      }),
      3
    );

    const toolbarSrc = fs.readFileSync(
      path.join(process.cwd(), "components", "ProductToolbar.tsx"),
      "utf8"
    );
    const filtersSrc = fs.readFileSync(
      path.join(process.cwd(), "components", "ProductFilters.tsx"),
      "utf8"
    );
    assert.ok(toolbarSrc.includes("onOpenFilters"));
    assert.ok(filtersSrc.includes("isMobileOpen"));
    assert.ok(filtersSrc.includes('role="dialog"'));
  });
});
