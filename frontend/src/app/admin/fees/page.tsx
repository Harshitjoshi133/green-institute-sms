"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { CheckCircle2, IndianRupee, Plus, Search, X } from "lucide-react";
import { AdminShell } from "@/components/AdminShell";
import { apiFetch, formatINR } from "@/lib/api";
import type { FeeOverview, PaymentMode, Student } from "@/lib/types";

export default function FeesPage() {
  const [students, setStudents] = useState<Student[]>([]);
  const [overview, setOverview] = useState<FeeOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [q, setQ] = useState("");
  const [statusFilter, setStatusFilter] = useState<"All" | "Pending" | "Completed">("All");

  // Quick payment modal
  const [payStudent, setPayStudent] = useState<Student | null>(null);
  const [amount, setAmount] = useState("");
  const [paymentDate, setPaymentDate] = useState(new Date().toISOString().slice(0, 10));
  const [paymentMode, setPaymentMode] = useState<PaymentMode>("Online");
  const [remarks, setRemarks] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const loadStudents = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [data, ov] = await Promise.all([
        apiFetch<Student[]>("/api/students"),
        apiFetch<FeeOverview>("/api/fees/overview"),
      ]);
      setStudents(data);
      setOverview(ov);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load fee records");
    } finally {
      setLoading(false);
    }
  }, []);

  async function handleAdminVerify(studentId: number, txnId: number) {
    setError(null);
    try {
      await apiFetch(`/api/students/${studentId}/fees/transactions/${txnId}/verify`, {
        method: "PATCH",
        body: JSON.stringify({ action: "admin_verify" }),
      });
      setNotice("Payment marked as Admin Verified.");
      await loadStudents();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to verify payment");
    }
  }

  useEffect(() => {
    loadStudents();
  }, [loadStudents]);

  const filtered = useMemo(() => {
    return students.filter((s) => {
      const feeStatus = s.fee_structure?.status || "Pending";
      if (statusFilter !== "All" && feeStatus !== statusFilter) return false;
      if (q.trim()) {
        const needle = q.trim().toLowerCase();
        const hit =
          s.full_name.toLowerCase().includes(needle) ||
          s.student_code.toLowerCase().includes(needle) ||
          s.course_name.toLowerCase().includes(needle);
        if (!hit) return false;
      }
      return true;
    });
  }, [students, statusFilter, q]);

  const totals = useMemo(() => {
    return filtered.reduce(
      (acc, s) => {
        if (s.fee_structure) {
          acc.billed += s.fee_structure.total_fees;
          acc.paid += s.fee_structure.total_paid;
          acc.balance += s.fee_structure.balance;
        }
        return acc;
      },
      { billed: 0, paid: 0, balance: 0 }
    );
  }, [filtered]);

  function openPayModal(student: Student) {
    setPayStudent(student);
    setAmount(student.fee_structure?.balance ? String(student.fee_structure.balance) : "");
    setPaymentDate(new Date().toISOString().slice(0, 10));
    setPaymentMode("Online");
    setRemarks("");
  }

  async function handleRecordPayment(e: React.FormEvent) {
    e.preventDefault();
    if (!payStudent) return;
    const val = Number(amount);
    if (!val || val <= 0) {
      setError("Enter a valid amount greater than 0.");
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      await apiFetch(`/api/students/${payStudent.id}/fees/transactions`, {
        method: "POST",
        body: JSON.stringify({
          payment_date: paymentDate || null,
          amount_paid: val,
          payment_mode: paymentMode,
          remarks: remarks.trim() || null,
        }),
      });
      setNotice(`Recorded ${formatINR(val)} payment for ${payStudent.full_name}.`);
      setPayStudent(null);
      await loadStudents();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to record payment");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AdminShell
      requireAdmin
      title="Fee Verification & Pending Dues"
      subtitle="Admin-only financial overview: verify Editor-checked payments and track pending balances"
    >
      {notice && (
        <div className="mb-5 flex items-center justify-between rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          <span className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 text-emerald-600" />
            {notice}
          </span>
          <button type="button" onClick={() => setNotice(null)}>
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {error && (
        <div className="mb-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {/* Totals */}
      <div className="mb-5 grid gap-4 sm:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Total Billed (Filtered)
          </p>
          <p className="mt-1 text-2xl font-bold text-slate-900">{formatINR(totals.billed)}</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Total Recorded
          </p>
          <p className="mt-1 text-2xl font-bold text-emerald-700">{formatINR(totals.paid)}</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Admin Verified
          </p>
          <p className="mt-1 text-2xl font-bold text-blue-700">
            {formatINR(overview?.total_verified ?? 0)}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Live Balance Due
          </p>
          <p className="mt-1 text-2xl font-bold text-amber-700">{formatINR(totals.balance)}</p>
        </div>
      </div>

      {/* Verification Queue */}
      {overview && overview.verification_queue.length > 0 && (
        <div className="mb-5 rounded-xl border border-amber-200 bg-amber-50/40 p-4 shadow-sm">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-sm font-bold text-slate-900">
              Payment Verification Queue ({overview.verification_queue.length})
            </h2>
            <span className="text-xs text-slate-600">
              Review Editor-checked or pending payments and confirm final Admin Verification
            </span>
          </div>
          <div className="divide-y divide-amber-200/60 rounded-lg border border-amber-200 bg-white">
            {overview.verification_queue.map((item) => {
              const vStatus = item.transaction.verification_status || "Pending";
              return (
                <div
                  key={item.transaction.id}
                  className="flex flex-wrap items-center justify-between gap-3 px-4 py-3"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <Link
                        href={`/admin/students/${item.student_id}`}
                        className="text-sm font-semibold text-slate-900 hover:text-emerald-700"
                      >
                        {item.student_name} ({item.student_code})
                      </Link>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                          vStatus === "Editor Checked"
                            ? "bg-blue-50 text-blue-800"
                            : "bg-amber-50 text-amber-800"
                        }`}
                      >
                        {vStatus}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500">
                      {item.transaction.payment_date} • {item.transaction.payment_mode}
                      {item.transaction.remarks ? ` • ${item.transaction.remarks}` : ""}
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="text-sm font-bold text-emerald-700">
                      {formatINR(item.transaction.amount_paid)}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleAdminVerify(item.student_id, item.transaction.id)}
                      className="rounded-lg bg-emerald-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-800"
                    >
                      Admin Verify
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Filters */}
      <div className="mb-5 grid gap-3 rounded-xl border border-slate-200 bg-white p-4 sm:grid-cols-3">
        <div className="relative sm:col-span-2">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search student name, ID, or course..."
            className="w-full rounded-lg border border-slate-300 py-2 pl-9 pr-3 text-sm focus:border-emerald-600 focus:outline-none"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as "All" | "Pending" | "Completed")}
          className="rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-emerald-600 focus:outline-none"
        >
          <option value="All">All Fee Statuses</option>
          <option value="Pending">Pending Balance</option>
          <option value="Completed">Completed</option>
        </select>
      </div>

      {/* Ledger Table */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
            <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-4 py-3">Student</th>
                <th className="px-4 py-3">Plan</th>
                <th className="px-4 py-3">Tuition + Uniform</th>
                <th className="px-4 py-3">Total Fees</th>
                <th className="px-4 py-3">Total Paid</th>
                <th className="px-4 py-3">Balance</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={8} className="px-4 py-10 text-center text-slate-500">
                    Loading fee ledger...
                  </td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-4 py-10 text-center text-slate-500">
                    No fee records match your filters.
                  </td>
                </tr>
              ) : (
                filtered.map((s) => {
                  const f = s.fee_structure;
                  return (
                    <tr key={s.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3.5">
                        <Link
                          href={`/admin/students/${s.id}`}
                          className="font-semibold text-slate-900 hover:text-emerald-700"
                        >
                          {s.full_name}
                        </Link>
                        <p className="text-xs text-slate-500">
                          <span className="font-mono text-emerald-700">{s.student_code}</span> •{" "}
                          {s.course_name}
                        </p>
                      </td>
                      <td className="px-4 py-3.5 text-xs text-slate-700">
                        {f?.payment_plan || "Full Payment"}
                      </td>
                      <td className="px-4 py-3.5 text-xs text-slate-600">
                        {f
                          ? `${formatINR(f.tuition_fee)} + ${formatINR(f.uniform_fee)}`
                          : "Not configured"}
                      </td>
                      <td className="px-4 py-3.5 font-medium text-slate-900">
                        {f ? formatINR(f.total_fees) : "—"}
                      </td>
                      <td className="px-4 py-3.5 font-semibold text-emerald-700">
                        {f ? formatINR(f.total_paid) : "—"}
                      </td>
                      <td className="px-4 py-3.5 font-bold text-amber-700">
                        {f ? formatINR(f.balance) : "—"}
                      </td>
                      <td className="px-4 py-3.5">
                        <span
                          className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                            f?.status === "Completed"
                              ? "bg-emerald-50 text-emerald-800"
                              : "bg-amber-50 text-amber-800"
                          }`}
                        >
                          {f?.status || "Pending"}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => openPayModal(s)}
                            className="inline-flex items-center gap-1 rounded-md bg-emerald-700 px-2.5 py-1 text-xs font-semibold text-white hover:bg-emerald-800"
                          >
                            <Plus className="h-3 w-3" />
                            Pay
                          </button>
                          <Link
                            href={`/admin/students/${s.id}`}
                            className="rounded-md border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100"
                          >
                            Details
                          </Link>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Record Payment Modal */}
      {payStudent && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <div className="flex items-center gap-2">
                <IndianRupee className="h-5 w-5 text-emerald-700" />
                <h2 className="text-base font-bold text-slate-900">
                  Record Payment — {payStudent.full_name}
                </h2>
              </div>
              <button type="button" onClick={() => setPayStudent(null)} className="text-slate-400">
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleRecordPayment} className="mt-4 space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700">Amount (₹) *</label>
                  <input
                    type="number"
                    min={1}
                    required
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700">Date</label>
                  <input
                    type="date"
                    value={paymentDate}
                    onChange={(e) => setPaymentDate(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700">Payment Mode</label>
                <select
                  value={paymentMode}
                  onChange={(e) => setPaymentMode(e.target.value as PaymentMode)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                >
                  <option value="Online">Online</option>
                  <option value="Cash">Cash</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700">Remarks</label>
                <input
                  value={remarks}
                  onChange={(e) => setRemarks(e.target.value)}
                  placeholder="e.g. UPI ref / 2nd EMI installment"
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setPayStudent(null)}
                  className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="rounded-lg bg-emerald-700 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-800 disabled:opacity-60"
                >
                  {submitting ? "Saving..." : "Record Payment"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </AdminShell>
  );
}
