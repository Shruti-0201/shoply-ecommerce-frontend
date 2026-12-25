/**
 * Pure helper utilities for Stage 7.7C: Admin Test Customer Cleanup.
 * Kept free of Next.js/browser globals so they can be verified directly in Node tests.
 */

export interface CustomerCleanupCandidate {
  id: number;
  name: string;
  email: string;
  orderCount: number;
  cancelledOrderCount?: number;
  isTestCleanupEligible?: boolean;
}

/**
 * Display the "Delete Test Customer" action ONLY when the backend explicitly
 * confirms that the account satisfies all strict test-cleanup eligibility checks.
 */
export function canDeleteTestCustomer(
  customer: Pick<CustomerCleanupCandidate, "isTestCleanupEligible"> | null | undefined
): boolean {
  return customer?.isTestCleanupEligible === true;
}

/**
 * Require the administrator to type the exact customer email to confirm permanent deletion.
 */
export function isTestCustomerEmailConfirmationValid(
  typedEmail: string,
  targetEmail: string
): boolean {
  if (!typedEmail || !targetEmail) {
    return false;
  }
  return typedEmail.trim() === targetEmail;
}

/**
 * Resolve the number of associated cancelled orders to display in the confirmation modal.
 */
export function getCancelledOrderCountForCleanup(
  customer: Pick<CustomerCleanupCandidate, "cancelledOrderCount" | "orderCount">
): number {
  if (typeof customer.cancelledOrderCount === "number") {
    return customer.cancelledOrderCount;
  }
  return customer.orderCount;
}
