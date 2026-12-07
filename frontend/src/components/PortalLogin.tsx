"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import {
  ExternalLink,
  Globe,
  GraduationCap,
  LayoutGrid,
  Loader2,
  Lock,
  ShieldCheck,
} from "lucide-react";
import {
  apiFetch,
  CMS_PORTAL_URL,
  getToken,
  MAIN_SITE_URL,
  setAuthSession,
} from "@/lib/api";
import type { StaffUser } from "@/lib/types";

interface LoginResponse {
  access_token: string;
  token_type: string;
  user: StaffUser;
}

export function PortalLogin() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (getToken()) {
      router.replace("/admin");
    }
  }, [router]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await apiFetch<LoginResponse>("/api/auth/login", {
        method: "POST",
        auth: false,
        body: JSON.stringify({ email, password }),
      });
      setAuthSession(res.access_token, res.user);
      router.replace("/admin");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Login failed");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex min-h-screen flex-col justify-between bg-slate-50 px-4 py-8">
      {/* Top Link Routing Bar */}
      <div className="mx-auto flex w-full max-w-md items-center justify-between text-xs font-medium text-slate-600">
        <a
          href={MAIN_SITE_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 hover:border-emerald-300 hover:text-emerald-700 transition"
        >
          <Globe className="h-3.5 w-3.5" />
          Main Website
          <ExternalLink className="h-3 w-3 opacity-60" />
        </a>
        <a
          href={CMS_PORTAL_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 hover:border-emerald-300 hover:text-emerald-700 transition"
        >
          <LayoutGrid className="h-3.5 w-3.5" />
          CMS &amp; Lead Portal
          <ExternalLink className="h-3 w-3 opacity-60" />
        </a>
      </div>

      {/* Login Card */}
      <div className="mx-auto my-8 w-full max-w-md">
        <div className="rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-700 text-white shadow-sm">
              <GraduationCap className="h-6 w-6" />
            </div>
            <div>
              <h1 className="text-xl font-bold text-slate-900">
                Green Institute Portal
              </h1>
              <p className="text-xs text-slate-500">
                Admin &amp; Staff Management System (RBAC)
              </p>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            {error && (
              <div className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700">
                {error}
              </div>
            )}

            <div>
              <label
                htmlFor="email"
                className="block text-sm font-medium text-slate-700"
              >
                Staff / Admin Email
              </label>
              <input
                id="email"
                type="email"
                required
                placeholder="name@greeninstitute.edu"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
              />
            </div>

            <div>
              <label
                htmlFor="password"
                className="block text-sm font-medium text-slate-700"
              >
                Password
              </label>
              <input
                id="password"
                type="password"
                required
                placeholder="Enter your password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-emerald-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-800 disabled:opacity-60 transition"
            >
              {loading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Signing in...
                </>
              ) : (
                <>
                  <Lock className="h-4 w-4" />
                  Sign In to Portal
                </>
              )}
            </button>
          </form>

          <div className="mt-6 rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs text-slate-600">
            <div className="mb-2 flex items-center gap-1.5 font-semibold text-slate-800">
              <ShieldCheck className="h-3.5 w-3.5 text-emerald-700" />
              Role-Based Access (Demo Accounts)
            </div>
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <span>
                  <span className="font-semibold text-slate-800">Admin:</span>{" "}
                  <code>admin@greeninstitute.edu</code> / <code>admin123</code>
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setEmail("admin@greeninstitute.edu");
                    setPassword("admin123");
                  }}
                  className="rounded border border-slate-300 bg-white px-2 py-0.5 text-[11px] font-medium text-slate-700 hover:bg-slate-100"
                >
                  Use
                </button>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span>
                  <span className="font-semibold text-slate-800">Editor:</span>{" "}
                  <code>staff@greeninstitute.edu</code> / <code>staff123</code>
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setEmail("staff@greeninstitute.edu");
                    setPassword("staff123");
                  }}
                  className="rounded border border-slate-300 bg-white px-2 py-0.5 text-[11px] font-medium text-slate-700 hover:bg-slate-100"
                >
                  Use
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>

      <p className="text-center text-xs text-slate-400">
        The Green Institute · Internal Management Portal
      </p>
    </div>
  );
}
