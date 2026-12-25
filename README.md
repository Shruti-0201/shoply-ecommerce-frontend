# Shoply Frontend

Next.js storefront and admin dashboard for the **Shoply** full-stack e-commerce platform. Built with Next.js App Router, React, TypeScript, and Tailwind CSS, backed by the NestJS + PostgreSQL `shoply-backend` REST API.

> **Status:** Local development / portfolio project (not deployed to production and not production-ready).

## Key Features

### Customer Storefront & Account
- **Catalog & Discovery:** Product browsing (`/products`) with keyword search, multi-category filtering, price slider, minimum rating filter, sorting, and pagination, plus product detail pages (`/products/[id]`) with stock badges and customer reviews.
- **Cart & Wishlist:** Client-side (`localStorage`) shopping cart (`/cart`) and wishlist (`/wishlist`) with live backend stock validation and dynamic delivery fee previews from store settings.
- **Checkout & Orders:** Authenticated checkout (`/checkout`) allowing customers to select from store-enabled payment methods (`COD`, `UPI`, `CARD`), view order confirmation (`/order-success`), and inspect order history (`/account/orders`).
- **Self-Service Order Updates:** Whole-order cancellation and partial item quantity cancellation (for `PENDING`, `CONFIRMED`, and `PROCESSING` orders), plus recipient name editing (`PENDING`/`CONFIRMED`) with audit history display.
- **Authentication:** Customer registration (`/register`), login (`/login`), and account overview (`/account`) using JWT bearer tokens.

### Admin Dashboard (`/admin/*`)
- **Role-Protected Portal:** Guarded admin routes (`/admin/login` and `/admin/*`) verified against the backend RBAC check (`GET /admin/access-check`).
- **Analytics Dashboard (`/admin`):** Live store summary metrics, recent orders, and top-performing products.
- **Catalog Management:** Full CRUD for products (`/admin/products`) and categories (`/admin/categories`).
- **Order Management (`/admin/orders`, `/admin/orders/[id]`):** Order filtering, status progression, whole/partial cancellation, recipient name correction, and full status, name, and item-cancellation audit trails.
- **Customers & Reviews:** Customer profiles and order histories (`/admin/customers`, `/admin/customers/[id]`), guarded cleanup for eligible `@example.com` test accounts, and review moderation (`/admin/reviews`, `/admin/reviews/[id]`).
- **Settings (`/admin/settings`):** Admin profile/password management and store configuration (store name, support contact details, delivery fee, free delivery threshold, enabled payment methods; currency displayed as read-only `INR`).

## Screenshots

Captured locally at `1440 × 900` against the running `shoply-backend` API and PostgreSQL database:

### Homepage
![Shoply Storefront Homepage](docs/screenshots/homepage.png)

### Product Catalogue & Filters
![Shoply Product Catalogue with Category Filter](docs/screenshots/product-catalogue.png)

### Product Details
![Shoply Product Details Page](docs/screenshots/product-details.png)

### Shopping Cart
![Shoply Shopping Cart with Live Stock and Delivery Summary](docs/screenshots/shopping-cart.png)

## Technology Stack

- **Framework:** Next.js 16 (`16.3.4`, App Router), React 19
- **Language:** TypeScript 5
- **Styling:** Tailwind CSS v4
- **Icons:** `lucide-react`
- **Code Quality & Tests:** ESLint 9 (`eslint-config-next`), TypeScript (`tsc --noEmit`), Node.js native test runner (`node --test`)

## Project Structure

```text
ecommerce-platform/
├── app/
│   ├── page.tsx                  # Storefront homepage
│   ├── products/                 # Product catalog & detail pages
│   ├── cart/                     # Shopping cart
│   ├── checkout/                 # Authenticated checkout
│   ├── order-success/            # Order confirmation summary
│   ├── wishlist/                 # Saved wishlist items
│   ├── login/, register/         # Customer auth pages
│   ├── account/                  # Customer profile & orders (/account/orders)
│   └── admin/                    # Admin login, dashboard, CRUD & settings
├── components/                   # Storefront UI & admin layout/guard components
├── context/                      # AuthContext, CartContext, Wishlist providers
├── data/                         # Static homepage category cards & base Product type
├── public/                       # Static assets & product images/placeholder
├── services/                     # Backend API clients, helpers & *.test.mjs suites
└── .github/workflows/ci.yml      # GitHub Actions CI pipeline
```

## Prerequisites

- **Node.js** 20+ (CI workflow targets Node.js 24) and **npm**
- A running **`shoply-backend`** instance on port `3000` (default: `http://localhost:3000`)

## Installation & Local Setup

1. **Install dependencies:**
   ```bash
   npm install
   ```

2. **Configure environment variables (optional locally):**
   Create `.env.local` if your backend is not running at `http://localhost:3000`:
   ```env
   NEXT_PUBLIC_BACKEND_URL=http://localhost:3000
   ```

3. **Start the frontend on port `3001`:**
   Because the backend listens on port `3000` and configures CORS specifically for frontend origin `http://localhost:3001`, run the frontend dev server on port `3001`:
   ```bash
   npx next dev -p 3001
   ```
   Then open [http://localhost:3001](http://localhost:3001).

## Environment Variables

| Variable | Required | Default | Description |
| --- | --- | --- | --- |
| `NEXT_PUBLIC_BACKEND_URL` | No | `http://localhost:3000` | Base URL for all Shoply backend REST API requests. |

## Available Scripts

| Command | Description |
| --- | --- |
| `npx next dev -p 3001` | Start local development server on port `3001` (matches backend port `3000` CORS config). |
| `npm run dev` | Default Next.js dev command (binds to port `3000`; use `npx next dev -p 3001` alongside backend). |
| `npm run lint` | Run ESLint across the project. |
| `npm test` | Run Node.js test suites (`node --test services/*.test.mjs`). |
| `npm run typecheck` | Run TypeScript type checking (`tsc --noEmit`). |
| `npm run build` | Create a Next.js production build. |
| `npm run start -- -p 3001` | Serve the built Next.js application on port `3001`. |

## Testing & CI

- **Automated Tests:** `npm test` executes 12 test files (`61` tests) under `services/*.test.mjs`. These 61 automated tests cover service and helper logic (URL/filter state helpers, delivery fee previews, stock checks, order formatting, cancellation/name-edit payload builders, and admin service helpers), **not** automated browser or Playwright E2E testing.
- **CI Workflow:** `.github/workflows/ci.yml` was configured with AI assistance for pushes and pull requests to `main` (`npm ci` → `npm run lint` → `npm test` → `npm run typecheck` → `npm run build`). It is configured in the repository, but has not yet been verified through an actual GitHub Actions run.

## Current Limitations

- **No Payment Gateway Integration:** `COD`, `UPI`, and `CARD` are selectable payment methods validated against store settings, not integrated payment gateways. There is no live payment capture or automated refund processing; orders are created with `paymentStatus: PENDING`.
- **Browser-Local Cart & Wishlist:** Cart and wishlist items are stored in `localStorage` rather than persisted in PostgreSQL, though stock and pricing are validated dynamically against the backend during cart review and checkout.
- **Static Homepage Category Grid:** `components/Categories.tsx` renders 6 static category cards from `data/categories.ts`, while `/products` and `/admin/*` load categories dynamically from the backend API.
- **Automated Test Scope:** Automated frontend coverage is limited to the 61 helper/service tests; interactive browser flows do not have an automated Playwright or DOM E2E suite in this repository.
