"use client";

import { useState } from "react";
import Link from "next/link";
import { Heart, Trash2 } from "lucide-react";
import Navbar from "@/components/Navbar";
import ProductImage from "@/components/ProductImage";
import { useWishlist } from "@/context/Wishlist";

export default function WishlistPage() {
  const { wishlistItems, removeFromWishlist } = useWishlist();
  const [feedback, setFeedback] = useState<string | null>(null);

  function handleRemove(id: number, title: string) {
    removeFromWishlist(id);
    setFeedback(`Removed "${title}" from your wishlist.`);
  }

  if (wishlistItems.length === 0) {
    return (
      <div className="min-h-screen bg-gray-50">
        <Navbar />
        <main className="px-6 py-16">
          <div className="mx-auto max-w-4xl rounded-2xl border border-gray-200 bg-white p-12 text-center">
            {feedback && (
              <div
                role="status"
                aria-live="polite"
                className="mb-6 rounded-xl border border-gray-200 bg-gray-50 px-4 py-2.5 text-sm text-gray-700"
              >
                {feedback}
              </div>
            )}

            <Heart size={48} className="mx-auto text-gray-300" />

            <h1 className="mt-5 text-2xl font-bold text-gray-900">
              Your wishlist is empty
            </h1>

            <p className="mt-2 text-gray-500">
              Save products you love and come back to them later.
            </p>

            <Link
              href="/products"
              className="mt-6 inline-block rounded-xl bg-gray-950 px-6 py-3 font-semibold text-white hover:bg-violet-600"
            >
              Explore Products
            </Link>
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <Navbar />
      <main className="px-6 py-10">
        <div className="mx-auto max-w-6xl">
          <h1 className="text-3xl font-bold text-gray-950">My Wishlist</h1>

          <p className="mt-1 text-gray-500">
            {wishlistItems.length} saved product
            {wishlistItems.length !== 1 ? "s" : ""}
          </p>

          {feedback && (
            <div
              role="status"
              aria-live="polite"
              className="mt-4 flex items-center justify-between gap-4 rounded-xl border border-gray-200 bg-white px-4 py-3 text-sm text-gray-700"
            >
              <span>{feedback}</span>
              <button
                type="button"
                onClick={() => setFeedback(null)}
                className="text-xs font-semibold text-gray-500 hover:text-gray-900"
              >
                Dismiss
              </button>
            </div>
          )}

          <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {wishlistItems.map((item) => (
              <div
                key={item.id}
                className="overflow-hidden rounded-2xl border border-gray-200 bg-white"
              >
                <Link
                  href={`/products/${item.id}`}
                  className="block relative h-56 w-full overflow-hidden bg-gray-50"
                >
                  <ProductImage
                    src={item.thumbnail}
                    alt={item.title}
                    sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
                    className="object-cover"
                  />
                </Link>

                <div className="p-4">
                  <Link
                    href={`/products/${item.id}`}
                    className="font-semibold text-gray-950 hover:text-violet-600 line-clamp-1"
                  >
                    {item.title}
                  </Link>

                  <p className="mt-2 text-lg font-bold text-gray-950">
                    ₹{item.price.toLocaleString("en-IN")}
                  </p>

                  <div className="mt-4 flex gap-2">
                    <Link
                      href={`/products/${item.id}`}
                      className="flex flex-1 items-center justify-center rounded-xl bg-gray-950 py-3 text-sm font-semibold text-white transition hover:bg-violet-600"
                    >
                      View Product
                    </Link>

                    <button
                      type="button"
                      onClick={() => handleRemove(item.id, item.title)}
                      aria-label={`Remove ${item.title} from wishlist`}
                      className="flex items-center justify-center gap-1.5 rounded-xl border border-red-200 px-3.5 py-3 text-sm font-semibold text-red-600 hover:bg-red-50"
                    >
                      <Trash2 size={17} />
                      <span>Remove</span>
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </main>
    </div>
  );
}
