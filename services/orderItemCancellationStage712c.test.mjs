import { afterEach, describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {
  canCustomerCancelOrderItem,
  formatItemCancellationActorLabel,
  getOrderItemQuantities,
  getPartialItemOnlinePaymentNotice,
  requestCancelMyOrderItem,
  validateCustomerCancellationReason,
  validateOrderItemCancellationQuantity,
} from "./orderCancellationHelpers.ts";

const originalFetch = globalThis.fetch;

afterEach(() => {
  globalThis.fetch = originalFetch;
});

function readNormalized(relativePath) {
  return fs
    .readFileSync(path.join(process.cwd(), relativePath), "utf8")
    .replace(/\s+/g, " ");
}

describe("Stage 7.12C Frontend Partial Order Item Cancellation", () => {
  it("1. Shows Cancel Item button ONLY for PENDING, CONFIRMED, PROCESSING and when activeQuantity > 0", () => {
    const activeItem = { quantity: 3, cancelledQuantity: 1, activeQuantity: 2 };
    const fullyCancelledItem = {
      quantity: 2,
      cancelledQuantity: 2,
      activeQuantity: 0,
    };

    assert.equal(canCustomerCancelOrderItem("PENDING", activeItem), true);
    assert.equal(canCustomerCancelOrderItem("CONFIRMED", activeItem), true);
    assert.equal(canCustomerCancelOrderItem("PROCESSING", activeItem), true);

    assert.equal(canCustomerCancelOrderItem("SHIPPED", activeItem), false);
    assert.equal(canCustomerCancelOrderItem("DELIVERED", activeItem), false);
    assert.equal(canCustomerCancelOrderItem("CANCELLED", activeItem), false);

    assert.equal(
      canCustomerCancelOrderItem("PENDING", fullyCancelledItem),
      false
    );
    assert.equal(
      canCustomerCancelOrderItem("CONFIRMED", fullyCancelledItem),
      false
    );

    const customerPage = readNormalized("app/account/orders/page.tsx");
    assert.ok(
      customerPage.includes("canCustomerCancelOrderItem( order.status, item )") &&
        customerPage.includes("Cancel Item") &&
        customerPage.includes("Cancel Order"),
      "Customer My Orders must gate per-item Cancel Item button and retain order-level Cancel Order"
    );
  });

  it("2. Validates cancellation quantity selector limits from 1 through activeQuantity", () => {
    assert.deepEqual(validateOrderItemCancellationQuantity(1, 3), {
      valid: true,
      quantity: 1,
      error: null,
    });
    assert.deepEqual(validateOrderItemCancellationQuantity(3, 3), {
      valid: true,
      quantity: 3,
      error: null,
    });

    assert.equal(validateOrderItemCancellationQuantity(0, 3).valid, false);
    assert.equal(validateOrderItemCancellationQuantity(-1, 3).valid, false);
    assert.equal(validateOrderItemCancellationQuantity(1.5, 3).valid, false);
    assert.equal(validateOrderItemCancellationQuantity(4, 3).valid, false);
    assert.equal(validateOrderItemCancellationQuantity(1, 0).valid, false);

    const customerPage = readNormalized("app/account/orders/page.tsx");
    assert.ok(
      customerPage.includes("id=\"cancel-order-item-quantity\"") &&
        customerPage.includes("Select between 1 and {activeQuantity} unit"),
      "Cancel Item modal must render bounded quantity selector from 1 to activeQuantity"
    );
  });

  it("3. Validates required reason (3-500 chars) and trims whitespace", () => {
    assert.equal(validateCustomerCancellationReason("").valid, false);
    assert.equal(validateCustomerCancellationReason("   ").valid, false);
    assert.equal(validateCustomerCancellationReason("ab").valid, false);
    assert.equal(validateCustomerCancellationReason("x".repeat(501)).valid, false);
    assert.deepEqual(
      validateCustomerCancellationReason("  Need   fewer   units  "),
      {
        valid: true,
        normalized: "Need fewer units",
        error: null,
      }
    );
  });

  it("4. Prevents duplicate item cancellation submissions while request is in flight", () => {
    const customerPage = readNormalized("app/account/orders/page.tsx");
    assert.ok(
      customerPage.includes(
        "if (!cancellingItemState || !token || isCancellingItem) return;"
      ) &&
        customerPage.includes("function closeCancelItemModal() { if (isCancellingItem) return;") &&
        customerPage.includes("disabled={isCancellingItem || quantityOptions.length === 0}"),
      "Cancel Item modal must guard against duplicate submissions and disable buttons while loading"
    );
  });

  it("5. Shows non-automatic refund clarification notice for UPI/CARD and hides for COD", () => {
    assert.equal(getPartialItemOnlinePaymentNotice("COD"), null);
    assert.ok(
      getPartialItemOnlinePaymentNotice("UPI")?.includes(
        "Refunds for UPI or Card payments are not processed automatically"
      )
    );
    assert.ok(
      getPartialItemOnlinePaymentNotice("CARD")?.includes(
        "payment status will remain unchanged"
      )
    );

    const customerPage = readNormalized("app/account/orders/page.tsx");
    assert.ok(
      customerPage.includes(
        "getPartialItemOnlinePaymentNotice( order.paymentMethod )"
      ),
      "Cancel Item modal must surface online payment non-refund notice"
    );
  });

  it("6. Derives and renders Ordered, Cancelled, and Active quantities plus Cancelled / Fully Cancelled badges", () => {
    assert.deepEqual(
      getOrderItemQuantities({ quantity: 3, cancelledQuantity: 0 }),
      {
        quantity: 3,
        cancelledQuantity: 0,
        activeQuantity: 3,
        isPartiallyCancelled: false,
        isFullyCancelled: false,
      }
    );

    assert.deepEqual(
      getOrderItemQuantities({
        quantity: 3,
        cancelledQuantity: 1,
        activeQuantity: 2,
      }),
      {
        quantity: 3,
        cancelledQuantity: 1,
        activeQuantity: 2,
        isPartiallyCancelled: true,
        isFullyCancelled: false,
      }
    );

    assert.deepEqual(
      getOrderItemQuantities({
        quantity: 3,
        cancelledQuantity: 3,
        activeQuantity: 0,
      }),
      {
        quantity: 3,
        cancelledQuantity: 3,
        activeQuantity: 0,
        isPartiallyCancelled: false,
        isFullyCancelled: true,
      }
    );

    const customerPage = readNormalized("app/account/orders/page.tsx");
    assert.ok(
      customerPage.includes("Ordered:") &&
        customerPage.includes("Active:") &&
        customerPage.includes("Cancelled:") &&
        customerPage.includes("Fully Cancelled") &&
        customerPage.includes("{cancelledQuantity} Cancelled"),
      "Customer order items must clearly render ordered/active/cancelled quantities and status badges"
    );
  });

  it("7. Displays customer Item Cancellation History with product, quantity, reason, actor, and timestamp", () => {
    assert.equal(
      formatItemCancellationActorLabel({
        id: 1,
        name: "Asha",
        email: "asha@example.com",
        role: "CUSTOMER",
      }),
      "Asha (Customer)"
    );
    assert.equal(
      formatItemCancellationActorLabel({
        id: 2,
        name: "Support Admin",
        email: "admin@shoply.com",
        role: "ADMIN",
      }),
      "Support Admin (Admin)"
    );

    const customerPage = readNormalized("app/account/orders/page.tsx");
    assert.ok(
      customerPage.includes("order.itemCancellationHistory && order.itemCancellationHistory.length > 0") &&
        customerPage.includes("Item Cancellation History") &&
        customerPage.includes("entry.productNameSnapshot") &&
        customerPage.includes("entry.cancelledQuantity") &&
        customerPage.includes("entry.reason") &&
        customerPage.includes("formatItemCancellationActorLabel( entry.changedByUser )") &&
        customerPage.includes("formatNameEditDateTime(entry.createdAt)"),
      "Customer My Orders must display compact Item Cancellation History when records exist"
    );
  });

  it("8. Calls PATCH /orders/:id/items/:itemId/cancel with strictly { quantity, reason } and refreshes updated totals", async () => {
    const calls = [];
    globalThis.fetch = async (url, init) => {
      calls.push({ url, init });
      return new Response(
        JSON.stringify({
          id: 401,
          orderNumber: "SHP-20261215-ITEM",
          status: "CONFIRMED",
          subtotal: "1000.00",
          deliveryFee: "0.00",
          total: "1000.00",
          items: [
            {
              id: 71,
              quantity: 3,
              cancelledQuantity: 1,
              activeQuantity: 2,
            },
          ],
          itemCancellationHistory: [
            {
              id: 1,
              orderId: 401,
              orderItemId: 71,
              productId: 9,
              productNameSnapshot: "Coffee Grinder",
              unitPrice: 500,
              cancelledQuantity: 1,
              reason: "Ordered 1 extra unit",
              createdAt: "2026-12-15T14:50:00.000Z",
              changedByUser: {
                id: 5,
                name: "Test Customer",
                email: "cust@example.com",
                role: "CUSTOMER",
              },
            },
          ],
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      );
    };

    const updated = await requestCancelMyOrderItem(
      "http://localhost:3000",
      401,
      71,
      1,
      "  Ordered   1   extra unit  ",
      "cust-token"
    );

    assert.equal(
      calls[0].url,
      "http://localhost:3000/orders/401/items/71/cancel"
    );
    assert.equal(calls[0].init.method, "PATCH");
    assert.equal(calls[0].init.headers.Authorization, "Bearer cust-token");
    const body = JSON.parse(calls[0].init.body);
    assert.deepEqual(body, {
      quantity: 1,
      reason: "Ordered 1 extra unit",
    });
    assert.equal("price" in body, false);
    assert.equal("total" in body, false);
    assert.equal("userId" in body, false);
    assert.equal("cancelledQuantity" in body, false);
    assert.equal(updated.total, "1000.00");
    assert.equal(updated.items[0].activeQuantity, 2);

    const customerPage = readNormalized("app/account/orders/page.tsx");
    assert.ok(
      customerPage.includes(
        "await cancelMyOrderItem( order.id, item.id, qtyValidation.quantity, reasonValidation.normalized, token )"
      ) &&
        customerPage.includes("await refreshOrdersList(token).catch(() => {})"),
      "Customer handler must call cancelMyOrderItem and refresh My Orders on success"
    );
  });

  it("9. Surfaces real backend errors, refreshes My Orders, and preserves selected quantity and reason", async () => {
    globalThis.fetch = async () =>
      new Response(
        JSON.stringify({
          statusCode: 409,
          message:
            "Order item cancellation conflicted with a concurrent update. Please refresh and try again.",
        }),
        { status: 409, headers: { "Content-Type": "application/json" } }
      );

    await assert.rejects(
      () =>
        requestCancelMyOrderItem(
          "http://localhost:3000",
          401,
          71,
          2,
          "Need to remove two",
          "cust-token"
        ),
      (err) =>
        err.status === 409 &&
        err.message.includes("conflicted with a concurrent update")
    );

    const customerPage = readNormalized("app/account/orders/page.tsx");
    const catchIdx = customerPage.indexOf(
      "Failed to cancel order item. Please try again."
    );
    assert.ok(catchIdx !== -1);
    const catchSection = customerPage.slice(catchIdx, catchIdx + 260);
    assert.ok(
      catchSection.includes("refreshOrdersList(token).catch(() => {})") &&
        !catchSection.includes("setCancelItemReason") &&
        !catchSection.includes("setCancelItemQuantity") &&
        !catchSection.includes("setCancellingItemState(null)"),
      "Item cancel error handler must refresh order list while keeping modal open with preserved quantity/reason"
    );
  });

  it("10. Renders Admin Order Details ordered/cancelled/active quantities and Partial Item Cancellation History without admin cancel button", () => {
    const adminPage = readNormalized("app/admin/orders/[id]/page.tsx");

    assert.ok(
      adminPage.includes("Ordered Qty") &&
        adminPage.includes("Cancelled Qty") &&
        adminPage.includes("Active Qty") &&
        adminPage.includes("Active Subtotal") &&
        adminPage.includes("Partial Item Cancellation History") &&
        adminPage.includes("entry.productNameSnapshot") &&
        adminPage.includes("entry.unitPrice") &&
        adminPage.includes("entry.cancelledQuantity") &&
        adminPage.includes("entry.reason") &&
        adminPage.includes("formatItemCancellationActorLabel( entry.changedByUser )"),
      "Admin Order Details must display item cancellation columns and Partial Item Cancellation History"
    );

    assert.equal(
      adminPage.includes("Cancel Item"),
      false,
      "Admin Order Details must NOT add an admin Cancel Item button in Stage 7.12C"
    );
  });
});
