# FixFlow (Python + Streamlit Capstone Version)

FixFlow helps citizens report water leaks and drain hazards and helps local teams or society committees see which issues need fixing first. Built for **SDG 6: Clean Water and Sanitation**.

## Features
- Upload a JPG/PNG photo (max 5 MB) and pin a location on an interactive Folium map (Dombivli / Mumbai default center).
- Analyze photos using the official `google-genai` SDK with strict JSON output and clear urgency rules (`high`, `medium`, `low`).
- Blocks saving if the photo is unrelated (`is_relevant: false`) or if no map location is picked.
- Manual override controls for category and urgency before saving to SQLite.
- Local complaint draft templates in **English**, **Hindi**, and **Marathi** (editable + `.txt` download).
- Dashboard with summary metrics, red/orange/green pins, filters, status updates (`Open`, `In Progress`, `Resolved`), and demo data load/clear/delete buttons.

## Setup & Run Commands

```bash
cd fixflow
python -m venv .venv
source .venv/bin/activate   # On Windows: .venv\Scripts\activate
pip install -r requirements.txt
cp .env.example .env        # On Windows: copy .env.example .env
# Edit .env and set GEMINI_API_KEY (and optional GEMINI_MODEL)
streamlit run app.py
```

## Notes
- Never commit `.env`, `uploads/*`, or `fixflow.db` to GitHub.
- FixFlow does **not** determine whether water is safe to drink from a photo and does **not** send complaints automatically.
