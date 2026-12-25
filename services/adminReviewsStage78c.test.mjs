import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {
  buildAdminReviewsQueryString,
  getAdminReviewDetailsHref,
  getPostDeleteReviewPage,
  truncateReviewComment,
} from "./adminReviewHelpers.ts";

describe("Stage 7.8C Frontend Admin Review Management", () => {
  it("builds review details hrefs and query strings matching backend QueryAdminReviewsDto", () => {
    assert.equal(getAdminReviewDetailsHref(53), "/admin/reviews/53");

    const qs = buildAdminReviewsQueryString({
      page: 2,
      limit: 10,
      search: "  headphones  ",
      rating: 5,
      productId: 2,
      sortBy: "createdAt",
      sortOrder: "asc",
    });

    const parsed = new URLSearchParams(qs);
    assert.equal(parsed.get("page"), "2");
    assert.equal(parsed.get("limit"), "10");
    assert.equal(parsed.get("search"), "headphones");
    assert.equal(parsed.get("rating"), "5");
    assert.equal(parsed.get("productId"), "2");
    assert.equal(parsed.get("sortBy"), "createdAt");
    assert.equal(parsed.get("sortOrder"), "asc");
  });

  it("truncates long comments and handles empty/null comments safely", () => {
    assert.equal(truncateReviewComment(null), "No comment provided");
    assert.equal(truncateReviewComment("   "), "No comment provided");
    assert.equal(truncateReviewComment("Short text", 75), "Short text");

    const long = "A".repeat(90);
    const truncated = truncateReviewComment(long, 75);
    assert.equal(truncated.length, 76); // 75 chars + ellipsis
    assert.ok(truncated.endsWith("…"));
  });

  it("steps back a page when deleting the last remaining review on page > 1", () => {
    assert.equal(getPostDeleteReviewPage(3, 1), 2);
    assert.equal(getPostDeleteReviewPage(3, 4), 3);
    assert.equal(getPostDeleteReviewPage(1, 1), 1);
  });

  it("enables Reviews item in AdminSidebar linking to /admin/reviews", () => {
    const sidebarPath = path.join(
      process.cwd(),
      "components",
      "admin",
      "AdminSidebar.tsx"
    );
    const source = fs.readFileSync(sidebarPath, "utf8");
    assert.ok(
      source.includes('name: "Reviews"') &&
        source.includes('href: "/admin/reviews"') &&
        !source.includes('name: "Reviews",\n    href: "#",\n    icon: Star,\n    isReady: false'),
      "AdminSidebar must enable Reviews linking to /admin/reviews"
    );
  });

  it("implements permanent deletion safeguards, details route, and filters in admin review pages", () => {
    const listPagePath = path.join(
      process.cwd(),
      "app",
      "admin",
      "reviews",
      "page.tsx"
    );
    const listSource = fs.readFileSync(listPagePath, "utf8");

    assert.ok(
      listSource.includes("getAdminReviews") &&
        listSource.includes("deleteAdminReview") &&
        listSource.includes("Confirm Permanent Review Deletion") &&
        listSource.includes("This operation cannot be undone.") &&
        listSource.includes("disabled={isDeleting}"),
      "Reviews listing page must support confirmation modal, permanent warning, and duplicate-submit protection"
    );

    const detailPagePath = path.join(
      process.cwd(),
      "app",
      "admin",
      "reviews",
      "[id]",
      "page.tsx"
    );
    const detailSource = fs.readFileSync(detailPagePath, "utf8");

    assert.ok(
      detailSource.includes("getAdminReviewById") &&
        detailSource.includes("deleteAdminReview") &&
        detailSource.includes('router.push("/admin/reviews")') &&
        detailSource.includes("ratingSummary") &&
        detailSource.includes("This operation cannot be undone."),
      "Review details page must load review & ratingSummary, confirm deletion, and redirect to /admin/reviews"
    );
  });
});
