"""SQLite database helpers and demo data seeding for FixFlow."""

from __future__ import annotations

import os
import sqlite3
import uuid
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Any

BASE_DIR = Path(__file__).resolve().parent
DB_PATH = BASE_DIR / "fixflow.db"
UPLOADS_DIR = BASE_DIR / "uploads"

DEMO_REPORTS: list[dict[str, Any]] = [
    {
        "id": "demo-dombivli-01",
        "hours_ago": 2,
        "latitude": 19.2189,
        "longitude": 73.0862,
        "location_label": "Phadke Road, Dombivli East",
        "note": "Heavy water flow near the curb since early morning.",
        "category": "pipe_leak",
        "urgency": "high",
        "ai_reason": "Heavy water flow from a leaking pipe is flooding the curb and wasting water.",
        "safety_tip": "Avoid stepping near undermined asphalt and keep electrical items dry.",
        "status": "Open",
        "complaint_lang": "en",
        "complaint_text": (
            "Subject: Request to inspect Pipe Leak (High)\n\n"
            "Heavy water leak reported near Phadke Road, Dombivli East (19.21890, 73.08620)."
        ),
    },
    {
        "id": "demo-dombivli-02",
        "hours_ago": 6,
        "latitude": 19.2124,
        "longitude": 73.0915,
        "location_label": "Tilak Nagar Lane, Dombivli East",
        "note": "Missing concrete slab on the walkway outside the society gate.",
        "category": "open_drain",
        "urgency": "high",
        "ai_reason": "Uncovered drain pit on a pedestrian path poses an immediate fall hazard.",
        "safety_tip": "Keep children away from the edge and place a visible marker until covered.",
        "status": "In Progress",
        "complaint_lang": "en",
        "complaint_text": (
            "Subject: Request to inspect Open Drain (High)\n\n"
            "Uncovered drain pit reported at Tilak Nagar Lane, Dombivli East (19.21240, 73.09150)."
        ),
    },
    {
        "id": "demo-dombivli-03",
        "hours_ago": 20,
        "latitude": 19.2248,
        "longitude": 73.0794,
        "location_label": "Station Road, Dombivli West",
        "note": "Roadside grate blocked by leaves and plastic bags.",
        "category": "drain_overflow",
        "urgency": "medium",
        "ai_reason": "Blocked storm drain is causing steady stagnant pooling along the street curb.",
        "safety_tip": "Avoid walking through stagnant water or clearing sharp debris bare-handed.",
        "status": "Open",
        "complaint_lang": "en",
        "complaint_text": (
            "Subject: Request to inspect Drain Overflow (Medium)\n\n"
            "Blocked roadside drain reported at Station Road, Dombivli West (19.22480, 73.07940)."
        ),
    },
    {
        "id": "demo-dombivli-04",
        "hours_ago": 36,
        "latitude": 19.2055,
        "longitude": 73.0962,
        "location_label": "MIDC Canal Steps, Dombivli",
        "note": "Plastic bottles collecting along the concrete canal edge.",
        "category": "water_body_garbage",
        "urgency": "low",
        "ai_reason": "Small accumulation of plastic litter beside the canal without blocked flow.",
        "safety_tip": "Do not climb down slippery embankment steps alone to remove waste.",
        "status": "Resolved",
        "complaint_lang": "en",
        "complaint_text": (
            "Subject: Request to inspect Water Body Garbage (Low)\n\n"
            "Routine cleanup requested near MIDC Canal Steps, Dombivli (19.20550, 73.09620)."
        ),
    },
]


def _get_connection() -> sqlite3.Connection:
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    return conn


def init_db() -> None:
    """Create SQLite tables and local uploads folder."""
    UPLOADS_DIR.mkdir(parents=True, exist_ok=True)
    with _get_connection() as conn:
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS reports (
                id TEXT PRIMARY KEY,
                created_at TEXT NOT NULL,
                latitude REAL NOT NULL,
                longitude REAL NOT NULL,
                location_label TEXT NOT NULL,
                note TEXT DEFAULT '',
                category TEXT NOT NULL,
                urgency TEXT NOT NULL,
                ai_reason TEXT DEFAULT '',
                safety_tip TEXT DEFAULT '',
                status TEXT NOT NULL DEFAULT 'Open',
                image_path TEXT,
                is_demo INTEGER NOT NULL DEFAULT 0,
                complaint_lang TEXT DEFAULT 'en',
                complaint_text TEXT DEFAULT ''
            )
            """
        )
        conn.commit()


def save_uploaded_image(image_bytes: bytes, ext: str) -> str:
    """Save uploaded JPG/PNG bytes safely inside uploads/ and return relative path."""
    UPLOADS_DIR.mkdir(parents=True, exist_ok=True)
    safe_ext = "png" if ext.lower().lstrip(".") == "png" else "jpg"
    filename = f"{uuid.uuid4().hex}.{safe_ext}"
    full_path = UPLOADS_DIR / filename
    full_path.write_bytes(image_bytes)
    return str(full_path)


def insert_report(data: dict[str, Any]) -> str:
    """Insert a new report row and return its ID."""
    report_id = data.get("id") or f"rpt-{uuid.uuid4().hex[:8]}"
    created_at = data.get("created_at") or datetime.now(timezone.utc).isoformat()
    with _get_connection() as conn:
        conn.execute(
            """
            INSERT INTO reports (
                id, created_at, latitude, longitude, location_label, note,
                category, urgency, ai_reason, safety_tip, status,
                image_path, is_demo, complaint_lang, complaint_text
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                report_id,
                created_at,
                float(data["latitude"]),
                float(data["longitude"]),
                str(data.get("location_label", "")).strip()
                or f"Dombivli ({float(data['latitude']):.4f}, {float(data['longitude']):.4f})",
                str(data.get("note", "")).strip(),
                str(data["category"]),
                str(data["urgency"]),
                str(data.get("ai_reason", "")).strip(),
                str(data.get("safety_tip", "")).strip(),
                str(data.get("status", "Open")),
                data.get("image_path"),
                int(data.get("is_demo", 0)),
                str(data.get("complaint_lang", "en")),
                str(data.get("complaint_text", "")),
            ),
        )
        conn.commit()
    return report_id


def fetch_reports(
    urgency: str = "all",
    category: str = "all",
    status: str = "all",
    source: str = "all",
) -> list[dict[str, Any]]:
    """Fetch reports ordered by urgency (high -> medium -> low) then newest."""
    clauses: list[str] = []
    params: list[Any] = []

    if urgency != "all":
        clauses.append("urgency = ?")
        params.append(urgency)
    if category != "all":
        clauses.append("category = ?")
        params.append(category)
    if status != "all":
        clauses.append("status = ?")
        params.append(status)
    if source == "demo":
        clauses.append("is_demo = 1")
    elif source == "real":
        clauses.append("is_demo = 0")

    where_sql = f"WHERE {' AND '.join(clauses)}" if clauses else ""
    query = f"""
        SELECT * FROM reports
        {where_sql}
        ORDER BY
            CASE urgency WHEN 'high' THEN 0 WHEN 'medium' THEN 1 ELSE 2 END,
            created_at DESC
    """
    with _get_connection() as conn:
        rows = conn.execute(query, params).fetchall()
    return [dict(r) for r in rows]


def update_status(report_id: str, status: str) -> None:
    """Update status to Open, In Progress, or Resolved."""
    if status not in {"Open", "In Progress", "Resolved"}:
        raise ValueError("Invalid status.")
    with _get_connection() as conn:
        conn.execute(
            "UPDATE reports SET status = ? WHERE id = ?",
            (status, report_id),
        )
        conn.commit()


def delete_report(report_id: str) -> None:
    """Delete a single report and remove its uploaded image if stored locally."""
    with _get_connection() as conn:
        row = conn.execute(
            "SELECT image_path FROM reports WHERE id = ?", (report_id,)
        ).fetchone()
        if row and row["image_path"] and os.path.exists(row["image_path"]):
            try:
                os.remove(row["image_path"])
            except OSError:
                pass
        conn.execute("DELETE FROM reports WHERE id = ?", (report_id,))
        conn.commit()


def seed_demo_data() -> int:
    """Insert sample Dombivli/Mumbai reports labeled with is_demo = 1."""
    now = datetime.now(timezone.utc)
    inserted = 0
    with _get_connection() as conn:
        existing = {
            r["id"] for r in conn.execute("SELECT id FROM reports WHERE is_demo = 1").fetchall()
        }
        for item in DEMO_REPORTS:
            if item["id"] in existing:
                continue
            created = (now - timedelta(hours=item["hours_ago"])).isoformat()
            conn.execute(
                """
                INSERT INTO reports (
                    id, created_at, latitude, longitude, location_label, note,
                    category, urgency, ai_reason, safety_tip, status,
                    image_path, is_demo, complaint_lang, complaint_text
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, 1, ?, ?)
                """,
                (
                    item["id"],
                    created,
                    item["latitude"],
                    item["longitude"],
                    item["location_label"],
                    item["note"],
                    item["category"],
                    item["urgency"],
                    item["ai_reason"],
                    item["safety_tip"],
                    item["status"],
                    item["complaint_lang"],
                    item["complaint_text"],
                ),
            )
            inserted += 1
        conn.commit()
    return inserted


def clear_demo_data() -> int:
    """Delete all reports marked as demo (is_demo = 1)."""
    with _get_connection() as conn:
        cursor = conn.execute("DELETE FROM reports WHERE is_demo = 1")
        conn.commit()
        return cursor.rowcount
