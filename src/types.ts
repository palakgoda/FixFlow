export type IssueCategory =
  | 'pipe_leak'
  | 'drain_overflow'
  | 'open_drain'
  | 'water_body_garbage'
  | 'other';

export type UrgencyLevel = 'high' | 'medium' | 'low';

export type ReportStatus = 'Open' | 'In Progress' | 'Resolved';

export type ComplaintLanguage = 'en' | 'hi' | 'mr';

export interface AnalysisResult {
  is_relevant: boolean;
  category: IssueCategory;
  urgency: UrgencyLevel;
  reason: string;
  safety_tip: string;
}

export interface ReportRecord {
  id: string;
  created_at: string;
  latitude: number;
  longitude: number;
  location_label: string;
  note: string;
  category: IssueCategory;
  urgency: UrgencyLevel;
  ai_reason: string;
  safety_tip: string;
  status: ReportStatus;
  image_url: string | null;
  image_filename: string | null;
  is_demo: number;
  complaint_text: string;
  complaint_lang: ComplaintLanguage;
}

export const DEFAULT_CENTER: [number, number] = [19.2183, 73.0867];

export const CATEGORY_LABELS: Record<IssueCategory, string> = {
  pipe_leak: 'Pipe Leak',
  drain_overflow: 'Drain Overflow',
  open_drain: 'Open Drain',
  water_body_garbage: 'Water Body Garbage',
  other: 'Other',
};

export const URGENCY_LABELS: Record<UrgencyLevel, string> = {
  high: 'High',
  medium: 'Medium',
  low: 'Low',
};

export const URGENCY_ORDER: Record<UrgencyLevel, number> = {
  high: 0,
  medium: 1,
  low: 2,
};

export const URGENCY_COLORS: Record<UrgencyLevel, string> = {
  high: '#DC2626',
  medium: '#D97706',
  low: '#16A34A',
};

export const STATUS_OPTIONS: ReportStatus[] = ['Open', 'In Progress', 'Resolved'];

export const CATEGORY_OPTIONS: IssueCategory[] = [
  'pipe_leak',
  'drain_overflow',
  'open_drain',
  'water_body_garbage',
  'other',
];

export const URGENCY_OPTIONS: UrgencyLevel[] = ['high', 'medium', 'low'];
