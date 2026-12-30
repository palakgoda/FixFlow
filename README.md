# FixFlow

**FixFlow** is an AI-assisted civic web app built for **SDG 6: Clean Water and Sanitation**. It helps citizens report water leaks and drain hazards and helps local teams or society committees prioritize which issues need fixing first.

This repository includes:
- **Live web app (root directory):** React + TypeScript + Tailwind CSS + Express + Leaflet + server-side Gemini (`@google/genai`).
- **Python + Streamlit capstone package (`fixflow/`):** Standalone Streamlit + SQLite + Folium + `google-genai` version.

---

## Features

- **Citizen Report Flow:** Upload a JPG or PNG photo (max 5 MB), add an optional note, and pick the exact spot on an interactive map centered on the Dombivli / Mumbai area (`19.2183, 73.0867`).
- **AI Image Triage:** Uses Gemini on the server to return strict JSON (`is_relevant`, `category`, `urgency`, `reason`, `safety_tip`). Unrelated photos are flagged and cannot be saved.
- **Manual Review Before Saving:** Citizens can inspect the AI result and override the category or urgency level before saving.
- **Multilingual Complaint Drafts:** Generates polite, editable complaint drafts locally in **English**, **Hindi**, or **Marathi** with Copy and `.txt` download actions.
- **Priority Dashboard:** Summary metrics (Total, High, Medium, Low, Open, In Progress, Resolved), interactive map with red/orange/green pins, filters (urgency, category, status, real/demo), photo detail drawer, and status updates (`Open`, `In Progress`, `Resolved`).
- **Demo Data Controls:** Seeded Dombivli sample reports are clearly labeled `[DEMO]`, with buttons to load demo data, clear all demo reports, or delete individual reports.

---

## Urgency Rules

- **High:** Heavy water flow, sewage on a road or near homes, or an open drain where someone could fall.
- **Medium:** Steady leak or blocked drain without immediate danger.
- **Low:** Minor drip or small amount of litter.

---

## Safety & Scope

- FixFlow never claims whether water is safe or unsafe to drink from a photo.
- Draft complaints are meant for citizens to review first; the app does not send complaints automatically to authorities.
- No login/sign-up, payments, sensors/IoT, chatbots, or custom model training.
- Uploaded images (`uploads/`), local report data (`data/reports.json`, `*.db`), and `.env` files are excluded in `.gitignore`.

---

## Run the Web App Locally

1. Install dependencies:
   ```bash
   npm install
   ```
2. Copy `.env.example` to `.env` and add your Gemini API key:
   ```bash
   cp .env.example .env
   ```
   Set `GEMINI_API_KEY` (and optionally `GEMINI_MODEL`). Never commit `.env`.
3. Start the development server (runs on port `3000`):
   ```bash
   npm run dev
   ```
4. Build for production:
   ```bash
   npm run build
   npm start
   ```

---

## Run the Python + Streamlit Version (`fixflow/`)

See [`fixflow/README.md`](./fixflow/README.md) for full details, or run:

```bash
cd fixflow
python -m venv .venv
source .venv/bin/activate   # Windows: .venv\Scripts\activate
pip install -r requirements.txt
cp .env.example .env        # Windows: copy .env.example .env
# Edit .env and set GEMINI_API_KEY (and optional GEMINI_MODEL)
streamlit run app.py
```

---

## Project Structure

```text
.
├── server.ts            # Express backend, Gemini analysis route, local report store
├── src/
│   ├── App.tsx          # App shell, navigation, report CRUD handlers
│   ├── types.ts         # Shared types, labels, and map constants
│   ├── lib/
│   │   └── templates.ts # English, Hindi, and Marathi complaint templates
│   └── components/
│       ├── DashboardView.tsx
│       ├── LeafletMap.tsx
│       └── ReportView.tsx
├── fixflow/             # Standalone Python + Streamlit + SQLite + Folium version
│   ├── app.py
│   ├── ai.py
│   ├── db.py
│   ├── requirements.txt
│   ├── .env.example
│   ├── .gitignore
│   ├── README.md
│   └── uploads/
├── .env.example
└── .gitignore
```
