import { FormEvent, useState } from 'react';
import { ArrowRight, BookOpen, FileWarning, SearchCheck, ShieldAlert, X } from 'lucide-react';
import { SessionUser } from '../lib/data/types';
import { readStorage, writeStorage } from '../lib/data/storage';
import { getReportsForActor, getReportSummaryCounts } from '../lib/data/reportsRepo';
import { getOverallProgressSummary } from '../lib/data/learningRepo';
import { getModuleById } from '../lib/data/categoryMap';
import { CheckInputType } from '../lib/rules/types';
import { StatusIndicator } from '../components/StatusIndicator';
import { NavSection } from '../components/AppShell';

interface DashboardPageProps {
  user: SessionUser;
  onNavigate: (section: NavSection) => void;
  onQuickCheck: (inputType: CheckInputType, content: string) => void;
  onOpenReport: (reportId: string) => void;
  onOpenModule: (moduleId: string) => void;
}

export function DashboardPage({
  user,
  onNavigate,
  onQuickCheck,
  onOpenReport,
  onOpenModule,
}: DashboardPageProps) {
  const [quickInput, setQuickInput] = useState('');
  const [quickType, setQuickType] = useState<CheckInputType>('message');
  const [quickError, setQuickError] = useState<string | null>(null);
  const [guidanceDismissed, setGuidanceDismissed] = useState<boolean>(() =>
    readStorage<boolean>('bsafe_guidance_dismissed_v1', false)
  );

  const reports = getReportsForActor(user);

  function handleQuickSubmit(e: FormEvent) {
    e.preventDefault();
    if (!quickInput.trim()) {
      setQuickError('Paste a suspicious link, email, or SMS message to check.');
      return;
    }
    setQuickError(null);
    onQuickCheck(quickType, quickInput.trim());
  }

  if (user.role === 'reviewer') {
    const counts = getReportSummaryCounts(reports);
    const unreviewed = reports.filter((r) => r.status === 'Submitted');

    return (
      <div className="space-y-8">
        <section className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
          <div>
            <p className="text-xs font-semibold text-blue-700">Reviewer Operations</p>
            <h2 className="mt-1 font-display text-2xl sm:text-3xl font-bold text-slate-900">
              Welcome back, {user.name}
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              Triage incoming citizen fraud reports, update review statuses, and leave guidance notes.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('reports')}
            className="inline-flex items-center gap-2 rounded-md bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-800 transition-colors whitespace-nowrap self-start sm:self-auto"
          >
            <span>Open Reports Dashboard</span>
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </button>
        </section>

        {/* Summary KPI Strip */}
        <section
          aria-label="Report queue statistics"
          className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4"
        >
          {[
            { label: 'Total Reports', value: counts.total, tone: 'text-slate-900' },
            { label: 'Submitted', value: counts.submitted, tone: 'text-blue-700' },
            { label: 'Under Review', value: counts.underReview, tone: 'text-amber-800' },
            { label: 'Resolved', value: counts.resolved, tone: 'text-emerald-800' },
            { label: 'Rejected', value: counts.rejected, tone: 'text-red-700' },
          ].map((stat) => (
            <div
              key={stat.label}
              className="rounded-lg border border-slate-200 bg-white p-4"
            >
              <div className="text-xs text-slate-500">{stat.label}</div>
              <div className={`mt-1.5 font-mono text-2xl font-semibold tabular-nums ${stat.tone}`}>
                {stat.value}
              </div>
            </div>
          ))}
        </section>

        {/* Newest Unreviewed Reports */}
        <section className="rounded-lg border border-slate-200 bg-white">
          <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
            <div>
              <h3 className="text-base font-semibold text-slate-900">
                Newest Unreviewed Reports
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Reports currently in Submitted status awaiting initial triage.
              </p>
            </div>
            <span className="font-mono text-xs text-slate-600 tabular-nums">
              {unreviewed.length} pending
            </span>
          </div>

          {unreviewed.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-600">
              All submitted reports have been triaged. Check the Reports Dashboard for active reviews.
            </div>
          ) : (
            <div className="divide-y divide-slate-200">
              {unreviewed.slice(0, 6).map((report) => (
                <div
                  key={report.id}
                  className="px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50 transition-colors"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                      <span className="font-mono font-medium text-slate-700">{report.id}</span>
                      <span aria-hidden="true">·</span>
                      <span>{report.category}</span>
                      <span aria-hidden="true">·</span>
                      <span>{report.reporterName}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">{report.incidentDate}</span>
                    </div>
                    <p className="text-sm font-semibold text-slate-900 truncate">
                      {report.title}
                    </p>
                  </div>
                  <div className="flex items-center gap-4 shrink-0">
                    <StatusIndicator status={report.status} />
                    <button
                      type="button"
                      onClick={() => onOpenReport(report.id)}
                      className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-800 hover:bg-slate-100 whitespace-nowrap"
                    >
                      Review
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    );
  }

  // Standard User Home Dashboard
  const progress = getOverallProgressSummary(user.id);
  const nextModule = getModuleById(progress.nextRecommendedModuleId);

  return (
    <div className="space-y-8">
      <section>
        <p className="text-xs font-semibold text-blue-700">Personal Safety Hub</p>
        <h2 className="mt-1 font-display text-2xl sm:text-3xl font-bold text-slate-900">
          Hello, {user.name}
        </h2>
        <p className="mt-1 text-sm text-slate-600">
          Verify suspicious links or messages instantly, monitor your fraud reports, and continue building digital safety habits.
        </p>
      </section>

      {!guidanceDismissed && (
        <section
          aria-label="How BSafe works"
          className="rounded-lg border border-blue-200 bg-blue-50/70 p-4 sm:p-5 space-y-3"
        >
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-semibold text-blue-950">How BSafe works</h3>
            <button
              type="button"
              aria-label="Dismiss how BSafe works guide"
              onClick={() => {
                writeStorage('bsafe_guidance_dismissed_v1', true);
                setGuidanceDismissed(true);
              }}
              className="rounded p-1 text-blue-800 hover:bg-blue-100 transition-colors"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
            <button
              type="button"
              onClick={() => onNavigate('checker')}
              className="text-left rounded-md border border-blue-200 bg-white p-3 hover:border-blue-400 transition-colors"
            >
              <div className="flex items-center gap-1.5 font-semibold text-slate-900">
                <SearchCheck className="w-4 h-4 text-blue-700" aria-hidden="true" />
                <span>1. Check</span>
              </div>
              <p className="mt-1 text-slate-600">
                Paste a link, SMS, or email for instant rule-based risk signals.
              </p>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('report-new')}
              className="text-left rounded-md border border-blue-200 bg-white p-3 hover:border-blue-400 transition-colors"
            >
              <div className="flex items-center gap-1.5 font-semibold text-slate-900">
                <FileWarning className="w-4 h-4 text-blue-700" aria-hidden="true" />
                <span>2. Report</span>
              </div>
              <p className="mt-1 text-slate-600">
                Log scams or request human review of flagged content.
              </p>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('learn')}
              className="text-left rounded-md border border-blue-200 bg-white p-3 hover:border-blue-400 transition-colors"
            >
              <div className="flex items-center gap-1.5 font-semibold text-slate-900">
                <BookOpen className="w-4 h-4 text-blue-700" aria-hidden="true" />
                <span>3. Learn</span>
              </div>
              <p className="mt-1 text-slate-600">
                Practice Spot-the-Scam examples and take module quizzes.
              </p>
            </button>
          </div>
        </section>
      )}

      {/* Primary Focal Anchor: Quick Check Box */}
      <section className="rounded-lg border border-slate-200 bg-white p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div className="flex items-center gap-2">
            <SearchCheck className="w-5 h-5 text-blue-700" aria-hidden="true" />
            <h3 className="text-base font-semibold text-slate-900">
              Quick Suspicious Content Check
            </h3>
          </div>
          <div className="flex items-center gap-1 p-1 rounded-md bg-slate-100">
            {(['url', 'message', 'email'] as CheckInputType[]).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setQuickType(t)}
                className={`px-3 py-1 text-xs font-medium rounded-sm capitalize transition-colors ${
                  quickType === t
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {t === 'url' ? 'URL' : t}
              </button>
            ))}
          </div>
        </div>

        <form onSubmit={handleQuickSubmit} className="space-y-3">
          <label htmlFor="quick-check-input" className="sr-only">
            Paste suspicious URL, SMS, or email content
          </label>
          <textarea
            id="quick-check-input"
            rows={3}
            value={quickInput}
            onChange={(e) => {
              setQuickInput(e.target.value);
              if (quickError) setQuickError(null);
            }}
            placeholder={
              quickType === 'url'
                ? 'Paste a suspicious link, e.g., http://sbi-kyc-update.xyz/login'
                : 'Paste a suspicious SMS, WhatsApp text, or email body...'
            }
            className="w-full rounded-md border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-700 focus:outline-none"
          />
          {quickError && (
            <p role="alert" className="text-xs text-red-700">
              {quickError}
            </p>
          )}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs text-slate-500">
              Runs deterministic JavaScript rules locally in your browser.
            </p>
            <button
              type="submit"
              className="inline-flex items-center gap-2 rounded-md bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800 transition-colors whitespace-nowrap"
            >
              <span>Analyze Now</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </form>
      </section>

      {/* Two-Column Secondary Grid: Reports + Learning Progress */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Latest Reports */}
        <section className="lg:col-span-7 rounded-lg border border-slate-200 bg-white flex flex-col">
          <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-3">
            <h3 className="text-base font-semibold text-slate-900">Your Latest Reports</h3>
            <button
              type="button"
              onClick={() => onNavigate('reports')}
              className="text-xs font-medium text-blue-700 hover:underline whitespace-nowrap"
            >
              View all ({reports.length})
            </button>
          </div>

          {reports.length === 0 ? (
            <div className="p-8 text-center flex-1 flex flex-col items-center justify-center">
              <ShieldAlert className="w-6 h-6 text-slate-400 mb-2" aria-hidden="true" />
              <p className="text-sm font-medium text-slate-900">No fraud reports submitted yet</p>
              <p className="text-xs text-slate-500 mt-1 max-w-xs">
                Spot a suspicious UPI request or phishing message? Report it so reviewers can track active scam patterns.
              </p>
              <button
                type="button"
                onClick={() => onNavigate('report-new')}
                className="mt-4 rounded-md bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800"
              >
                Report Fraud
              </button>
            </div>
          ) : (
            <div className="divide-y divide-slate-200 flex-1">
              {reports.slice(0, 4).map((report) => (
                <button
                  key={report.id}
                  type="button"
                  onClick={() => onOpenReport(report.id)}
                  className="w-full text-left px-5 py-4 hover:bg-slate-50 transition-colors flex items-start justify-between gap-4"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                      <span className="font-mono font-medium text-slate-700">{report.id}</span>
                      <span aria-hidden="true">·</span>
                      <span>{report.category}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">{report.incidentDate}</span>
                    </div>
                    <p className="mt-1 text-sm font-medium text-slate-900 truncate">
                      {report.title}
                    </p>
                    {report.notes.length > 0 && (
                      <p className="mt-1 text-xs text-slate-600 truncate">
                        Latest note: {report.notes[report.notes.length - 1].note}
                      </p>
                    )}
                  </div>
                  <div className="shrink-0 pt-0.5">
                    <StatusIndicator status={report.status} />
                  </div>
                </button>
              ))}
            </div>
          )}
        </section>

        {/* Learning Progress & Recommended Next Module */}
        <section className="lg:col-span-5 rounded-lg border border-slate-200 bg-white p-5 flex flex-col justify-between space-y-6">
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-base font-semibold text-slate-900">Learning Progress</h3>
              <button
                type="button"
                onClick={() => onNavigate('progress')}
                className="text-xs font-medium text-blue-700 hover:underline"
              >
                Full Progress
              </button>
            </div>

            <div>
              <div className="flex items-baseline justify-between text-xs text-slate-600 mb-1.5 tabular-nums">
                <span>Overall completion</span>
                <span className="font-mono font-semibold text-slate-900">
                  {progress.overallPercent}%
                </span>
              </div>
              <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                <div
                  className="h-full rounded-full bg-blue-700"
                  style={{ width: `${progress.overallPercent}%` }}
                />
              </div>
              <div className="mt-2.5 flex items-center gap-3 text-xs text-slate-600 tabular-nums">
                <span>
                  {progress.completedModules}/{progress.totalModules} modules
                </span>
                <span aria-hidden="true">·</span>
                <span>
                  {progress.passedQuizzes}/{progress.totalQuizzes} quizzes passed
                </span>
              </div>
            </div>
          </div>

          <div className="pt-4 border-t border-slate-200 space-y-3">
            <div className="flex items-center gap-2 text-xs font-semibold text-blue-700">
              <BookOpen className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Recommended Next Module</span>
            </div>
            <div>
              <h4 className="text-sm font-semibold text-slate-900">{nextModule.title}</h4>
              <p className="mt-1 text-xs text-slate-600 leading-relaxed">
                {nextModule.summary}
              </p>
            </div>
            <div className="flex flex-wrap gap-2 pt-1">
              <button
                type="button"
                onClick={() => onOpenModule(nextModule.id)}
                className="inline-flex items-center gap-1.5 rounded-md bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800 transition-colors"
              >
                <span>Start Module</span>
                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => onNavigate('learn')}
                className="rounded-md border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-800 hover:bg-slate-50 transition-colors"
              >
                Spot the Scam
              </button>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
