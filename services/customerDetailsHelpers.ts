/**
 * Pure helper utilities for Stage 7.7D: Admin Customer Details & Order History.
 * Free of Next.js/browser globals so they can be verified directly in Node unit tests.
 */

export function getAdminCustomerDetailsHref(customerId: number): string {
  return `/admin/customers/${customerId}`;
}

export function getAdminOrderDetailsHref(orderId: number): string {
  return `/admin/orders/${orderId}`;
}

export interface CustomerOrderPartyLabels {
  accountOwnerLabel: string;
  accountOwnerName: string;
  accountOwnerEmail: string;
  shippingRecipientLabel: string;
  shippingRecipientName: string;
  shippingRecipientPhone: string;
  shippingRecipientEmail: string;
  recipientDiffersFromOwner: boolean;
}

/**
 * Keep the customer account owner clearly separated from the order's shipping recipient.
 */
export function buildOrderPartyLabels(
  accountOwner: { name: string; email: string },
  recipient: { name: string; phone: string; email: string }
): CustomerOrderPartyLabels {
  const ownerName = accountOwner.name.trim();
  const recipientName = recipient.name.trim();
  const ownerEmail = accountOwner.email.trim().toLowerCase();
  const recipientEmail = recipient.email.trim().toLowerCase();

  const differs =
    ownerName.toLowerCase() !== recipientName.toLowerCase() ||
    (recipientEmail !== "" && ownerEmail !== recipientEmail);

  return {
    accountOwnerLabel: "Customer Account Owner",
    accountOwnerName: ownerName,
    accountOwnerEmail: accountOwner.email,
    shippingRecipientLabel: "Delivery Recipient (Ship To)",
    shippingRecipientName: recipientName,
    shippingRecipientPhone: recipient.phone,
    shippingRecipientEmail: recipient.email,
    recipientDiffersFromOwner: differs,
  };
}
