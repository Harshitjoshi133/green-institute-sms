"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import {
  CheckCircle2,
  FileWarning,
  Plus,
  Search,
  Shirt,
  Trash2,
} from "lucide-react";
import { AdminShell } from "@/components/AdminShell";
import { apiFetch, formatINR, getStoredUser } from "@/lib/api";
import type { Course, PlacementStatus, StaffUser, Student } from "@/lib/types";

const PLACEMENT_STATUSES: PlacementStatus[] = [
  "Not Started",
  "In Process",
  "Interview Scheduled",
  "Selected",
  "Rejected",
];

const PLACEMENT_BADGE: Record<PlacementStatus, string> = {
  "Not Started": "bg-slate-100 text-slate-600 border-slate-200",
  "In Process": "bg-blue-50 text-blue-700 border-blue-200",
  "Interview Scheduled": "bg-amber-50 text-amber-800 border-amber-200",
  Selected: "bg-emerald-50 text-emerald-800 border-emerald-200",
  Rejected: "bg-red-50 text-red-700 border-red-200",
};

export default function StudentsPage() {
  const isAdmin = getStoredUser<StaffUser>()?.role === "admin";
  const [students, setStudents] = useState<Student[]>([]);
  const [courses, setCourses] = useState<Course[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [q, setQ] = useState("");
  const [courseFilter, setCourseFilter] = useState("All");
  const [placementFilter, setPlacementFilter] = useState("All");

  const fetchStudents = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      if (q.trim()) params.set("q", q.trim());
      if (courseFilter !== "All") params.set("course", courseFilter);
      if (placementFilter !== "All") params.set("placement_status", placementFilter);
      const query = params.toString() ? `?${params.toString()}` : "";
      const data = await apiFetch<Student[]>(`/api/students${query}`);
      setStudents(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load students");
    } finally {
      setLoading(false);
    }
  }, [q, courseFilter, placementFilter]);

  useEffect(() => {
    fetchStudents();
  }, [fetchStudents]);

  useEffect(() => {
    apiFetch<Course[]>("/api/public/courses", { auth: false })
      .then((c) => {
        setCourses(c);
      })
      .catch(() => {});
  }, []);

  async function handleDelete(student: Student) {
    if (!confirm(`Delete student ${student.full_name} (${student.student_code})?`)) return;
    try {
      await apiFetch(`/api/students/${student.id}`, { method: "DELETE" });
      await fetchStudents();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not delete student");
    }
  }

  return (
    <AdminShell
      title="Student Database (Master)"
      subtitle="Admission profiles, uniform logistics, document checklists, and placement tracking"
      actions={
        <Link
          href="/admin/students/new"
          className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-800 transition sm:text-sm"
        >
          <Plus className="h-4 w-4" />
          Add Student
        </Link>
      }
    >
      {error && (
        <div className="mb-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {/* Filters */}
      <div className="mb-5 grid gap-3 rounded-xl border border-slate-200 bg-white p-4 sm:grid-cols-4">
        <div className="relative sm:col-span-2">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search by student ID, name, or phone..."
            className="w-full rounded-lg border border-slate-300 py-2 pl-9 pr-3 text-sm focus:border-emerald-600 focus:outline-none"
          />
        </div>
        <select
          value={courseFilter}
          onChange={(e) => setCourseFilter(e.target.value)}
          className="rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-emerald-600 focus:outline-none"
        >
          <option value="All">All Courses</option>
          {courses.map((c) => (
            <option key={c.id} value={c.name}>
              {c.name}
            </option>
          ))}
        </select>
        <select
          value={placementFilter}
          onChange={(e) => setPlacementFilter(e.target.value)}
          className="rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-emerald-600 focus:outline-none"
        >
          <option value="All">All Placement Stages</option>
          {PLACEMENT_STATUSES.map((p) => (
            <option key={p} value={p}>
              {p}
            </option>
          ))}
        </select>
      </div>

      {/* Table */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
            <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-4 py-3">Student</th>
                <th className="px-4 py-3">Course</th>
                <th className="px-4 py-3">Logistics</th>
                <th className="px-4 py-3">Documents</th>
                <th className="px-4 py-3">Placement</th>
                <th className="px-4 py-3">Fee Balance</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={7} className="px-4 py-10 text-center text-slate-500">
                    Loading students...
                  </td>
                </tr>
              ) : students.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-10 text-center text-slate-500">
                    No students found.
                  </td>
                </tr>
              ) : (
                students.map((s) => (
                  <tr key={s.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3.5">
                      <Link
                        href={`/admin/students/${s.id}`}
                        className="font-semibold text-slate-900 hover:text-emerald-700"
                      >
                        {s.full_name}
                      </Link>
                      <p className="text-xs text-slate-500">
                        <span className="font-mono font-medium text-emerald-700">
                          {s.student_code}
                        </span>{" "}
                        • {s.phone}
                      </p>
                    </td>
                    <td className="px-4 py-3.5">
                      <p className="font-medium text-slate-800">{s.course_name}</p>
                      <p className="text-xs text-slate-500">{s.course_progress}</p>
                    </td>
                    <td className="px-4 py-3.5 text-xs">
                      <div className="flex items-center gap-1.5 text-slate-700">
                        <Shirt className="h-3.5 w-3.5 text-slate-400" />
                        {s.uniform_issued ? `Issued (${s.uniform_size || "Std"})` : "Pending"}
                      </div>
                      <p className="text-slate-500">
                        ID Card: {s.id_card_issued ? "Issued" : "Pending"}
                      </p>
                    </td>
                    <td className="px-4 py-3.5">
                      {s.all_documents_submitted ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-800">
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          All Submitted
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-800">
                          <FileWarning className="h-3.5 w-3.5" />
                          Incomplete
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3.5">
                      <span
                        className={`inline-flex rounded-full border px-2.5 py-0.5 text-xs font-semibold ${PLACEMENT_BADGE[s.placement_status]}`}
                      >
                        {s.placement_status}
                      </span>
                      {s.company_name && (
                        <p className="mt-0.5 text-xs text-slate-500">{s.company_name}</p>
                      )}
                    </td>
                    <td className="px-4 py-3.5 text-xs">
                      {s.fee_structure ? (
                        <div>
                          <span
                            className={`font-bold ${
                              s.fee_structure.status === "Completed"
                                ? "text-emerald-700"
                                : "text-amber-700"
                            }`}
                          >
                            {s.fee_structure.status === "Completed"
                              ? "Paid in Full"
                              : `${formatINR(s.fee_structure.balance)} due`}
                          </span>
                          <p className="text-slate-500">{s.fee_structure.payment_plan}</p>
                        </div>
                      ) : (
                        <span className="text-slate-400">Not set</span>
                      )}
                    </td>
                    <td className="px-4 py-3.5 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <Link
                          href={`/admin/students/${s.id}`}
                          className="rounded-md bg-slate-900 px-2.5 py-1 text-xs font-semibold text-white hover:bg-slate-800"
                        >
                          Manage
                        </Link>
                        {isAdmin && (
                          <button
                            type="button"
                            onClick={() => handleDelete(s)}
                            className="rounded-md border border-slate-200 p-1.5 text-red-600 hover:bg-red-50"
                            title="Delete Student"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </AdminShell>
  );
}
