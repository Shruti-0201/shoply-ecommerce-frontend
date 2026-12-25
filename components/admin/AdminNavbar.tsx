"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Menu,
  ExternalLink,
  ShieldCheck,
  LogOut,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";

interface AdminNavbarProps {
  onOpenMobileSidebar: () => void;
}

export default function AdminNavbar({ onOpenMobileSidebar }: AdminNavbarProps) {
  const router = useRouter();
  const { user, logout } = useAuth();

  function handleLogout() {
    logout();
    router.push("/admin/login");
  }

  return (
    <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-slate-800 bg-slate-900/95 px-4 backdrop-blur sm:px-6 lg:px-8">
      {/* Left section: Mobile hamburger + breadcrumb */}
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={onOpenMobileSidebar}
          className="rounded-lg p-2 text-slate-400 hover:bg-slate-800 hover:text-white md:hidden"
          aria-label="Open sidebar"
        >
          <Menu size={20} />
        </button>

        <div className="flex items-center gap-2">
          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-violet-500/10 text-violet-400 border border-violet-500/20">
            <ShieldCheck size={16} />
          </span>
          <div className="flex items-center gap-2">
            <h1 className="text-sm font-bold tracking-tight text-white sm:text-base">
              Shoply Admin Console
            </h1>
            <span className="hidden sm:inline-flex items-center gap-1 rounded-full bg-emerald-500/10 border border-emerald-500/20 px-2 py-0.5 text-[10px] font-semibold text-emerald-400">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
              RBAC Guarded
            </span>
          </div>
        </div>
      </div>

      {/* Right section: Store link + Admin badge + Logout */}
      <div className="flex items-center gap-3 sm:gap-4">
        {/* Customer Store link */}
        <Link
          href="/"
          target="_blank"
          rel="noopener noreferrer"
          className="hidden sm:inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800/80 px-3 py-1.5 text-xs font-semibold text-slate-300 transition hover:bg-slate-800 hover:text-white"
        >
          <span>View Customer Store</span>
          <ExternalLink size={13} />
        </Link>

        {/* Admin Badge */}
        <div className="flex items-center gap-2 rounded-xl bg-slate-800/60 border border-slate-700/80 px-3 py-1.5">
          <div className="flex h-6 w-6 items-center justify-center rounded-lg bg-violet-600 text-xs font-bold text-white">
            {user?.name ? user.name.charAt(0).toUpperCase() : "A"}
          </div>
          <div className="hidden sm:block text-left">
            <p className="text-xs font-semibold text-white leading-none">
              {user?.name || "Administrator"}
            </p>
            <p className="mt-0.5 text-[10px] font-semibold text-violet-400 leading-none">
              Role: ADMIN
            </p>
          </div>
        </div>

        {/* Logout Quick Button */}
        <button
          type="button"
          onClick={handleLogout}
          title="Sign Out"
          className="rounded-lg p-2 text-slate-400 transition hover:bg-red-500/10 hover:text-red-400"
          aria-label="Sign out"
        >
          <LogOut size={18} />
        </button>
      </div>
    </header>
  );
}
