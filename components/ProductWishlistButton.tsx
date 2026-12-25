"use client";

import { useState } from "react";
import { Heart } from "lucide-react";
import { useWishlist } from "@/context/Wishlist";

type ProductWishlistButtonProps = {
  product: {
    id: number;
    title: string;
    price: number;
    thumbnail: string;
  };
};

export default function ProductWishlistButton({
  product,
}: ProductWishlistButtonProps) {
  const { addToWishlist, removeFromWishlist, isInWishlist } = useWishlist();
  const [feedbackMessage, setFeedbackMessage] = useState<string | null>(null);

  const wishlisted = isInWishlist(product.id);

  function handleWishlist() {
    if (wishlisted) {
      removeFromWishlist(product.id);
      setFeedbackMessage("Removed from wishlist");
    } else {
      addToWishlist(product);
      setFeedbackMessage("Saved to wishlist");
    }

    setTimeout(() => {
      setFeedbackMessage(null);
    }, 2000);
  }

  return (
    <div className="flex items-center gap-2">
      {feedbackMessage && (
        <span
          role="status"
          aria-live="polite"
          className="rounded-full bg-gray-900 px-2.5 py-1 text-xs font-medium text-white"
        >
          {feedbackMessage}
        </span>
      )}
      <button
        type="button"
        onClick={handleWishlist}
        aria-label={wishlisted ? "Remove from wishlist" : "Add to wishlist"}
        title={wishlisted ? "Remove from wishlist" : "Save to wishlist"}
        className={`flex h-11 w-11 items-center justify-center rounded-full border transition ${
          wishlisted
            ? "border-red-200 bg-red-50 text-red-500"
            : "border-gray-200 text-gray-700 hover:border-red-300 hover:text-red-500"
        }`}
      >
        <Heart size={20} className={wishlisted ? "fill-current" : ""} />
      </button>
    </div>
  );
}
