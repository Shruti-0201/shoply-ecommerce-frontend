import { afterEach, describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {
  canCustomerCancelOrder,
  getOnlinePaymentCancellationNotice,
  isOnlinePaymentMethod,
  normalizeCancellationReason,
  requestCancelMyOrder,
  validateCustomerCancellationReason,
} from "./orderCancellationHelpers.ts";

const originalFetch = globalThis.fetch;

afterEach(() => {
  globalThis.fetch = originalFetch;
});

describe("Stage 7.11C Frontend Customer Order Cancellation", () => {
  it("1 & 2. Shows Cancel Order button ONLY for PENDING, CONFIRMED, and PROCESSING statuses", () => {
    assert.equal(canCustomerCancelOrder("PENDING"), true);
    assert.equal(canCustomerCancelOrder("CONFIRMED"), true);
    assert.equal(canCustomerCancelOrder("PROCESSING"), true);

    assert.equal(canCustomerCancelOrder("SHIPPED"), false);
    assert.equal(canCustomerCancelOrder("DELIVERED"), false);
    assert.equal(canCustomerCancelOrder("CANCELLED"), false);
    assert.equal(canCustomerCancelOrder(""), false);
    assert.equal(canCustomerCancelOrder(null), false);

    const ordersPageSource = fs
      .readFileSync(
        path.join(process.cwd(), "app", "account", "orders", "page.tsx"),
        "utf8"
      )
      .replace(/\s+/g, " ");

    assert.ok(
      ordersPageSource.includes("canCustomerCancelOrder(order.status)") &&
        ordersPageSource.includes("Cancel Order"),
      "My Orders page must gate Cancel Order button using canCustomerCancelOrder(order.status)"
    );
  });

  it("3 & 8. Opens Cancel Order modal, supports Cancel reset without API calls, and blocks duplicate submissions", () => {
    const ordersPageSource = fs
      .readFileSync(
        path.join(process.cwd(), "app", "account", "orders", "page.tsx"),
        "utf8"
      )
      .replace(/\s+/g, " ");

    assert.ok(
      ordersPageSource.includes("function openCancelOrderModal(order: Order)") &&
        ordersPageSource.includes("function closeCancelOrderModal()") &&
        ordersPageSource.includes("This action cannot be undone.") &&
        ordersPageSource.includes("<textarea") &&
        ordersPageSource.includes("Confirm Cancellation") &&
        ordersPageSource.includes("if (!cancellingOrder || !token || isCancelling) return") &&
        ordersPageSource.includes("disabled={isCancelling}"),
      "Cancel modal must support open/cancel, irreversible warning, textarea reason, and duplicate-submit protection"
    );

    const closeStart = ordersPageSource.indexOf("function closeCancelOrderModal()");
    const closeEnd = ordersPageSource.indexOf(
      "async function handleConfirmCancelOrder"
    );
    assert.ok(closeStart !== -1 && closeEnd > closeStart);
    const closeBody = ordersPageSource.slice(closeStart, closeEnd);
    assert.ok(
      closeBody.includes("setCancellingOrder(null)") &&
        closeBody.includes('setCancelReasonInput("")') &&
        closeBody.includes("setCancelError(null)") &&
        !closeBody.includes("cancelMyOrder"),
      "Closing cancel modal must clear state without triggering API call"
    );
  });

  it("4. Validates required cancellation reason with whitespace normalization and 3-500 char bounds", () => {
    assert.equal(
      normalizeCancellationReason("  Ordered   wrong   item  "),
      "Ordered wrong item"
    );

    assert.equal(validateCustomerCancellationReason("").valid, false);
    assert.equal(validateCustomerCancellationReason("   ").valid, false);
    assert.equal(validateCustomerCancellationReason("ab").valid, false);
    assert.equal(
      validateCustomerCancellationReason("x".repeat(501)).valid,
      false
    );
    assert.deepEqual(
      validateCustomerCancellationReason("  Changed   delivery plans  "),
      {
        valid: true,
        normalized: "Changed delivery plans",
        error: null,
      }
    );
    assert.equal(
      validateCustomerCancellationReason("x".repeat(500)).valid,
      true
    );
  });

  it("5 & 6. Sends PATCH /orders/:id/cancel with only { reason } and triggers order list refresh", async () => {
    const calls = [];
    globalThis.fetch = async (url, init) => {
      calls.push({ url, init });
      return new Response(
        JSON.stringify({
          id: 91,
          orderNumber: "SHP-20261215-TEST",
          status: "CANCELLED",
          cancellationReason: "Changed delivery plans",
          cancelledAt: "2026-12-15T07:12:00.000Z",
          paymentMethod: "COD",
          paymentStatus: "PENDING",
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      );
    };

    const updated = await requestCancelMyOrder(
      "http://localhost:3000",
      91,
      "  Changed   delivery plans ",
      "cust-jwt"
    );

    assert.equal(calls[0].url, "http://localhost:3000/orders/91/cancel");
    assert.equal(calls[0].init.method, "PATCH");
    assert.equal(calls[0].init.headers.Authorization, "Bearer cust-jwt");
    const sentBody = JSON.parse(calls[0].init.body);
    assert.deepEqual(sentBody, { reason: "Changed delivery plans" });
    assert.equal("status" in sentBody, false);
    assert.equal("userId" in sentBody, false);
    assert.equal(updated.status, "CANCELLED");

    const ordersPageSource = fs
      .readFileSync(
        path.join(process.cwd(), "app", "account", "orders", "page.tsx"),
        "utf8"
      )
      .replace(/\s+/g, " ");
    assert.ok(
      ordersPageSource.includes("await cancelMyOrder( cancellingOrder.id, validation.normalized, token )") &&
        ordersPageSource.includes("await refreshOrdersList(token).catch(() => {})") &&
        ordersPageSource.includes("has been cancelled."),
      "Successful cancellation must call cancelMyOrder, refresh My Orders, and show success message"
    );
  });

  it("7. Handles backend error responses and refreshes orders for concurrent status changes", async () => {
    globalThis.fetch = async () =>
      new Response(
        JSON.stringify({
          statusCode: 400,
          message:
            'Cannot transition order from status "SHIPPED" to "CANCELLED". Shipped orders cannot be cancelled.',
        }),
        { status: 400, headers: { "Content-Type": "application/json" } }
      );

    await assert.rejects(
      () =>
        requestCancelMyOrder(
          "http://localhost:3000",
          91,
          "Cancel late order",
          "cust-jwt"
        ),
      (err) =>
        err.status === 400 &&
        err.message.includes('from status "SHIPPED" to "CANCELLED"')
    );

    const ordersPageSource = fs
      .readFileSync(
        path.join(process.cwd(), "app", "account", "orders", "page.tsx"),
        "utf8"
      )
      .replace(/\s+/g, " ");
    const errIdx = ordersPageSource.indexOf("} catch (err: unknown) {");
    // Locate the handleConfirmCancelOrder catch block near the end of handlers
    const cancelCatchStart = ordersPageSource.indexOf(
      "Failed to cancel order. Please try again."
    );
    assert.ok(errIdx !== -1 && cancelCatchStart !== -1);
    const cancelCatchTail = ordersPageSource.slice(
      cancelCatchStart,
      cancelCatchStart + 220
    );
    assert.ok(
      cancelCatchTail.includes("refreshOrdersList(token).catch(() => {})") &&
        !cancelCatchTail.includes("setSuccessMessage"),
      "Error handler must surface backend message and refresh order list without setting a false success message"
    );
  });

  it("9. Displays neutral non-refund clarification for online payment orders (UPI/CARD) and not for COD", () => {
    assert.equal(isOnlinePaymentMethod("UPI"), true);
    assert.equal(isOnlinePaymentMethod("CARD"), true);
    assert.equal(isOnlinePaymentMethod("COD"), false);

    assert.equal(getOnlinePaymentCancellationNotice("COD"), null);
    const upiNotice = getOnlinePaymentCancellationNotice("UPI");
    const cardNotice = getOnlinePaymentCancellationNotice("CARD");
    assert.ok(
      upiNotice?.includes("does not confirm or process an automatic refund") &&
        cardNotice?.includes("Payment refund processing is not integrated yet")
    );

    const ordersPageSource = fs
      .readFileSync(
        path.join(process.cwd(), "app", "account", "orders", "page.tsx"),
        "utf8"
      )
      .replace(/\s+/g, " ");
    assert.ok(
      ordersPageSource.includes(
        "getOnlinePaymentCancellationNotice( cancellingOrder.paymentMethod )"
      ) &&
        ordersPageSource.includes(
          "getOnlinePaymentCancellationNotice(order.paymentMethod)"
        ),
      "My Orders must show online payment refund clarification for UPI/CARD orders"
    );
  });
});
