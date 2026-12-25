import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {
  CHECKOUT_LOGIN_REDIRECT,
  evaluateCartItemsAgainstLiveStock,
  parseStoredCartItems,
  validateAddToCartQuantity,
  validateBuyNowSelection,
} from "./cartStockHelpers.ts";
import { calculateDeliveryPreview } from "./storeSettingsHelpers.ts";

function readNormalized(relativePath) {
  return fs
    .readFileSync(path.join(process.cwd(), relativePath), "utf8")
    .replace(/\s+/g, " ");
}

describe("Stage 7.13B Frontend & Backend Integration Audit Regressions", () => {
  it("Phase 1. Redirects unauthenticated checkout to existing /login route and blocks duplicate submissions", () => {
    assert.equal(CHECKOUT_LOGIN_REDIRECT, "/login?redirect=/checkout");
    assert.equal(
      fs.existsSync(path.join(process.cwd(), "app", "login", "page.tsx")),
      true
    );
    assert.equal(
      fs.existsSync(
        path.join(process.cwd(), "app", "account", "login", "page.tsx")
      ),
      false
    );

    const checkoutSource = readNormalized("app/checkout/page.tsx");
    assert.equal(
      checkoutSource.includes("/account/login"),
      false,
      "Checkout must never reference nonexistent /account/login route"
    );
    assert.ok(
      checkoutSource.includes("CHECKOUT_LOGIN_REDIRECT") &&
        checkoutSource.includes("if (isSubmitting) return;"),
      "Checkout must use CHECKOUT_LOGIN_REDIRECT and guard against duplicate order submissions"
    );
  });

  it("Phase 2. Calculates cart delivery fee and total dynamically from StoreSettings without hardcoded ₹99/₹1000 fallback", () => {
    assert.deepEqual(
      calculateDeliveryPreview(400, {
        deliveryFee: 99,
        freeDeliveryThreshold: 1000,
      }),
      { deliveryFee: 99, total: 499, isFreeDelivery: false }
    );
    assert.deepEqual(
      calculateDeliveryPreview(400, {
        deliveryFee: 149,
        freeDeliveryThreshold: 1500,
      }),
      { deliveryFee: 149, total: 549, isFreeDelivery: false }
    );
    assert.deepEqual(
      calculateDeliveryPreview(1500, {
        deliveryFee: 149,
        freeDeliveryThreshold: 1500,
      }),
      { deliveryFee: 0, total: 1500, isFreeDelivery: true }
    );

    const cartSource = readNormalized("app/cart/page.tsx");
    assert.ok(
      cartSource.includes("getPublicStoreSettings()") &&
        cartSource.includes("calculateDeliveryPreview(subtotal, storeSettings)") &&
        cartSource.includes("Retry Loading Delivery Rules"),
      "Cart page must calculate delivery dynamically via StoreSettings with retry state"
    );
    assert.equal(
      cartSource.includes("subtotal >= 1000 ? 0 : 99"),
      false,
      "Cart page must not contain hardcoded delivery calculation"
    );
  });

  it("Phase 3. Prevents adding out-of-stock or over-stock quantities and flags live stock changes in cart/checkout", () => {
    // Out of stock
    assert.deepEqual(validateAddToCartQuantity(0, 1, 0), {
      allowed: false,
      nextQuantity: 0,
      addedQuantity: 0,
      error: "This product is currently out of stock.",
    });

    // Request exceeds remaining stock
    assert.deepEqual(validateAddToCartQuantity(2, 3, 4), {
      allowed: false,
      nextQuantity: 2,
      addedQuantity: 0,
      error: "Only 4 units available in stock (2 more can be added).",
    });

    // Already at full stock in cart
    assert.equal(validateAddToCartQuantity(4, 1, 4).allowed, false);

    // Valid add
    assert.deepEqual(validateAddToCartQuantity(1, 2, 4), {
      allowed: true,
      nextQuantity: 3,
      addedQuantity: 2,
      error: null,
    });

    // Stock changes between add-to-cart and checkout
    const liveAudit = evaluateCartItemsAgainstLiveStock(
      [
        { id: 10, title: "Ceramic Mug", quantity: 3 },
        { id: 11, title: "Coffee Beans", quantity: 1 },
        { id: 12, title: "Good Kettle", quantity: 2 },
      ],
      [
        { id: 10, stock: 1 },
        { id: 11, stock: 0 },
        { id: 12, stock: 5 },
      ]
    );
    assert.equal(liveAudit.hasStockIssues, true);
    assert.equal(liveAudit.blockingErrorMessages.length, 2);
    assert.equal(liveAudit.issuesByItemId[10].exceedsStock, true);
    assert.equal(liveAudit.issuesByItemId[11].isOutOfStock, true);
    assert.equal(liveAudit.issuesByItemId[12].exceedsStock, false);

    // Malformed localStorage resilience
    assert.deepEqual(parseStoredCartItems("{bad-json"), []);
    assert.equal(
      parseStoredCartItems(
        JSON.stringify([{ id: 1, title: "Mug", price: 100, quantity: 2 }])
      ).length,
      1
    );

    const productDetailSource = readNormalized("app/products/[id]/page.tsx");
    const productActionsSource = readNormalized("components/ProductActions.tsx");
    const checkoutSource = readNormalized("app/checkout/page.tsx");
    assert.ok(
      productDetailSource.includes("stock: product.stock") &&
        productActionsSource.includes("availableStock") &&
        checkoutSource.includes("evaluateCartItemsAgainstLiveStock(cartItems, liveProducts)"),
      "Product detail, ProductActions, and Checkout must enforce supplementary stock validation"
    );
  });

  it("Phase 4. Connects Buy Now to existing CartContext + /checkout flow with selected product and quantity", () => {
    assert.deepEqual(validateBuyNowSelection(2, 5), {
      allowed: true,
      error: null,
    });
    assert.equal(validateBuyNowSelection(6, 5).allowed, false);
    assert.equal(validateBuyNowSelection(1, 0).allowed, false);

    const cartContextSource = readNormalized("context/CartContext.tsx");
    const productActionsSource = readNormalized("components/ProductActions.tsx");
    assert.ok(
      cartContextSource.includes("function buyNow(") &&
        productActionsSource.includes("const result = buyNow(product, quantity)") &&
        productActionsSource.includes('router.push("/checkout")'),
      "Buy Now must pass selected product and quantity into CartContext and navigate to /checkout"
    );
  });

  it("Phase 5. Confirms Shop with AI is temporarily hidden while no AI assistant exists", () => {
    const navbarSource = readNormalized("components/Navbar.tsx");
    assert.equal(navbarSource.includes("Shop with AI"), false);
    assert.equal(
      fs.existsSync(path.join(process.cwd(), "app", "ai", "page.tsx")),
      false
    );
  });
});
