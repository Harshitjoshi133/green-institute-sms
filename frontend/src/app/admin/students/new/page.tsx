"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import {
  ArrowLeft,
  Briefcase,
  FileCheck2,
  IndianRupee,
  Save,
  Shirt,
  User,
} from "lucide-react";
import { AdminShell } from "@/components/AdminShell";
import { apiFetch, formatINR } from "@/lib/api";
import type {
  Course,
  CourseProgress,
  PaymentMode,
  PaymentPlan,
  PlacementStatus,
  Student,
  UniformSize,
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

export default function NewStudentPage() {
  const router = useRouter();
  const today = new Date().toISOString().slice(0, 10);

  const [courses, setCourses] = useState<Course[]>([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Basic & Admission Info
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [admissionDate, setAdmissionDate] = useState(today);
  const [parentName, setParentName] = useState("");
  const [parentPhone, setParentPhone] = useState("");
  const [courseName, setCourseName] = useState("Hospitality & Hotel Management");
  const [address, setAddress] = useState("");

  // Uniform & Logistics
  const [uniformIssued, setUniformIssued] = useState(false);
  const [uniformSize, setUniformSize] = useState<UniformSize | "">("");
  const [idCardIssued, setIdCardIssued] = useState(false);

  // Document Checklist
  const [docCv, setDocCv] = useState(false);
  const [docPassport, setDocPassport] = useState(false);
  const [docIdProof, setDocIdProof] = useState(false);
  const [docPhoto, setDocPhoto] = useState(false);

  // Training & Placements
  const [courseProgress, setCourseProgress] = useState<CourseProgress>("Ongoing");
  const [placementStatus, setPlacementStatus] = useState<PlacementStatus>("Not Started");
  const [companyName, setCompanyName] = useState("");
  const [jobLocation, setJobLocation] = useState("");
  const [salaryOffer, setSalaryOffer] = useState("");
  const [postPlacementWorking, setPostPlacementWorking] = useState(false);

  // Fee Structure
  const [tuitionFee, setTuitionFee] = useState("0");
  const [uniformFee, setUniformFee] = useState("0");
  const [paymentPlan, setPaymentPlan] = useState<PaymentPlan>("Full Payment");
  const [feesEdited, setFeesEdited] = useState(false);

  // Optional Initial Payment
  const [initialAmount, setInitialAmount] = useState("");
  const [initialDate, setInitialDate] = useState(today);
  const [initialMode, setInitialMode] = useState<PaymentMode>("Online");
  const [initialRemarks, setInitialRemarks] = useState("");

  useEffect(() => {
    apiFetch<Course[]>("/api/public/courses", { auth: false })
      .then((list) => {
        setCourses(list);
        if (list.length > 0) {
          setCourseName(list[0].name);
          setTuitionFee(String(list[0].tuition_fee));
          setUniformFee(String(list[0].uniform_fee));
        }
      })
      .catch(() => {});
  }, []);

  function handleCourseChange(nextCourseName: string) {
    setCourseName(nextCourseName);
    if (!feesEdited) {
      const matched = courses.find((c) => c.name === nextCourseName);
      if (matched) {
        setTuitionFee(String(matched.tuition_fee));
        setUniformFee(String(matched.uniform_fee));
      }
    }
  }

  const parsedTuition = Math.max(0, Number(tuitionFee) || 0);
  const parsedUniform = Math.max(0, Number(uniformFee) || 0);
  const totalFees = parsedTuition + parsedUniform;
  const parsedInitial = Math.max(0, Number(initialAmount) || 0);
  const projectedBalance = Math.max(0, totalFees - parsedInitial);
  const allDocsChecked = docCv && docPassport && docIdProof && docPhoto;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const created = await apiFetch<Student>("/api/students", {
        method: "POST",
        body: JSON.stringify({
          full_name: fullName.trim(),
          phone: phone.trim(),
          email: email.trim() || null,
          parent_name: parentName.trim() || null,
          parent_phone: parentPhone.trim() || null,
          address: address.trim() || null,
          course_name: courseName,
          admission_date: admissionDate || null,
          uniform_issued: uniformIssued,
          uniform_size: uniformSize || null,
          id_card_issued: idCardIssued,
          doc_cv: docCv,
          doc_passport: docPassport,
          doc_id_proof: docIdProof,
          doc_photo: docPhoto,
          course_progress: courseProgress,
          placement_status: placementStatus,
          company_name: companyName.trim() || null,
          job_location: jobLocation.trim() || null,
          salary_offer: salaryOffer.trim() || null,
          post_placement_working: postPlacementWorking,
        }),
      });

      await apiFetch(`/api/students/${created.id}/fees`, {
        method: "PUT",
        body: JSON.stringify({
          tuition_fee: parsedTuition,
          uniform_fee: parsedUniform,
          payment_plan: paymentPlan,
        }),
      });

      if (parsedInitial > 0) {
        await apiFetch(`/api/students/${created.id}/fees/transactions`, {
          method: "POST",
          body: JSON.stringify({
            payment_date: initialDate || null,
            amount_paid: parsedInitial,
            payment_mode: initialMode,
            remarks: initialRemarks.trim() || null,
          }),
        });
      }

      router.push(`/admin/students/${created.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create student");
      setSaving(false);
    }
  }

  return (
    <AdminShell
      title="Enroll New Student"
      subtitle="Add complete admission profile, logistics, document checklist, placement, and fee setup"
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
      {error && (
        <div className="mb-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="grid gap-6 lg:grid-cols-12">
        {/* Left 7 columns: Student Master Profile */}
        <div className="space-y-6 lg:col-span-7">
          {/* Basic & Admission */}
          <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
              <User className="h-4 w-4 text-emerald-700" />
              <h2 className="text-sm font-bold text-slate-900">Basic &amp; Admission Info</h2>
            </div>

            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-semibold text-slate-700">Full Name *</label>
                <input
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="e.g. Aarav Sharma"
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-emerald-600 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700">Phone *</label>
                <input
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="e.g. +91 98765 43210"
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-emerald-600 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700">Email</label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="student@example.com"
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-emerald-600 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Admission Date
                </label>
                <input
                  type="date"
                  value={admissionDate}
                  onChange={(e) => setAdmissionDate(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-emerald-600 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700">Parent Name</label>
                <input
                  value={parentName}
                  onChange={(e) => setParentName(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-emerald-600 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700">Parent Phone</label>
                <input
                  value={parentPhone}
                  onChange={(e) => setParentPhone(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-emerald-600 focus:outline-none"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-700">Course *</label>
                <select
                  required
                  value={courseName}
                  onChange={(e) => handleCourseChange(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-emerald-600 focus:outline-none"
                >
                  {courses.length > 0 ? (
                    courses.map((c) => (
                      <option key={c.id} value={c.name}>
                        {c.name}
                      </option>
                    ))
                  ) : (
                    <option value={courseName}>{courseName}</option>
                  )}
                </select>
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-700">Address</label>
                <input
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="Residential address"
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-emerald-600 focus:outline-none"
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
                    checked={uniformIssued}
                    onChange={(e) => setUniformIssued(e.target.checked)}
                    className="h-4 w-4 rounded border-slate-300 text-emerald-700"
                  />
                  <span>Uniform Issued</span>
                </label>

                <div>
                  <label className="block text-xs font-semibold text-slate-700">Uniform Size</label>
                  <select
                    value={uniformSize}
                    onChange={(e) => setUniformSize(e.target.value as UniformSize | "")}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-emerald-600 focus:outline-none"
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
                    checked={idCardIssued}
                    onChange={(e) => setIdCardIssued(e.target.checked)}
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
                    allDocsChecked
                      ? "bg-emerald-50 text-emerald-800"
                      : "bg-amber-50 text-amber-800"
                  }`}
                >
                  {allDocsChecked ? "All Submitted" : "Pending"}
                </span>
              </div>
              <div className="mt-4 space-y-2.5 text-sm">
                <label className="flex items-center gap-2.5">
                  <input
                    type="checkbox"
                    checked={docCv}
                    onChange={(e) => setDocCv(e.target.checked)}
                    className="h-4 w-4 rounded border-slate-300 text-emerald-700"
                  />
                  <span>CV / Resume</span>
                </label>
                <label className="flex items-center gap-2.5">
                  <input
                    type="checkbox"
                    checked={docPassport}
                    onChange={(e) => setDocPassport(e.target.checked)}
                    className="h-4 w-4 rounded border-slate-300 text-emerald-700"
                  />
                  <span>Passport</span>
                </label>
                <label className="flex items-center gap-2.5">
                  <input
                    type="checkbox"
                    checked={docIdProof}
                    onChange={(e) => setDocIdProof(e.target.checked)}
                    className="h-4 w-4 rounded border-slate-300 text-emerald-700"
                  />
                  <span>ID Proof (Aadhaar/PAN)</span>
                </label>
                <label className="flex items-center gap-2.5">
                  <input
                    type="checkbox"
                    checked={docPhoto}
                    onChange={(e) => setDocPhoto(e.target.checked)}
                    className="h-4 w-4 rounded border-slate-300 text-emerald-700"
                  />
                  <span>Passport Photographs</span>
                </label>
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
                  value={courseProgress}
                  onChange={(e) => setCourseProgress(e.target.value as CourseProgress)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-emerald-600 focus:outline-none"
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
                  value={placementStatus}
                  onChange={(e) => setPlacementStatus(e.target.value as PlacementStatus)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-emerald-600 focus:outline-none"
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
                  value={companyName}
                  onChange={(e) => setCompanyName(e.target.value)}
                  placeholder="e.g. Taj Hotels / IndiGo"
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-emerald-600 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700">Job Location</label>
                <input
                  value={jobLocation}
                  onChange={(e) => setJobLocation(e.target.value)}
                  placeholder="e.g. New Delhi"
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-emerald-600 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700">Salary Offer</label>
                <input
                  value={salaryOffer}
                  onChange={(e) => setSalaryOffer(e.target.value)}
                  placeholder="e.g. ₹3.6 LPA"
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-emerald-600 focus:outline-none"
                />
              </div>
              <div className="flex items-end pb-2">
                <label className="flex items-center gap-2.5 text-sm">
                  <input
                    type="checkbox"
                    checked={postPlacementWorking}
                    onChange={(e) => setPostPlacementWorking(e.target.checked)}
                    className="h-4 w-4 rounded border-slate-300 text-emerald-700"
                  />
                  <span>Post-Placement Currently Working</span>
                </label>
              </div>
            </div>
          </section>
        </div>

        {/* Right 5 columns: Fee Structure & Initial Payment */}
        <div className="space-y-6 lg:col-span-5">
          <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <IndianRupee className="h-4 w-4 text-emerald-700" />
                <h2 className="text-sm font-bold text-slate-900">Fee Structure &amp; Balance</h2>
              </div>
              <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-700">
                Auto-filled from Course
              </span>
            </div>

            <div className="mt-4 grid grid-cols-3 gap-2 rounded-lg bg-slate-50 p-3 text-center">
              <div>
                <p className="text-[11px] font-medium text-slate-500">Total Fees</p>
                <p className="text-sm font-bold text-slate-900">{formatINR(totalFees)}</p>
              </div>
              <div>
                <p className="text-[11px] font-medium text-slate-500">Initial Paid</p>
                <p className="text-sm font-bold text-emerald-700">{formatINR(parsedInitial)}</p>
              </div>
              <div>
                <p className="text-[11px] font-medium text-slate-500">Balance</p>
                <p
                  className={`text-sm font-bold ${
                    projectedBalance > 0 ? "text-amber-700" : "text-emerald-700"
                  }`}
                >
                  {formatINR(projectedBalance)}
                </p>
              </div>
            </div>

            <div className="mt-4 space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Tuition Fee (₹)
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={tuitionFee}
                    onChange={(e) => {
                      setFeesEdited(true);
                      setTuitionFee(e.target.value);
                    }}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-emerald-600 focus:outline-none"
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
                    onChange={(e) => {
                      setFeesEdited(true);
                      setUniformFee(e.target.value);
                    }}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-emerald-600 focus:outline-none"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700">Payment Plan</label>
                <select
                  value={paymentPlan}
                  onChange={(e) => setPaymentPlan(e.target.value as PaymentPlan)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-emerald-600 focus:outline-none"
                >
                  <option value="Full Payment">Full Payment</option>
                  <option value="EMI">EMI</option>
                </select>
              </div>
            </div>
          </section>

          <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="border-b border-slate-100 pb-3">
              <h2 className="text-sm font-bold text-slate-900">Initial Payment (Optional)</h2>
              <p className="mt-0.5 text-xs text-slate-500">
                Leave amount blank if no payment is collected at admission.
              </p>
            </div>

            <div className="mt-4 space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Amount Paid (₹)
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={initialAmount}
                    onChange={(e) => setInitialAmount(e.target.value)}
                    placeholder="0"
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-emerald-600 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Payment Date
                  </label>
                  <input
                    type="date"
                    value={initialDate}
                    onChange={(e) => setInitialDate(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-emerald-600 focus:outline-none"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Payment Mode
                  </label>
                  <select
                    value={initialMode}
                    onChange={(e) => setInitialMode(e.target.value as PaymentMode)}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-emerald-600 focus:outline-none"
                  >
                    <option value="Online">Online</option>
                    <option value="Cash">Cash</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700">Remarks</label>
                  <input
                    value={initialRemarks}
                    onChange={(e) => setInitialRemarks(e.target.value)}
                    placeholder="e.g. Admission fee"
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-emerald-600 focus:outline-none"
                  />
                </div>
              </div>
            </div>
          </section>

          <div className="flex items-center justify-end gap-3">
            <Link
              href="/admin/students"
              className="rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </Link>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 rounded-lg bg-emerald-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-emerald-800 disabled:opacity-60 transition"
            >
              <Save className="h-4 w-4" />
              {saving ? "Enrolling Student..." : "Create Student"}
            </button>
          </div>
        </div>
      </form>
    </AdminShell>
  );
}
