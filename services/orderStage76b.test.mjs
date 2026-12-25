import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {
  ADMIN_PAYMENT_METHOD_OPTIONS,
  MY_ORDERS_LOGIN_REDIRECT,
  VALID_ADMIN_PAYMENT_METHODS,
  assertValidAdminPaymentMethod,
  formatOrderDate,
  getCancelledOrderDisplay,
} from "./orderFormatters.ts";

describe("Stage 7.6B Frontend Order Polish", () => {
  it("exposes exact backend payment method filter options (COD, UPI, CARD)", () => {
    assert.deepEqual([...VALID_ADMIN_PAYMENT_METHODS], ["COD", "UPI", "CARD"]);
    assert.deepEqual(
      ADMIN_PAYMENT_METHOD_OPTIONS.map((o) => o.value),
      ["COD", "UPI", "CARD"]
    );

    const adminOrdersPagePath = path.join(
      process.cwd(),
      "app",
      "admin",
      "orders",
      "page.tsx"
    );
    const adminOrdersSource = fs.readFileSync(adminOrdersPagePath, "utf8");
    assert.ok(
      adminOrdersSource.includes("ADMIN_PAYMENT_METHOD_OPTIONS"),
      "Admin Orders page should render options from ADMIN_PAYMENT_METHOD_OPTIONS"
    );
    assert.ok(
      !adminOrdersSource.includes("STRIPE") &&
        !adminOrdersSource.includes("RAZORPAY"),
      "Admin Orders page must not contain STRIPE or RAZORPAY options"
    );
  });

  it("validates payment method values and rejects unsupported methods like STRIPE/RAZORPAY", () => {
    for (const valid of ["COD", "UPI", "CARD"]) {
      assert.doesNotThrow(() => assertValidAdminPaymentMethod(valid));
    }

    assert.throws(
      () => assertValidAdminPaymentMethod("STRIPE"),
      /Invalid paymentMethod/
    );
    assert.throws(
      () => assertValidAdminPaymentMethod("RAZORPAY"),
      /Invalid paymentMethod/
    );
  });

  it("redirects unauthenticated My Orders visitors to /login?redirect=/account/orders", () => {
    assert.equal(MY_ORDERS_LOGIN_REDIRECT, "/login?redirect=/account/orders");

    const ordersPagePath = path.join(
      process.cwd(),
      "app",
      "account",
      "orders",
      "page.tsx"
    );
    const ordersSource = fs.readFileSync(ordersPagePath, "utf8");
    assert.ok(
      ordersSource.includes("router.replace(MY_ORDERS_LOGIN_REDIRECT)"),
      "Expected automatic router.replace to MY_ORDERS_LOGIN_REDIRECT"
    );
    assert.ok(
      !ordersSource.includes("/account/login"),
      "Should not reference nonexistent /account/login route"
    );

    const loginPagePath = path.join(process.cwd(), "app", "login", "page.tsx");
    const loginSource = fs.readFileSync(loginPagePath, "utf8");
    assert.ok(
      loginSource.includes('searchParams.get("redirect")'),
      "Login page should read redirect query param"
    );
    assert.ok(
      loginSource.includes("router.push(redirectUrl)"),
      "Login page should navigate to redirectUrl after login"
    );
  });

  it("displays CANCELLED status, reason, and formatted cancelledAt date for cancelled orders only", () => {
    const cancelled = getCancelledOrderDisplay({
      status: "CANCELLED",
      cancellationReason: "Customer requested cancellation",
      cancelledAt: "2026-11-27T10:30:00.000Z",
    });

    assert.ok(cancelled);
    assert.equal(cancelled.statusLabel, "CANCELLED");
    assert.equal(cancelled.reason, "Customer requested cancellation");
    assert.equal(
      cancelled.cancelledDate,
      formatOrderDate("2026-11-27T10:30:00.000Z")
    );
    assert.ok(cancelled.cancelledDate && cancelled.cancelledDate.length > 0);

    const ordersPagePath = path.join(
      process.cwd(),
      "app",
      "account",
      "orders",
      "page.tsx"
    );
    const ordersSource = fs.readFileSync(ordersPagePath, "utf8");
    assert.ok(
      ordersSource.includes("Cancelled on: {cancelledInfo.cancelledDate}"),
      "My Orders page should display 'Cancelled on: {cancelledInfo.cancelledDate}'"
    );
    assert.ok(
      !ordersSource.includes("sm:flex-row sm:items-center sm:justify-between\">\n                    <div>\n                      <span className=\"font-semibold\">\n                        Order {cancelledInfo.statusLabel}"),
      "Cancellation date should sit directly below cancellation reason"
    );

    const missingDateCancelled = getCancelledOrderDisplay({
      status: "CANCELLED",
      cancellationReason: null,
      cancelledAt: null,
    });
    assert.ok(missingDateCancelled);
    assert.equal(missingDateCancelled.cancelledDate, null);

    for (const activeStatus of [
      "PENDING",
      "CONFIRMED",
      "PROCESSING",
      "SHIPPED",
      "DELIVERED",
    ]) {
      assert.equal(
        getCancelledOrderDisplay({
          status: activeStatus,
          cancellationReason: "Should not appear",
          cancelledAt: "2026-11-27T10:30:00.000Z",
        }),
        null
      );
    }
  });
});
