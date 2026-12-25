import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {
  buildOrderPartyLabels,
  getAdminCustomerDetailsHref,
  getAdminOrderDetailsHref,
} from "./customerDetailsHelpers.ts";

describe("Stage 7.7D Frontend Admin Customer Details & Order History", () => {
  it("builds exact View Details navigation href using the customer ID", () => {
    assert.equal(getAdminCustomerDetailsHref(58), "/admin/customers/58");
    assert.equal(getAdminCustomerDetailsHref(182), "/admin/customers/182");
    assert.equal(getAdminOrderDetailsHref(37), "/admin/orders/37");

    const customersPagePath = path.join(
      process.cwd(),
      "app",
      "admin",
      "customers",
      "page.tsx"
    );
    const customersSource = fs.readFileSync(customersPagePath, "utf8");
    assert.ok(
      customersSource.includes("getAdminCustomerDetailsHref(customer.id)"),
      "Customers listing View Details link must use getAdminCustomerDetailsHref(customer.id)"
    );
  });

  it("separates customer account owner and delivery recipient labels cleanly", () => {
    const labels = buildOrderPartyLabels(
      { name: "Test Customer", email: "customer@example.com" },
      {
        name: "Test Recipient",
        phone: "9876543221",
        email: "recipient@example.com",
      }
    );

    assert.equal(labels.accountOwnerLabel, "Customer Account Owner");
    assert.equal(labels.accountOwnerName, "Test Customer");
    assert.equal(labels.shippingRecipientLabel, "Delivery Recipient (Ship To)");
    assert.equal(labels.shippingRecipientName, "Test Recipient");
    assert.equal(labels.recipientDiffersFromOwner, true);

    const sameParty = buildOrderPartyLabels(
      { name: "Test Customer", email: "customer@example.com" },
      {
        name: "Test Customer",
        phone: "9876543211",
        email: "customer@example.com",
      }
    );
    assert.equal(sameParty.recipientDiffersFromOwner, false);
  });

  it("renders profile, stats from API data, cancelled order details, and separate recipient labels in app/admin/customers/[id]/page.tsx", () => {
    const detailsPagePath = path.join(
      process.cwd(),
      "app",
      "admin",
      "customers",
      "[id]",
      "page.tsx"
    );
    const source = fs.readFileSync(detailsPagePath, "utf8");

    assert.ok(
      source.includes("getAdminCustomerById"),
      "Customer details page must fetch data using getAdminCustomerById"
    );
    assert.ok(
      source.includes("customer.orderCount") &&
        source.includes("customer.cancelledOrderCount") &&
        source.includes("customer.totalSpent"),
      "Customer statistics cards must display orderCount, cancelledOrderCount, and totalSpent from API response"
    );
    assert.ok(
      source.includes("Cancelled Order Details") &&
        source.includes("order.cancellationReason") &&
        source.includes("order.isStockRestored"),
      "Cancelled order details (reason, cancelledAt, isStockRestored) must be rendered"
    );
    assert.ok(
      source.includes("buildOrderPartyLabels") &&
        source.includes("partyLabels.accountOwnerLabel") &&
        source.includes("partyLabels.shippingRecipientLabel"),
      "Customer account owner and delivery recipient must be labelled separately"
    );
    assert.ok(
      source.includes("No lifecycle transition audit entries are recorded"),
      "Missing historical status entries must render a neutral empty message without fabricated history"
    );
  });
});
