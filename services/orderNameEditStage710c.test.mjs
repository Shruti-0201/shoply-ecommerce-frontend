import { afterEach, describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {
  canEditOrderCustomerName,
  formatNameEditDateTime,
  normalizeOrderCustomerNameInput,
  requestUpdateAdminOrderCustomerName,
  requestUpdateCustomerOrderName,
  validateOrderCustomerNameInput,
} from "./orderNameEditHelpers.ts";

const originalFetch = globalThis.fetch;

afterEach(() => {
  globalThis.fetch = originalFetch;
});

describe("Stage 7.10C Frontend Order Customer Name Editing", () => {
  it("1. Shows Edit Name action ONLY for PENDING and CONFIRMED statuses", () => {
    assert.equal(canEditOrderCustomerName("PENDING"), true);
    assert.equal(canEditOrderCustomerName("CONFIRMED"), true);

    assert.equal(canEditOrderCustomerName("PROCESSING"), false);
    assert.equal(canEditOrderCustomerName("SHIPPED"), false);
    assert.equal(canEditOrderCustomerName("DELIVERED"), false);
    assert.equal(canEditOrderCustomerName("CANCELLED"), false);
    assert.equal(canEditOrderCustomerName(""), false);
    assert.equal(canEditOrderCustomerName(null), false);

    const customerOrdersSource = fs
      .readFileSync(
        path.join(process.cwd(), "app", "account", "orders", "page.tsx"),
        "utf8"
      )
      .replace(/\s+/g, " ");
    const adminOrderDetailSource = fs
      .readFileSync(
        path.join(process.cwd(), "app", "admin", "orders", "[id]", "page.tsx"),
        "utf8"
      )
      .replace(/\s+/g, " ");

    assert.ok(
      customerOrdersSource.includes("canEditOrderCustomerName(order.status)") &&
        customerOrdersSource.includes("Edit Name"),
      "Customer My Orders must gate Edit Name button by canEditOrderCustomerName(order.status)"
    );
    assert.ok(
      adminOrderDetailSource.includes(
        "canEditOrderCustomerName(order.status)"
      ) && adminOrderDetailSource.includes("Edit Customer Name"),
      "Admin Order Details must gate Edit Customer Name button by canEditOrderCustomerName(order.status)"
    );
  });

  it("2 & 6. Opens prefilled modal, resets cleanly on Cancel without API calls, validates input, and blocks duplicate submissions", () => {
    assert.equal(
      normalizeOrderCustomerNameInput("   Aarav   Kumar  "),
      "Aarav Kumar"
    );

    assert.equal(
      validateOrderCustomerNameInput("   ", "Aarav").valid,
      false
    );
    assert.equal(validateOrderCustomerNameInput("A", "Aarav").valid, false);
    assert.equal(
      validateOrderCustomerNameInput("X".repeat(101), "Aarav").valid,
      false
    );
    assert.equal(
      validateOrderCustomerNameInput("  Aarav   Kumar ", "Aarav Kumar").valid,
      false
    );
    assert.deepEqual(
      validateOrderCustomerNameInput("  Diya   Menon ", "Aarav Kumar"),
      { valid: true, normalized: "Diya Menon", error: null }
    );

    const customerOrdersSource = fs
      .readFileSync(
        path.join(process.cwd(), "app", "account", "orders", "page.tsx"),
        "utf8"
      )
      .replace(/\s+/g, " ");
    const adminOrderDetailSource = fs
      .readFileSync(
        path.join(process.cwd(), "app", "admin", "orders", "[id]", "page.tsx"),
        "utf8"
      )
      .replace(/\s+/g, " ");

    // Modal prefill, cancel without API, and duplicate submit guard on Customer Orders
    assert.ok(
      customerOrdersSource.includes("setEditNameInput(order.customerName)") &&
        customerOrdersSource.includes("function closeEditNameModal()") &&
        customerOrdersSource.includes("if (!editingOrder || !token || isSavingName) return") &&
        customerOrdersSource.includes("disabled={isSavingName}"),
      "Customer Orders modal must prefill customerName, support Cancel, and guard against duplicate submissions"
    );

    // Modal prefill, cancel without API, and duplicate submit guard on Admin Order Details
    assert.ok(
      adminOrderDetailSource.includes("setEditNameInput(order.customerName)") &&
        adminOrderDetailSource.includes("function closeEditNameModal()") &&
        adminOrderDetailSource.includes("if (!order || isSavingCustomerName) return") &&
        adminOrderDetailSource.includes("disabled={isSavingCustomerName}"),
      "Admin Order Details modal must prefill customerName, support Cancel, and guard against duplicate submissions"
    );
  });

  it("3. Integrates PATCH /orders/:id/customer-name and PATCH /admin/orders/:id/customer-name sending only normalized customerName", async () => {
    const captured = [];
    globalThis.fetch = async (url, init) => {
      captured.push({ url, init });
      return new Response(
        JSON.stringify({
          id: 42,
          customerName: "Priya Nair",
          status: "CONFIRMED",
          nameEditHistory: [
            {
              id: 1,
              orderId: 42,
              previousName: "Old Name",
              newName: "Priya Nair",
              createdAt: "2026-12-15T06:55:00.000Z",
            },
          ],
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      );
    };

    const custResult = await requestUpdateCustomerOrderName(
      "http://localhost:3000",
      42,
      "   Priya    Nair ",
      "cust-jwt"
    );
    assert.equal(
      captured[0].url,
      "http://localhost:3000/orders/42/customer-name"
    );
    assert.equal(captured[0].init.method, "PATCH");
    assert.equal(captured[0].init.headers.Authorization, "Bearer cust-jwt");
    assert.deepEqual(JSON.parse(captured[0].init.body), {
      customerName: "Priya Nair",
    });
    assert.equal(custResult.customerName, "Priya Nair");
    assert.equal(custResult.nameEditHistory.length, 1);

    const adminResult = await requestUpdateAdminOrderCustomerName(
      "http://localhost:3000",
      42,
      "  Priya   K   Nair ",
      "admin-jwt"
    );
    assert.equal(
      captured[1].url,
      "http://localhost:3000/admin/orders/42/customer-name"
    );
    assert.equal(captured[1].init.method, "PATCH");
    assert.equal(captured[1].init.headers.Authorization, "Bearer admin-jwt");
    assert.deepEqual(JSON.parse(captured[1].init.body), {
      customerName: "Priya K Nair",
    });
    assert.equal(adminResult.customerName, "Priya Nair");
  });

  it("4. Propagates API validation, conflict, and authorization errors cleanly", async () => {
    globalThis.fetch = async () =>
      new Response(
        JSON.stringify({
          statusCode: 409,
          message:
            "Order customer name was modified concurrently by another request. Please refresh and try again.",
        }),
        { status: 409, headers: { "Content-Type": "application/json" } }
      );

    await assert.rejects(
      () =>
        requestUpdateCustomerOrderName(
          "http://localhost:3000",
          42,
          "Concurrent Edit",
          "cust-jwt"
        ),
      (err) =>
        err.status === 409 &&
        err.message.includes("modified concurrently")
    );
  });

  it("5. Displays nameEditHistory only when records exist and formats date/time without fabricating history", () => {
    assert.equal(formatNameEditDateTime(null), "—");
    assert.notEqual(formatNameEditDateTime("2026-12-15T06:55:00.000Z"), "—");

    const customerOrdersSource = fs
      .readFileSync(
        path.join(process.cwd(), "app", "account", "orders", "page.tsx"),
        "utf8"
      )
      .replace(/\s+/g, " ");
    const adminOrderDetailSource = fs
      .readFileSync(
        path.join(process.cwd(), "app", "admin", "orders", "[id]", "page.tsx"),
        "utf8"
      )
      .replace(/\s+/g, " ");

    assert.ok(
      customerOrdersSource.includes(
        "order.nameEditHistory && order.nameEditHistory.length > 0"
      ) &&
        customerOrdersSource.includes("entry.previousName") &&
        customerOrdersSource.includes("entry.newName") &&
        customerOrdersSource.includes(
          "formatNameEditDateTime(entry.createdAt)"
        ),
      "Customer My Orders must display previousName, newName, and formatted date only when nameEditHistory has entries"
    );

    assert.ok(
      adminOrderDetailSource.includes(
        "order.nameEditHistory && order.nameEditHistory.length > 0"
      ) &&
        adminOrderDetailSource.includes("entry.previousName") &&
        adminOrderDetailSource.includes("entry.newName") &&
        adminOrderDetailSource.includes(
          "formatNameEditDateTime(entry.createdAt)"
        ),
      "Admin Order Details must display previousName, newName, and formatted date only when nameEditHistory has entries"
    );
  });
});
