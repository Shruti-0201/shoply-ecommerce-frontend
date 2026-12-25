"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  LayoutDashboard,
  Package,
  Layers,
  ShoppingBag,
  Users,
  Star,
  Settings,
  LogOut,
  X,
  Shield,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";

interface AdminSidebarProps {
  mobileOpen: boolean;
  setMobileOpen: (open: boolean) => void;
}

interface NavItem {
  name: string;
  href: string;
  icon: React.ComponentType<{ size?: number; className?: string }>;
  isReady: boolean;
}

const navItems: NavItem[] = [
  {
    name: "Dashboard",
    href: "/admin",
    icon: LayoutDashboard,
    isReady: true,
  },
  {
    name: "Products",
    href: "/admin/products",
    icon: Package,
    isReady: true,
  },
  {
    name: "Categories",
    href: "/admin/categories",
    icon: Layers,
    isReady: true,
  },
  {
    name: "Orders",
    href: "/admin/orders",
    icon: ShoppingBag,
    isReady: true,
  },
  {
    name: "Customers",
    href: "/admin/customers",
    icon: Users,
    isReady: true,
  },
  {
    name: "Reviews",
    href: "/admin/reviews",
    icon: Star,
    isReady: true,
  },
  {
    name: "Settings",
    href: "/admin/settings",
    icon: Settings,
    isReady: true,
  },
];

export default function AdminSidebar({
  mobileOpen,
  setMobileOpen,
}: AdminSidebarProps) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, logout } = useAuth();

  function handleLogout() {
    logout();
    router.push("/admin/login");
  }

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between">
      {/* Brand & Nav */}
      <div>
        {/* Logo / Header */}
        <div className="flex h-16 items-center justify-between border-b border-slate-800 px-6">
          <Link
            href="/admin"
            className="flex items-center gap-2 text-xl font-black tracking-tight text-white"
          >
            <span>shoply</span>
            <span className="text-violet-500">.</span>
            <span className="ml-1 rounded-md bg-violet-500/20 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-violet-400 border border-violet-500/30">
              Admin
            </span>
          </Link>

          {/* Mobile close button */}
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white md:hidden"
            aria-label="Close sidebar"
          >
            <X size={20} />
          </button>
        </div>

        {/* Navigation Section */}
        <div className="px-4 py-5">
          <p className="px-3 text-[11px] font-bold uppercase tracking-wider text-slate-500">
            Management
          </p>

          <nav className="mt-3 space-y-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive =
                item.isReady &&
                (pathname === item.href ||
                  (item.href !== "/admin" && pathname.startsWith(item.href)));

              if (item.isReady) {
                return (
                  <Link
                    key={item.name}
                    href={item.href}
                    onClick={() => setMobileOpen(false)}
                    className={`flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-semibold transition ${
                      isActive
                        ? "bg-violet-600 text-white shadow-md shadow-violet-600/30"
                        : "text-slate-300 hover:bg-slate-800 hover:text-white"
                    }`}
                  >
                    <Icon size={18} />
                    <span>{item.name}</span>
                  </Link>
                );
              }

              // Disabled placeholder items (clearly marked Coming Soon)
              return (
                <div
                  key={item.name}
                  className="flex items-center justify-between rounded-xl px-3.5 py-2.5 text-sm font-medium text-slate-500 cursor-not-allowed hover:bg-slate-800/40 select-none"
                  title={`${item.name} management API integration scheduled for subsequent stage`}
                >
                  <div className="flex items-center gap-3">
                    <Icon size={18} className="text-slate-600" />
                    <span>{item.name}</span>
                  </div>
                  <span className="rounded bg-slate-800 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                    Soon
                  </span>
                </div>
              );
            })}
          </nav>
        </div>
      </div>

      {/* Admin Profile & Logout */}
      <div className="border-t border-slate-800 p-4">
        {/* User Card */}
        <div className="flex items-center gap-3 rounded-xl bg-slate-950/70 p-3 border border-slate-800/80">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-violet-600 text-sm font-bold text-white shadow-sm shadow-violet-600/30">
            {user?.name ? user.name.charAt(0).toUpperCase() : "A"}
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5">
              <p className="truncate text-xs font-semibold text-white">
                {user?.name || "Administrator"}
              </p>
            </div>
            <p className="truncate text-[11px] text-slate-400">{user?.email}</p>
          </div>
          <div className="shrink-0">
            <span className="inline-flex items-center gap-0.5 rounded bg-violet-500/10 border border-violet-500/20 px-1.5 py-0.5 text-[9px] font-bold text-violet-400">
              <Shield size={10} />
              ADMIN
            </span>
          </div>
        </div>

        {/* Logout Action */}
        <button
          type="button"
          onClick={handleLogout}
          className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl border border-red-500/20 bg-red-500/10 px-3 py-2 text-xs font-semibold text-red-300 transition hover:bg-red-500/20 hover:text-red-200"
        >
          <LogOut size={14} />
          <span>Sign Out</span>
        </button>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Sidebar (Sticky, full height) */}
      <aside className="hidden md:flex w-64 shrink-0 flex-col border-r border-slate-800 bg-slate-900 h-screen sticky top-0">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer Backdrop */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/70 backdrop-blur-sm md:hidden transition-opacity"
          onClick={() => setMobileOpen(false)}
        />
      )}

      {/* Mobile Drawer */}
      <div
        className={`fixed inset-y-0 left-0 z-50 w-72 bg-slate-900 border-r border-slate-800 transform transition-transform duration-300 ease-in-out md:hidden ${
          mobileOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        {sidebarContent}
      </div>
    </>
  );
}
