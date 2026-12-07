from datetime import date, datetime, timezone
from functools import lru_cache
from typing import Any

import httpx
from fastapi import HTTPException, status

from app.config import get_settings


def utcnow_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


def _serialize_value(v: Any) -> Any:
    if isinstance(v, (datetime, date)):
        return v.isoformat()
    return v


def serialize_payload(data: dict[str, Any]) -> dict[str, Any]:
    return {k: _serialize_value(v) for k, v in data.items()}


class SupabaseRestClient:
    """Lightweight PostgREST client using only SUPABASE_URL and SUPABASE_SECRET_KEY."""

    def __init__(self, supabase_url: str, secret_key: str) -> None:
        self.base_url = supabase_url.rstrip("/") + "/rest/v1"
        self.headers = {
            "apikey": secret_key,
            "Authorization": f"Bearer {secret_key}",
            "Content-Type": "application/json",
        }
        self._client = httpx.Client(timeout=15.0)

    def _request(
        self,
        method: str,
        table: str,
        *,
        params: dict[str, str] | list[tuple[str, str]] | None = None,
        json_body: Any = None,
        extra_headers: dict[str, str] | None = None,
    ) -> httpx.Response:
        headers = dict(self.headers)
        if extra_headers:
            headers.update(extra_headers)
        resp = self._client.request(
            method,
            f"{self.base_url}/{table}",
            params=params,
            json=json_body,
            headers=headers,
        )
        if resp.status_code >= 400:
            detail = resp.text
            try:
                err_json = resp.json()
                code = err_json.get("code")
                msg = err_json.get("message") or detail
                if code == "PGRST205":
                    raise HTTPException(
                        status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                        detail=(
                            "Supabase tables not initialized yet. "
                            "Run backend/supabase_schema.sql in Supabase SQL Editor."
                        ),
                    )
                detail = msg
            except HTTPException:
                raise
            except Exception:
                pass
            raise HTTPException(
                status_code=status.HTTP_502_BAD_GATEWAY,
                detail=f"Supabase error ({resp.status_code}): {detail}",
            )
        return resp

    def tables_ready(self) -> bool:
        resp = self._client.get(
            f"{self.base_url}/staff_users",
            params={"select": "id", "limit": "1"},
            headers=self.headers,
        )
        return resp.status_code == 200

    def select(
        self,
        table: str,
        *,
        select: str = "*",
        params: dict[str, str] | list[tuple[str, str]] | None = None,
        order: str | None = None,
        limit: int | None = None,
    ) -> list[dict[str, Any]]:
        query: list[tuple[str, str]] = [("select", select)]
        if params:
            items = params.items() if isinstance(params, dict) else params
            query.extend(items)
        if order:
            query.append(("order", order))
        if limit is not None:
            query.append(("limit", str(limit)))
        return self._request("GET", table, params=query).json()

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

    def get_by_id(
        self,
        table: str,
        row_id: int,
        *,
        select: str = "*",
    ) -> dict[str, Any] | None:
        return self.select_one(table, select=select, params={"id": f"eq.{row_id}"})

    def count(
        self,
        table: str,
        *,
        params: dict[str, str] | list[tuple[str, str]] | None = None,
    ) -> int:
        query: list[tuple[str, str]] = [("select", "id")]
        if params:
            items = params.items() if isinstance(params, dict) else params
            query.extend(items)
        resp = self._request(
            "GET",
            table,
            params=query,
            extra_headers={"Prefer": "count=exact", "Range": "0-0"},
        )
        content_range = resp.headers.get("content-range", "")
        if "/" in content_range:
            total = content_range.split("/")[-1]
            if total.isdigit():
                return int(total)
        return len(resp.json())

    def insert(
        self,
        table: str,
        payload: dict[str, Any] | list[dict[str, Any]],
    ) -> list[dict[str, Any]]:
        if isinstance(payload, list):
            all_keys: list[str] = []
            seen: set[str] = set()
            for item in payload:
                for k in item:
                    if k not in seen:
                        seen.add(k)
                        all_keys.append(k)
            body = [
                serialize_payload({k: item.get(k) for k in all_keys})
                for item in payload
            ]
        else:
            body = serialize_payload(payload)
        resp = self._request(
            "POST",
            table,
            json_body=body,
            extra_headers={"Prefer": "return=representation"},
        )
        return resp.json()

    def insert_one(self, table: str, payload: dict[str, Any]) -> dict[str, Any]:
        rows = self.insert(table, payload)
        return rows[0]

    def update(
        self,
        table: str,
        params: dict[str, str],
        payload: dict[str, Any],
    ) -> list[dict[str, Any]]:
        resp = self._request(
            "PATCH",
            table,
            params=params,
            json_body=serialize_payload(payload),
            extra_headers={"Prefer": "return=representation"},
        )
        return resp.json()

    def update_by_id(
        self,
        table: str,
        row_id: int,
        payload: dict[str, Any],
    ) -> dict[str, Any] | None:
        rows = self.update(table, {"id": f"eq.{row_id}"}, payload)
        return rows[0] if rows else None

    def delete(self, table: str, params: dict[str, str]) -> None:
        self._request("DELETE", table, params=params)

    def delete_by_id(self, table: str, row_id: int) -> None:
        self.delete(table, {"id": f"eq.{row_id}"})


@lru_cache
def get_supabase_client() -> SupabaseRestClient:
    settings = get_settings()
    if not settings.supabase_url or not settings.supabase_secret_key:
        raise RuntimeError(
            "SUPABASE_URL and SUPABASE_SECRET_KEY must be set in backend/.env"
        )
    return SupabaseRestClient(settings.supabase_url, settings.supabase_secret_key)


def get_sb() -> SupabaseRestClient:
    return get_supabase_client()
