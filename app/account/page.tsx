"use client";

import { useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  UserRound,
  Mail,
  ShieldCheck,
  ShoppingBag,
  Heart,
  LogOut,
  ArrowRight,
} from "lucide-react";
import Navbar from "@/components/Navbar";
import { useAuth } from "@/context/AuthContext";

export default function AccountPage() {
  const router = useRouter();
  const { user, isAuthenticated, isLoading, logout, refreshProfile } = useAuth();

  useEffect(() => {
    if (isAuthenticated) {
      refreshProfile();
    }
  }, [isAuthenticated, refreshProfile]);

  function handleLogout() {
    logout();
    router.push("/");
  }

  // Format member date (e.g., "18 Nov 2026")
  function formatMemberSince(dateStr?: string): string {
    if (!dateStr) return "Recent customer";
    try {
      const d = new Date(dateStr);
      return d.toLocaleDateString("en-IN", {
        day: "numeric",
        month: "short",
        year: "numeric",
      });
    } catch {
      return "Recent customer";
    }
  }

  return (
    <div className="min-h-screen bg-[#f7f7f8]">
      <Navbar />

      <main className="mx-auto max-w-5xl px-4 py-10 sm:px-6 lg:px-8">
        {isLoading ? (
          /* Loading State */
          <div className="flex min-h-[400px] items-center justify-center">
            <div className="flex flex-col items-center gap-3">
              <span className="h-8 w-8 animate-spin rounded-full border-3 border-violet-600 border-t-transparent" />
              <p className="text-sm font-medium text-gray-500">Loading your account...</p>
            </div>
          </div>
        ) : !isAuthenticated || !user ? (
          /* Unauthenticated State */
          <div className="mx-auto max-w-md rounded-3xl border border-gray-200 bg-white p-8 text-center shadow-sm sm:p-12">
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-violet-50 text-violet-600">
              <UserRound size={32} />
            </div>

            <h1 className="mt-5 text-2xl font-bold tracking-tight text-gray-950">
              Sign in to your account
            </h1>

            <p className="mt-2 text-sm text-gray-500 leading-relaxed">
              Sign in to view your profile, manage orders, track delivery status, and write customer reviews.
            </p>

            <div className="mt-6 flex flex-col gap-3">
              <Link
                href="/login?redirect=/account"
                className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-gray-950 text-sm font-semibold text-white transition hover:bg-violet-600"
              >
                <span>Sign In</span>
                <ArrowRight size={16} />
              </Link>

              <Link
                href="/register?redirect=/account"
                className="flex h-11 w-full items-center justify-center rounded-xl border border-gray-200 bg-white text-sm font-semibold text-gray-700 transition hover:bg-gray-50"
              >
                Create an account
              </Link>
            </div>
          </div>
        ) : (
          /* Authenticated Customer Profile */
          <div>
            {/* Header Hero Card */}
            <div className="overflow-hidden rounded-3xl border border-gray-200 bg-white p-6 shadow-sm sm:p-8">
              <div className="flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-center gap-4">
                  <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-violet-600 to-indigo-700 text-2xl font-black text-white shadow-md">
                    {user.name.charAt(0).toUpperCase()}
                  </div>

                  <div>
                    <div className="flex items-center gap-2">
                      <h1 className="text-2xl font-bold text-gray-950 sm:text-3xl">
                        {user.name}
                      </h1>
                      <span className="rounded-full bg-green-50 px-2.5 py-0.5 text-xs font-semibold text-green-700">
                        Active
                      </span>
                    </div>

                    <p className="mt-1 flex items-center gap-1.5 text-sm text-gray-500">
                      <Mail size={14} className="text-gray-400" />
                      <span>{user.email}</span>
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleLogout}
                  className="inline-flex items-center justify-center gap-2 rounded-xl border border-red-200 bg-white px-4 py-2.5 text-xs font-semibold text-red-600 transition hover:bg-red-50 hover:border-red-300"
                >
                  <LogOut size={15} />
                  <span>Sign Out</span>
                </button>
              </div>
            </div>

            {/* Account Details & Quick Navigation Grid */}
            <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {/* Account Information Card */}
              <div className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-violet-50 text-violet-600">
                    <ShieldCheck size={20} />
                  </div>
                  <div>
                    <h2 className="font-bold text-gray-950">Customer Profile</h2>
                    <p className="text-xs text-gray-400">Verified credentials</p>
                  </div>
                </div>

                <div className="mt-5 space-y-3 border-t border-gray-100 pt-4 text-xs">
                  <div className="flex justify-between">
                    <span className="text-gray-500">Customer ID</span>
                    <span className="font-semibold text-gray-900">
                      #SHP-{user.id.toString().padStart(5, "0")}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-500">Full Name</span>
                    <span className="font-semibold text-gray-900">{user.name}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-500">Email Address</span>
                    <span className="font-semibold text-gray-900 truncate max-w-[160px]">
                      {user.email}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-500">Member Since</span>
                    <span className="font-semibold text-gray-900">
                      {formatMemberSince(user.createdAt)}
                    </span>
                  </div>
                </div>
              </div>

              {/* Orders Card */}
              <Link
                href="/account/orders"
                className="group rounded-2xl border border-gray-200 bg-white p-6 shadow-sm transition hover:border-violet-300 hover:shadow-md"
              >
                <div className="flex items-center justify-between">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-violet-50 text-violet-600 transition group-hover:bg-violet-600 group-hover:text-white">
                    <ShoppingBag size={20} />
                  </div>
                  <ArrowRight
                    size={16}
                    className="text-gray-400 transition group-hover:translate-x-1 group-hover:text-violet-600"
                  />
                </div>

                <h2 className="mt-4 font-bold text-gray-950">My Orders</h2>
                <p className="mt-1 text-xs text-gray-500 leading-relaxed">
                  Track delivery progress, review order invoices, and view order history.
                </p>
              </Link>

              {/* Wishlist Card */}
              <Link
                href="/wishlist"
                className="group rounded-2xl border border-gray-200 bg-white p-6 shadow-sm transition hover:border-violet-300 hover:shadow-md"
              >
                <div className="flex items-center justify-between">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-violet-50 text-violet-600 transition group-hover:bg-violet-600 group-hover:text-white">
                    <Heart size={20} />
                  </div>
                  <ArrowRight
                    size={16}
                    className="text-gray-400 transition group-hover:translate-x-1 group-hover:text-violet-600"
                  />
                </div>

                <h2 className="mt-4 font-bold text-gray-950">Saved Wishlist</h2>
                <p className="mt-1 text-xs text-gray-500 leading-relaxed">
                  Access your bookmarked items and add them directly to your shopping cart.
                </p>
              </Link>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
