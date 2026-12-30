import { useCallback, useEffect, useState } from 'react';
import DashboardView from './components/DashboardView';
import ReportView from './components/ReportView';
import type { ReportRecord, ReportStatus } from './types';

type ActiveView = 'dashboard' | 'report' | 'guidelines';

export default function App() {
  const [view, setView] = useState<ActiveView>('dashboard');
  const [reports, setReports] = useState<ReportRecord[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [toastError, setToastError] = useState<string>('');

  const fetchReports = useCallback(async () => {
    setIsLoading(true);
    setToastError('');
    try {
      const res = await fetch('/api/reports');
      if (!res.ok) throw new Error('Unable to load reports.');
      const data = (await res.json()) as ReportRecord[];
      setReports(data);
    } catch (err) {
      setToastError(err instanceof Error ? err.message : 'Unable to load reports.');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchReports();
  }, [fetchReports]);

  async function handleStatusChange(id: string, status: ReportStatus) {
    setToastError('');
    try {
      const res = await fetch(`/api/reports/${encodeURIComponent(id)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status }),
      });
      if (!res.ok) throw new Error('Failed to update status.');
      const updated = (await res.json()) as ReportRecord;
      setReports((prev) => prev.map((r) => (r.id === id ? updated : r)));
    } catch (err) {
      setToastError(err instanceof Error ? err.message : 'Could not update status.');
    }
  }

  async function handleDeleteReport(id: string) {
    setToastError('');
    try {
      const res = await fetch(`/api/reports/${encodeURIComponent(id)}`, {
        method: 'DELETE',
      });
      if (!res.ok) throw new Error('Failed to delete report.');
      setReports((prev) => prev.filter((r) => r.id !== id));
    } catch (err) {
      setToastError(err instanceof Error ? err.message : 'Could not delete report.');
    }
  }

  async function handleLoadDemo() {
    setToastError('');
    try {
      const res = await fetch('/api/demo/load', { method: 'POST' });
      if (!res.ok) throw new Error('Failed to load demo data.');
      const data = (await res.json()) as { reports: ReportRecord[] };
      setReports(data.reports);
    } catch (err) {
      setToastError(err instanceof Error ? err.message : 'Could not load demo data.');
    }
  }

  async function handleClearDemo() {
    setToastError('');
    try {
      const res = await fetch('/api/demo', { method: 'DELETE' });
      if (!res.ok) throw new Error('Failed to clear demo data.');
      const data = (await res.json()) as { reports: ReportRecord[] };
      setReports(data.reports);
    } catch (err) {
      setToastError(err instanceof Error ? err.message : 'Could not clear demo data.');
    }
  }

  function handleReportSaved(report: ReportRecord) {
    setReports((prev) => {
      const rank: Record<string, number> = { high: 0, medium: 1, low: 2 };
      const next = [report, ...prev];
      return next.sort((a, b) => {
        const diff = (rank[a.urgency] ?? 3) - (rank[b.urgency] ?? 3);
        if (diff !== 0) return diff;
        return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
      });
    });
  }

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      {/* 3-zone Top Bar Contract */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between gap-8">
          <button
            type="button"
            onClick={() => setView('dashboard')}
            className="font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 cursor-pointer"
          >
            FixFlow
          </button>

          <nav className="flex items-center gap-6 text-sm font-medium text-slate-600">
            <button
              type="button"
              onClick={() => setView('dashboard')}
              className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors cursor-pointer ${
                view === 'dashboard'
                  ? 'border-cyan-700 text-slate-900'
                  : 'border-transparent hover:text-slate-900'
              }`}
            >
              Dashboard
            </button>
            <button
              type="button"
              onClick={() => setView('report')}
              className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors cursor-pointer ${
                view === 'report'
                  ? 'border-cyan-700 text-slate-900'
                  : 'border-transparent hover:text-slate-900'
              }`}
            >
              Report Issue
            </button>
            <button
              type="button"
              onClick={() => setView('guidelines')}
              className={`hidden sm:inline-block whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors cursor-pointer ${
                view === 'guidelines'
                  ? 'border-cyan-700 text-slate-900'
                  : 'border-transparent hover:text-slate-900'
              }`}
            >
              Priority Rules
            </button>
          </nav>

          <div className="shrink-0">
            <button
              type="button"
              onClick={() => setView(view === 'report' ? 'dashboard' : 'report')}
              className="px-4 py-2 text-xs font-medium text-white bg-cyan-700 rounded-lg hover:bg-cyan-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {view === 'report' ? 'View Dashboard' : 'Report Issue'}
            </button>
          </div>
        </div>
      </header>

      {toastError && (
        <div className="max-w-7xl mx-auto px-6 pt-4 w-full">
          <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800 flex items-center justify-between gap-4">
            <span>{toastError}</span>
            <button
              type="button"
              onClick={() => setToastError('')}
              className="text-xs font-medium text-red-900 underline cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        </div>
      )}

      <main className="flex-1">
        {view === 'dashboard' && (
          <DashboardView
            reports={reports}
            isLoading={isLoading}
            onStatusChange={handleStatusChange}
            onDeleteReport={handleDeleteReport}
            onLoadDemo={handleLoadDemo}
            onClearDemo={handleClearDemo}
            onGoReport={() => setView('report')}
          />
        )}

        {view === 'report' && (
          <ReportView
            onReportSaved={handleReportSaved}
            onGoDashboard={() => setView('dashboard')}
          />
        )}

        {view === 'guidelines' && (
          <div className="max-w-4xl mx-auto px-6 py-10">
            <h1 className="text-3xl font-semibold tracking-tight text-slate-900">
              How FixFlow ranks urgency
            </h1>
            <p className="mt-2 text-base text-slate-600 leading-relaxed max-w-2xl">
              Every uploaded photo is assessed against three straightforward triage rules for SDG 6 (Clean Water and Sanitation). Citizens can override the suggested level before saving.
            </p>

            <div className="mt-8 rounded-xl border border-slate-200 bg-white divide-y divide-slate-200">
              <div className="p-6 grid grid-cols-1 sm:grid-cols-12 gap-3">
                <div className="sm:col-span-3 font-semibold text-red-600 text-sm">High urgency</div>
                <div className="sm:col-span-9 text-sm text-slate-700 leading-relaxed">
                  Heavy water flow, sewage on a road or near homes, or an open drain where someone could fall.
                </div>
              </div>
              <div className="p-6 grid grid-cols-1 sm:grid-cols-12 gap-3">
                <div className="sm:col-span-3 font-semibold text-amber-600 text-sm">Medium urgency</div>
                <div className="sm:col-span-9 text-sm text-slate-700 leading-relaxed">
                  Steady leak or blocked drain without immediate danger to passersby or homes.
                </div>
              </div>
              <div className="p-6 grid grid-cols-1 sm:grid-cols-12 gap-3">
                <div className="sm:col-span-3 font-semibold text-emerald-600 text-sm">Low urgency</div>
                <div className="sm:col-span-9 text-sm text-slate-700 leading-relaxed">
                  Minor drip or small amount of litter along a curb, drain edge, or water body.
                </div>
              </div>
            </div>

            <div className="mt-8 rounded-xl border border-slate-200 bg-white p-6 space-y-2">
              <h2 className="text-base font-semibold text-slate-900">Scope &amp; safety limits</h2>
              <p className="text-sm text-slate-600 leading-relaxed">
                FixFlow assists residents and local committees with organizing leak and drain reports and drafting polite complaint text in English, Hindi, or Marathi. It does not send complaints automatically to authorities, and it never claims whether water is safe or unsafe to drink from a photograph.
              </p>
            </div>
          </div>
        )}
      </main>

      <footer className="border-t border-slate-200 bg-white mt-12">
        <div className="max-w-7xl mx-auto px-6 py-5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-slate-500">
          <span>FixFlow · SDG 6 Clean Water and Sanitation</span>
          <span>Draft complaints are reviewed by citizens before submitting to local teams.</span>
        </div>
      </footer>
    </div>
  );
}
