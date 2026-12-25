"use client";

import {
  Search,
  Heart,
  ShoppingCart,
  UserRound,
  LogOut,
  ChevronDown,
} from "lucide-react";
import { useCart } from "@/context/CartContext";
import Link from "next/link";
import { useWishlist } from "@/context/Wishlist";
import { useAuth } from "@/context/AuthContext";
import { useState, useRef, useEffect } from "react";
import { useRouter } from "next/navigation";
import { getPublicStoreSettings } from "@/services/storeSettingsService";

export default function Navbar() {
  const { cartCount } = useCart();
  const { wishlistCount } = useWishlist();
  const { user, isAuthenticated, logout } = useAuth();

  const router = useRouter();
  const [storeName, setStoreName] = useState<string>("Shoply");
  const [search, setSearch] = useState("");
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let active = true;
    getPublicStoreSettings()
      .then((settings) => {
        if (active && settings.storeName?.trim()) {
          setStoreName(settings.storeName.trim());
        }
      })
      .catch(() => {
        // Silently retain default brand title if public settings are unreachable
      });
    return () => {
      active = false;
    };
  }, []);

  // Close dropdown menu when clicking outside
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setIsMenuOpen(false);
      }
    }

    if (isMenuOpen) {
      document.addEventListener("mousedown", handleClickOutside);
    }
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [isMenuOpen]);

  function handleCartNavigation(event: React.MouseEvent<HTMLAnchorElement>) {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.button !== 0) {
      return;
    }

    event.preventDefault();
    router.push("/cart");
  }

  function handleSearch(event: React.FormEvent) {
    event.preventDefault();

    const query = search.trim();

    if (!query) {
      router.push("/products");
      return;
    }

    router.push(
      `/products?search=${encodeURIComponent(query)}`
    );
  }

  function handleLogout() {
    setIsMenuOpen(false);
    logout();
    router.push("/");
  }

  return (
    <header className="sticky top-0 z-50 border-b border-gray-200 bg-white/95 backdrop-blur">
      {/* Main Navbar */}
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 md:h-20 md:gap-8">

        {/* Logo */}
        <div className="flex min-w-0 items-center">
          <Link
            href="/"
            className="max-w-[185px] truncate text-xl font-black tracking-tight sm:max-w-none sm:text-2xl"
          >
            {storeName.toLowerCase() === "shoply" ? "shoply" : storeName}
            <span className="text-violet-600">.</span>
          </Link>
        </div>

        {/* Search */}
        <form
          onSubmit={handleSearch}
          className="relative hidden flex-1 md:block"
        >
          <Search
            size={20}
            className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400"
          />

          <input
            type="text"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search products, brands and categories..."
            className="h-11 w-full rounded-full border border-gray-200 bg-gray-50 pl-12 pr-5 text-sm outline-none transition focus:border-violet-500 focus:bg-white"
          />
        </form>

        {/* Actions */}
        <div className="flex items-center gap-5">

          {/* Wishlist */}
          <Link
            href="/wishlist"
            className="relative hidden text-gray-700 transition hover:text-violet-600 sm:block"
          >
            <Heart size={21} />

            {wishlistCount > 0 && (
              <span className="absolute -right-2 -top-2 flex h-4 min-w-4 items-center justify-center rounded-full bg-violet-600 px-1 text-[10px] font-bold text-white">
                {wishlistCount}
              </span>
            )}
          </Link>

          {/* Cart */}
          <Link
            href="/cart"
            onClick={handleCartNavigation}
            aria-label="Shopping Cart"
            className="relative cursor-pointer text-gray-700 transition hover:text-violet-600"
          >
            <ShoppingCart size={22} />

            {cartCount > 0 && (
              <span className="pointer-events-none absolute -right-2 -top-2 flex h-4 min-w-4 items-center justify-center rounded-full bg-violet-600 px-1 text-[10px] font-bold text-white">
                {cartCount}
              </span>
            )}
          </Link>

          {/* Authentication & Account */}
          {isAuthenticated && user ? (
            <div className="relative" ref={menuRef}>
              <button
                type="button"
                onClick={() => setIsMenuOpen(!isMenuOpen)}
                aria-expanded={isMenuOpen}
                aria-label="Customer account menu"
                className="flex items-center gap-2 rounded-full border border-gray-200 bg-gray-50 py-1.5 pl-2.5 pr-3 text-xs font-semibold text-gray-900 transition hover:border-gray-300 hover:bg-gray-100"
              >
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-violet-600 text-[11px] font-bold text-white uppercase">
                  {user.name.charAt(0)}
                </span>
                <span className="hidden max-w-[110px] truncate sm:inline-block">
                  {user.name.split(" ")[0]}
                </span>
                <ChevronDown size={14} className="text-gray-400" />
              </button>

              {/* Account Dropdown */}
              {isMenuOpen && (
                <div className="absolute right-0 mt-2 w-56 rounded-2xl border border-gray-100 bg-white p-2 shadow-xl ring-1 ring-black/5 z-50">
                  <div className="border-b border-gray-100 px-3 py-2.5">
                    <p className="text-xs font-semibold text-gray-950 truncate">
                      {user.name}
                    </p>
                    <p className="text-[11px] text-gray-400 truncate">
                      {user.email}
                    </p>
                  </div>

                  <div className="py-1">
                    <Link
                      href="/account"
                      onClick={() => setIsMenuOpen(false)}
                      className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium text-gray-700 hover:bg-gray-50 transition"
                    >
                      <UserRound size={15} className="text-gray-400" />
                      <span>My Account</span>
                    </Link>

                    <Link
                      href="/account/orders"
                      onClick={() => setIsMenuOpen(false)}
                      className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium text-gray-700 hover:bg-gray-50 transition"
                    >
                      <ShoppingCart size={15} className="text-gray-400" />
                      <span>My Orders</span>
                    </Link>

                    <Link
                      href="/wishlist"
                      onClick={() => setIsMenuOpen(false)}
                      className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium text-gray-700 hover:bg-gray-50 transition sm:hidden"
                    >
                      <Heart size={15} className="text-gray-400" />
                      <span>My Wishlist ({wishlistCount})</span>
                    </Link>
                  </div>

                  <div className="border-t border-gray-100 pt-1">
                    <button
                      type="button"
                      onClick={handleLogout}
                      className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-semibold text-red-600 hover:bg-red-50 transition"
                    >
                      <LogOut size={15} />
                      <span>Sign Out</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <Link
              href="/login"
              className="flex shrink-0 items-center gap-2 whitespace-nowrap rounded-xl bg-gray-950 px-3.5 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-violet-600 sm:px-4"
            >
              <UserRound size={15} />
              <span>Sign In</span>
            </Link>
          )}

        </div>
      </div>

      {/* Mobile Search Bar */}
      <div className="border-t border-gray-100 px-4 py-2.5 md:hidden">
        <form onSubmit={handleSearch} className="relative">
          <Search
            size={18}
            className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400"
          />
          <input
            type="text"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search products, brands and categories..."
            aria-label="Mobile product search"
            className="h-10 w-full rounded-full border border-gray-200 bg-gray-50 pl-10 pr-4 text-sm outline-none transition focus:border-violet-500 focus:bg-white"
          />
        </form>
      </div>

      {/* Secondary Navigation */}
      <div className="hidden border-t border-gray-100 md:block">
        <div className="mx-auto flex h-12 max-w-7xl items-center gap-8 px-6 text-sm font-medium">

          <Link
            href="/products"
            className="text-gray-900 hover:text-violet-600"
          >
            Categories
          </Link>

          <Link
            href="/products?view=deals"
            className="text-gray-600 hover:text-violet-600"
          >
            Deals
          </Link>

          <Link
            href="/products?view=new"
            className="text-gray-600 hover:text-violet-600"
          >
            New Arrivals
          </Link>

          <Link
            href="/products?view=trending"
            className="text-gray-600 hover:text-violet-600"
          >
            Trending
          </Link>

        </div>
      </div>
    </header>
  );
}
