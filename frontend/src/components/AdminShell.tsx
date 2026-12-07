"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import {
  ExternalLink,
  Globe,
  GraduationCap,
  IndianRupee,
  LayoutDashboard,
  LayoutGrid,
  LogOut,
  Menu,
  ShieldCheck,
  Users,
  X,
} from "lucide-react";
import {
  apiFetch,
  clearAuthSession,
  CMS_PORTAL_URL,
  getStoredUser,
  getToken,
  MAIN_SITE_URL,
  setAuthSession,
} from "@/lib/api";
import type { StaffRole, StaffUser } from "@/lib/types";

interface NavItem {
  href: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  roles?: StaffRole[];
}

const NAV_ITEMS: NavItem[] = [
  { href: "/admin", label: "Dashboard", icon: LayoutDashboard },
  { href: "/admin/students", label: "Students", icon: Users },
  {
    href: "/admin/fees",
    label: "Fee Verification & Dues",
    icon: IndianRupee,
    roles: ["admin"],
  },
  {
    href: "/admin/staff",
    label: "Staff, Payroll & RBAC",
    icon: ShieldCheck,
    roles: ["admin"],
  },
];

export function AdminShell({
  title,
  subtitle,
  actions,
  requireAdmin = false,
  children,
}: {
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
  requireAdmin?: boolean;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [user, setUser] = useState<StaffUser | null>(null);
  const [checking, setChecking] = useState(true);
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    let active = true;
    async function verify() {
      const token = getToken();
      if (!token) {
        router.replace("/");
        return;
      }
      const cached = getStoredUser<StaffUser>();
      if (cached && active) {
        setUser(cached);
      }
      try {
        const fresh = await apiFetch<StaffUser>("/api/auth/me");
        if (!active) return;
        setUser(fresh);
        setAuthSession(token, fresh);
        setChecking(false);
      } catch {
        if (!active) return;
        clearAuthSession();
        router.replace("/");
      }
    }
    verify();
    return () => {
      active = false;
    };
  }, [router]);

  function handleLogout() {
    clearAuthSession();
    router.replace("/");
  }

  if (checking && !user) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50">
        <div className="text-sm font-medium text-slate-500">
          Loading Institute Portal...
        </div>
      </div>
    );
  }

  const visibleNavItems = NAV_ITEMS.filter(
    (item) => !item.roles || (user && item.roles.includes(user.role))
  );

  const isAuthorized = !requireAdmin || user?.role === "admin";

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between bg-slate-900 text-slate-100">
      <div>
        <div className="flex items-center justify-between border-b border-slate-800 px-5 py-4">
          <Link href="/admin" className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-600 text-white">
              <GraduationCap className="h-5 w-5" />
            </div>
            <div>
              <span className="block text-sm font-bold text-white">Green IMS</span>
              <span className="block text-[10px] uppercase tracking-wider text-emerald-400">
                {user?.role === "admin" ? "Admin Portal" : "Editor Portal"}
              </span>
            </div>
          </Link>
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            className="rounded p-1 text-slate-400 hover:text-white lg:hidden"
            aria-label="Close navigation"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="space-y-1 p-3">
          {visibleNavItems.map((item) => {
            const Icon = item.icon;
            const active =
              item.href === "/admin"
                ? pathname === "/admin"
                : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className={`flex items-center gap-3 rounded-lg px-3.5 py-2.5 text-sm font-medium transition ${
                  active
                    ? "bg-emerald-600 text-white shadow-sm"
                    : "text-slate-300 hover:bg-slate-800 hover:text-white"
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                {item.label}
              </Link>
            );
          })}
        </nav>

        {/* Separated External Portals via Link Routing */}
        <div className="mt-2 border-t border-slate-800 px-3 pt-3">
          <p className="px-3.5 pb-1.5 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
            Connected Portals
          </p>
          <div className="space-y-1">
            <a
              href={CMS_PORTAL_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center justify-between rounded-lg px-3.5 py-2 text-xs font-medium text-slate-300 hover:bg-slate-800 hover:text-white transition"
            >
              <span className="inline-flex items-center gap-2.5">
                <LayoutGrid className="h-3.5 w-3.5 text-emerald-400" />
                CMS &amp; Lead Portal
              </span>
              <ExternalLink className="h-3.5 w-3.5 text-slate-500" />
            </a>
            <a
              href={MAIN_SITE_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center justify-between rounded-lg px-3.5 py-2 text-xs font-medium text-slate-300 hover:bg-slate-800 hover:text-white transition"
            >
              <span className="inline-flex items-center gap-2.5">
                <Globe className="h-3.5 w-3.5 text-emerald-400" />
                Main Website
              </span>
              <ExternalLink className="h-3.5 w-3.5 text-slate-500" />
            </a>
          </div>
        </div>
      </div>

      <div className="border-t border-slate-800 p-3 space-y-2">
        {user && (
          <div className="rounded-lg bg-slate-800/80 px-3.5 py-2.5">
            <div className="flex items-center justify-between gap-2">
              <p className="truncate text-xs font-semibold text-white">
                {user.full_name}
              </p>
              <span
                className={`shrink-0 rounded px-1.5 py-0.5 text-[10px] font-bold uppercase ${
                  user.role === "admin"
                    ? "bg-emerald-500/20 text-emerald-300"
                    : "bg-sky-500/20 text-sky-300"
                }`}
              >
                {user.role}
              </span>
            </div>
            <p className="truncate text-[11px] text-slate-400">{user.email}</p>
          </div>
        )}

        <button
          type="button"
          onClick={handleLogout}
          className="flex w-full items-center gap-2.5 rounded-lg px-3.5 py-2 text-xs font-medium text-red-300 hover:bg-red-950/50 hover:text-red-200 transition"
        >
          <LogOut className="h-4 w-4" />
          Sign Out
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-slate-50 lg:flex">
      {/* Desktop sidebar */}
      <aside className="hidden w-64 shrink-0 lg:block">{sidebarContent}</aside>

      {/* Mobile sidebar drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-900/60"
            onClick={() => setMobileOpen(false)}
          />
          <div className="relative z-10 w-64">{sidebarContent}</div>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 min-w-0">
        <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur">
          <div className="flex flex-wrap items-center justify-between gap-4 px-4 py-4 sm:px-6 lg:px-8">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setMobileOpen(true)}
                className="rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-100 lg:hidden"
                aria-label="Open navigation"
              >
                <Menu className="h-5 w-5" />
              </button>
              <div>
                <h1 className="text-lg font-bold text-slate-900 sm:text-xl">
                  {title}
                </h1>
                {subtitle && (
                  <p className="text-xs text-slate-500 sm:text-sm">{subtitle}</p>
                )}
              </div>
            </div>
            {actions && <div className="flex items-center gap-2">{actions}</div>}
          </div>
        </header>

        <main className="p-4 sm:p-6 lg:p-8">
          {isAuthorized ? (
            children
          ) : (
            <div className="mx-auto max-w-lg rounded-2xl border border-amber-200 bg-amber-50 p-6 text-center">
              <ShieldCheck className="mx-auto h-10 w-10 text-amber-600" />
              <h2 className="mt-3 text-base font-semibold text-slate-900">
                Admin Access Required
              </h2>
              <p className="mt-1 text-sm text-slate-600">
                Your current role (<strong>{user?.role}</strong>) does not have
                permission to view this section.
              </p>
              <Link
                href="/admin"
                className="mt-4 inline-flex items-center rounded-lg bg-emerald-700 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-800"
              >
                Return to Dashboard
              </Link>
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
