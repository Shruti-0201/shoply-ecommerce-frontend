import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {
  canDeleteTestCustomer,
  getCancelledOrderCountForCleanup,
  isTestCustomerEmailConfirmationValid,
} from "./customerCleanupHelpers.ts";

describe("Stage 7.7C Frontend Admin Test Customer Cleanup", () => {
  it("shows Delete Test Customer action ONLY when backend marks isTestCleanupEligible === true", () => {
    assert.equal(
      canDeleteTestCustomer({ isTestCleanupEligible: true }),
      true
    );
    assert.equal(
      canDeleteTestCustomer({ isTestCleanupEligible: false }),
      false
    );
    assert.equal(canDeleteTestCustomer({}), false);
    assert.equal(canDeleteTestCustomer(null), false);
    assert.equal(canDeleteTestCustomer(undefined), false);
  });

  it("requires exact customer email confirmation before permitting deletion", () => {
    const targetEmail = "stage76a.manual.customer@example.com";

    assert.equal(
      isTestCustomerEmailConfirmationValid(targetEmail, targetEmail),
      true
    );
    assert.equal(
      isTestCustomerEmailConfirmationValid(`  ${targetEmail}  `, targetEmail),
      true
    );

    // Must reject empty, partial, wrong domain, or case-mismatched strings
    assert.equal(
      isTestCustomerEmailConfirmationValid("", targetEmail),
      false
    );
    assert.equal(
      isTestCustomerEmailConfirmationValid("stage76a.manual", targetEmail),
      false
    );
    assert.equal(
      isTestCustomerEmailConfirmationValid(
        "stage76a.manual.customer@example.org",
        targetEmail
      ),
      false
    );
    assert.equal(
      isTestCustomerEmailConfirmationValid(
        "STAGE76A.MANUAL.CUSTOMER@EXAMPLE.COM",
        targetEmail
      ),
      false
    );
  });

  it("resolves associated cancelled order count for the confirmation modal", () => {
    assert.equal(
      getCancelledOrderCountForCleanup({
        cancelledOrderCount: 2,
        orderCount: 2,
      }),
      2
    );
    assert.equal(
      getCancelledOrderCountForCleanup({
        orderCount: 3,
      }),
      3
    );
  });

  it("renders conditional Delete Test Customer button and complete confirmation modal in app/admin/customers/page.tsx", () => {
    const customersPagePath = path.join(
      process.cwd(),
      "app",
      "admin",
      "customers",
      "page.tsx"
    );
    const source = fs.readFileSync(customersPagePath, "utf8");

    assert.ok(
      source.includes("canDeleteTestCustomer(customer)"),
      "Customers page must gate deletion button strictly using canDeleteTestCustomer(customer)"
    );
    assert.ok(
      source.includes("Delete Test Customer"),
      "Customers page must label action 'Delete Test Customer'"
    );
    assert.ok(
      source.includes("isTestCustomerEmailConfirmationValid"),
      "Customers page must validate exact email input before submitting deletion"
    );
    assert.ok(
      source.includes("deleteAdminTestCustomer"),
      "Customers page must call deleteAdminTestCustomer from adminService"
    );
    assert.ok(
      source.includes("Customer ID:") &&
        source.includes("Customer Name:") &&
        source.includes("Email:") &&
        source.includes("Associated Cancelled Orders:"),
      "Confirmation modal must display Customer ID, Customer Name, Email, and Associated Cancelled Orders"
    );
    assert.ok(
      source.includes("This operation cannot be undone."),
      "Confirmation modal must clearly state that the operation cannot be undone"
    );
  });
});
