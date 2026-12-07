"use client";

import { useCallback, useEffect, useState } from "react";
import {
  Building2,
  CheckCircle2,
  IndianRupee,
  Loader2,
  Plus,
  Receipt,
  Shield,
  ShieldCheck,
  Trash2,
  UserCheck,
  Users,
  UserX,
  Wallet,
  X,
} from "lucide-react";
import { AdminShell } from "@/components/AdminShell";
import { apiFetch, formatINR, getStoredUser } from "@/lib/api";
import type {
  ExpenditureCategory,
  MonthlyFinanceSummary,
  StaffMember,
  StaffPayroll,
  StaffRole,
  StaffUser,
} from "@/lib/types";

type TabKey = "directory_payroll" | "expenditure" | "rbac";

const EXPENSE_CATEGORIES: ExpenditureCategory[] = [
  "Rent",
  "Utilities",
  "Marketing",
  "Supplies",
  "Maintenance",
  "Salary",
  "Other",
];

function currentMonthStr() {
  return new Date().toISOString().slice(0, 7);
}

export default function StaffPayrollRbacPage() {
  const [tab, setTab] = useState<TabKey>("directory_payroll");
  const [month, setMonth] = useState(currentMonthStr());

  // Portal RBAC accounts
  const [staffUsers, setStaffUsers] = useState<StaffUser[]>([]);
  const [showCreateUser, setShowCreateUser] = useState(false);
  const [userFullName, setUserFullName] = useState("");
  const [userEmail, setUserEmail] = useState("");
  const [userPassword, setUserPassword] = useState("");
  const [userRole, setUserRole] = useState<StaffRole>("editor");

  // Staff Directory & Payroll
  const [members, setMembers] = useState<StaffMember[]>([]);
  const [payroll, setPayroll] = useState<StaffPayroll[]>([]);
  const [showAddMember, setShowAddMember] = useState(false);
  const [memberName, setMemberName] = useState("");
  const [memberDesignation, setMemberDesignation] = useState("");
  const [memberPhone, setMemberPhone] = useState("");
  const [memberEmail, setMemberEmail] = useState("");
  const [memberSalary, setMemberSalary] = useState("");
  const [linkPortalLogin, setLinkPortalLogin] = useState(false);
  const [memberLoginId, setMemberLoginId] = useState("");

  // Monthly Expenditure
  const [finance, setFinance] = useState<MonthlyFinanceSummary | null>(null);
  const [showAddExpense, setShowAddExpense] = useState(false);
  const [expCategory, setExpCategory] = useState<ExpenditureCategory>("Rent");
  const [expTitle, setExpTitle] = useState("");
  const [expAmount, setExpAmount] = useState("");
  const [expDate, setExpDate] = useState(new Date().toISOString().slice(0, 10));
  const [expMode, setExpMode] = useState("Bank Transfer");
  const [expRemarks, setExpRemarks] = useState("");

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const currentUser = getStoredUser<StaffUser>();

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [usersData, membersData, payrollData, financeData] = await Promise.all([
        apiFetch<StaffUser[]>("/api/staff"),
        apiFetch<StaffMember[]>("/api/staff-members"),
        apiFetch<StaffPayroll[]>(`/api/payroll?month=${encodeURIComponent(month)}`),
        apiFetch<MonthlyFinanceSummary>(`/api/expenditures?month=${encodeURIComponent(month)}`),
      ]);
      setStaffUsers(usersData);
      setMembers(membersData);
      setPayroll(payrollData);
      setFinance(financeData);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load staff & finance data");
    } finally {
      setLoading(false);
    }
  }, [month]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  // --- Staff Directory & Payroll handlers ---
  async function handleAddMember(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    setNotice(null);
    try {
      await apiFetch<StaffMember>("/api/staff-members", {
        method: "POST",
        body: JSON.stringify({
          full_name: memberName,
          designation: memberDesignation,
          phone: memberPhone,
          email: memberEmail.trim() || null,
          monthly_salary: Number(memberSalary) || 0,
          staff_user_id: linkPortalLogin && memberLoginId ? Number(memberLoginId) : null,
          is_active: true,
        }),
      });
      setMemberName("");
      setMemberDesignation("");
      setMemberPhone("");
      setMemberEmail("");
      setMemberSalary("");
      setLinkPortalLogin(false);
      setMemberLoginId("");
      setShowAddMember(false);
      setNotice("Staff member added to directory.");
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to add staff member");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDeleteMember(m: StaffMember) {
    if (!confirm(`Remove ${m.full_name} from staff directory?`)) return;
    setError(null);
    try {
      await apiFetch(`/api/staff-members/${m.id}`, { method: "DELETE" });
      setNotice(`${m.full_name} removed.`);
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to delete staff member");
    }
  }

  async function handleGeneratePayroll() {
    setSubmitting(true);
    setError(null);
    setNotice(null);
    try {
      await apiFetch<StaffPayroll[]>("/api/payroll/generate", {
        method: "POST",
        body: JSON.stringify({ month }),
      });
      setNotice(`Generated payroll sheet for ${month}.`);
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to generate payroll");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleMarkPayrollPaid(row: StaffPayroll) {
    setError(null);
    setNotice(null);
    try {
      await apiFetch<StaffPayroll>(`/api/payroll/${row.id}`, {
        method: "PATCH",
        body: JSON.stringify({
          payment_status: "Paid",
          paid_amount: row.net_payable,
          sync_to_expenditure: true,
        }),
      });
      setNotice(`Marked ${row.staff_name}'s ${month} salary as Paid & logged to expenditure.`);
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update payroll");
    }
  }

  async function handleMarkPayrollUnpaid(row: StaffPayroll) {
    setError(null);
    setNotice(null);
    try {
      await apiFetch<StaffPayroll>(`/api/payroll/${row.id}`, {
        method: "PATCH",
        body: JSON.stringify({
          payment_status: "Unpaid",
          paid_amount: 0,
          sync_to_expenditure: true,
        }),
      });
      setNotice(`Reset ${row.staff_name}'s ${month} salary to Unpaid.`);
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to reset payroll");
    }
  }

  // --- Monthly Expenditure handlers ---
  async function handleAddExpense(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    setNotice(null);
    try {
      await apiFetch("/api/expenditures", {
        method: "POST",
        body: JSON.stringify({
          month,
          category: expCategory,
          title: expTitle,
          amount: Number(expAmount),
          expense_date: expDate || null,
          payment_mode: expMode,
          remarks: expRemarks.trim() || null,
        }),
      });
      setExpTitle("");
      setExpAmount("");
      setExpRemarks("");
      setShowAddExpense(false);
      setNotice("Monthly expenditure recorded.");
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to record expenditure");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDeleteExpense(expId: number) {
    if (!confirm("Delete this expenditure entry?")) return;
    setError(null);
    try {
      await apiFetch(`/api/expenditures/${expId}`, { method: "DELETE" });
      setNotice("Expenditure deleted.");
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to delete expenditure");
    }
  }

  // --- Portal RBAC handlers ---
  async function handleCreateUser(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    setNotice(null);
    try {
      await apiFetch<StaffUser>("/api/staff", {
        method: "POST",
        body: JSON.stringify({
          full_name: userFullName,
          email: userEmail,
          password: userPassword,
          role: userRole,
          is_active: true,
        }),
      });
      setUserFullName("");
      setUserEmail("");
      setUserPassword("");
      setUserRole("editor");
      setShowCreateUser(false);
      setNotice("Portal login account created.");
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create account");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleToggleRole(user: StaffUser) {
    const nextRole: StaffRole = user.role === "admin" ? "editor" : "admin";
    setError(null);
    setNotice(null);
    try {
      await apiFetch<StaffUser>(`/api/staff/${user.id}`, {
        method: "PATCH",
        body: JSON.stringify({ role: nextRole }),
      });
      setNotice(`Updated ${user.full_name} role to ${nextRole}.`);
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update role");
    }
  }

  async function handleToggleActive(user: StaffUser) {
    setError(null);
    setNotice(null);
    try {
      await apiFetch<StaffUser>(`/api/staff/${user.id}`, {
        method: "PATCH",
        body: JSON.stringify({ is_active: !user.is_active }),
      });
      setNotice(`${user.full_name} is now ${!user.is_active ? "active" : "disabled"}.`);
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update status");
    }
  }

  async function handleDeleteUser(user: StaffUser) {
    if (!confirm(`Delete login account for ${user.full_name} (${user.email})?`)) return;
    setError(null);
    setNotice(null);
    try {
      await apiFetch(`/api/staff/${user.id}`, { method: "DELETE" });
      setNotice(`Deleted ${user.full_name}.`);
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to delete account");
    }
  }

  return (
    <AdminShell
      requireAdmin
      title="Staff, Payroll & RBAC"
      subtitle="Admin-only management of institute staff, monthly salaries, expenditures, and portal access"
      actions={
        <div className="flex items-center gap-2">
          <label className="text-xs font-semibold text-slate-600">Month:</label>
          <input
            type="month"
            value={month}
            onChange={(e) => setMonth(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-800"
          />
        </div>
      }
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

      {/* Tabs */}
      <div className="mb-6 flex flex-wrap gap-2 border-b border-slate-200 pb-3">
        <button
          type="button"
          onClick={() => setTab("directory_payroll")}
          className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold transition ${
            tab === "directory_payroll"
              ? "bg-slate-900 text-white"
              : "bg-white text-slate-700 border border-slate-200 hover:bg-slate-50"
          }`}
        >
          <Users className="h-3.5 w-3.5" />
          Staff Directory &amp; Payroll
        </button>
        <button
          type="button"
          onClick={() => setTab("expenditure")}
          className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold transition ${
            tab === "expenditure"
              ? "bg-slate-900 text-white"
              : "bg-white text-slate-700 border border-slate-200 hover:bg-slate-50"
          }`}
        >
          <Receipt className="h-3.5 w-3.5" />
          Monthly Expenditure
        </button>
        <button
          type="button"
          onClick={() => setTab("rbac")}
          className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold transition ${
            tab === "rbac"
              ? "bg-slate-900 text-white"
              : "bg-white text-slate-700 border border-slate-200 hover:bg-slate-50"
          }`}
        >
          <ShieldCheck className="h-3.5 w-3.5" />
          Portal Access (RBAC)
        </button>
      </div>

      {loading ? (
        <div className="py-12 text-center text-sm text-slate-500">Loading...</div>
      ) : tab === "directory_payroll" ? (
        <div className="space-y-6">
          {/* Staff Directory */}
          <div className="rounded-xl border border-slate-200 bg-white shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-4">
              <div>
                <h2 className="text-sm font-bold text-slate-900">
                  Institute Staff Directory ({members.length})
                </h2>
                <p className="text-xs text-slate-500">
                  All faculty, counselors, and support staff with their monthly salary
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowAddMember(!showAddMember)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-3 py-2 text-xs font-semibold text-white hover:bg-emerald-800"
              >
                <Plus className="h-3.5 w-3.5" />
                Add Staff Member
              </button>
            </div>

            {showAddMember && (
              <form
                onSubmit={handleAddMember}
                className="grid gap-3 border-b border-slate-200 bg-slate-50 p-5 sm:grid-cols-3"
              >
                <input
                  required
                  placeholder="Full Name *"
                  value={memberName}
                  onChange={(e) => setMemberName(e.target.value)}
                  className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                />
                <input
                  required
                  placeholder="Designation (e.g. Faculty, Counselor) *"
                  value={memberDesignation}
                  onChange={(e) => setMemberDesignation(e.target.value)}
                  className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                />
                <input
                  type="number"
                  min={0}
                  required
                  placeholder="Monthly Salary (₹) *"
                  value={memberSalary}
                  onChange={(e) => setMemberSalary(e.target.value)}
                  className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                />
                <input
                  placeholder="Phone"
                  value={memberPhone}
                  onChange={(e) => setMemberPhone(e.target.value)}
                  className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                />
                <input
                  type="email"
                  placeholder="Email (optional)"
                  value={memberEmail}
                  onChange={(e) => setMemberEmail(e.target.value)}
                  className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                />
                <div className="sm:col-span-3 rounded-lg border border-slate-200 bg-white p-3">
                  <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={linkPortalLogin}
                      onChange={(e) => {
                        setLinkPortalLogin(e.target.checked);
                        if (!e.target.checked) setMemberLoginId("");
                      }}
                      className="h-4 w-4 rounded border-slate-300 text-emerald-700 focus:ring-emerald-600"
                    />
                    Link a Portal Login Account (optional — leave unchecked for payroll-only staff)
                  </label>
                  {linkPortalLogin && (
                    <div className="mt-2.5 flex flex-col gap-1.5 sm:flex-row sm:items-center sm:gap-3">
                      <select
                        value={memberLoginId}
                        onChange={(e) => setMemberLoginId(e.target.value)}
                        className="w-full sm:w-80 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                      >
                        <option value="">Select an existing portal login...</option>
                        {staffUsers.map((u) => (
                          <option key={u.id} value={u.id}>
                            {u.full_name} — {u.email} ({u.role === "admin" ? "Admin" : "Editor"})
                          </option>
                        ))}
                      </select>
                      <span className="text-xs text-slate-500">
                        Need a new login? Create one in{" "}
                        <button
                          type="button"
                          onClick={() => setTab("rbac")}
                          className="font-semibold text-emerald-700 hover:underline"
                        >
                          Portal Access (RBAC)
                        </button>
                        .
                      </span>
                    </div>
                  )}
                </div>
                <div className="sm:col-span-3 flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setShowAddMember(false)}
                    className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="rounded-lg bg-emerald-700 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-800 disabled:opacity-60"
                  >
                    {submitting ? "Saving..." : "Save Staff Member"}
                  </button>
                </div>
              </form>
            )}

            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="px-4 py-3">Name</th>
                    <th className="px-4 py-3">Designation</th>
                    <th className="px-4 py-3">Contact</th>
                    <th className="px-4 py-3">Monthly Salary</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {members.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="px-4 py-6 text-center text-xs text-slate-500">
                        No staff members added yet. Add staff to manage monthly payroll.
                      </td>
                    </tr>
                  ) : (
                    members.map((m) => (
                      <tr key={m.id}>
                        <td className="px-4 py-3 font-semibold text-slate-900">{m.full_name}</td>
                        <td className="px-4 py-3 text-slate-600">{m.designation}</td>
                        <td className="px-4 py-3 text-xs text-slate-500">
                          {m.phone || "—"} {m.email ? `• ${m.email}` : ""}
                        </td>
                        <td className="px-4 py-3 font-semibold text-slate-900">
                          {formatINR(m.monthly_salary)}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <button
                            type="button"
                            onClick={() => handleDeleteMember(m)}
                            className="rounded p-1.5 text-red-500 hover:bg-red-50"
                            title="Delete Staff Member"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Monthly Payroll */}
          <div className="rounded-xl border border-slate-200 bg-white shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-4">
              <div>
                <h2 className="text-sm font-bold text-slate-900">
                  Monthly Payroll — {month}
                </h2>
                <p className="text-xs text-slate-500">
                  Track salary payouts; marking Paid automatically logs to Monthly Expenditure
                </p>
              </div>
              <button
                type="button"
                onClick={handleGeneratePayroll}
                disabled={submitting || members.length === 0}
                className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
              >
                <Wallet className="h-3.5 w-3.5" />
                Generate {month} Payroll
              </button>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="px-4 py-3">Staff</th>
                    <th className="px-4 py-3">Base Salary</th>
                    <th className="px-4 py-3">Net Payable</th>
                    <th className="px-4 py-3">Paid Amount</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {payroll.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="px-4 py-6 text-center text-xs text-slate-500">
                        No payroll generated for {month} yet. Click &quot;Generate {month} Payroll&quot;.
                      </td>
                    </tr>
                  ) : (
                    payroll.map((row) => (
                      <tr key={row.id}>
                        <td className="px-4 py-3">
                          <p className="font-semibold text-slate-900">{row.staff_name}</p>
                          <p className="text-xs text-slate-500">{row.designation}</p>
                        </td>
                        <td className="px-4 py-3 text-slate-700">{formatINR(row.base_salary)}</td>
                        <td className="px-4 py-3 font-semibold text-slate-900">
                          {formatINR(row.net_payable)}
                        </td>
                        <td className="px-4 py-3 font-semibold text-emerald-700">
                          {formatINR(row.paid_amount)}
                        </td>
                        <td className="px-4 py-3">
                          <span
                            className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                              row.payment_status === "Paid"
                                ? "bg-emerald-50 text-emerald-800"
                                : row.payment_status === "Partial"
                                ? "bg-blue-50 text-blue-800"
                                : "bg-amber-50 text-amber-800"
                            }`}
                          >
                            {row.payment_status}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-right">
                          {row.payment_status !== "Paid" ? (
                            <button
                              type="button"
                              onClick={() => handleMarkPayrollPaid(row)}
                              className="rounded-lg bg-emerald-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-800"
                            >
                              Mark Paid
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => handleMarkPayrollUnpaid(row)}
                              className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50"
                            >
                              Reset Unpaid
                            </button>
                          )}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      ) : tab === "expenditure" ? (
        <div className="space-y-6">
          {/* Monthly Finance Summary */}
          {finance && (
            <div className="grid gap-4 sm:grid-cols-4">
              <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Fees Collected ({month})
                </p>
                <p className="mt-1 text-2xl font-bold text-emerald-700">
                  {formatINR(finance.total_fees_collected)}
                </p>
              </div>
              <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Staff Salaries Paid
                </p>
                <p className="mt-1 text-2xl font-bold text-slate-900">
                  {formatINR(finance.total_salary_paid)}
                </p>
              </div>
              <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Other Expenses
                </p>
                <p className="mt-1 text-2xl font-bold text-slate-900">
                  {formatINR(finance.total_other_expenses)}
                </p>
              </div>
              <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Net Monthly Balance
                </p>
                <p
                  className={`mt-1 text-2xl font-bold ${
                    finance.net_balance >= 0 ? "text-emerald-700" : "text-red-600"
                  }`}
                >
                  {formatINR(finance.net_balance)}
                </p>
              </div>
            </div>
          )}

          {/* Expenditure Ledger */}
          <div className="rounded-xl border border-slate-200 bg-white shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-4">
              <div className="flex items-center gap-2">
                <Building2 className="h-4 w-4 text-emerald-700" />
                <h2 className="text-sm font-bold text-slate-900">
                  Monthly Expenditure Ledger — {month}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setShowAddExpense(!showAddExpense)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-3 py-2 text-xs font-semibold text-white hover:bg-emerald-800"
              >
                <Plus className="h-3.5 w-3.5" />
                Add Expense
              </button>
            </div>

            {showAddExpense && (
              <form
                onSubmit={handleAddExpense}
                className="grid gap-3 border-b border-slate-200 bg-slate-50 p-5 sm:grid-cols-3"
              >
                <select
                  value={expCategory}
                  onChange={(e) => setExpCategory(e.target.value as ExpenditureCategory)}
                  className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                >
                  {EXPENSE_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
                <input
                  required
                  placeholder="Title (e.g. Institute Rent) *"
                  value={expTitle}
                  onChange={(e) => setExpTitle(e.target.value)}
                  className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                />
                <input
                  type="number"
                  min={1}
                  required
                  placeholder="Amount (₹) *"
                  value={expAmount}
                  onChange={(e) => setExpAmount(e.target.value)}
                  className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                />
                <input
                  type="date"
                  value={expDate}
                  onChange={(e) => setExpDate(e.target.value)}
                  className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                />
                <select
                  value={expMode}
                  onChange={(e) => setExpMode(e.target.value)}
                  className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                >
                  <option value="Bank Transfer">Bank Transfer</option>
                  <option value="UPI">UPI</option>
                  <option value="Cash">Cash</option>
                </select>
                <input
                  placeholder="Remarks (optional)"
                  value={expRemarks}
                  onChange={(e) => setExpRemarks(e.target.value)}
                  className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                />
                <div className="sm:col-span-3 flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setShowAddExpense(false)}
                    className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="rounded-lg bg-emerald-700 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-800 disabled:opacity-60"
                  >
                    {submitting ? "Saving..." : "Record Expense"}
                  </button>
                </div>
              </form>
            )}

            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="px-4 py-3">Date</th>
                    <th className="px-4 py-3">Category</th>
                    <th className="px-4 py-3">Title</th>
                    <th className="px-4 py-3">Mode</th>
                    <th className="px-4 py-3">Amount</th>
                    <th className="px-4 py-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {!finance || finance.expenditures.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="px-4 py-6 text-center text-xs text-slate-500">
                        No expenditures recorded for {month}.
                      </td>
                    </tr>
                  ) : (
                    finance.expenditures.map((exp) => (
                      <tr key={exp.id}>
                        <td className="px-4 py-3 text-xs text-slate-600">{exp.expense_date}</td>
                        <td className="px-4 py-3">
                          <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-700">
                            {exp.category}
                          </span>
                        </td>
                        <td className="px-4 py-3">
                          <p className="font-semibold text-slate-900">{exp.title}</p>
                          {exp.remarks && (
                            <p className="text-xs text-slate-500">{exp.remarks}</p>
                          )}
                        </td>
                        <td className="px-4 py-3 text-xs text-slate-600">{exp.payment_mode}</td>
                        <td className="px-4 py-3 font-bold text-slate-900">
                          {formatINR(exp.amount)}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <button
                            type="button"
                            onClick={() => handleDeleteExpense(exp.id)}
                            className="rounded p-1.5 text-red-500 hover:bg-red-50"
                            title="Delete Expenditure"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      ) : (
        /* Portal Access (RBAC) Tab */
        <div className="rounded-xl border border-slate-200 bg-white shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-4">
            <div>
              <h2 className="text-sm font-bold text-slate-900">
                Portal Login Accounts ({staffUsers.length})
              </h2>
              <p className="text-xs text-slate-500">
                <strong>Admin</strong>: full access (fees, verification, staff payroll, expenses, delete).{" "}
                <strong>Editor</strong>: add/edit students, set fee structures, record &amp; check payments.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowCreateUser(!showCreateUser)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-3 py-2 text-xs font-semibold text-white hover:bg-emerald-800"
            >
              <Plus className="h-3.5 w-3.5" />
              Create Login Account
            </button>
          </div>

          {showCreateUser && (
            <form
              onSubmit={handleCreateUser}
              className="grid gap-3 border-b border-slate-200 bg-slate-50 p-5 sm:grid-cols-4"
            >
              <input
                required
                placeholder="Full Name *"
                value={userFullName}
                onChange={(e) => setUserFullName(e.target.value)}
                className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
              />
              <input
                type="email"
                required
                placeholder="Email *"
                value={userEmail}
                onChange={(e) => setUserEmail(e.target.value)}
                className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
              />
              <input
                type="password"
                minLength={6}
                required
                placeholder="Password (min 6) *"
                value={userPassword}
                onChange={(e) => setUserPassword(e.target.value)}
                className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
              />
              <select
                value={userRole}
                onChange={(e) => setUserRole(e.target.value as StaffRole)}
                className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                <option value="editor">Editor</option>
                <option value="admin">Admin</option>
              </select>
              <div className="sm:col-span-4 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowCreateUser(false)}
                  className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-800 disabled:opacity-60"
                >
                  {submitting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  Create Account
                </button>
              </div>
            </form>
          )}

          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-4 py-3">Name &amp; Email</th>
                  <th className="px-4 py-3">Role</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {staffUsers.map((u) => {
                  const isSelf = currentUser?.id === u.id;
                  return (
                    <tr key={u.id}>
                      <td className="px-4 py-3">
                        <p className="font-semibold text-slate-900">
                          {u.full_name}{" "}
                          {isSelf && (
                            <span className="ml-1 rounded bg-slate-100 px-1.5 py-0.5 text-[10px] text-slate-600">
                              You
                            </span>
                          )}
                        </p>
                        <p className="text-xs text-slate-500">{u.email}</p>
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                            u.role === "admin"
                              ? "bg-emerald-50 text-emerald-800"
                              : "bg-blue-50 text-blue-800"
                          }`}
                        >
                          {u.role === "admin" ? (
                            <ShieldCheck className="h-3 w-3" />
                          ) : (
                            <Shield className="h-3 w-3" />
                          )}
                          {u.role}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                            u.is_active
                              ? "bg-emerald-50 text-emerald-700"
                              : "bg-slate-100 text-slate-500"
                          }`}
                        >
                          {u.is_active ? (
                            <UserCheck className="h-3 w-3" />
                          ) : (
                            <UserX className="h-3 w-3" />
                          )}
                          {u.is_active ? "Active" : "Disabled"}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            disabled={isSelf}
                            onClick={() => handleToggleRole(u)}
                            className="rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40"
                          >
                            Switch to {u.role === "admin" ? "Editor" : "Admin"}
                          </button>
                          <button
                            type="button"
                            disabled={isSelf}
                            onClick={() => handleToggleActive(u)}
                            className="rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40"
                          >
                            {u.is_active ? "Disable" : "Enable"}
                          </button>
                          <button
                            type="button"
                            disabled={isSelf}
                            onClick={() => handleDeleteUser(u)}
                            className="rounded p-1.5 text-red-500 hover:bg-red-50 disabled:opacity-40"
                            title="Delete Account"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </AdminShell>
  );
}
