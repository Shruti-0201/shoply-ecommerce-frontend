import { afterEach, describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {
  buildCreateOrderPayload,
  buildUpdateStoreSettingsPayload,
  calculateDeliveryPreview,
  getEnabledPaymentOptions,
  hasStoreSettingsChanges,
  mapAdminStoreToFormInput,
  requestGetAdminStoreSettings,
  requestPublicStoreSettings,
  requestUpdateAdminStoreSettings,
  resolveSelectedPaymentMethod,
  validateStoreSettingsForm,
} from "./storeSettingsHelpers.ts";

const originalFetch = globalThis.fetch;

afterEach(() => {
  globalThis.fetch = originalFetch;
});

describe("Stage 7.9E Frontend Store & Delivery Settings Integration", () => {
  const sampleAdminSettings = {
    id: 1,
    storeName: "Shoply",
    supportEmail: "help@shoply.com",
    supportPhone: "+91 9876543210",
    storeAddress: "MG Road, Bengaluru",
    deliveryFee: 99,
    freeDeliveryThreshold: 1000,
    enabledPaymentMethods: ["COD", "UPI", "CARD"],
    currency: "INR",
    createdAt: "2026-12-15T10:00:00.000Z",
    updatedAt: "2026-12-15T10:00:00.000Z",
  };

  it("1. Loads admin store settings via GET /admin/settings/store with Bearer token", async () => {
    const calls = [];
    globalThis.fetch = async (url, init) => {
      calls.push({ url, init });
      return new Response(JSON.stringify(sampleAdminSettings), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    };

    const result = await requestGetAdminStoreSettings(
      "http://localhost:3000",
      "admin-jwt-token"
    );

    assert.equal(calls[0].url, "http://localhost:3000/admin/settings/store");
    assert.equal(calls[0].init.method, "GET");
    assert.equal(calls[0].init.headers.Authorization, "Bearer admin-jwt-token");
    assert.equal(result.storeName, "Shoply");
    assert.equal(result.deliveryFee, 99);
    assert.equal(result.currency, "INR");
  });

  it("2. Supports Store Configuration edit, sanitized save (omitting id/timestamps/currency), and cancel state restoration", async () => {
    const form = mapAdminStoreToFormInput(sampleAdminSettings);
    assert.equal(hasStoreSettingsChanges(sampleAdminSettings, form), false);

    const editedForm = {
      ...form,
      storeName: "  Shoply Express  ",
      supportEmail: "  SUPPORT@SHOPLY.IN ",
      deliveryFee: "149",
      freeDeliveryThreshold: "2000",
      enabledPaymentMethods: ["UPI", "CARD"],
    };
    assert.equal(
      hasStoreSettingsChanges(sampleAdminSettings, editedForm),
      true
    );

    const sanitizedPayload = buildUpdateStoreSettingsPayload(editedForm);
    assert.deepEqual(sanitizedPayload, {
      storeName: "Shoply Express",
      supportEmail: "support@shoply.in",
      supportPhone: "+91 9876543210",
      storeAddress: "MG Road, Bengaluru",
      deliveryFee: 149,
      freeDeliveryThreshold: 2000,
      enabledPaymentMethods: ["UPI", "CARD"],
    });

    const sentPayloads = [];
    globalThis.fetch = async (_url, init) => {
      sentPayloads.push(JSON.parse(init.body));
      return new Response(
        JSON.stringify({
          ...sampleAdminSettings,
          ...sanitizedPayload,
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      );
    };

    // Even if server metadata keys are passed in, serializer excludes them
    await requestUpdateAdminStoreSettings(
      "http://localhost:3000",
      "admin-jwt-token",
      {
        ...sanitizedPayload,
        ...({
          id: 999,
          createdAt: "2026-01-01",
          updatedAt: "2026-01-01",
          currency: "USD",
        }),
      }
    );

    assert.equal("id" in sentPayloads[0], false);
    assert.equal("createdAt" in sentPayloads[0], false);
    assert.equal("updatedAt" in sentPayloads[0], false);
    assert.equal("currency" in sentPayloads[0], false);

    // Check read-only default, Cancel restoration without API call, and post-save server refresh in UI
    const sectionSource = fs
      .readFileSync(
        path.join(
          process.cwd(),
          "components",
          "admin",
          "AdminStoreSettingsSection.tsx"
        ),
        "utf8"
      )
      .replace(/\s+/g, " ");

    assert.ok(
      sectionSource.includes("Edit Store Settings") &&
        sectionSource.includes("Cancel") &&
        sectionSource.includes("Save Changes") &&
        sectionSource.includes("await updateAdminStoreSettings(payload") &&
        sectionSource.includes(
          "const refreshed = await getAdminStoreSettings(token || undefined)"
        ),
      "AdminStoreSettingsSection must provide read-only default view, Edit/Cancel/Save, and server refresh after PATCH"
    );

    const cancelStart = sectionSource.indexOf(
      "function handleCancelStoreEdit()"
    );
    const cancelEnd = sectionSource.indexOf("function updateField");
    assert.ok(cancelStart !== -1 && cancelEnd > cancelStart);
    const cancelBody = sectionSource.slice(cancelStart, cancelEnd);
    assert.ok(
      cancelBody.includes("mapAdminStoreToFormInput(storeSettings)") &&
        cancelBody.includes("setIsEditingStore(false)") &&
        !cancelBody.includes("updateAdminStoreSettings") &&
        !cancelBody.includes("getAdminStoreSettings"),
      "Cancel handler must restore saved store values without issuing any API request"
    );
  });

  it("3 & 4. Validates deliveryFee, freeDeliveryThreshold, contact fields, and enforces at least one enabled payment method", () => {
    const invalidNumericErrors = validateStoreSettingsForm({
      storeName: "  ",
      supportEmail: "bad-email",
      supportPhone: "abc",
      storeAddress: "OK",
      deliveryFee: "-10",
      freeDeliveryThreshold: "99.5",
      enabledPaymentMethods: [],
    });

    assert.ok(invalidNumericErrors.storeName?.includes("required"));
    assert.ok(invalidNumericErrors.supportEmail?.includes("valid"));
    assert.ok(invalidNumericErrors.supportPhone?.includes("digits"));
    assert.ok(invalidNumericErrors.deliveryFee?.includes("non-negative"));
    assert.ok(
      invalidNumericErrors.freeDeliveryThreshold?.includes("non-negative")
    );
    assert.ok(
      invalidNumericErrors.enabledPaymentMethods?.includes(
        "At least one payment method"
      )
    );

    const validErrors = validateStoreSettingsForm({
      storeName: "Shoply",
      supportEmail: "",
      supportPhone: "",
      storeAddress: "",
      deliveryFee: "0",
      freeDeliveryThreshold: "500",
      enabledPaymentMethods: ["UPI"],
    });
    assert.deepEqual(validErrors, {});
  });

  it("5 & 6. Checkout calculates delivery from configured settings and excludes disabled payment methods", () => {
    const publicSettings = {
      storeName: "Shoply Express",
      supportEmail: null,
      supportPhone: null,
      storeAddress: null,
      deliveryFee: 149,
      freeDeliveryThreshold: 2000,
      enabledPaymentMethods: ["UPI", "CARD"],
      currency: "INR",
    };

    const below = calculateDeliveryPreview(1500, publicSettings);
    assert.deepEqual(below, {
      deliveryFee: 149,
      total: 1649,
      isFreeDelivery: false,
    });

    const exact = calculateDeliveryPreview(2000, publicSettings);
    assert.deepEqual(exact, {
      deliveryFee: 0,
      total: 2000,
      isFreeDelivery: true,
    });

    const above = calculateDeliveryPreview(3200, publicSettings);
    assert.deepEqual(above, {
      deliveryFee: 0,
      total: 3200,
      isFreeDelivery: true,
    });

    // Disabled COD must not be returned or auto-selected
    const options = getEnabledPaymentOptions(
      publicSettings.enabledPaymentMethods
    );
    assert.deepEqual(
      options.map((o) => o.enumValue),
      ["UPI", "CARD"]
    );
    assert.equal(
      resolveSelectedPaymentMethod("COD", publicSettings.enabledPaymentMethods),
      "UPI"
    );
    assert.equal(
      resolveSelectedPaymentMethod("CARD", publicSettings.enabledPaymentMethods),
      "CARD"
    );

    // Ensure checkout page does not hardcode subtotal >= 1000 ? 0 : 99 fallback
    const checkoutSource = fs.readFileSync(
      path.join(process.cwd(), "app", "checkout", "page.tsx"),
      "utf8"
    );
    assert.equal(checkoutSource.includes("subtotal >= 1000 ? 0 : 99"), false);
    assert.ok(checkoutSource.includes("getPublicStoreSettings"));
    assert.ok(checkoutSource.includes("calculateDeliveryPreview"));
    assert.ok(checkoutSource.includes("getEnabledPaymentOptions"));
  });

  it("7. Handles public and admin settings load failure and retry cleanly without silent fallback", async () => {
    globalThis.fetch = async () =>
      new Response(JSON.stringify({ message: "Gateway unavailable" }), {
        status: 503,
        headers: { "Content-Type": "application/json" },
      });

    await assert.rejects(
      () => requestPublicStoreSettings("http://localhost:3000"),
      (err) => err.status === 503 && err.message === "Gateway unavailable"
    );

    await assert.rejects(
      () =>
        requestGetAdminStoreSettings(
          "http://localhost:3000",
          "admin-jwt-token"
        ),
      (err) => err.status === 503 && err.message === "Gateway unavailable"
    );

    const checkoutSource = fs
      .readFileSync(
        path.join(process.cwd(), "app", "checkout", "page.tsx"),
        "utf8"
      )
      .replace(/\s+/g, " ");
    assert.ok(
      checkoutSource.includes("Unable to load payment and delivery settings") &&
        checkoutSource.includes("Retry Loading Settings") &&
        checkoutSource.includes("onClick={loadStoreSettings}"),
      "Checkout must render error and retry UI when settings fail to load"
    );
  });

  it("8. Order submission payload excludes deliveryFee, total, and item prices", () => {
    const payload = buildCreateOrderPayload({
      customerName: "  Ananya Rao  ",
      customerPhone: " 9876543210 ",
      customerEmail: " ananya@example.com ",
      shippingAddress: " 12 Residency Road ",
      apartment: "   ",
      city: " Bengaluru ",
      state: " Karnataka ",
      pincode: " 560001 ",
      paymentMethod: "UPI",
      items: [{ productId: 4, quantity: 2 }],
    });

    assert.deepEqual(Object.keys(payload).sort(), [
      "apartment",
      "city",
      "customerEmail",
      "customerName",
      "customerPhone",
      "items",
      "paymentMethod",
      "pincode",
      "shippingAddress",
      "state",
    ]);
    assert.equal("deliveryFee" in payload, false);
    assert.equal("total" in payload, false);
    assert.equal(payload.apartment, undefined);
    assert.deepEqual(payload.items, [{ productId: 4, quantity: 2 }]);

    const checkoutSource = fs.readFileSync(
      path.join(process.cwd(), "app", "checkout", "page.tsx"),
      "utf8"
    );
    assert.ok(checkoutSource.includes("buildCreateOrderPayload"));
  });
});
