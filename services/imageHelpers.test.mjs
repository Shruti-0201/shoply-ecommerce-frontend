import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  normalizeProductImageSrc,
  PRODUCT_PLACEHOLDER_IMAGE,
} from "./imageHelpers.ts";

describe("Stage 7.14 Product Image Helpers", () => {
  it("falls back to placeholder.svg for null, undefined, or blank paths", () => {
    assert.equal(normalizeProductImageSrc(null), PRODUCT_PLACEHOLDER_IMAGE);
    assert.equal(normalizeProductImageSrc(undefined), PRODUCT_PLACEHOLDER_IMAGE);
    assert.equal(normalizeProductImageSrc("   "), PRODUCT_PLACEHOLDER_IMAGE);
  });

  it("maps bare relative filenames without a leading slash to placeholder.svg", () => {
    assert.equal(normalizeProductImageSrc("smart-tv.jpg"), PRODUCT_PLACEHOLDER_IMAGE);
    assert.equal(normalizeProductImageSrc("oil.jpg"), PRODUCT_PLACEHOLDER_IMAGE);
    assert.equal(normalizeProductImageSrc("/smart-tv.jpg"), PRODUCT_PLACEHOLDER_IMAGE);
    assert.equal(normalizeProductImageSrc("/oil.jpg"), PRODUCT_PLACEHOLDER_IMAGE);
  });

  it("preserves valid rooted /products/... paths and http/https URLs", () => {
    assert.equal(
      normalizeProductImageSrc("/products/electronics/wireless-mouse.jpg"),
      "/products/electronics/wireless-mouse.jpg"
    );
    assert.equal(
      normalizeProductImageSrc("https://cdn.example.com/item.webp"),
      "https://cdn.example.com/item.webp"
    );
  });
});
