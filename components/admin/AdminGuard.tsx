"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ShieldAlert, ArrowLeft, LogIn, Lock } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { verifyAdminAccess } from "@/services/authService";

interface AdminGuardProps {
  children: React.ReactNode;
}

export default function AdminGuard({ children }: AdminGuardProps) {
  const router = useRouter();
  const { user, token, isAuthenticated, isLoading: isAuthLoading, logout } = useAuth();

  // Guard status: 'checking' | 'authorized' | 'denied' | 'unauthenticated'
  const [guardStatus, setGuardStatus] = useState<
    "checking" | "authorized" | "denied" | "unauthenticated"
  >("checking");
  const [denialMessage, setDenialMessage] = useState<string>("");

  useEffect(() => {
    let isCancelled = false;

    async function evaluateAdminAccess() {
      // 1. Wait until initial AuthContext loading completes
      if (isAuthLoading) {
        return;
      }

      // 2. Unauthenticated check
      if (!isAuthenticated || !token || !user) {
        if (!isCancelled) {
          setGuardStatus("unauthenticated");
          router.replace("/admin/login");
        }
        return;
      }

      // 3. Client-side role pre-check
      if (user.role !== "ADMIN") {
        if (!isCancelled) {
          setGuardStatus("denied");
          setDenialMessage(
            `You are signed in as a customer (${user.email}). Administrator privileges are required to access this area.`
          );
        }
        return;
      }

      // 4. Cryptographic backend verification via GET /admin/access-check
      // Real-time PostgreSQL database role check ensures stale JWT tokens or demoted admins cannot access
      try {
        await verifyAdminAccess(token);
        if (!isCancelled) {
          setGuardStatus("authorized");
        }
      } catch (err: unknown) {
        if (isCancelled) return;

        const errMsg = err instanceof Error ? err.message : "";
        if (
          errMsg.includes("403") ||
          errMsg.toLowerCase().includes("denied") ||
          errMsg.toLowerCase().includes("permissions")
        ) {
          setGuardStatus("denied");
          setDenialMessage(
            "Access denied by security gateway. Your account does not have active administrative permissions in the database."
          );
        } else {
          // Token expired or invalid
          logout();
          setGuardStatus("unauthenticated");
          router.replace("/admin/login");
        }
      }
    }

    evaluateAdminAccess();

    return () => {
      isCancelled = true;
    };
  }, [isAuthLoading, isAuthenticated, token, user, router, logout]);

  // Loading State: While verifying, never reveal protected dashboard content
  if (guardStatus === "checking" || isAuthLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-950 text-white selection:bg-violet-500 selection:text-white">
        <div className="flex flex-col items-center gap-4 text-center px-4 max-w-sm">
          <div className="relative flex h-14 w-14 items-center justify-center rounded-2xl bg-violet-500/10 text-violet-400 border border-violet-500/20">
            <Lock size={24} />
            <span className="absolute -inset-1 rounded-2xl border-2 border-violet-500/40 border-t-violet-400 animate-spin" />
          </div>
          <div>
            <p className="text-sm font-semibold tracking-wide text-slate-200">
              Verifying Administrative Access
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Validating session and RBAC privileges with backend gateway...
            </p>
          </div>
        </div>
      </div>
    );
  }

  // Unauthenticated Redirect State
  if (guardStatus === "unauthenticated") {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-950 text-white">
        <div className="flex flex-col items-center gap-3 text-center px-4">
          <div className="h-8 w-8 animate-spin rounded-full border-3 border-violet-500 border-t-transparent" />
          <p className="text-xs text-slate-400">Redirecting to administrator login...</p>
        </div>
      </div>
    );
  }

  // Access Denied State (Signed in as CUSTOMER or failed role check)
  if (guardStatus === "denied") {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-950 p-4 sm:p-6 selection:bg-violet-500 selection:text-white">
        <div className="w-full max-w-md rounded-2xl border border-red-500/30 bg-slate-900 p-8 text-center shadow-2xl sm:p-10">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-red-500/10 text-red-400 border border-red-500/20">
            <ShieldAlert size={32} />
          </div>

          <h1 className="mt-5 text-2xl font-bold tracking-tight text-white">
            Access Restricted
          </h1>

          <div className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-red-500/10 border border-red-500/30 px-3 py-1 text-xs font-semibold uppercase tracking-wider text-red-400">
            <span>403 Forbidden – Admin Only</span>
          </div>

          <p className="mt-4 text-sm text-slate-300 leading-relaxed">
            {denialMessage ||
              "Your account does not possess administrator permissions to access the Shoply management console."}
          </p>

          <div className="mt-8 flex flex-col gap-3">
            <Link
              href="/"
              className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-slate-800 text-sm font-semibold text-slate-200 transition hover:bg-slate-700 hover:text-white"
            >
              <ArrowLeft size={16} />
              <span>Return to Customer Store</span>
            </Link>

            <button
              onClick={() => {
                logout();
                router.push("/admin/login");
              }}
              className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-violet-600 text-sm font-semibold text-white shadow-lg shadow-violet-600/30 transition hover:bg-violet-500"
            >
              <LogIn size={16} />
              <span>Sign In with Admin Account</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Authorized: render protected content
  return <>{children}</>;
}
