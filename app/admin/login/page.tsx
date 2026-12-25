"use client";

import { Suspense, useState, useEffect } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Lock,
  Mail,
  Eye,
  EyeOff,
  ShieldCheck,
  ArrowRight,
  AlertCircle,
  ShieldAlert,
  ArrowLeft,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";

function AdminLoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const redirectUrl = searchParams.get("redirect") || "/admin";

  const { login, logout, user, isAuthenticated, isLoading: isAuthLoading } = useAuth();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  const [validationError, setValidationError] = useState<string | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // If already authenticated as ADMIN, redirect to /admin directly
  useEffect(() => {
    if (!isAuthLoading && isAuthenticated && user?.role === "ADMIN") {
      router.replace(redirectUrl);
    }
  }, [isAuthenticated, user, isAuthLoading, router, redirectUrl]);

  function validate(): boolean {
    setValidationError(null);
    setAuthError(null);

    const trimmedEmail = email.trim();
    if (!trimmedEmail) {
      setValidationError("Administrator email is required.");
      return false;
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(trimmedEmail)) {
      setValidationError("Please enter a valid email address.");
      return false;
    }

    if (!password) {
      setValidationError("Password is required.");
      return false;
    }

    return true;
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();

    if (!validate() || isSubmitting) {
      return;
    }

    setIsSubmitting(true);
    setAuthError(null);

    try {
      const loggedUser = await login({
        email: email.trim().toLowerCase(),
        password,
      });

      // Strict role verification: Only users with Role.ADMIN are permitted
      if (loggedUser.role !== "ADMIN") {
        // Revoke active session on frontend
        logout();
        setAuthError(
          `Access Denied: The account "${loggedUser.email}" is registered as a CUSTOMER. Administrator credentials are required to access this portal.`
        );
        return;
      }

      // Valid administrator -> redirect to dashboard
      router.replace(redirectUrl);
    } catch (err: unknown) {
      setAuthError(
        err instanceof Error
          ? err.message
          : "Invalid administrator credentials. Please try again."
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div className="mx-auto w-full max-w-md">
      {/* Brand Header */}
      <div className="text-center mb-8">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-2xl font-black tracking-tight text-white transition hover:opacity-90"
        >
          <span>shoply</span>
          <span className="text-violet-500">.</span>
        </Link>
        <div className="mt-2 flex items-center justify-center gap-2">
          <span className="inline-flex items-center gap-1 rounded-full bg-violet-500/10 border border-violet-500/30 px-3 py-0.5 text-[11px] font-semibold uppercase tracking-wider text-violet-400">
            <ShieldCheck size={13} />
            <span>Admin Console</span>
          </span>
        </div>
      </div>

      <div className="rounded-2xl border border-slate-800 bg-slate-900/90 p-8 shadow-2xl backdrop-blur sm:p-10">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-white sm:text-2xl">
            Administrator Sign In
          </h1>
          <p className="mt-2 text-xs text-slate-400 leading-relaxed">
            Enter your administrative credentials to manage store operations, orders, and products.
          </p>
        </div>

        {/* Currently signed in as customer notice */}
        {isAuthenticated && user && user.role !== "ADMIN" && !authError && (
          <div className="mt-6 flex items-start gap-3 rounded-xl border border-amber-500/30 bg-amber-500/10 p-4 text-xs text-amber-300">
            <AlertCircle size={18} className="shrink-0 text-amber-400 mt-0.5" />
            <div>
              <p className="font-semibold text-amber-200">Customer session active</p>
              <p className="mt-1 text-slate-300">
                You are currently signed in as customer <span className="font-mono text-amber-300">{user.email}</span>. Please sign in with an administrator account to continue.
              </p>
            </div>
          </div>
        )}

        {/* Validation or API Error Banner */}
        {(validationError || authError) && (
          <div className="mt-6 flex items-start gap-3 rounded-xl border border-red-500/30 bg-red-500/10 p-4 text-xs text-red-300">
            <ShieldAlert size={18} className="shrink-0 text-red-400 mt-0.5" />
            <div>
              <p className="font-semibold text-red-200">Authentication Error</p>
              <p className="mt-0.5 text-slate-300">{validationError || authError}</p>
            </div>
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          {/* Email */}
          <div>
            <label
              htmlFor="admin-email"
              className="block text-xs font-semibold uppercase tracking-wider text-slate-300"
            >
              Admin Email
            </label>
            <div className="relative mt-2">
              <Mail
                size={18}
                className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500"
              />
              <input
                id="admin-email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  if (validationError || authError) {
                    setValidationError(null);
                    setAuthError(null);
                  }
                }}
                placeholder="admin@shoply.com"
                className="h-11 w-full rounded-xl border border-slate-700 bg-slate-950 pl-10 pr-4 text-sm text-white placeholder-slate-500 outline-none transition focus:border-violet-500 focus:ring-2 focus:ring-violet-500/20"
              />
            </div>
          </div>

          {/* Password */}
          <div>
            <label
              htmlFor="admin-password"
              className="block text-xs font-semibold uppercase tracking-wider text-slate-300"
            >
              Password
            </label>
            <div className="relative mt-2">
              <Lock
                size={18}
                className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500"
              />
              <input
                id="admin-password"
                type={showPassword ? "text" : "password"}
                autoComplete="current-password"
                required
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  if (validationError || authError) {
                    setValidationError(null);
                    setAuthError(null);
                  }
                }}
                placeholder="••••••••••••"
                className="h-11 w-full rounded-xl border border-slate-700 bg-slate-950 pl-10 pr-11 text-sm text-white placeholder-slate-500 outline-none transition focus:border-violet-500 focus:ring-2 focus:ring-violet-500/20"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 transition hover:text-slate-300"
                aria-label={showPassword ? "Hide password" : "Show password"}
              >
                {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>
          </div>

          {/* Submit Button */}
          <button
            type="submit"
            disabled={isSubmitting}
            className="mt-6 flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-violet-600 text-sm font-semibold text-white shadow-lg shadow-violet-600/30 transition hover:bg-violet-500 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isSubmitting ? (
              <>
                <span className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
                <span>Verifying Administrator...</span>
              </>
            ) : (
              <>
                <span>Sign In to Admin Console</span>
                <ArrowRight size={16} />
              </>
            )}
          </button>
        </form>

        {/* Security Note */}
        <div className="mt-6 border-t border-slate-800/80 pt-5 text-center">
          <p className="text-[11px] text-slate-500 leading-normal">
            Restricted access portal. Authentication events and role permissions are validated in real time against the backend RBAC service.
          </p>
        </div>
      </div>

      {/* Return to Customer Store */}
      <div className="mt-6 text-center">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-400 transition hover:text-white"
        >
          <ArrowLeft size={14} />
          <span>Return to Customer Store</span>
        </Link>
      </div>
    </div>
  );
}

export default function AdminLoginPage() {
  return (
    <div className="flex min-h-screen flex-col justify-center bg-slate-950 px-4 py-12 sm:px-6 lg:px-8 selection:bg-violet-500 selection:text-white">
      <Suspense
        fallback={
          <div className="flex justify-center text-slate-400">
            <span className="h-8 w-8 animate-spin rounded-full border-2 border-violet-500 border-t-transparent" />
          </div>
        }
      >
        <AdminLoginForm />
      </Suspense>
    </div>
  );
}
