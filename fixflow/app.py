"""FixFlow — Streamlit prototype for SDG 6 (Clean Water and Sanitation)."""

from __future__ import annotations

import os
from typing import Any

import folium
import streamlit as st
from dotenv import load_dotenv
from streamlit_folium import st_folium

from ai import analyze_issue_image
from db import (
    clear_demo_data,
    delete_report,
    fetch_reports,
    init_db,
    insert_report,
    save_uploaded_image,
    seed_demo_data,
    update_status,
)

load_dotenv()
init_db()

DEFAULT_LAT = 19.2183
DEFAULT_LON = 73.0867
MAX_FILE_BYTES = 5 * 1024 * 1024

CATEGORY_LABELS = {
    "pipe_leak": "Pipe Leak",
    "drain_overflow": "Drain Overflow",
    "open_drain": "Open Drain",
    "water_body_garbage": "Water Body Garbage",
    "other": "Other",
}
URGENCY_COLORS = {"high": "red", "medium": "orange", "low": "green"}
STATUS_OPTIONS = ["Open", "In Progress", "Resolved"]


def build_complaint_draft(
    lang: str,
    category: str,
    urgency: str,
    lat: float,
    lon: float,
    reason: str,
    note: str = "",
) -> str:
    """Generate a polite local complaint template in English, Hindi, or Marathi."""
    coords = f"{lat:.5f}, {lon:.5f}"
    map_link = f"https://www.openstreetmap.org/?mlat={lat:.5f}&mlon={lon:.5f}#map=17/{lat:.5f}/{lon:.5f}"
    clean_note = note.strip()

    if lang == "Hindi":
        note_line = f"\nअतिरिक्त जानकारी: {clean_note}" if clean_note else ""
        return (
            f"विषय: {CATEGORY_LABELS[category]} की शिकायत (प्राथमिकता: {urgency.upper()})\n\n"
            "महोदय / महोदया,\n\n"
            "मैं आपका ध्यान निम्नलिखित जल / नाली समस्या की ओर आकर्षित करना चाहता/चाहती हूँ:\n"
            f"- समस्या का प्रकार: {CATEGORY_LABELS[category]}\n"
            f"- प्राथमिकता स्तर: {urgency.upper()}\n"
            f"- स्थान निर्देशांक: {coords}\n"
            f"- मानचित्र लिंक: {map_link}\n"
            f"- कारण: {reason}{note_line}\n\n"
            "कृपया शीघ्र निरीक्षण कर आवश्यक मरम्मत / सफाई कराने की कृपा करें।\n\n"
            "धन्यवाद,\nएक जागरूक नागरिक"
        )

    if lang == "Marathi":
        note_line = f"\nअतिरिक्त माहिती: {clean_note}" if clean_note else ""
        return (
            f"विषय: {CATEGORY_LABELS[category]} बाबत तक्रार (प्राधान्य: {urgency.upper()})\n\n"
            "महोदय / महोदया,\n\n"
            "आपले लक्ष खालील पाणी / गटार समस्येकडे वेधू इच्छितो/इच्छिते:\n"
            f"- समस्येचा प्रकार: {CATEGORY_LABELS[category]}\n"
            f"- प्राधान्य पातळी: {urgency.upper()}\n"
            f"- ठिकाणाचे निर्देशांक: {coords}\n"
            f"- नकाशा लिंक: {map_link}\n"
            f"- कारण: {reason}{note_line}\n\n"
            "कृपया लवकरात लवकर पाहणी करून आवश्यक दुरुस्ती / स्वच्छता करावी, ही विनंती.\n\n"
            "आपला/आपली नम्र,\nएक जागरूक नागरिक"
        )

    note_line = f"\nAdditional note: {clean_note}" if clean_note else ""
    return (
        f"Subject: Request to inspect {CATEGORY_LABELS[category]} ({urgency.title()} priority)\n\n"
        "Dear Sir / Madam,\n\n"
        "I am writing to report a water / drainage issue at the following location:\n"
        f"- Category: {CATEGORY_LABELS[category]}\n"
        f"- Priority Level: {urgency.title()}\n"
        f"- Coordinates: {coords}\n"
        f"- Map Link: {map_link}\n"
        f"- Summary: {reason}{note_line}\n\n"
        "Could your team please inspect this spot and arrange the necessary repair or cleanup?\n\n"
        "Thank you,\nA local resident"
    )


def render_report_page() -> None:
    st.header("Report a Water Leak or Drain Problem")
    st.caption(
        "Upload a photo (JPG/PNG, max 5 MB), click a location on the map, analyze urgency with AI, "
        "and review before saving. FixFlow cannot tell if water is safe to drink from a photo."
    )

    uploaded = st.file_uploader("Upload photo (JPG or PNG, max 5 MB)", type=["jpg", "jpeg", "png"])
    note = st.text_area("Optional note", placeholder="Example: Water flowing near the road curb since morning.")

    if uploaded is not None:
        if uploaded.size > MAX_FILE_BYTES:
            st.error("File is larger than 5 MB. Please upload a smaller JPG or PNG photo.")
            return
        st.image(uploaded, caption="Uploaded preview", width=360)

    st.subheader("Pick Location on Map (Required)")
    st.caption("Click anywhere on the map (centered on Dombivli / Mumbai) to pin the exact spot.")
    picker_map = folium.Map(location=[DEFAULT_LAT, DEFAULT_LON], zoom_start=14)
    if st.session_state.get("picked_coords"):
        plat, plon = st.session_state["picked_coords"]
        folium.Marker([plat, plon], popup="Selected location").add_to(picker_map)

    map_result = st_folium(picker_map, height=340, width=None, key="report_picker_map")
    if map_result and map_result.get("last_clicked"):
        st.session_state["picked_coords"] = (
            float(map_result["last_clicked"]["lat"]),
            float(map_result["last_clicked"]["lng"]),
        )

    picked = st.session_state.get("picked_coords")
    if picked:
        st.success(f"Selected coordinates: {picked[0]:.5f}, {picked[1]:.5f}")
    else:
        st.warning("No location selected yet. Click on the map above before saving.")

    location_label = st.text_input("Area or landmark (optional)", placeholder="Example: Phadke Road, Dombivli East")

    if st.button("Analyze Photo", type="primary", disabled=uploaded is None):
        mime = "image/png" if uploaded.type == "image/png" else "image/jpeg"
        try:
            with st.spinner("Analyzing photo with Gemini..."):
                result = analyze_issue_image(uploaded.getvalue(), mime, note)
            st.session_state["ai_result"] = result
            st.session_state["override_category"] = result["category"]
            st.session_state["override_urgency"] = result["urgency"]
        except Exception as exc:
            st.error(f"Analysis failed: {exc}. Please retry.")

    result: dict[str, Any] | None = st.session_state.get("ai_result")
    if not result:
        return

    st.divider()
    st.subheader("Review AI Analysis Before Saving")

    if not result["is_relevant"]:
        st.warning(
            "This photo does not appear to show a water leak or drain issue. "
            "Please upload another relevant photo. Saving is disabled."
        )
        st.write(f"**Reason:** {result['reason']}")
        st.write(f"**Tip:** {result['safety_tip']}")
        return

    col1, col2 = st.columns(2)
    with col1:
        selected_category = st.selectbox(
            "Category (editable)",
            options=list(CATEGORY_LABELS.keys()),
            format_func=lambda k: CATEGORY_LABELS[k],
            index=list(CATEGORY_LABELS.keys()).index(st.session_state.get("override_category", result["category"])),
        )
    with col2:
        selected_urgency = st.selectbox(
            "Urgency (editable)",
            options=["high", "medium", "low"],
            index=["high", "medium", "low"].index(st.session_state.get("override_urgency", result["urgency"])),
        )

    st.write(f"**AI Reason:** {result['reason']}")
    st.info(f"**Safety Tip:** {result['safety_tip']}")

    st.subheader("Complaint Draft (Editable)")
    lang = st.radio("Template language", ["English", "Hindi", "Marathi"], horizontal=True)
    draft_lat, draft_lon = picked if picked else (DEFAULT_LAT, DEFAULT_LON)
    default_draft = build_complaint_draft(
        lang, selected_category, selected_urgency, draft_lat, draft_lon, result["reason"], note
    )
    edited_draft = st.text_area("Edit draft text before copying or downloading", value=default_draft, height=220)
    st.download_button(
        label="Download Complaint (.txt)",
        data=edited_draft,
        file_name=f"fixflow-complaint-{lang.lower()}.txt",
        mime="text/plain",
    )

    if st.button("Save Report", type="primary", disabled=(picked is None or uploaded is None)):
        ext = "png" if uploaded.type == "image/png" else "jpg"
        saved_image = save_uploaded_image(uploaded.getvalue(), ext)
        report_id = insert_report(
            {
                "latitude": picked[0],
                "longitude": picked[1],
                "location_label": location_label,
                "note": note,
                "category": selected_category,
                "urgency": selected_urgency,
                "ai_reason": result["reason"],
                "safety_tip": result["safety_tip"],
                "status": "Open",
                "image_path": saved_image,
                "is_demo": 0,
                "complaint_lang": {"English": "en", "Hindi": "hi", "Marathi": "mr"}[lang],
                "complaint_text": edited_draft,
            }
        )
        st.success(f"Report {report_id} saved successfully! Switch to the Dashboard tab to view it.")


def render_dashboard_page() -> None:
    st.header("Priority Dashboard")
    col_a, col_b = st.columns([1, 5])
    with col_a:
        if st.button("Load Demo Data"):
            count = seed_demo_data()
            st.toast(f"Loaded {count} sample demo report(s).")
            st.rerun()
    with col_b:
        if st.button("Clear Demo Data"):
            removed = clear_demo_data()
            st.toast(f"Removed {removed} demo report(s).")
            st.rerun()

    all_reports = fetch_reports()
    m1, m2, m3, m4, m5, m6, m7 = st.columns(7)
    m1.metric("Total", len(all_reports))
    m2.metric("High", sum(r["urgency"] == "high" for r in all_reports))
    m3.metric("Medium", sum(r["urgency"] == "medium" for r in all_reports))
    m4.metric("Low", sum(r["urgency"] == "low" for r in all_reports))
    m5.metric("Open", sum(r["status"] == "Open" for r in all_reports))
    m6.metric("In Progress", sum(r["status"] == "In Progress" for r in all_reports))
    m7.metric("Resolved", sum(r["status"] == "Resolved" for r in all_reports))

    f1, f2, f3, f4 = st.columns(4)
    with f1:
        f_urgency = st.selectbox("Urgency", ["all", "high", "medium", "low"])
    with f2:
        f_category = st.selectbox(
            "Category",
            ["all"] + list(CATEGORY_LABELS.keys()),
            format_func=lambda k: "All" if k == "all" else CATEGORY_LABELS[k],
        )
    with f3:
        f_status = st.selectbox("Status", ["all"] + STATUS_OPTIONS)
    with f4:
        f_source = st.selectbox("Source", ["all", "real", "demo"])

    reports = fetch_reports(f_urgency, f_category, f_status, f_source)

    st.subheader("Issue Map (Red = High, Orange = Medium, Green = Low)")
    dash_map = folium.Map(location=[DEFAULT_LAT, DEFAULT_LON], zoom_start=13)
    for r in reports:
        demo_tag = " [DEMO]" if r["is_demo"] == 1 else ""
        popup_text = (
            f"<b>{CATEGORY_LABELS.get(r['category'], r['category'])}{demo_tag}</b><br>"
            f"Urgency: {r['urgency'].upper()}<br>"
            f"Status: {r['status']}<br>"
            f"{r['location_label']}"
        )
        folium.Marker(
            [r["latitude"], r["longitude"]],
            popup=popup_text,
            icon=folium.Icon(color=URGENCY_COLORS.get(r["urgency"], "blue")),
        ).add_to(dash_map)

    st_folium(dash_map, height=380, width=None, key="dashboard_map")

    st.subheader(f"Reports ({len(reports)})")
    if not reports:
        st.info("No reports match the current filters. Try clicking 'Load Demo Data' or report a new issue.")
        return

    for r in reports:
        demo_badge = " [DEMO]" if r["is_demo"] == 1 else ""
        title = (
            f"{r['urgency'].upper()} · {CATEGORY_LABELS.get(r['category'], r['category'])}"
            f"{demo_badge} — {r['location_label']} ({r['status']})"
        )
        with st.expander(title):
            if r.get("image_path") and os.path.exists(r["image_path"]):
                st.image(r["image_path"], width=360)
            st.write(f"**Coordinates:** `{r['latitude']:.5f}, {r['longitude']:.5f}`")
            st.write(f"**AI Reason:** {r['ai_reason']}")
            st.write(f"**Safety Tip:** {r['safety_tip']}")
            if r.get("note"):
                st.write(f"**Citizen Note:** {r['note']}")

            c1, c2 = st.columns([2, 1])
            with c1:
                new_status = st.selectbox(
                    "Update status",
                    STATUS_OPTIONS,
                    index=STATUS_OPTIONS.index(r["status"]),
                    key=f"status_{r['id']}",
                )
                if new_status != r["status"]:
                    update_status(r["id"], new_status)
                    st.rerun()
            with c2:
                if st.button("Delete Report", key=f"del_{r['id']}"):
                    delete_report(r["id"])
                    st.rerun()


def main() -> None:
    st.set_page_config(page_title="FixFlow — SDG 6 Priority Reporting", layout="wide")
    st.title("FixFlow")
    page = st.sidebar.radio("Navigation", ["Dashboard", "Report Issue"])
    st.sidebar.caption("SDG 6: Clean Water and Sanitation")

    if page == "Report Issue":
        render_report_page()
    else:
        render_dashboard_page()


if __name__ == "__main__":
    main()
