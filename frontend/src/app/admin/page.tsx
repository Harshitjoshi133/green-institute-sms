"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  ArrowRight,
  CalendarClock,
  CheckCircle2,
  IndianRupee,
  RefreshCw,
  TrendingUp,
  UserPlus,
  Users,
} from "lucide-react";
import { AdminShell } from "@/components/AdminShell";
import { apiFetch, formatINR } from "@/lib/api";
import type { DashboardStats } from "@/lib/types";

export default function AdminDashboardPage() {
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  async function loadStats() {
    setLoading(true);
    setError(null);
    try {
      const data = await apiFetch<DashboardStats>("/api/dashboard/stats");
      setStats(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load dashboard stats");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadStats();
  }, []);

  return (
    <AdminShell
      title="Institute Dashboard"
      subtitle="Real-time overview of leads, admissions, placements, and fee collections"
      actions={
        <button
          type="button"
          onClick={loadStats}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100 transition"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
          Refresh
        </button>
      }
    >
      {error && (
        <div className="mb-6 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          {error}
        </div>
      )}

      {loading && !stats ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-28 animate-pulse rounded-xl bg-slate-200/70" />
          ))}
        </div>
      ) : stats ? (
        <div className="space-y-6">
          {/* KPI Cards */}
          <div className={`grid gap-4 sm:grid-cols-2 ${stats.total_fees_billed !== null ? "lg:grid-cols-4" : "lg:grid-cols-2"}`}>
            <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Total Leads
                </span>
                <UserPlus className="h-5 w-5 text-emerald-600" />
              </div>
              <p className="mt-2 text-2xl font-bold text-slate-900">{stats.total_leads}</p>
              <p className="mt-1 text-xs text-slate-600">
                <span className="font-semibold text-emerald-700">{stats.new_leads} New</span> •{" "}
                {stats.conversion_rate}% conversion rate
              </p>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Enrolled Students
                </span>
                <Users className="h-5 w-5 text-blue-600" />
              </div>
              <p className="mt-2 text-2xl font-bold text-slate-900">{stats.total_students}</p>
              <p className="mt-1 text-xs text-slate-600">
                <span className="font-semibold text-blue-700">{stats.placed_students} Placed</span> •{" "}
                {stats.docs_complete_students} Docs Complete
              </p>
            </div>

            {stats.total_fees_billed !== null && (
              <>
                <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                      Fees Collected
                    </span>
                    <IndianRupee className="h-5 w-5 text-emerald-600" />
                  </div>
                  <p className="mt-2 text-2xl font-bold text-slate-900">
                    {formatINR(stats.total_fees_collected ?? 0)}
                  </p>
                  <p className="mt-1 text-xs text-slate-600">
                    Out of {formatINR(stats.total_fees_billed)} billed
                  </p>
                </div>

                <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                      Pending Balance
                    </span>
                    <TrendingUp className="h-5 w-5 text-amber-600" />
                  </div>
                  <p className="mt-2 text-2xl font-bold text-amber-700">
                    {formatINR(stats.total_fees_pending ?? 0)}
                  </p>
                  <p className="mt-1 text-xs text-slate-600">
                    {stats.pending_fee_students ?? 0} student(s) due •{" "}
                    <span className="font-semibold text-slate-800">
                      {stats.pending_verification_count ?? 0} unverified
                    </span>
                  </p>
                </div>
              </>
            )}
          </div>

          {/* Two-column activity */}
          <div className="grid gap-6 lg:grid-cols-2">
            {/* Upcoming Follow-ups */}
            <div className="rounded-xl border border-slate-200 bg-white shadow-sm">
              <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
                <div className="flex items-center gap-2">
                  <CalendarClock className="h-4 w-4 text-emerald-700" />
                  <h2 className="text-sm font-bold text-slate-900">Upcoming Lead Follow-ups</h2>
                </div>
              </div>
              <div className="divide-y divide-slate-100">
                {stats.upcoming_followups.length === 0 ? (
                  <div className="px-5 py-8 text-center text-sm text-slate-500">
                    No pending follow-ups scheduled.
                  </div>
                ) : (
                  stats.upcoming_followups.map((lead) => (
                    <div key={lead.id} className="flex items-center justify-between px-5 py-3.5">
                      <div>
                        <p className="text-sm font-semibold text-slate-900">{lead.name}</p>
                        <p className="text-xs text-slate-500">
                          {lead.course_of_interest} • {lead.phone}
                        </p>
                      </div>
                      <div className="text-right">
                        <span className="inline-block rounded-full bg-amber-50 px-2.5 py-0.5 text-[11px] font-semibold text-amber-800">
                          {lead.next_followup_date}
                        </span>
                        <p className="mt-0.5 text-[11px] text-slate-500">{lead.status}</p>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>

            {/* Recent Fee Transactions (Admin) or Quick Actions (Editor) */}
            {stats.total_fees_billed !== null ? (
              <div className="rounded-xl border border-slate-200 bg-white shadow-sm">
                <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="h-4 w-4 text-emerald-700" />
                    <h2 className="text-sm font-bold text-slate-900">Recent Fee Payments</h2>
                  </div>
                  <Link
                    href="/admin/fees"
                    className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 hover:text-emerald-800"
                  >
                    Verify &amp; Manage <ArrowRight className="h-3 w-3" />
                  </Link>
                </div>
                <div className="divide-y divide-slate-100">
                  {stats.recent_transactions.length === 0 ? (
                    <div className="px-5 py-8 text-center text-sm text-slate-500">
                      No fee transactions recorded yet.
                    </div>
                  ) : (
                    stats.recent_transactions.map((txn) => (
                      <div key={txn.id} className="flex items-center justify-between px-5 py-3.5">
                        <div>
                          <Link
                            href={`/admin/students/${txn.student_id}`}
                            className="text-sm font-semibold text-slate-900 hover:text-emerald-700"
                          >
                            Student #{txn.student_id}
                          </Link>
                          <p className="text-xs text-slate-500">
                            {txn.payment_date} • {txn.payment_mode} •{" "}
                            <span className="font-medium text-slate-700">
                              {txn.verification_status || "Pending"}
                            </span>
                          </p>
                        </div>
                        <span className="text-sm font-bold text-emerald-700">
                          +{formatINR(txn.amount_paid)}
                        </span>
                      </div>
                    ))
                  )}
                </div>
              </div>
            ) : (
              <div className="rounded-xl border border-slate-200 bg-white shadow-sm">
                <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
                  <div className="flex items-center gap-2">
                    <Users className="h-4 w-4 text-emerald-700" />
                    <h2 className="text-sm font-bold text-slate-900">Editor Workspace</h2>
                  </div>
                </div>
                <div className="space-y-3 p-5 text-sm text-slate-600">
                  <p>
                    You are signed in as an <strong>Editor</strong>. You can add and edit student
                    profiles, configure student fee structures, record fee payments, and mark
                    payments as <strong>Editor Checked</strong>.
                  </p>
                  <Link
                    href="/admin/students"
                    className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-800"
                  >
                    Go to Students <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
              </div>
            )}
          </div>
        </div>
      ) : null}
    </AdminShell>
  );
}
