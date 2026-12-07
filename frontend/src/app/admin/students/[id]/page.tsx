"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import {
  ArrowLeft,
  Briefcase,
  CheckCircle2,
  FileCheck2,
  IndianRupee,
  Plus,
  Save,
  Shirt,
  Trash2,
  User,
} from "lucide-react";
import { AdminShell } from "@/components/AdminShell";
import { apiFetch, formatINR, getStoredUser } from "@/lib/api";
import type {
  Course,
  CourseProgress,
  FeeStructure,
  PaymentMode,
  PaymentPlan,
  PlacementStatus,
  StaffUser,
  Student,
  UniformSize,
  VerificationAction,
} from "@/lib/types";

const UNIFORM_SIZES: UniformSize[] = ["S", "M", "L", "XL"];
const COURSE_PROGRESS_OPTIONS: CourseProgress[] = ["Ongoing", "Completed"];
const PLACEMENT_OPTIONS: PlacementStatus[] = [
  "Not Started",
  "In Process",
  "Interview Scheduled",
  "Selected",
  "Rejected",
];

export default function StudentDetailPage() {
  const params = useParams<{ id: string }>();
  const studentId = params?.id;

  const [student, setStudent] = useState<Student | null>(null);
  const [courses, setCourses] = useState<Course[]>([]);
  const [fee, setFee] = useState<FeeStructure | null>(null);
  const [loading, setLoading] = useState(true);
  const [savingProfile, setSavingProfile] = useState(false);
  const [savingFee, setSavingFee] = useState(false);
  const [addingTxn, setAddingTxn] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Fee structure form
  const [tuitionFee, setTuitionFee] = useState("0");
  const [uniformFee, setUniformFee] = useState("0");
  const [paymentPlan, setPaymentPlan] = useState<PaymentPlan>("Full Payment");

  // New transaction form
  const [txnDate, setTxnDate] = useState(new Date().toISOString().slice(0, 10));
  const [txnAmount, setTxnAmount] = useState("");
  const [txnMode, setTxnMode] = useState<PaymentMode>("Online");
  const [txnRemarks, setTxnRemarks] = useState("");

  const loadData = useCallback(async () => {
    if (!studentId) return;
    setLoading(true);
    setError(null);
    try {
      const s = await apiFetch<Student>(`/api/students/${studentId}`);
      setStudent(s);
      const f = await apiFetch<FeeStructure>(`/api/students/${studentId}/fees`);
      setFee(f);
      setTuitionFee(String(f.tuition_fee));
      setUniformFee(String(f.uniform_fee));
      setPaymentPlan(f.payment_plan);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load student profile");
    } finally {
      setLoading(false);
    }
  }, [studentId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  useEffect(() => {
    apiFetch<Course[]>("/api/public/courses", { auth: false })
      .then((list) => setCourses(list))
      .catch(() => {});
  }, []);

  async function handleSaveStudent(e: React.FormEvent) {
    e.preventDefault();
    if (!student) return;
    setSavingProfile(true);
    setError(null);
    setNotice(null);
    try {
      const updated = await apiFetch<Student>(`/api/students/${student.id}`, {
        method: "PATCH",
        body: JSON.stringify({
          full_name: student.full_name,
          phone: student.phone,
          email: student.email || null,
          parent_name: student.parent_name || null,
          parent_phone: student.parent_phone || null,
          address: student.address || null,
          course_name: student.course_name,
          admission_date: student.admission_date,
          uniform_issued: student.uniform_issued,
          uniform_size: student.uniform_size || null,
          id_card_issued: student.id_card_issued,
          doc_cv: student.doc_cv,
          doc_passport: student.doc_passport,
          doc_id_proof: student.doc_id_proof,
          doc_photo: student.doc_photo,
          course_progress: student.course_progress,
          placement_status: student.placement_status,
          company_name: student.company_name || null,
          job_location: student.job_location || null,
          salary_offer: student.salary_offer || null,
          post_placement_working: student.post_placement_working,
        }),
      });
      setStudent(updated);
      setNotice("Student profile saved successfully.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save student profile");
    } finally {
      setSavingProfile(false);
    }
  }

  async function handleSaveFeeStructure(e: React.FormEvent) {
    e.preventDefault();
    if (!student) return;
    setSavingFee(true);
    setError(null);
    setNotice(null);
    try {
      const updatedFee = await apiFetch<FeeStructure>(`/api/students/${student.id}/fees`, {
        method: "PUT",
        body: JSON.stringify({
          tuition_fee: Number(tuitionFee) || 0,
          uniform_fee: Number(uniformFee) || 0,
          payment_plan: paymentPlan,
        }),
      });
      setFee(updatedFee);
      setNotice("Fee structure updated.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update fee structure");
    } finally {
      setSavingFee(false);
    }
  }

  async function handleAddTransaction(e: React.FormEvent) {
    e.preventDefault();
    if (!student) return;
    const amount = Number(txnAmount);
    if (!amount || amount <= 0) {
      setError("Enter a valid payment amount greater than 0.");
      return;
    }
    setAddingTxn(true);
    setError(null);
    setNotice(null);
    try {
      const updatedFee = await apiFetch<FeeStructure>(
        `/api/students/${student.id}/fees/transactions`,
        {
          method: "POST",
          body: JSON.stringify({
            payment_date: txnDate || null,
            amount_paid: amount,
            payment_mode: txnMode,
            remarks: txnRemarks.trim() || null,
          }),
        }
      );
      setFee(updatedFee);
      setTxnAmount("");
      setTxnRemarks("");
      setNotice("Payment recorded and balance recalculated.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to record payment");
    } finally {
      setAddingTxn(false);
    }
  }

  async function handleDeleteTransaction(txnId: number) {
    if (!student || !confirm("Remove this payment transaction?")) return;
    setError(null);
    try {
      const updatedFee = await apiFetch<FeeStructure>(
        `/api/students/${student.id}/fees/transactions/${txnId}`,
        { method: "DELETE" }
      );
      setFee(updatedFee);
      setNotice("Transaction removed.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to delete transaction");
    }
  }

  async function handleVerifyTransaction(txnId: number, action: VerificationAction) {
    if (!student) return;
    setError(null);
    try {
      const updatedFee = await apiFetch<FeeStructure>(
        `/api/students/${student.id}/fees/transactions/${txnId}/verify`,
        {
          method: "PATCH",
          body: JSON.stringify({ action }),
        }
      );
      setFee(updatedFee);
      setNotice(
        action === "admin_verify"
          ? "Payment marked as Admin Verified."
          : action === "editor_check"
          ? "Payment marked as Editor Checked."
          : "Payment verification reset to Pending."
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update verification");
    }
  }

  return (
    <AdminShell
      title={student ? `${student.full_name} (${student.student_code})` : "Student Profile"}
      subtitle={student ? `${student.course_name} • Admitted ${student.admission_date}` : "Loading..."}
      actions={
        <Link
          href="/admin/students"
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          All Students
        </Link>
      }
    >
      {notice && (
        <div className="mb-5 flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          <CheckCircle2 className="h-4 w-4 text-emerald-600" />
          {notice}
        </div>
      )}

      {error && (
        <div className="mb-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {loading || !student ? (
        <div className="py-12 text-center text-sm text-slate-500">Loading student record...</div>
      ) : (
        <div className="grid gap-6 lg:grid-cols-12">
          {/* Left 7 columns: Student Master Profile */}
          <form onSubmit={handleSaveStudent} className="space-y-6 lg:col-span-7">
            {/* Basic & Admission */}
            <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
                <User className="h-4 w-4 text-emerald-700" />
                <h2 className="text-sm font-bold text-slate-900">Basic &amp; Admission Info</h2>
              </div>

              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-slate-700">Full Name</label>
                  <input
                    required
                    value={student.full_name}
                    onChange={(e) => setStudent({ ...student, full_name: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700">Phone</label>
                  <input
                    required
                    value={student.phone}
                    onChange={(e) => setStudent({ ...student, phone: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700">Email</label>
                  <input
                    type="email"
                    value={student.email || ""}
                    onChange={(e) => setStudent({ ...student, email: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700">Admission Date</label>
                  <input
                    type="date"
                    value={student.admission_date}
                    onChange={(e) => setStudent({ ...student, admission_date: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700">Parent Name</label>
                  <input
                    value={student.parent_name || ""}
                    onChange={(e) => setStudent({ ...student, parent_name: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700">Parent Phone</label>
                  <input
                    value={student.parent_phone || ""}
                    onChange={(e) => setStudent({ ...student, parent_phone: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700">Course</label>
                  <select
                    value={student.course_name}
                    onChange={(e) => setStudent({ ...student, course_name: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  >
                    {courses.length > 0 ? (
                      <>
                        {!courses.some((c) => c.name === student.course_name) && (
                          <option value={student.course_name}>{student.course_name}</option>
                        )}
                        {courses.map((c) => (
                          <option key={c.id} value={c.name}>
                            {c.name}
                          </option>
                        ))}
                      </>
                    ) : (
                      <option value={student.course_name}>{student.course_name}</option>
                    )}
                  </select>
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700">Address</label>
                  <input
                    value={student.address || ""}
                    onChange={(e) => setStudent({ ...student, address: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>
            </section>

            {/* Uniform & Logistics + Document Checklist */}
            <div className="grid gap-6 sm:grid-cols-2">
              <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
                <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
                  <Shirt className="h-4 w-4 text-emerald-700" />
                  <h2 className="text-sm font-bold text-slate-900">Uniform &amp; Logistics</h2>
                </div>
                <div className="mt-4 space-y-3 text-sm">
                  <label className="flex items-center gap-2.5">
                    <input
                      type="checkbox"
                      checked={student.uniform_issued}
                      onChange={(e) =>
                        setStudent({ ...student, uniform_issued: e.target.checked })
                      }
                      className="h-4 w-4 rounded border-slate-300 text-emerald-700"
                    />
                    <span>Uniform Issued</span>
                  </label>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700">
                      Uniform Size
                    </label>
                    <select
                      value={student.uniform_size || ""}
                      onChange={(e) =>
                        setStudent({
                          ...student,
                          uniform_size: (e.target.value || null) as UniformSize | null,
                        })
                      }
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    >
                      <option value="">Not Selected</option>
                      {UNIFORM_SIZES.map((sz) => (
                        <option key={sz} value={sz}>
                          {sz}
                        </option>
                      ))}
                    </select>
                  </div>

                  <label className="flex items-center gap-2.5 pt-1">
                    <input
                      type="checkbox"
                      checked={student.id_card_issued}
                      onChange={(e) =>
                        setStudent({ ...student, id_card_issued: e.target.checked })
                      }
                      className="h-4 w-4 rounded border-slate-300 text-emerald-700"
                    />
                    <span>ID Card Provided</span>
                  </label>
                </div>
              </section>

              <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
                <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                  <div className="flex items-center gap-2">
                    <FileCheck2 className="h-4 w-4 text-emerald-700" />
                    <h2 className="text-sm font-bold text-slate-900">Document Checklist</h2>
                  </div>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                      student.doc_cv &&
                      student.doc_passport &&
                      student.doc_id_proof &&
                      student.doc_photo
                        ? "bg-emerald-50 text-emerald-800"
                        : "bg-amber-50 text-amber-800"
                    }`}
                  >
                    {student.doc_cv &&
                    student.doc_passport &&
                    student.doc_id_proof &&
                    student.doc_photo
                      ? "All Submitted"
                      : "Pending"}
                  </span>
                </div>
                <div className="mt-4 space-y-2.5 text-sm">
                  {(
                    [
                      ["doc_cv", "CV / Resume"],
                      ["doc_passport", "Passport"],
                      ["doc_id_proof", "ID Proof (Aadhaar/PAN)"],
                      ["doc_photo", "Passport Photographs"],
                    ] as const
                  ).map(([key, label]) => (
                    <label key={key} className="flex items-center gap-2.5">
                      <input
                        type="checkbox"
                        checked={student[key]}
                        onChange={(e) => setStudent({ ...student, [key]: e.target.checked })}
                        className="h-4 w-4 rounded border-slate-300 text-emerald-700"
                      />
                      <span>{label}</span>
                    </label>
                  ))}
                </div>
              </section>
            </div>

            {/* Training & Placements */}
            <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
                <Briefcase className="h-4 w-4 text-emerald-700" />
                <h2 className="text-sm font-bold text-slate-900">Training &amp; Placements</h2>
              </div>

              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Course Progress
                  </label>
                  <select
                    value={student.course_progress}
                    onChange={(e) =>
                      setStudent({ ...student, course_progress: e.target.value as CourseProgress })
                    }
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  >
                    {COURSE_PROGRESS_OPTIONS.map((opt) => (
                      <option key={opt} value={opt}>
                        {opt}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Placement Status
                  </label>
                  <select
                    value={student.placement_status}
                    onChange={(e) =>
                      setStudent({
                        ...student,
                        placement_status: e.target.value as PlacementStatus,
                      })
                    }
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  >
                    {PLACEMENT_OPTIONS.map((opt) => (
                      <option key={opt} value={opt}>
                        {opt}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700">Company Name</label>
                  <input
                    value={student.company_name || ""}
                    onChange={(e) => setStudent({ ...student, company_name: e.target.value })}
                    placeholder="e.g. Taj Hotels / IndiGo"
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700">Job Location</label>
                  <input
                    value={student.job_location || ""}
                    onChange={(e) => setStudent({ ...student, job_location: e.target.value })}
                    placeholder="e.g. New Delhi"
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700">Salary Offer</label>
                  <input
                    value={student.salary_offer || ""}
                    onChange={(e) => setStudent({ ...student, salary_offer: e.target.value })}
                    placeholder="e.g. ₹3.6 LPA"
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div className="flex items-end pb-2">
                  <label className="flex items-center gap-2.5 text-sm">
                    <input
                      type="checkbox"
                      checked={student.post_placement_working}
                      onChange={(e) =>
                        setStudent({ ...student, post_placement_working: e.target.checked })
                      }
                      className="h-4 w-4 rounded border-slate-300 text-emerald-700"
                    />
                    <span>Post-Placement Currently Working</span>
                  </label>
                </div>
              </div>
            </section>

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={savingProfile}
                className="inline-flex items-center gap-2 rounded-lg bg-emerald-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-emerald-800 disabled:opacity-60 transition"
              >
                <Save className="h-4 w-4" />
                {savingProfile ? "Saving Profile..." : "Save Student Profile"}
              </button>
            </div>
          </form>

          {/* Right 5 columns: Fee Structure & Transactions */}
          <div className="space-y-6 lg:col-span-5">
            {fee && (
              <>
                <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
                  <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                    <div className="flex items-center gap-2">
                      <IndianRupee className="h-4 w-4 text-emerald-700" />
                      <h2 className="text-sm font-bold text-slate-900">Fee Structure &amp; Balance</h2>
                    </div>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                        fee.status === "Completed"
                          ? "bg-emerald-50 text-emerald-800"
                          : "bg-amber-50 text-amber-800"
                      }`}
                    >
                      {fee.status}
                    </span>
                  </div>

                  {/* Live Summary */}
                  <div className="mt-4 grid grid-cols-3 gap-2 rounded-lg bg-slate-50 p-3 text-center">
                    <div>
                      <p className="text-[11px] font-medium text-slate-500">Total Fees</p>
                      <p className="text-sm font-bold text-slate-900">
                        {formatINR(fee.total_fees)}
                      </p>
                    </div>
                    <div>
                      <p className="text-[11px] font-medium text-slate-500">Total Paid</p>
                      <p className="text-sm font-bold text-emerald-700">
                        {formatINR(fee.total_paid)}
                      </p>
                    </div>
                    <div>
                      <p className="text-[11px] font-medium text-slate-500">Live Balance</p>
                      <p
                        className={`text-sm font-bold ${
                          fee.balance > 0 ? "text-amber-700" : "text-emerald-700"
                        }`}
                      >
                        {formatINR(fee.balance)}
                      </p>
                    </div>
                  </div>

                  <form onSubmit={handleSaveFeeStructure} className="mt-4 space-y-3">
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-semibold text-slate-700">
                          Tuition Fee (₹)
                        </label>
                        <input
                          type="number"
                          min={0}
                          value={tuitionFee}
                          onChange={(e) => setTuitionFee(e.target.value)}
                          className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-slate-700">
                          Uniform Fee (₹)
                        </label>
                        <input
                          type="number"
                          min={0}
                          value={uniformFee}
                          onChange={(e) => setUniformFee(e.target.value)}
                          className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                        />
                      </div>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700">
                        Payment Plan
                      </label>
                      <select
                        value={paymentPlan}
                        onChange={(e) => setPaymentPlan(e.target.value as PaymentPlan)}
                        className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                      >
                        <option value="Full Payment">Full Payment</option>
                        <option value="EMI">EMI</option>
                      </select>
                    </div>
                    <button
                      type="submit"
                      disabled={savingFee}
                      className="w-full rounded-lg border border-slate-300 bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-60"
                    >
                      {savingFee ? "Updating..." : "Update Fee Structure"}
                    </button>
                  </form>
                </section>

                {/* Log Payment */}
                <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
                  <h3 className="text-sm font-bold text-slate-900">Record Payment Transaction</h3>
                  <form onSubmit={handleAddTransaction} className="mt-3 space-y-3">
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-semibold text-slate-700">
                          Amount (₹) *
                        </label>
                        <input
                          type="number"
                          min={1}
                          required
                          value={txnAmount}
                          onChange={(e) => setTxnAmount(e.target.value)}
                          placeholder="e.g. 15000"
                          className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-slate-700">Date</label>
                        <input
                          type="date"
                          value={txnDate}
                          onChange={(e) => setTxnDate(e.target.value)}
                          className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                        />
                      </div>
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-semibold text-slate-700">Mode</label>
                        <select
                          value={txnMode}
                          onChange={(e) => setTxnMode(e.target.value as PaymentMode)}
                          className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                        >
                          <option value="Online">Online</option>
                          <option value="Cash">Cash</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-slate-700">Remarks</label>
                        <input
                          value={txnRemarks}
                          onChange={(e) => setTxnRemarks(e.target.value)}
                          placeholder="UPI / Receipt #"
                          className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                        />
                      </div>
                    </div>
                    <button
                      type="submit"
                      disabled={addingTxn}
                      className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-emerald-700 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-800 disabled:opacity-60"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      {addingTxn ? "Recording..." : "Add Payment"}
                    </button>
                  </form>

                  {/* Transaction History */}
                  <div className="mt-5 border-t border-slate-100 pt-4">
                    <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                      Payment History ({fee.transactions.length})
                    </h4>
                    <div className="mt-2 divide-y divide-slate-100">
                      {fee.transactions.length === 0 ? (
                        <p className="py-4 text-center text-xs text-slate-500">
                          No payments recorded yet.
                        </p>
                      ) : (
                        fee.transactions.map((t) => {
                          const isAdmin = getStoredUser<StaffUser>()?.role === "admin";
                          const vStatus = t.verification_status || "Pending";
                          const badgeClass =
                            vStatus === "Admin Verified"
                              ? "bg-emerald-50 text-emerald-800"
                              : vStatus === "Editor Checked"
                              ? "bg-blue-50 text-blue-800"
                              : "bg-amber-50 text-amber-800";
                          return (
                            <div key={t.id} className="flex items-center justify-between gap-2 py-2.5">
                              <div>
                                <div className="flex items-center gap-2">
                                  <p className="text-sm font-semibold text-slate-900">
                                    {formatINR(t.amount_paid)}
                                  </p>
                                  <span
                                    className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${badgeClass}`}
                                  >
                                    {vStatus}
                                  </span>
                                </div>
                                <p className="text-xs text-slate-500">
                                  {t.payment_date} • {t.payment_mode}
                                  {t.remarks ? ` • ${t.remarks}` : ""}
                                </p>
                              </div>
                              <div className="flex items-center gap-1.5">
                                {vStatus === "Pending" && (
                                  <button
                                    type="button"
                                    onClick={() => handleVerifyTransaction(t.id, "editor_check")}
                                    className="rounded-md border border-blue-200 bg-blue-50 px-2 py-1 text-[11px] font-semibold text-blue-700 hover:bg-blue-100"
                                  >
                                    Mark Checked
                                  </button>
                                )}
                                {isAdmin && vStatus !== "Admin Verified" && (
                                  <button
                                    type="button"
                                    onClick={() => handleVerifyTransaction(t.id, "admin_verify")}
                                    className="rounded-md bg-emerald-700 px-2 py-1 text-[11px] font-semibold text-white hover:bg-emerald-800"
                                  >
                                    Verify
                                  </button>
                                )}
                                {isAdmin && vStatus === "Admin Verified" && (
                                  <button
                                    type="button"
                                    onClick={() => handleVerifyTransaction(t.id, "reset_pending")}
                                    className="rounded-md border border-slate-200 px-2 py-1 text-[11px] font-medium text-slate-600 hover:bg-slate-50"
                                  >
                                    Reset
                                  </button>
                                )}
                                {isAdmin && (
                                  <button
                                    type="button"
                                    onClick={() => handleDeleteTransaction(t.id)}
                                    className="rounded p-1 text-red-500 hover:bg-red-50"
                                    title="Delete Transaction"
                                  >
                                    <Trash2 className="h-3.5 w-3.5" />
                                  </button>
                                )}
                              </div>
                            </div>
                          );
                        })
                      )}
                    </div>
                  </div>
                </section>
              </>
            )}
          </div>
        </div>
      )}
    </AdminShell>
  );
}
