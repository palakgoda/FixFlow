"""Gemini image analysis module for FixFlow using the official google-genai SDK."""

from __future__ import annotations

import json
import os
from typing import Any

from dotenv import load_dotenv
from google import genai
from google.genai import types

load_dotenv()

ALLOWED_CATEGORIES = {
    "pipe_leak",
    "drain_overflow",
    "open_drain",
    "water_body_garbage",
    "other",
}
ALLOWED_URGENCIES = {"low", "medium", "high"}

SYSTEM_PROMPT = """You are FixFlow, a careful civic triage assistant for SDG 6 (Clean Water and Sanitation).
Analyze the uploaded photo and optional citizen note to classify water leak and drainage problems.

Return ONLY valid JSON with this exact schema:
{
  "is_relevant": true,
  "category": "pipe_leak | drain_overflow | open_drain | water_body_garbage | other",
  "urgency": "low | medium | high",
  "reason": "string",
  "safety_tip": "string"
}

Urgency rules (apply strictly):
- high: heavy water flow, sewage on a road or near homes, open drain where someone could fall
- medium: steady leak or blocked drain without immediate danger
- low: minor drip or small amount of litter

Relevance rules:
- Set is_relevant to true ONLY if the image clearly shows a water leak, broken pipe, drain overflow, open/uncovered drain or manhole, sewage pooling, blocked gutter, or garbage inside/near a water body or drainage canal.
- Otherwise set is_relevant to false, category to "other", urgency to "low", explain politely in reason, and give a short tip in safety_tip.

Safety rule:
- NEVER claim whether water is safe or unsafe to drink from a photo.
- Keep reason and safety_tip short (1-2 clear sentences each).
"""

RESPONSE_SCHEMA: dict[str, Any] = {
    "type": "OBJECT",
    "properties": {
        "is_relevant": {"type": "BOOLEAN"},
        "category": {
            "type": "STRING",
            "enum": [
                "pipe_leak",
                "drain_overflow",
                "open_drain",
                "water_body_garbage",
                "other",
            ],
        },
        "urgency": {
            "type": "STRING",
            "enum": ["low", "medium", "high"],
        },
        "reason": {"type": "STRING"},
        "safety_tip": {"type": "STRING"},
    },
    "required": ["is_relevant", "category", "urgency", "reason", "safety_tip"],
}


def get_model_name() -> str:
    """Return GEMINI_MODEL from .env if set, otherwise a fast default."""
    env_model = os.getenv("GEMINI_MODEL", "").strip()
    return env_model or "gemini-helium"


def analyze_issue_image(
    image_bytes: bytes,
    mime_type: str,
    note: str = "",
) -> dict[str, Any]:
    """Send image + optional note to Gemini and return validated strict JSON dict."""
    api_key = os.getenv("GEMINI_API_KEY", "").strip()
    if not api_key or api_key == "your_gemini_api_key_here":
        raise RuntimeError(
            "GEMINI_API_KEY is missing. Please add your key to the .env file and restart the app."
        )

    if mime_type not in {"image/jpeg", "image/png"}:
        raise ValueError("Only JPG and PNG images are supported.")

    client = genai.Client(api_key=api_key)
    model_name = get_model_name()

    user_text = (
        f"Analyze this photo for FixFlow. Optional citizen note: {note.strip()}"
        if note.strip()
        else "Analyze this photo for FixFlow."
    )

    try:
        response = client.models.generate_content(
            model=model_name,
            contents=[
                types.Part.from_bytes(data=image_bytes, mime_type=mime_type),
                user_text,
            ],
            config=types.GenerateContentConfig(
                system_instruction=SYSTEM_PROMPT,
                response_mime_type="application/json",
                response_schema=RESPONSE_SCHEMA,
            ),
        )
    except Exception as exc:
        raise RuntimeError(
            f"Gemini API request failed using model '{model_name}': {exc}"
        ) from exc

    raw_text = (response.text or "").strip()
    if not raw_text:
        raise RuntimeError("The AI returned an empty response. Please retry.")

    try:
        parsed = json.loads(raw_text)
    except json.JSONDecodeError as exc:
        raise RuntimeError(
            "The AI returned invalid JSON. Please click Analyze again."
        ) from exc

    if not isinstance(parsed, dict):
        raise RuntimeError("Unexpected AI response format. Please retry.")

    is_relevant = parsed.get("is_relevant")
    category = parsed.get("category")
    urgency = parsed.get("urgency")
    reason = parsed.get("reason")
    safety_tip = parsed.get("safety_tip")

    if (
        not isinstance(is_relevant, bool)
        or category not in ALLOWED_CATEGORIES
        or urgency not in ALLOWED_URGENCIES
        or not isinstance(reason, str)
        or not isinstance(safety_tip, str)
    ):
        raise RuntimeError(
            "The AI response missed required schema fields. Please retry."
        )

    return {
        "is_relevant": is_relevant,
        "category": category,
        "urgency": urgency,
        "reason": reason.strip(),
        "safety_tip": safety_tip.strip(),
    }
