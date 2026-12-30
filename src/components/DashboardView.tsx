import { useMemo, useState } from 'react';
import {
  Check,
  Copy,
  Database,
  Download,
  Droplets,
  Trash2,
  X,
} from 'lucide-react';
import LeafletMap from './LeafletMap';
import {
  CATEGORY_LABELS,
  CATEGORY_OPTIONS,
  STATUS_OPTIONS,
  URGENCY_COLORS,
  URGENCY_LABELS,
  type ReportRecord,
  type ReportStatus,
  type UrgencyLevel,
} from '../types';

interface DashboardViewProps {
  reports: ReportRecord[];
  isLoading: boolean;
  onStatusChange: (id: string, status: ReportStatus) => Promise<void>;
  onDeleteReport: (id: string) => Promise<void>;
  onLoadDemo: () => Promise<void>;
  onClearDemo: () => Promise<void>;
  onGoReport: () => void;
}

export default function DashboardView({
  reports,
  isLoading,
  onStatusChange,
  onDeleteReport,
  onLoadDemo,
  onClearDemo,
  onGoReport,
}: DashboardViewProps) {
  const [urgencyFilter, setUrgencyFilter] = useState<'all' | UrgencyLevel>('all');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [sourceFilter, setSourceFilter] = useState<'all' | 'real' | 'demo'>('all');

  const [selectedReportId, setSelectedReportId] = useState<string | null>(null);
  const [confirmClearDemo, setConfirmClearDemo] = useState(false);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const selectedReport = useMemo(
    () => reports.find((r) => r.id === selectedReportId) ?? null,
    [reports, selectedReportId],
  );

  const metrics = useMemo(() => {
    return {
      total: reports.length,
      high: reports.filter((r) => r.urgency === 'high').length,
      medium: reports.filter((r) => r.urgency === 'medium').length,
      low: reports.filter((r) => r.urgency === 'low').length,
      open: reports.filter((r) => r.status === 'Open').length,
      inProgress: reports.filter((r) => r.status === 'In Progress').length,
      resolved: reports.filter((r) => r.status === 'Resolved').length,
      demoCount: reports.filter((r) => r.is_demo === 1).length,
    };
  }, [reports]);

  const filteredReports = useMemo(() => {
    return reports.filter((r) => {
      if (urgencyFilter !== 'all' && r.urgency !== urgencyFilter) return false;
      if (categoryFilter !== 'all' && r.category !== categoryFilter) return false;
      if (statusFilter !== 'all' && r.status !== statusFilter) return false;
      if (sourceFilter === 'demo' && r.is_demo !== 1) return false;
      if (sourceFilter === 'real' && r.is_demo !== 0) return false;
      return true;
    });
  }, [reports, urgencyFilter, categoryFilter, statusFilter, sourceFilter]);

  async function handleLoadDemoClick() {
    setBusyAction('load-demo');
    try {
      await onLoadDemo();
    } finally {
      setBusyAction(null);
    }
  }

  async function handleClearDemoConfirm() {
    setBusyAction('clear-demo');
    try {
      await onClearDemo();
      setConfirmClearDemo(false);
      if (selectedReport?.is_demo === 1) {
        setSelectedReportId(null);
      }
    } finally {
      setBusyAction(null);
    }
  }

  async function handleDeleteSingle(id: string) {
    setBusyAction(`del-${id}`);
    try {
      await onDeleteReport(id);
      if (selectedReportId === id) {
        setSelectedReportId(null);
      }
    } finally {
      setBusyAction(null);
    }
  }

  async function handleCopyComplaint(report: ReportRecord) {
    if (!report.complaint_text) return;
    try {
      await navigator.clipboard.writeText(report.complaint_text);
      setCopiedId(report.id);
      window.setTimeout(() => setCopiedId(null), 2000);
    } catch {
      // ignore clipboard errors gracefully
    }
  }

  function handleDownloadComplaint(report: ReportRecord) {
    if (!report.complaint_text) return;
    const blob = new Blob([report.complaint_text], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `fixflow-${report.id}.txt`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }

  return (
    <div className="max-w-7xl mx-auto px-6 py-8">
      {/* Header Row */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-6">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight text-slate-900">
            Priority dashboard
          </h1>
          <p className="mt-1.5 text-sm text-slate-600">
            Dombivli / Mumbai service area · Review reported leaks and drains ordered by urgency.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleLoadDemoClick}
            disabled={busyAction === 'load-demo'}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Database className="w-3.5 h-3.5" />
            {busyAction === 'load-demo' ? 'Loading…' : 'Load demo data'}
          </button>

          {!confirmClearDemo ? (
            <button
              type="button"
              onClick={() => setConfirmClearDemo(true)}
              disabled={metrics.demoCount === 0}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Clear demo data
            </button>
          ) : (
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={handleClearDemoConfirm}
                disabled={busyAction === 'clear-demo'}
                className="px-3 py-2 text-xs font-medium text-white bg-red-600 rounded-lg hover:bg-red-700 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {busyAction === 'clear-demo' ? 'Clearing…' : `Remove ${metrics.demoCount} demo`}
              </button>
              <button
                type="button"
                onClick={() => setConfirmClearDemo(false)}
                className="px-2.5 py-2 text-xs font-medium text-slate-600 hover:text-slate-900 whitespace-nowrap shrink-0 cursor-pointer"
              >
                Cancel
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Summary Metrics Strip */}
      <section
        aria-label="Report summary metrics"
        className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 rounded-xl border border-slate-200 bg-white divide-y sm:divide-y-0 divide-x divide-slate-200 mb-8 overflow-hidden"
      >
        {[
          { label: 'Total', value: metrics.total, accent: 'text-slate-900' },
          { label: 'High', value: metrics.high, accent: 'text-red-600' },
          { label: 'Medium', value: metrics.medium, accent: 'text-amber-600' },
          { label: 'Low', value: metrics.low, accent: 'text-emerald-600' },
          { label: 'Open', value: metrics.open, accent: 'text-slate-900' },
          { label: 'In Progress', value: metrics.inProgress, accent: 'text-cyan-700' },
          { label: 'Resolved', value: metrics.resolved, accent: 'text-emerald-700' },
        ].map((item) => (
          <div key={item.label} className="px-4 py-4">
            <div className="text-xs font-medium text-slate-500">{item.label}</div>
            <div className={`mt-1 text-2xl font-semibold font-mono tabular-nums ${item.accent}`}>
              {item.value}
            </div>
          </div>
        ))}
      </section>

      {/* Map Section */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 mb-8">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-3">
          <h2 className="text-base font-semibold text-slate-900">Issue locations</h2>
          <div className="flex flex-wrap items-center gap-4 text-xs text-slate-600">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-red-600 inline-block" aria-hidden="true" />
              High urgency pin
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-amber-600 inline-block" aria-hidden="true" />
              Medium urgency pin
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-600 inline-block" aria-hidden="true" />
              Low urgency pin
            </span>
          </div>
        </div>

        <LeafletMap
          mode="dashboard"
          reports={filteredReports}
          selectedReportId={selectedReportId}
          onSelectReport={(report) => setSelectedReportId(report.id)}
          heightClass="h-[360px]"
        />
      </section>

      {/* Filter Bar + Table */}
      <section className="rounded-xl border border-slate-200 bg-white overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-sm font-semibold text-slate-900 mr-2">
              Reports ({filteredReports.length})
            </span>
            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
              {(['all', 'high', 'medium', 'low'] as const).map((level) => (
                <button
                  key={level}
                  type="button"
                  onClick={() => setUrgencyFilter(level)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    urgencyFilter === level
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {level === 'all' ? 'All urgencies' : URGENCY_LABELS[level]}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Filter by category"
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 focus:outline-none focus:ring-2 focus:ring-cyan-600/30 focus:border-cyan-600"
            >
              <option value="all">All categories</option>
              {CATEGORY_OPTIONS.map((c) => (
                <option key={c} value={c}>
                  {CATEGORY_LABELS[c]}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter by status"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 focus:outline-none focus:ring-2 focus:ring-cyan-600/30 focus:border-cyan-600"
            >
              <option value="all">All statuses</option>
              {STATUS_OPTIONS.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter by source"
              value={sourceFilter}
              onChange={(e) => setSourceFilter(e.target.value as 'all' | 'real' | 'demo')}
              className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 focus:outline-none focus:ring-2 focus:ring-cyan-600/30 focus:border-cyan-600"
            >
              <option value="all">Real &amp; Demo</option>
              <option value="real">Real reports only</option>
              <option value="demo">Demo reports only</option>
            </select>
          </div>
        </div>

        {isLoading ? (
          <div className="p-6 space-y-3">
            {[1, 2, 3].map((row) => (
              <div key={row} className="h-11 rounded-md bg-slate-100 animate-pulse" />
            ))}
          </div>
        ) : filteredReports.length === 0 ? (
          <div className="px-6 py-14 text-center">
            <p className="text-sm font-medium text-slate-800">No reports match these filters</p>
            <p className="text-xs text-slate-500 mt-1">
              {reports.length === 0
                ? 'Submit your first leak report or load the sample Dombivli demo dataset.'
                : 'Try clearing a filter to view more reports.'}
            </p>
            <div className="mt-4 flex items-center justify-center gap-3">
              {reports.length === 0 && (
                <button
                  type="button"
                  onClick={handleLoadDemoClick}
                  className="px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer"
                >
                  Load demo data
                </button>
              )}
              <button
                type="button"
                onClick={onGoReport}
                className="px-4 py-2 text-xs font-medium text-white bg-cyan-700 rounded-lg hover:bg-cyan-800 cursor-pointer"
              >
                Report issue
              </button>
            </div>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                  <th className="py-3 px-5">Urgency</th>
                  <th className="py-3 px-4">Category &amp; location</th>
                  <th className="py-3 px-4">Coordinates</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4">Reported</th>
                  <th className="py-3 px-5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filteredReports.map((report) => {
                  const isSelected = report.id === selectedReportId;
                  return (
                    <tr
                      key={report.id}
                      onClick={() => setSelectedReportId(report.id)}
                      className={`transition-colors cursor-pointer ${
                        isSelected ? 'bg-cyan-50/50' : 'hover:bg-slate-50'
                      }`}
                    >
                      <td className="py-3 px-5 whitespace-nowrap font-semibold" style={{ color: URGENCY_COLORS[report.urgency] }}>
                        {URGENCY_LABELS[report.urgency]}
                      </td>
                      <td className="py-3 px-4">
                        <div className="font-medium text-slate-900">
                          {CATEGORY_LABELS[report.category]}
                          {report.is_demo === 1 && (
                            <span className="ml-2 font-mono text-[11px] font-medium text-slate-500">
                              [DEMO]
                            </span>
                          )}
                        </div>
                        <div className="text-xs text-slate-500 truncate max-w-xs">
                          {report.location_label}
                        </div>
                      </td>
                      <td className="py-3 px-4 font-mono text-xs tabular-nums text-slate-600 whitespace-nowrap">
                        {report.latitude.toFixed(4)}, {report.longitude.toFixed(4)}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
                        <select
                          aria-label={`Status for ${CATEGORY_LABELS[report.category]} at ${report.location_label}`}
                          value={report.status}
                          onChange={(e) => onStatusChange(report.id, e.target.value as ReportStatus)}
                          className="rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-cyan-600/30"
                        >
                          {STATUS_OPTIONS.map((status) => (
                            <option key={status} value={status}>
                              {status}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-500 whitespace-nowrap tabular-nums">
                        {new Date(report.created_at).toLocaleDateString('en-IN', {
                          day: 'numeric',
                          month: 'short',
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </td>
                      <td
                        className="py-3 px-5 text-right whitespace-nowrap"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <div className="inline-flex items-center gap-3">
                          <button
                            type="button"
                            onClick={() => setSelectedReportId(report.id)}
                            className="text-xs font-medium text-cyan-700 hover:text-cyan-900 cursor-pointer"
                          >
                            View
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteSingle(report.id)}
                            disabled={busyAction === `del-${report.id}`}
                            className="text-xs font-medium text-slate-500 hover:text-red-600 cursor-pointer"
                            aria-label={`Delete report ${report.id}`}
                          >
                            Delete
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Report Detail Drawer / Modal */}
      {selectedReport && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/40 flex justify-end"
          role="dialog"
          aria-modal="true"
          aria-labelledby="report-detail-title"
          onClick={() => setSelectedReportId(null)}
        >
          <div
            className="w-full max-w-lg bg-white h-full overflow-y-auto shadow-2xl border-l border-slate-200 flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-6 py-5 border-b border-slate-200 flex items-start justify-between gap-4 sticky top-0 bg-white z-10">
              <div>
                <div className="text-xs text-slate-500 flex items-center gap-1.5">
                  <span
                    className="font-semibold"
                    style={{ color: URGENCY_COLORS[selectedReport.urgency] }}
                  >
                    {URGENCY_LABELS[selectedReport.urgency]} urgency
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{selectedReport.id}</span>
                  {selectedReport.is_demo === 1 && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono font-medium text-slate-700">[DEMO]</span>
                    </>
                  )}
                </div>
                <h3 id="report-detail-title" className="text-lg font-semibold text-slate-900 mt-1">
                  {CATEGORY_LABELS[selectedReport.category]}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSelectedReportId(null)}
                aria-label="Close report details"
                className="p-2 text-slate-500 hover:text-slate-900 rounded-lg hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-6 flex-1">
              {/* Photo with zero-broken-image fallback */}
              <div className="rounded-lg overflow-hidden border border-slate-200 bg-slate-100 aspect-[4/3] relative">
                {selectedReport.image_url ? (
                  <img
                    src={selectedReport.image_url}
                    alt={`${CATEGORY_LABELS[selectedReport.category]} at ${selectedReport.location_label}`}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                    onError={(e) => {
                      (e.currentTarget as HTMLImageElement).style.display = 'none';
                    }}
                  />
                ) : null}
                <div className="absolute inset-0 -z-0 flex flex-col items-center justify-center text-slate-400 p-4 text-center">
                  <Droplets className="w-8 h-8 mb-2" />
                  <span className="text-xs">{CATEGORY_LABELS[selectedReport.category]}</span>
                </div>
              </div>

              <div className="flex items-center justify-between gap-4 border-b border-slate-100 pb-4">
                <div>
                  <div className="text-xs font-medium text-slate-500">Current status</div>
                  <div className="text-sm font-medium text-slate-900 mt-0.5">{selectedReport.status}</div>
                </div>
                <select
                  aria-label="Update report status"
                  value={selectedReport.status}
                  onChange={(e) => onStatusChange(selectedReport.id, e.target.value as ReportStatus)}
                  className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-900 focus:outline-none focus:ring-2 focus:ring-cyan-600/30"
                >
                  {STATUS_OPTIONS.map((status) => (
                    <option key={status} value={status}>
                      {status}
                    </option>
                  ))}
                </select>
              </div>

              <dl className="space-y-4 text-sm">
                <div>
                  <dt className="text-xs font-medium text-slate-500">Location</dt>
                  <dd className="text-slate-900 mt-0.5">{selectedReport.location_label}</dd>
                  <dd className="text-xs font-mono tabular-nums text-slate-500 mt-0.5">
                    {selectedReport.latitude.toFixed(5)}, {selectedReport.longitude.toFixed(5)}
                  </dd>
                </div>

                <div>
                  <dt className="text-xs font-medium text-slate-500">AI reason</dt>
                  <dd className="text-slate-800 mt-0.5 leading-relaxed">
                    {selectedReport.ai_reason || 'No reason recorded.'}
                  </dd>
                </div>

                <div>
                  <dt className="text-xs font-medium text-slate-500">Safety tip</dt>
                  <dd className="text-slate-800 mt-0.5 leading-relaxed">
                    {selectedReport.safety_tip || 'Keep a safe distance until inspected.'}
                  </dd>
                </div>

                {selectedReport.note && (
                  <div>
                    <dt className="text-xs font-medium text-slate-500">Citizen note</dt>
                    <dd className="text-slate-800 mt-0.5 leading-relaxed">{selectedReport.note}</dd>
                  </div>
                )}
              </dl>

              {selectedReport.complaint_text && (
                <div className="pt-4 border-t border-slate-100">
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <span className="text-xs font-medium text-slate-500">Saved complaint draft</span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleCopyComplaint(selectedReport)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50 cursor-pointer"
                      >
                        {copiedId === selectedReport.id ? (
                          <Check className="w-3 h-3 text-emerald-600" />
                        ) : (
                          <Copy className="w-3 h-3" />
                        )}
                        {copiedId === selectedReport.id ? 'Copied' : 'Copy'}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDownloadComplaint(selectedReport)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50 cursor-pointer"
                      >
                        <Download className="w-3 h-3" />
                        .txt
                      </button>
                    </div>
                  </div>
                  <pre className="whitespace-pre-wrap font-sans text-xs text-slate-700 bg-slate-50 border border-slate-200 rounded-lg p-3.5 leading-relaxed">
                    {selectedReport.complaint_text}
                  </pre>
                </div>
              )}
            </div>

            <div className="px-6 py-4 border-t border-slate-200 bg-slate-50 flex items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => handleDeleteSingle(selectedReport.id)}
                disabled={busyAction === `del-${selectedReport.id}`}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-red-700 hover:text-red-800 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Delete report
              </button>
              <button
                type="button"
                onClick={() => setSelectedReportId(null)}
                className="px-4 py-2 text-xs font-medium text-slate-800 bg-white border border-slate-300 rounded-lg hover:bg-slate-100 cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
