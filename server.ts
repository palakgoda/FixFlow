import crypto from 'crypto';
import dotenv from 'dotenv';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { GoogleGenAI } from '@google/genai';

dotenv.config();

const PORT = Number(process.env.PORT) || 3000;
const ROOT_DIR = process.cwd();
const UPLOADS_DIR = path.join(ROOT_DIR, 'uploads');
const DATA_DIR = path.join(ROOT_DIR, 'data');
const DB_PATH = path.join(DATA_DIR, 'reports.json');
const MAX_UPLOAD_BYTES = 5 * 1024 * 1024; // 5 MB

const ALLOWED_CATEGORIES = new Set([
  'pipe_leak',
  'drain_overflow',
  'open_drain',
  'water_body_garbage',
  'other',
]);
const ALLOWED_URGENCIES = new Set(['low', 'medium', 'high']);
const ALLOWED_STATUSES = new Set(['Open', 'In Progress', 'Resolved']);
const ALLOWED_LANGS = new Set(['en', 'hi', 'mr']);
const ALLOWED_MIME_TYPES = new Set(['image/jpeg', 'image/png']);

interface StoredReport {
  id: string;
  created_at: string;
  latitude: number;
  longitude: number;
  location_label: string;
  note: string;
  category: 'pipe_leak' | 'drain_overflow' | 'open_drain' | 'water_body_garbage' | 'other';
  urgency: 'low' | 'medium' | 'high';
  ai_reason: string;
  safety_tip: string;
  status: 'Open' | 'In Progress' | 'Resolved';
  image_url: string | null;
  image_filename: string | null;
  is_demo: number;
  complaint_text: string;
  complaint_lang: 'en' | 'hi' | 'mr';
}

function ensureDirectories() {
  if (!fs.existsSync(UPLOADS_DIR)) {
    fs.mkdirSync(UPLOADS_DIR, { recursive: true });
  }
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(DB_PATH)) {
    fs.writeFileSync(DB_PATH, JSON.stringify([], null, 2), 'utf-8');
  }
}

function getDemoReports(): StoredReport[] {
  const now = Date.now();
  return [
    {
      id: 'demo-dombivli-01',
      created_at: new Date(now - 2 * 3600 * 1000).toISOString(),
      latitude: 19.2189,
      longitude: 73.0862,
      location_label: 'Phadke Road, Dombivli East',
      note: 'Water has been gushing near the road curb since early morning.',
      category: 'pipe_leak',
      urgency: 'high',
      ai_reason: 'Heavy water flow erupting from a broken road pipe causes significant water waste and road hazard.',
      safety_tip: 'Avoid walking or parking close to the undermined asphalt and keep electrical items clear of pooling water.',
      status: 'Open',
      image_url: '/src/assets/images/demo_pipe_leak_1798632838098.jpg',
      image_filename: null,
      is_demo: 1,
      complaint_lang: 'en',
      complaint_text:
        'Subject: Request to inspect Pipe Leak (High)\n\nDear Sir / Madam,\n\nI am writing to report a heavy water pipe leak near Phadke Road, Dombivli East (19.21890, 73.08620). Heavy water flow is pooling across the street.\n\nThank you,\nA local resident',
    },
    {
      id: 'demo-dombivli-02',
      created_at: new Date(now - 6 * 3600 * 1000).toISOString(),
      latitude: 19.2124,
      longitude: 73.0915,
      location_label: 'Tilak Nagar Lane, Dombivli East',
      note: 'Missing concrete cover right outside the residential compound gate.',
      category: 'open_drain',
      urgency: 'high',
      ai_reason: 'An uncovered drainage trench runs directly across a pedestrian walkway where someone could fall.',
      safety_tip: 'Do not step near the cracked concrete edges; keep children away and mark the opening visibly until covered.',
      status: 'In Progress',
      image_url: '/src/assets/images/demo_open_drain_1798632838630.jpg',
      image_filename: null,
      is_demo: 1,
      complaint_lang: 'en',
      complaint_text:
        'Subject: Request to inspect Open Drain (High)\n\nDear Sir / Madam,\n\nAn uncovered drainage pit poses a fall hazard along the walkway in Tilak Nagar Lane (19.21240, 73.09150). Please arrange a replacement slab urgently.\n\nThank you,\nA local resident',
    },
    {
      id: 'demo-dombivli-03',
      created_at: new Date(now - 20 * 3600 * 1000).toISOString(),
      latitude: 19.2248,
      longitude: 73.0794,
      location_label: 'Station Road, Dombivli West',
      note: 'Roadside grate is clogged with leaves and plastic; water backs up after rain.',
      category: 'drain_overflow',
      urgency: 'medium',
      ai_reason: 'Blocked storm drain grating is causing steady stagnant pooling along the curb without immediate severe flooding.',
      safety_tip: 'Steer clear of stagnant gutter water and avoid trying to clear sharp debris bare-handed.',
      status: 'Open',
      image_url: '/src/assets/images/demo_drain_overflow_1798632840268.jpg',
      image_filename: null,
      is_demo: 1,
      complaint_lang: 'en',
      complaint_text:
        'Subject: Request to inspect Drain Overflow (Medium)\n\nDear Sir / Madam,\n\nA clogged roadside grate on Station Road, Dombivli West (19.22480, 73.07940) is causing stagnant water to collect.\n\nThank you,\nA local resident',
    },
    {
      id: 'demo-dombivli-04',
      created_at: new Date(now - 36 * 3600 * 1000).toISOString(),
      latitude: 19.2055,
      longitude: 73.0962,
      location_label: 'MIDC Canal Steps, Dombivli',
      note: 'Plastic bottles collecting along the concrete embankment steps.',
      category: 'water_body_garbage',
      urgency: 'low',
      ai_reason: 'Visible plastic litter has accumulated along the canal edge and steps, though water flow is currently unobstructed.',
      safety_tip: 'Do not climb down slippery embankment steps alone to remove waste.',
      status: 'Resolved',
      image_url: '/src/assets/images/demo_water_garbage_1798632841002.jpg',
      image_filename: null,
      is_demo: 1,
      complaint_lang: 'en',
      complaint_text:
        'Subject: Request to inspect Garbage in Water Body (Low)\n\nDear Sir / Madam,\n\nPlease schedule routine cleanup for plastic litter along the canal steps near MIDC Dombivli (19.20550, 73.09620).\n\nThank you,\nA local resident',
    },
  ];
}

function readReports(): StoredReport[] {
  ensureDirectories();
  try {
    const raw = fs.readFileSync(DB_PATH, 'utf-8');
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as StoredReport[]) : [];
  } catch {
    return [];
  }
}

function writeReports(reports: StoredReport[]) {
  ensureDirectories();
  const tmpPath = `${DB_PATH}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(reports, null, 2), 'utf-8');
  fs.renameSync(tmpPath, DB_PATH);
}

function seedInitialDemoIfEmpty() {
  const existing = readReports();
  if (existing.length === 0) {
    writeReports(getDemoReports());
  }
}

const URGENCY_RANK: Record<string, number> = { high: 0, medium: 1, low: 2 };

function sortReports(reports: StoredReport[]): StoredReport[] {
  return [...reports].sort((a, b) => {
    const rankDiff = (URGENCY_RANK[a.urgency] ?? 3) - (URGENCY_RANK[b.urgency] ?? 3);
    if (rankDiff !== 0) return rankDiff;
    return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
  });
}

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

async function analyzeWithGemini(
  imageBase64: string,
  mimeType: string,
  note: string,
) {
  const ai = getGeminiClient();
  if (!ai) {
    throw new Error('GEMINI_API_KEY is not configured on the server.');
  }

  const model = process.env.GEMINI_MODEL?.trim() || 'gemini-helium';

  const systemInstruction = `You are FixFlow, a careful civic triage assistant for SDG 6 (Clean Water and Sanitation).
Analyze the uploaded photo and optional citizen note to classify water leak and drainage issues.

Urgency rules (apply strictly):
- "high": heavy water flow, sewage on a road or near homes, open drain where someone could fall
- "medium": steady leak or blocked drain without immediate danger
- "low": minor drip or small amount of litter

Relevance rule:
- Set "is_relevant" to true ONLY if the image clearly shows a water leak, broken pipe, drain overflow, open/uncovered drain or manhole, sewage pooling, blocked gutter, or garbage inside/alongside a water body or drainage canal.
- If the photo is unrelated (e.g., selfie, food, indoor room without leak, pet, blank screen, screenshot of text), set "is_relevant" to false, category to "other", urgency to "low", explain politely in "reason", and give a brief retry hint in "safety_tip".

Safety & accuracy rule:
- NEVER claim or speculate whether water is safe or unsafe to drink from a photo.
- Keep "reason" concise (1–2 sentences) and strictly grounded in visible evidence.
- Keep "safety_tip" practical, short (1–2 sentences), and cautious.`;

  const userPrompt = note.trim()
    ? `Analyze this photo for FixFlow. Optional citizen note: "${note.trim()}"`
    : 'Analyze this photo for FixFlow.';

  const interaction = await ai.interactions.create({
    model,
    store: false,
    system_instruction: systemInstruction,
    input: [
      {
        type: 'image',
        mime_type: mimeType,
        data: imageBase64,
      },
      {
        type: 'text',
        text: userPrompt,
      },
    ],
    response_format: {
      type: 'text',
      mime_type: 'application/json',
      schema: {
        type: 'object',
        properties: {
          is_relevant: {
            type: 'boolean',
            description: 'True only if the photo depicts a water leak, drain problem, sewage, or water-body garbage.',
          },
          category: {
            type: 'string',
            enum: ['pipe_leak', 'drain_overflow', 'open_drain', 'water_body_garbage', 'other'],
          },
          urgency: {
            type: 'string',
            enum: ['low', 'medium', 'high'],
          },
          reason: {
            type: 'string',
            description: 'One or two plain sentences describing what is visible and why this urgency was assigned.',
          },
          safety_tip: {
            type: 'string',
            description: 'Short practical safety advice for nearby residents without claiming drinkability.',
          },
        },
        required: ['is_relevant', 'category', 'urgency', 'reason', 'safety_tip'],
      },
    },
  });

  const rawText = interaction.output_text?.trim();
  if (!rawText) {
    throw new Error('The AI service returned an empty response. Please try again.');
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    throw new Error('The AI service returned invalid JSON. Please retry the analysis.');
  }

  if (!parsed || typeof parsed !== 'object') {
    throw new Error('The AI response format was unexpected. Please retry.');
  }

  const record = parsed as Record<string, unknown>;
  if (
    typeof record.is_relevant !== 'boolean' ||
    typeof record.category !== 'string' ||
    !ALLOWED_CATEGORIES.has(record.category) ||
    typeof record.urgency !== 'string' ||
    !ALLOWED_URGENCIES.has(record.urgency) ||
    typeof record.reason !== 'string' ||
    typeof record.safety_tip !== 'string'
  ) {
    throw new Error('The AI response missed required classification fields. Please retry.');
  }

  return {
    is_relevant: record.is_relevant,
    category: record.category as StoredReport['category'],
    urgency: record.urgency as StoredReport['urgency'],
    reason: record.reason.trim(),
    safety_tip: record.safety_tip.trim(),
  };
}

async function startServer() {
  ensureDirectories();
  seedInitialDemoIfEmpty();

  const app = express();
  app.use(express.json({ limit: '10mb' }));

  // Safely serve uploaded images with strict filename regex
  app.get('/api/uploads/:filename', (req, res) => {
    const filename = req.params.filename;
    if (!/^[a-f0-9-]+\.(jpg|png)$/i.test(filename)) {
      res.status(400).json({ error: 'Invalid filename.' });
      return;
    }
    const fullPath = path.join(UPLOADS_DIR, filename);
    if (!fs.existsSync(fullPath)) {
      res.status(404).json({ error: 'Image not found.' });
      return;
    }
    res.sendFile(fullPath);
  });

  // Analyze uploaded photo via server-side Gemini Interactions API
  app.post('/api/analyze', async (req, res) => {
    try {
      const { imageBase64, mimeType, note } = req.body ?? {};

      if (typeof imageBase64 !== 'string' || imageBase64.length === 0) {
        res.status(400).json({ error: 'Please upload a JPG or PNG photo first.' });
        return;
      }

      if (typeof mimeType !== 'string' || !ALLOWED_MIME_TYPES.has(mimeType)) {
        res.status(400).json({ error: 'Only JPG and PNG images are supported.' });
        return;
      }

      const cleanBase64 = imageBase64.replace(/^data:image\/[a-zA-Z]+;base64,/, '');
      const decodedBuffer = Buffer.from(cleanBase64, 'base64');

      if (decodedBuffer.length === 0 || decodedBuffer.length > MAX_UPLOAD_BYTES) {
        res.status(400).json({ error: 'Image must be smaller than 5 MB.' });
        return;
      }

      const safeNote = typeof note === 'string' ? note.slice(0, 600) : '';
      const result = await analyzeWithGemini(cleanBase64, mimeType, safeNote);
      res.json(result);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unable to analyze the image right now.';
      console.error('Analyze error:', err);
      const isKeyError =
        /API_KEY_INVALID|PERMISSION_DENIED|GEMINI_API_KEY/i.test(message);
      const isQuotaError = /RESOURCE_EXHAUSTED|429/i.test(message);
      res.status(isQuotaError ? 429 : isKeyError ? 503 : 502).json({
        error: isKeyError
          ? 'The AI service is not configured yet. Please check Settings > Secrets.'
          : isQuotaError
            ? 'The AI service quota has been reached. Please wait a moment and retry.'
            : message,
      });
    }
  });

  // List reports with optional filters
  app.get('/api/reports', (req, res) => {
    const reports = readReports();
    const urgencyFilter = typeof req.query.urgency === 'string' ? req.query.urgency : 'all';
    const categoryFilter = typeof req.query.category === 'string' ? req.query.category : 'all';
    const statusFilter = typeof req.query.status === 'string' ? req.query.status : 'all';
    const sourceFilter = typeof req.query.source === 'string' ? req.query.source : 'all';

    const filtered = reports.filter((r) => {
      if (urgencyFilter !== 'all' && r.urgency !== urgencyFilter) return false;
      if (categoryFilter !== 'all' && r.category !== categoryFilter) return false;
      if (statusFilter !== 'all' && r.status !== statusFilter) return false;
      if (sourceFilter === 'demo' && r.is_demo !== 1) return false;
      if (sourceFilter === 'real' && r.is_demo !== 0) return false;
      return true;
    });

    res.json(sortReports(filtered));
  });

  // Save a new citizen report
  app.post('/api/reports', (req, res) => {
    try {
      const body = req.body ?? {};
      const lat = Number(body.latitude);
      const lng = Number(body.longitude);

      if (!Number.isFinite(lat) || !Number.isFinite(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180) {
        res.status(400).json({ error: 'Please pick a valid location on the map before saving.' });
        return;
      }

      if (body.is_relevant === false) {
        res.status(400).json({ error: 'Irrelevant photos cannot be saved. Please upload a water leak or drain photo.' });
        return;
      }

      const category = typeof body.category === 'string' && ALLOWED_CATEGORIES.has(body.category)
        ? (body.category as StoredReport['category'])
        : null;
      const urgency = typeof body.urgency === 'string' && ALLOWED_URGENCIES.has(body.urgency)
        ? (body.urgency as StoredReport['urgency'])
        : null;

      if (!category || !urgency) {
        res.status(400).json({ error: 'Valid category and urgency are required.' });
        return;
      }

      let imageFilename: string | null = null;
      let imageUrl: string | null = null;

      if (typeof body.imageBase64 === 'string' && body.imageBase64.length > 0) {
        const mimeType = typeof body.mimeType === 'string' ? body.mimeType : '';
        if (!ALLOWED_MIME_TYPES.has(mimeType)) {
          res.status(400).json({ error: 'Only JPG and PNG images are supported.' });
          return;
        }
        const cleanBase64 = body.imageBase64.replace(/^data:image\/[a-zA-Z]+;base64,/, '');
        const buffer = Buffer.from(cleanBase64, 'base64');
        if (buffer.length > MAX_UPLOAD_BYTES) {
          res.status(400).json({ error: 'Image must be smaller than 5 MB.' });
          return;
        }
        const ext = mimeType === 'image/png' ? 'png' : 'jpg';
        imageFilename = `${crypto.randomUUID()}.${ext}`;
        fs.writeFileSync(path.join(UPLOADS_DIR, imageFilename), buffer);
        imageUrl = `/api/uploads/${imageFilename}`;
      }

      const complaintLang =
        typeof body.complaint_lang === 'string' && ALLOWED_LANGS.has(body.complaint_lang)
          ? (body.complaint_lang as StoredReport['complaint_lang'])
          : 'en';

      const newReport: StoredReport = {
        id: `rpt-${crypto.randomUUID().slice(0, 8)}`,
        created_at: new Date().toISOString(),
        latitude: lat,
        longitude: lng,
        location_label:
          typeof body.location_label === 'string' && body.location_label.trim()
            ? body.location_label.trim().slice(0, 120)
            : `Dombivli / Mumbai (${lat.toFixed(4)}, ${lng.toFixed(4)})`,
        note: typeof body.note === 'string' ? body.note.trim().slice(0, 600) : '',
        category,
        urgency,
        ai_reason: typeof body.ai_reason === 'string' ? body.ai_reason.trim().slice(0, 600) : '',
        safety_tip: typeof body.safety_tip === 'string' ? body.safety_tip.trim().slice(0, 400) : '',
        status: 'Open',
        image_url: imageUrl,
        image_filename: imageFilename,
        is_demo: 0,
        complaint_text: typeof body.complaint_text === 'string' ? body.complaint_text.slice(0, 4000) : '',
        complaint_lang: complaintLang,
      };

      const reports = readReports();
      reports.unshift(newReport);
      writeReports(reports);
      res.status(201).json(newReport);
    } catch (err) {
      console.error('Save report error:', err);
      res.status(500).json({ error: 'Could not save the report. Please try again.' });
    }
  });

  // Update report status
  app.patch('/api/reports/:id', (req, res) => {
    const { id } = req.params;
    const { status } = req.body ?? {};
    if (typeof status !== 'string' || !ALLOWED_STATUSES.has(status)) {
      res.status(400).json({ error: 'Status must be Open, In Progress, or Resolved.' });
      return;
    }

    const reports = readReports();
    const index = reports.findIndex((r) => r.id === id);
    if (index === -1) {
      res.status(404).json({ error: 'Report not found.' });
      return;
    }

    reports[index] = { ...reports[index], status: status as StoredReport['status'] };
    writeReports(reports);
    res.json(reports[index]);
  });

  // Delete an individual report
  app.delete('/api/reports/:id', (req, res) => {
    const { id } = req.params;
    const reports = readReports();
    const target = reports.find((r) => r.id === id);
    if (!target) {
      res.status(404).json({ error: 'Report not found.' });
      return;
    }

    if (target.image_filename && /^[a-f0-9-]+\.(jpg|png)$/i.test(target.image_filename)) {
      const fullPath = path.join(UPLOADS_DIR, target.image_filename);
      if (fs.existsSync(fullPath)) {
        fs.unlinkSync(fullPath);
      }
    }

    writeReports(reports.filter((r) => r.id !== id));
    res.json({ deleted: id });
  });

  // Load demo data
  app.post('/api/demo/load', (_req, res) => {
    const reports = readReports();
    const existingIds = new Set(reports.map((r) => r.id));
    const toAdd = getDemoReports().filter((d) => !existingIds.has(d.id));
    const updated = sortReports([...reports, ...toAdd]);
    writeReports(updated);
    res.json({ added: toAdd.length, reports: updated });
  });

  // Clear all demo data
  app.delete('/api/demo', (_req, res) => {
    const reports = readReports();
    const remaining = reports.filter((r) => r.is_demo !== 1);
    const removed = reports.length - remaining.length;
    writeReports(remaining);
    res.json({ removed, reports: sortReports(remaining) });
  });

  // Mount Vite middleware in development or serve built dist/ in production
  if (process.env.NODE_ENV === 'production') {
    const distDir = path.join(ROOT_DIR, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`FixFlow server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start FixFlow server:', err);
  process.exit(1);
});
