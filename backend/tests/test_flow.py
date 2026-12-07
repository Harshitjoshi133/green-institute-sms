from datetime import datetime, timezone
from typing import Any

from fastapi.testclient import TestClient

from app.main import app
from app.seed import seed_initial_data
from app.supabase_rest import get_sb


class InMemorySupabaseClient:
    """In-memory PostgREST-compatible fake for isolated API & RBAC tests."""

    def __init__(self) -> None:
        self.tables: dict[str, list[dict[str, Any]]] = {
            "staff_users": [],
            "courses": [],
            "students": [],
            "leads": [],
            "fee_structures": [],
            "fee_transactions": [],
            "staff_members": [],
            "staff_payroll": [],
            "monthly_expenditures": [],
        }
        self._seq: dict[str, int] = {k: 0 for k in self.tables}

    def tables_ready(self) -> bool:
        return True

    def _match(self, row: dict[str, Any], params: dict[str, str] | list[tuple[str, str]] | None) -> bool:
        if not params:
            return True
        items = list(params.items()) if isinstance(params, dict) else list(params)
        for key, expr in items:
            if key == "or" and expr.startswith("(") and expr.endswith(")"):
                clauses = expr[1:-1].split(",")
                if not any(self._match(row, [(c.split(".", 1)[0], c.split(".", 1)[1])]) for c in clauses):
                    return False
                continue
            val = row.get(key)
            if expr.startswith("eq."):
                target = expr[3:]
                if isinstance(val, bool):
                    if val is not (target.lower() == "true"):
                        return False
                elif str(val) != target:
                    return False
            elif expr.startswith("ilike."):
                needle = expr[6:].replace("*", "").lower()
                if val is None or needle not in str(val).lower():
                    return False
            elif expr.startswith("not.is.null"):
                if val is None:
                    return False
            elif expr.startswith("in.(") and expr.endswith(")"):
                choices = expr[4:-1].split(",")
                if str(val) not in choices:
                    return False
        return True

    def select(
        self,
        table: str,
        *,
        select: str = "*",
        params: dict[str, str] | list[tuple[str, str]] | None = None,
        order: str | None = None,
        limit: int | None = None,
    ) -> list[dict[str, Any]]:
        rows = [dict(r) for r in self.tables[table] if self._match(r, params)]
        if order:
            for part in reversed(order.split(",")):
                field, _, direction = part.strip().partition(".")
                rows.sort(
                    key=lambda r: (r.get(field) is None, str(r.get(field) or "")),
                    reverse=(direction == "desc"),
                )
        if limit is not None:
            rows = rows[:limit]
        return rows

    def select_one(
        self,
        table: str,
        *,
        select: str = "*",
        params: dict[str, str] | list[tuple[str, str]] | None = None,
        order: str | None = None,
    ) -> dict[str, Any] | None:
        rows = self.select(table, select=select, params=params, order=order, limit=1)
        return rows[0] if rows else None

    def get_by_id(self, table: str, row_id: int, *, select: str = "*") -> dict[str, Any] | None:
        return self.select_one(table, select=select, params={"id": f"eq.{row_id}"})

    def count(
        self,
        table: str,
        *,
        params: dict[str, str] | list[tuple[str, str]] | None = None,
    ) -> int:
        return len(self.select(table, params=params))

    def insert(
        self,
        table: str,
        payload: dict[str, Any] | list[dict[str, Any]],
    ) -> list[dict[str, Any]]:
        items = payload if isinstance(payload, list) else [payload]
        inserted: list[dict[str, Any]] = []
        now = datetime.now(timezone.utc).isoformat()
        for item in items:
            self._seq[table] += 1
            row = dict(item)
            for k, v in list(row.items()):
                if hasattr(v, "isoformat"):
                    row[k] = v.isoformat()
            row.setdefault("id", self._seq[table])
            row.setdefault("created_at", now)
            row.setdefault("updated_at", now)
            if table == "leads":
                row.setdefault("status", "New")
                row.setdefault("source", "Website")
                row.setdefault("converted_student_id", None)
                row.setdefault("next_followup_date", None)
                row.setdefault("notes", None)
                row.setdefault("email", None)
            if table == "students":
                for col in (
                    "email",
                    "parent_name",
                    "parent_phone",
                    "address",
                    "batch_name",
                    "uniform_size",
                    "company_name",
                    "job_location",
                    "salary_offer",
                ):
                    row.setdefault(col, None)
                row.setdefault("uniform_issued", False)
                row.setdefault("id_card_issued", False)
                row.setdefault("doc_cv", False)
                row.setdefault("doc_passport", False)
                row.setdefault("doc_id_proof", False)
                row.setdefault("doc_photo", False)
                row.setdefault("all_documents_submitted", False)
                row.setdefault("course_progress", "Ongoing")
                row.setdefault("placement_status", "Not Started")
                row.setdefault("post_placement_working", False)
            self.tables[table].append(row)
            inserted.append(dict(row))
        return inserted

    def insert_one(self, table: str, payload: dict[str, Any]) -> dict[str, Any]:
        return self.insert(table, payload)[0]

    def update(
        self,
        table: str,
        params: dict[str, str],
        payload: dict[str, Any],
    ) -> list[dict[str, Any]]:
        updated: list[dict[str, Any]] = []
        clean = {k: (v.isoformat() if hasattr(v, "isoformat") else v) for k, v in payload.items()}
        for row in self.tables[table]:
            if self._match(row, params):
                row.update(clean)
                updated.append(dict(row))
        return updated

    def update_by_id(self, table: str, row_id: int, payload: dict[str, Any]) -> dict[str, Any] | None:
        rows = self.update(table, {"id": f"eq.{row_id}"}, payload)
        return rows[0] if rows else None

    def delete(self, table: str, params: dict[str, str]) -> None:
        self.tables[table] = [r for r in self.tables[table] if not self._match(r, params)]

    def delete_by_id(self, table: str, row_id: int) -> None:
        self.delete(table, {"id": f"eq.{row_id}"})


def _make_client() -> TestClient:
    fake_sb = InMemorySupabaseClient()
    seed_initial_data(fake_sb)  # type: ignore[arg-type]
    app.dependency_overrides[get_sb] = lambda: fake_sb
    return TestClient(app)


def test_flow():
    with _make_client() as c:
        assert c.get("/api/health").json()["status"] == "ok"
        assert c.get("/api/leads").status_code == 401
        tok = c.post(
            "/api/auth/login",
            json={"email": "admin@greeninstitute.edu", "password": "admin123"},
        ).json()["access_token"]
        h = {"Authorization": f"Bearer {tok}"}
        assert len(c.get("/api/public/courses").json()) > 0
        lead = c.post(
            "/api/public/inquiries",
            json={
                "name": "Test Lead",
                "phone": "123456789",
                "course_of_interest": "Culinary Arts & Bakery",
            },
        ).json()
        r = c.patch(f"/api/leads/{lead['id']}", json={"status": "Converted"}, headers=h).json()
        sid = r["converted_student_id"]
        assert sid
        fee = c.get(f"/api/students/{sid}/fees", headers=h).json()
        assert fee["status"] == "Pending" and fee["total_fees"] == fee["tuition_fee"] + fee["uniform_fee"]
        fee = c.post(
            f"/api/students/{sid}/fees/transactions",
            json={"amount_paid": fee["total_fees"]},
            headers=h,
        ).json()
        assert fee["status"] == "Completed" and fee["balance"] == 0
        s = c.patch(
            f"/api/students/{sid}",
            json={"doc_cv": True, "doc_passport": True, "doc_id_proof": True},
            headers=h,
        ).json()
        assert s["all_documents_submitted"] is False
        s = c.patch(f"/api/students/{sid}", json={"doc_photo": True}, headers=h).json()
        assert s["all_documents_submitted"] is True
        assert c.get("/api/dashboard/stats", headers=h).status_code == 200
    app.dependency_overrides.clear()


def test_rbac_and_staff_management():
    with _make_client() as c:
        admin_tok = c.post(
            "/api/auth/login",
            json={"email": "admin@greeninstitute.edu", "password": "admin123"},
        ).json()["access_token"]
        admin_h = {"Authorization": f"Bearer {admin_tok}"}

        created = c.post(
            "/api/staff",
            json={
                "email": "rbac.editor@greeninstitute.edu",
                "full_name": "RBAC Editor",
                "password": "password123",
                "role": "editor",
            },
            headers=admin_h,
        )
        assert created.status_code == 201
        editor_id = created.json()["id"]

        editor_tok = c.post(
            "/api/auth/login",
            json={"email": "rbac.editor@greeninstitute.edu", "password": "password123"},
        ).json()["access_token"]
        editor_h = {"Authorization": f"Bearer {editor_tok}"}

        # Editor is blocked from Admin-only endpoints
        assert c.get("/api/staff", headers=editor_h).status_code == 403
        assert c.get("/api/staff-members", headers=editor_h).status_code == 403
        assert c.get("/api/payroll", headers=editor_h).status_code == 403
        assert c.get("/api/expenditures", headers=editor_h).status_code == 403
        assert c.get("/api/fees/overview", headers=editor_h).status_code == 403

        # Dashboard hides financial KPIs from Editor
        editor_dash = c.get("/api/dashboard/stats", headers=editor_h)
        assert editor_dash.status_code == 200
        assert editor_dash.json()["total_fees_billed"] is None
        assert editor_dash.json()["total_fees_pending"] is None
        assert editor_dash.json()["recent_transactions"] == []

        # Editor can add/edit students and set fee structure + record payments
        lead_res = c.post(
            "/api/leads",
            json={
                "name": "RBAC Lead",
                "phone": "9998887776",
                "course_of_interest": "Culinary Arts & Bakery",
            },
            headers=editor_h,
        )
        assert lead_res.status_code == 201
        lead_id = lead_res.json()["id"]
        assert c.delete(f"/api/leads/{lead_id}", headers=editor_h).status_code == 403

        conv = c.post(f"/api/leads/{lead_id}/convert", headers=editor_h)
        assert conv.status_code == 200
        student_id = conv.json()["student"]["id"]

        # Editor CAN set fee structure and record payment
        fee_put = c.put(
            f"/api/students/{student_id}/fees",
            json={"tuition_fee": 10000, "uniform_fee": 1000, "payment_plan": "EMI"},
            headers=editor_h,
        )
        assert fee_put.status_code == 200
        assert fee_put.json()["total_fees"] == 11000

        txn_add = c.post(
            f"/api/students/{student_id}/fees/transactions",
            json={"amount_paid": 5000, "payment_mode": "Cash", "remarks": "Installment 1"},
            headers=editor_h,
        )
        assert txn_add.status_code == 201
        txn_id = txn_add.json()["transactions"][0]["id"]
        assert txn_add.json()["transactions"][0]["verification_status"] == "Pending"

        # Two-stage verification: Editor checks -> Admin verifies
        chk = c.patch(
            f"/api/students/{student_id}/fees/transactions/{txn_id}/verify",
            json={"action": "editor_check"},
            headers=editor_h,
        )
        assert chk.status_code == 200
        assert chk.json()["transactions"][0]["verification_status"] == "Editor Checked"

        # Editor cannot perform final Admin Verify
        assert (
            c.patch(
                f"/api/students/{student_id}/fees/transactions/{txn_id}/verify",
                json={"action": "admin_verify"},
                headers=editor_h,
            ).status_code
            == 403
        )

        # Admin sees it in overview queue, then verifies
        ov = c.get("/api/fees/overview", headers=admin_h)
        assert ov.status_code == 200
        assert ov.json()["pending_verification_count"] >= 1

        adm_v = c.patch(
            f"/api/students/{student_id}/fees/transactions/{txn_id}/verify",
            json={"action": "admin_verify"},
            headers=admin_h,
        )
        assert adm_v.status_code == 200
        assert adm_v.json()["transactions"][0]["verification_status"] == "Admin Verified"
        assert adm_v.json()["verified_paid"] == 5000

        # Editor cannot delete student
        assert c.delete(f"/api/students/{student_id}", headers=editor_h).status_code == 403

        # Admin-only Staff Directory, Payroll, and Monthly Expenditure
        sm = c.post(
            "/api/staff-members",
            json={
                "staff_user_id": editor_id,
                "full_name": "RBAC Editor",
                "designation": "Admissions Counselor",
                "phone": "9000011111",
                "monthly_salary": 25000,
            },
            headers=admin_h,
        )
        assert sm.status_code == 201

        gen = c.post("/api/payroll/generate", json={"month": "2026-12"}, headers=admin_h)
        assert gen.status_code == 200
        assert len(gen.json()) == 1
        payroll_id = gen.json()[0]["id"]

        paid = c.patch(
            f"/api/payroll/{payroll_id}",
            json={"payment_status": "Paid", "sync_to_expenditure": True},
            headers=admin_h,
        )
        assert paid.status_code == 200
        assert paid.json()["payment_status"] == "Paid"
        assert paid.json()["paid_amount"] == 25000

        exp = c.post(
            "/api/expenditures",
            json={
                "month": "2026-12",
                "category": "Rent",
                "title": "Campus Rent",
                "amount": 15000,
            },
            headers=admin_h,
        )
        assert exp.status_code == 201

        summary = c.get("/api/expenditures?month=2026-12", headers=admin_h)
        assert summary.status_code == 200
        assert summary.json()["total_salary_paid"] == 25000
        assert summary.json()["total_other_expenses"] == 15000
        assert summary.json()["total_expenditure"] == 40000

        assert c.delete(f"/api/leads/{lead_id}", headers=admin_h).status_code == 204
        assert c.delete(f"/api/students/{student_id}", headers=admin_h).status_code == 204
        assert c.delete(f"/api/staff/{editor_id}", headers=admin_h).status_code == 204
    app.dependency_overrides.clear()
