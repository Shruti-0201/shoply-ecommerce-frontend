"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useCart } from "@/context/CartContext";

type ProductActionsProps = {
  product: {
    id: number;
    title: string;
    price: number;
    thumbnail: string;
    stock?: number;
  };
};

export default function ProductActions({ product }: ProductActionsProps) {
  const router = useRouter();
  const { cartItems, addToCart, buyNow } = useCart();

  const [quantity, setQuantity] = useState(1);
  const [added, setAdded] = useState(false);
  const [stockError, setStockError] = useState<string | null>(null);

  const availableStock =
    typeof product.stock === "number" && Number.isFinite(product.stock)
      ? Math.max(0, Math.floor(product.stock))
      : undefined;
  const isOutOfStock = availableStock !== undefined && availableStock <= 0;
  const existingInCart =
    cartItems.find((item) => item.id === product.id)?.quantity ?? 0;

  function handleAddToCart() {
    setStockError(null);
    const result = addToCart(product, quantity);
    if (!result.added) {
      setStockError(result.error || "Unable to add this quantity to cart.");
      return;
    }

    setAdded(true);
    setTimeout(() => {
      setAdded(false);
    }, 2000);
  }

  function handleBuyNow() {
    setStockError(null);
    const result = buyNow(product, quantity);
    if (!result.ok) {
      setStockError(result.error || "Unable to proceed to checkout.");
      return;
    }

    router.push("/checkout");
  }

  function increaseQuantity() {
    setStockError(null);
    if (isOutOfStock) return;
    if (availableStock !== undefined && quantity >= availableStock) {
      setStockError(
        `Only ${availableStock} unit${
          availableStock === 1 ? "" : "s"
        } available in stock.`
      );
      return;
    }
    setQuantity((current) => current + 1);
  }

  function decreaseQuantity() {
    setStockError(null);
    setQuantity((current) => Math.max(1, current - 1));
  }

  return (
    <>
      {/* Quantity */}
      <div className="mt-7">
        <div className="mb-3 flex items-center justify-between">
          <p className="text-sm font-semibold">Quantity</p>
          {availableStock !== undefined && (
            <span className="text-xs text-gray-500">
              {isOutOfStock
                ? "Out of stock"
                : existingInCart > 0
                  ? `${availableStock} available (${existingInCart} in cart)`
                  : `${availableStock} available`}
            </span>
          )}
        </div>

        <div className="flex w-fit overflow-hidden rounded-xl border border-gray-300">
          <button
            type="button"
            onClick={decreaseQuantity}
            disabled={isOutOfStock || quantity <= 1}
            aria-label="Decrease quantity"
            className="px-5 py-3 text-lg hover:bg-gray-50 disabled:cursor-not-allowed disabled:bg-gray-100 disabled:text-gray-400"
          >
            −
          </button>

          <span className="flex min-w-14 items-center justify-center border-x border-gray-300 px-4 font-semibold">
            {isOutOfStock ? 0 : quantity}
          </span>

          <button
            type="button"
            onClick={increaseQuantity}
            disabled={
              isOutOfStock ||
              (availableStock !== undefined && quantity >= availableStock)
            }
            aria-label="Increase quantity"
            className="px-5 py-3 text-lg hover:bg-gray-50 disabled:cursor-not-allowed disabled:bg-gray-100 disabled:text-gray-400"
          >
            +
          </button>
        </div>
      </div>

      {stockError && (
        <div
          role="alert"
          className="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-xs font-medium text-red-700"
        >
          {stockError}
        </div>
      )}

      {/* Actions */}
      <div className="mt-7 grid grid-cols-2 gap-3">
        <button
          type="button"
          onClick={handleAddToCart}
          disabled={isOutOfStock}
          className={`rounded-xl border-2 py-4 font-semibold transition ${
            isOutOfStock
              ? "cursor-not-allowed border-gray-300 bg-gray-100 text-gray-400"
              : added
                ? "border-green-600 bg-green-50 text-green-700"
                : "border-gray-950 bg-white text-gray-950 hover:bg-gray-100"
          }`}
        >
          {isOutOfStock
            ? "Out of Stock"
            : added
              ? "✓ Added to Cart"
              : "🛒 Add to Cart"}
        </button>

        <button
          type="button"
          onClick={handleBuyNow}
          disabled={isOutOfStock}
          className="rounded-xl bg-gray-950 py-4 font-semibold text-white transition hover:bg-violet-600 disabled:cursor-not-allowed disabled:bg-gray-400"
        >
          Buy Now
        </button>
      </div>
    </>
  );
}
