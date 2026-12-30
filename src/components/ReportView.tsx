import React, { useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Check,
  Copy,
  Download,
  Loader2,
  MapPin,
  RotateCcw,
  Save,
  Upload,
} from 'lucide-react';
import LeafletMap from './LeafletMap';
import { generateComplaintDraft } from '../lib/templates';
import {
  CATEGORY_LABELS,
  CATEGORY_OPTIONS,
  URGENCY_COLORS,
  URGENCY_LABELS,
  URGENCY_OPTIONS,
  type AnalysisResult,
  type ComplaintLanguage,
  type IssueCategory,
  type ReportRecord,
  type UrgencyLevel,
} from '../types';

const MAX_BYTES = 5 * 1024 * 1024;

interface ReportViewProps {
  onReportSaved: (report: ReportRecord) => void;
  onGoDashboard: () => void;
}

export default function ReportView({ onReportSaved, onGoDashboard }: ReportViewProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [imageBase64, setImageBase64] = useState<string | null>(null);
  const [imagePreviewUrl, setImagePreviewUrl] = useState<string | null>(null);
  const [imageMimeType, setImageMimeType] = useState<'image/jpeg' | 'image/png' | null>(null);
  const [fileName, setFileName] = useState<string>('');
  const [fileError, setFileError] = useState<string>('');

  const [location, setLocation] = useState<[number, number] | null>(null);
  const [locationLabel, setLocationLabel] = useState<string>('');
  const [note, setNote] = useState<string>('');

  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analyzeError, setAnalyzeError] = useState<string>('');
  const [analysis, setAnalysis] = useState<AnalysisResult | null>(null);

  const [editedCategory, setEditedCategory] = useState<IssueCategory>('other');
  const [editedUrgency, setEditedUrgency] = useState<UrgencyLevel>('medium');

  const [language, setLanguage] = useState<ComplaintLanguage>('en');
  const [customDraft, setCustomDraft] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const [isSaving, setIsSaving] = useState(false);
  const [saveError, setSaveError] = useState<string>('');
  const [savedReport, setSavedReport] = useState<ReportRecord | null>(null);

  const autoDraft = useMemo(() => {
    if (!analysis || !analysis.is_relevant || !location) return '';
    return generateComplaintDraft({
      language,
      category: editedCategory,
      urgency: editedUrgency,
      latitude: location[0],
      longitude: location[1],
      reason: analysis.reason,
      note,
    });
  }, [analysis, language, editedCategory, editedUrgency, location, note]);

  const draftText = customDraft !== null ? customDraft : autoDraft;

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    processFile(file);
  }

  function processFile(file: File) {
    setFileError('');
    setAnalyzeError('');
    setSaveError('');
    setSavedReport(null);
    setAnalysis(null);
    setCustomDraft(null);

    if (file.type !== 'image/jpeg' && file.type !== 'image/png') {
      setFileError('Please upload a JPG or PNG image.');
      return;
    }

    if (file.size > MAX_BYTES) {
      setFileError('This image is larger than 5 MB. Please choose a smaller photo.');
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      setImagePreviewUrl(result);
      setImageBase64(result);
      setImageMimeType(file.type as 'image/jpeg' | 'image/png');
      setFileName(file.name);
    };
    reader.onerror = () => {
      setFileError('Could not read the selected image. Please try again.');
    };
    reader.readAsDataURL(file);
  }

  async function handleAnalyze() {
    if (!imageBase64 || !imageMimeType) {
      setFileError('Please upload a JPG or PNG photo first.');
      return;
    }

    setIsAnalyzing(true);
    setAnalyzeError('');
    setSaveError('');
    setAnalysis(null);
    setCustomDraft(null);
    setSavedReport(null);

    try {
      const res = await fetch('/api/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          imageBase64,
          mimeType: imageMimeType,
          note,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error || 'Could not analyze this photo. Please retry.');
      }

      const result = data as AnalysisResult;
      setAnalysis(result);
      setEditedCategory(result.category);
      setEditedUrgency(result.urgency);
    } catch (err) {
      setAnalyzeError(
        err instanceof Error
          ? err.message
          : 'Could not reach the AI service right now. Please try again.',
      );
    } finally {
      setIsAnalyzing(false);
    }
  }

  function handleLanguageSwitch(nextLang: ComplaintLanguage) {
    setLanguage(nextLang);
    setCustomDraft(null);
  }

  function handleResetTemplate() {
    setCustomDraft(null);
  }

  async function handleCopyDraft() {
    if (!draftText) return;
    try {
      await navigator.clipboard.writeText(draftText);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setSaveError('Clipboard access was blocked. You can still select and copy the text manually.');
    }
  }

  function handleDownloadDraft() {
    if (!draftText) return;
    const blob = new Blob([draftText], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `fixflow-complaint-${language}.txt`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }

  async function handleSaveReport() {
    setSaveError('');

    if (!location) {
      setSaveError('Please click on the map to pick a location before saving.');
      return;
    }

    if (!analysis) {
      setSaveError('Please analyze the uploaded photo first.');
      return;
    }

    if (!analysis.is_relevant) {
      setSaveError('This photo does not appear to show a water leak or drain issue and cannot be saved.');
      return;
    }

    setIsSaving(true);
    try {
      const res = await fetch('/api/reports', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          latitude: location[0],
          longitude: location[1],
          location_label: locationLabel.trim(),
          note: note.trim(),
          category: editedCategory,
          urgency: editedUrgency,
          ai_reason: analysis.reason,
          safety_tip: analysis.safety_tip,
          is_relevant: analysis.is_relevant,
          imageBase64,
          mimeType: imageMimeType,
          complaint_text: draftText,
          complaint_lang: language,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error || 'Could not save report. Please try again.');
      }

      const saved = data as ReportRecord;
      setSavedReport(saved);
      onReportSaved(saved);
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : 'Unable to save report.');
    } finally {
      setIsSaving(false);
    }
  }

  function handleResetForm() {
    setImageBase64(null);
    setImagePreviewUrl(null);
    setImageMimeType(null);
    setFileName('');
    setFileError('');
    setLocation(null);
    setLocationLabel('');
    setNote('');
    setAnalysis(null);
    setAnalyzeError('');
    setCustomDraft(null);
    setSaveError('');
    setSavedReport(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  }

  const canSave = Boolean(analysis?.is_relevant && location && !isSaving);

  return (
    <div className="max-w-6xl mx-auto px-6 py-8">
      <div className="max-w-2xl mb-8">
        <h1 className="text-3xl font-semibold tracking-tight text-slate-900 [text-wrap:balance]">
          Report a water leak or drain hazard
        </h1>
        <p className="mt-2 text-base text-slate-600 leading-relaxed">
          Upload a photo and pin the spot on the map. FixFlow reviews urgency, lets you confirm the details, and prepares an editable complaint draft in English, Hindi, or Marathi.
        </p>
      </div>

      {savedReport && (
        <div className="mb-8 rounded-lg border border-emerald-200 bg-emerald-50/70 p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <p className="text-sm font-semibold text-emerald-900">
              Report saved to dashboard ({savedReport.id})
            </p>
            <p className="text-sm text-emerald-800 mt-0.5">
              {CATEGORY_LABELS[savedReport.category]} · {URGENCY_LABELS[savedReport.urgency]} urgency · {savedReport.latitude.toFixed(4)}, {savedReport.longitude.toFixed(4)}
            </p>
          </div>
          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={handleResetForm}
              className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Report another
            </button>
            <button
              type="button"
              onClick={onGoDashboard}
              className="px-4 py-2 text-sm font-medium text-white bg-cyan-700 rounded-lg hover:bg-cyan-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Open Dashboard
            </button>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left Column: Photo + Location */}
        <div className="lg:col-span-6 space-y-6">
          <section className="rounded-xl border border-slate-200 bg-white p-6">
            <div className="flex items-baseline justify-between gap-4 mb-4">
              <h2 className="text-base font-semibold text-slate-900">1. Upload photo</h2>
              <span className="text-xs text-slate-500">JPG or PNG · max 5 MB</span>
            </div>

            <div
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                const dropped = e.dataTransfer.files?.[0];
                if (dropped) processFile(dropped);
              }}
              className="rounded-lg border border-dashed border-slate-300 bg-slate-50/70 p-4 text-center"
            >
              {imagePreviewUrl ? (
                <div className="space-y-3">
                  <div className="relative w-full aspect-[4/3] rounded-md overflow-hidden bg-slate-200">
                    <img
                      src={imagePreviewUrl}
                      alt="Uploaded issue preview"
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="flex items-center justify-between gap-3 text-xs text-slate-600">
                    <span className="truncate">{fileName}</span>
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="font-medium text-cyan-700 hover:text-cyan-800 whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      Change photo
                    </button>
                  </div>
                </div>
              ) : (
                <div className="py-10">
                  <Upload className="w-6 h-6 text-slate-400 mx-auto mb-3" />
                  <p className="text-sm font-medium text-slate-700">
                    Drop a photo here, or choose a file
                  </p>
                  <p className="text-xs text-slate-500 mt-1">
                    Pipe leaks, overflowing drains, open manholes, or canal litter
                  </p>
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="mt-4 px-4 py-2 text-sm font-medium text-slate-800 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors cursor-pointer"
                  >
                    Select image
                  </button>
                </div>
              )}
              <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/png"
                onChange={handleFileChange}
                className="sr-only"
              />
            </div>

            {fileError && (
              <p className="mt-3 text-sm text-red-700 flex items-start gap-2">
                <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
                <span>{fileError}</span>
              </p>
            )}

            <div className="mt-5">
              <label htmlFor="report-note" className="block text-sm font-medium text-slate-700 mb-1.5">
                Optional note
              </label>
              <textarea
                id="report-note"
                rows={2}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Example: Water has been flowing near the bus stop since morning."
                maxLength={600}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-cyan-600/30 focus:border-cyan-600"
              />
            </div>

            <div className="mt-5 flex items-center justify-between gap-4">
              <p className="text-xs text-slate-500">
                FixFlow cannot judge whether water is safe to drink from a photo.
              </p>
              <button
                type="button"
                onClick={handleAnalyze}
                disabled={!imageBase64 || isAnalyzing}
                className="px-4 py-2.5 text-sm font-medium text-white bg-cyan-700 rounded-lg hover:bg-cyan-800 disabled:opacity-50 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 flex items-center gap-2 cursor-pointer"
              >
                {isAnalyzing && <Loader2 className="w-4 h-4 animate-spin" />}
                <span>{isAnalyzing ? 'Analyzing…' : analysis ? 'Re-analyze photo' : 'Analyze photo'}</span>
              </button>
            </div>

            {analyzeError && (
              <div className="mt-4 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-800 flex items-start justify-between gap-3">
                <div className="flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
                  <span>{analyzeError}</span>
                </div>
                <button
                  type="button"
                  onClick={handleAnalyze}
                  className="font-medium text-red-900 underline whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Retry
                </button>
              </div>
            )}
          </section>

          <section className="rounded-xl border border-slate-200 bg-white p-6">
            <div className="flex items-baseline justify-between gap-4 mb-3">
              <h2 className="text-base font-semibold text-slate-900">2. Pin location on map</h2>
              {location ? (
                <span className="text-xs font-mono tabular-nums text-cyan-800">
                  {location[0].toFixed(5)}, {location[1].toFixed(5)}
                </span>
              ) : (
                <span className="text-xs text-amber-700 font-medium">Required before saving</span>
              )}
            </div>
            <p className="text-sm text-slate-600 mb-3">
              Click anywhere on the map (centered on Dombivli / Mumbai) to mark the exact spot.
            </p>

            <LeafletMap
              mode="picker"
              selectedLocation={location}
              onSelectLocation={(coords) => {
                setLocation(coords);
                setSaveError('');
              }}
              heightClass="h-[320px]"
            />

            <div className="mt-4">
              <label htmlFor="location-label" className="block text-sm font-medium text-slate-700 mb-1.5">
                Area or landmark (optional)
              </label>
              <div className="relative">
                <MapPin className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="location-label"
                  type="text"
                  value={locationLabel}
                  onChange={(e) => setLocationLabel(e.target.value)}
                  placeholder="Example: Near Phadke Road signal, Dombivli East"
                  maxLength={120}
                  className="w-full rounded-lg border border-slate-300 bg-white pl-9 pr-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-cyan-600/30 focus:border-cyan-600"
                />
              </div>
            </div>
          </section>
        </div>

        {/* Right Column: Review + Complaint Draft + Save */}
        <div className="lg:col-span-6 space-y-6">
          <section className="rounded-xl border border-slate-200 bg-white p-6">
            <h2 className="text-base font-semibold text-slate-900 mb-1">
              3. Review analysis before saving
            </h2>
            <p className="text-sm text-slate-600 mb-5">
              You can adjust the suggested category or urgency level before saving your report.
            </p>

            {!analysis && !isAnalyzing && (
              <div className="rounded-lg border border-slate-200 bg-slate-50 px-5 py-10 text-center">
                <p className="text-sm font-medium text-slate-700">No analysis yet</p>
                <p className="text-xs text-slate-500 mt-1 max-w-xs mx-auto">
                  Upload a JPG or PNG photo and select Analyze photo to view urgency, reasoning, and safety guidance.
                </p>
              </div>
            )}

            {isAnalyzing && (
              <div className="rounded-lg border border-slate-200 bg-slate-50 px-5 py-10 text-center">
                <Loader2 className="w-5 h-5 text-cyan-700 animate-spin mx-auto mb-2" />
                <p className="text-sm font-medium text-slate-700">Inspecting photo for leaks and drain hazards…</p>
              </div>
            )}

            {analysis && !analysis.is_relevant && (
              <div className="rounded-lg border border-amber-300 bg-amber-50 p-5 space-y-2">
                <p className="text-sm font-semibold text-amber-950">
                  Please upload a relevant water or drain photo
                </p>
                <p className="text-sm text-amber-900 leading-relaxed">{analysis.reason}</p>
                <p className="text-xs text-amber-800">{analysis.safety_tip}</p>
                <p className="text-xs font-medium text-amber-950 pt-1">
                  Saving is disabled for unrelated photos. Try uploading a clear photo of a pipe leak, open drain, overflowing gutter, or canal garbage.
                </p>
              </div>
            )}

            {analysis && analysis.is_relevant && (
              <div className="space-y-5">
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm border-b border-slate-100 pb-4">
                  <span
                    className="font-semibold"
                    style={{ color: URGENCY_COLORS[editedUrgency] }}
                  >
                    {URGENCY_LABELS[editedUrgency]} urgency
                  </span>
                  <span className="text-slate-300" aria-hidden="true">·</span>
                  <span className="text-slate-800 font-medium">{CATEGORY_LABELS[editedCategory]}</span>
                  <span className="text-slate-300" aria-hidden="true">·</span>
                  <span className="text-slate-500 text-xs">
                    AI suggested: {CATEGORY_LABELS[analysis.category]} ({URGENCY_LABELS[analysis.urgency]})
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="override-category" className="block text-xs font-medium text-slate-600 mb-1.5">
                      Category (editable)
                    </label>
                    <select
                      id="override-category"
                      value={editedCategory}
                      onChange={(e) => {
                        setEditedCategory(e.target.value as IssueCategory);
                        setCustomDraft(null);
                      }}
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-cyan-600/30 focus:border-cyan-600"
                    >
                      {CATEGORY_OPTIONS.map((opt) => (
                        <option key={opt} value={opt}>
                          {CATEGORY_LABELS[opt]}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label htmlFor="override-urgency" className="block text-xs font-medium text-slate-600 mb-1.5">
                      Urgency level (editable)
                    </label>
                    <select
                      id="override-urgency"
                      value={editedUrgency}
                      onChange={(e) => {
                        setEditedUrgency(e.target.value as UrgencyLevel);
                        setCustomDraft(null);
                      }}
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-cyan-600/30 focus:border-cyan-600"
                    >
                      {URGENCY_OPTIONS.map((opt) => (
                        <option key={opt} value={opt}>
                          {URGENCY_LABELS[opt]}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <dl className="space-y-3 pt-1">
                  <div>
                    <dt className="text-xs font-medium text-slate-500">Reason</dt>
                    <dd className="text-sm text-slate-800 mt-0.5 leading-relaxed">{analysis.reason}</dd>
                  </div>
                  <div>
                    <dt className="text-xs font-medium text-slate-500">Safety tip</dt>
                    <dd className="text-sm text-slate-800 mt-0.5 leading-relaxed">{analysis.safety_tip}</dd>
                  </div>
                </dl>
              </div>
            )}
          </section>

          <section className="rounded-xl border border-slate-200 bg-white p-6">
            <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
              <div>
                <h2 className="text-base font-semibold text-slate-900">4. Complaint draft</h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Prepared locally from templates. Edit before copying or downloading.
                </p>
              </div>

              <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg shrink-0">
                {(
                  [
                    { id: 'en', label: 'English' },
                    { id: 'hi', label: 'हिन्दी' },
                    { id: 'mr', label: 'मराठी' },
                  ] as const
                ).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleLanguageSwitch(item.id)}
                    className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      language === item.id
                        ? 'bg-white text-slate-900 shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>

            {analysis?.is_relevant && location ? (
              <>
                <textarea
                  value={draftText}
                  onChange={(e) => setCustomDraft(e.target.value)}
                  rows={12}
                  aria-label="Editable complaint draft text"
                  className="w-full rounded-lg border border-slate-300 bg-slate-50/40 px-3.5 py-3 text-sm text-slate-800 leading-relaxed focus:outline-none focus:bg-white focus:ring-2 focus:ring-cyan-600/30 focus:border-cyan-600"
                />
                <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={handleResetTemplate}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    Reset template
                  </button>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={handleCopyDraft}
                      className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                      {copied ? 'Copied' : 'Copy text'}
                    </button>
                    <button
                      type="button"
                      onClick={handleDownloadDraft}
                      className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" />
                      Download .txt
                    </button>
                  </div>
                </div>
              </>
            ) : (
              <div className="rounded-lg border border-slate-200 bg-slate-50 px-5 py-8 text-center">
                <p className="text-sm text-slate-600">
                  {!analysis?.is_relevant
                    ? 'Analyze a relevant water or drain photo first.'
                    : 'Click on the map to pin the location so coordinates can be added to your draft.'}
                </p>
              </div>
            )}

            {saveError && (
              <p className="mt-4 text-sm text-red-700 flex items-start gap-2">
                <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
                <span>{saveError}</span>
              </p>
            )}

            <div className="mt-6 pt-5 border-t border-slate-100 flex items-center justify-between gap-4">
              <p className="text-xs text-slate-500">
                {!location
                  ? 'Pin a map location to enable saving.'
                  : !analysis
                    ? 'Run analysis to enable saving.'
                    : !analysis.is_relevant
                      ? 'Saving blocked for irrelevant photo.'
                      : 'Ready to save locally to FixFlow.'}
              </p>
              <button
                type="button"
                onClick={handleSaveReport}
                disabled={!canSave}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 disabled:opacity-40 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {isSaving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                <span>{isSaving ? 'Saving…' : 'Save report'}</span>
              </button>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
