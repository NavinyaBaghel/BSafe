import { FormEvent, useState } from 'react';
import { ArrowLeft, ArrowRight, BookOpen, FileText } from 'lucide-react';
import {
  getReportByIdForActor,
  updateReportAsReviewer,
} from '../lib/data/reportsRepo';
import { getModuleForCategory } from '../lib/data/categoryMap';
import { FraudReport, ReportStatus, SessionUser } from '../lib/data/types';
import { StatusIndicator } from '../components/StatusIndicator';
import { Timeline } from '../components/Timeline';

interface ReportDetailPageProps {
  user: SessionUser;
  reportId: string;
  onBack: () => void;
  onOpenModule: (moduleId: string) => void;
  onOpenQuiz: (moduleId: string) => void;
  onToast: (type: 'success' | 'error', message: string) => void;
}

const STATUS_OPTIONS: ReportStatus[] = [
  'Submitted',
  'Under Review',
  'Resolved',
  'Rejected',
];

export function ReportDetailPage({
  user,
  reportId,
  onBack,
  onOpenModule,
  onOpenQuiz,
  onToast,
}: ReportDetailPageProps) {
  const [report, setReport] = useState<FraudReport | null>(() =>
    getReportByIdForActor(user, reportId)
  );
  const [nextStatus, setNextStatus] = useState<ReportStatus>(
    report?.status ?? 'Under Review'
  );
  const [noteText, setNoteText] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  if (!report) {
    return (
      <div className="rounded-lg border border-slate-200 bg-white p-8 text-center space-y-3">
        <h2 className="text-base font-semibold text-slate-900">Report not accessible</h2>
        <p className="text-sm text-slate-600">
          This report either does not exist or belongs to another user account.
        </p>
        <button
          type="button"
          onClick={onBack}
          className="rounded-md bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800"
        >
          Back to Reports
        </button>
      </div>
    );
  }

  const matchedModule = getModuleForCategory(report.category);

  function handleReviewerUpdate(e: FormEvent) {
    e.preventDefault();
    if (!report) return;
    setFormError(null);

    const res = updateReportAsReviewer(user, report.id, {
      status: nextStatus,
      note: noteText,
    });

    if (res.error || !res.report) {
      setFormError(res.error ?? 'Failed to update report.');
      onToast('error', res.error ?? 'Failed to update report.');
      return;
    }

    setReport(res.report);
    setNoteText('');
    onToast('success', `Report ${res.report.id} updated to ${res.report.status}.`);
  }

  return (
    <div className="space-y-6">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900"
      >
        <ArrowLeft className="w-4 h-4" aria-hidden="true" />
        <span>Back to {user.role === 'reviewer' ? 'Reports Dashboard' : 'My Reports'}</span>
      </button>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Report Details + Timeline */}
        <div className="lg:col-span-8 space-y-6">
          <section className="rounded-lg border border-slate-200 bg-white p-6 space-y-5">
            <div className="flex flex-wrap items-start justify-between gap-4 pb-4 border-b border-slate-200">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                  <span className="font-mono font-semibold text-slate-800">{report.id}</span>
                  <span aria-hidden="true">·</span>
                  <span>{report.category}</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums">Incident {report.incidentDate}</span>
                </div>
                <h2 className="font-display text-xl font-bold text-slate-900">
                  {report.title}
                </h2>
              </div>
              <StatusIndicator status={report.status} />
            </div>

            <dl className="grid grid-cols-2 sm:grid-cols-3 gap-4 text-sm">
              <div>
                <dt className="text-xs text-slate-500">Reported By</dt>
                <dd className="mt-0.5 font-medium text-slate-900">{report.reporterName}</dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">Amount Lost</dt>
                <dd className="mt-0.5 font-mono font-semibold text-slate-900 tabular-nums">
                  {report.amountLost && report.amountLost > 0
                    ? `₹${report.amountLost.toLocaleString('en-IN')}`
                    : '₹0 (Prevented / No Loss)'}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">Submitted On</dt>
                <dd className="mt-0.5 font-mono text-xs text-slate-700 tabular-nums">
                  {new Date(report.createdAt).toLocaleDateString('en-IN', {
                    day: '2-digit',
                    month: 'short',
                    year: 'numeric',
                  })}
                </dd>
              </div>
            </dl>

            <div className="space-y-1.5">
              <h3 className="text-xs font-semibold text-slate-500">Incident Description</h3>
              <p className="text-sm text-slate-800 whitespace-pre-wrap leading-relaxed">
                {report.description}
              </p>
            </div>

            {report.suspiciousContent && (
              <div className="space-y-1.5">
                <h3 className="text-xs font-semibold text-slate-500">
                  Suspicious URL / Message (Displayed as Non-Clickable Plain Text)
                </h3>
                <div className="rounded-md border border-slate-200 bg-slate-50 p-3.5 font-mono text-xs text-slate-900 whitespace-pre-wrap break-all">
                  {report.suspiciousContent}
                </div>
              </div>
            )}

            {report.evidence && (
              <div className="space-y-2">
                <h3 className="text-xs font-semibold text-slate-500">Attached Evidence</h3>
                {report.evidence.mimeType.startsWith('image/') &&
                report.evidence.dataUrl.startsWith('data:image/') ? (
                  <div className="space-y-2">
                    <img
                      src={report.evidence.dataUrl}
                      alt={`Evidence: ${report.evidence.name}`}
                      className="max-h-72 rounded-md border border-slate-200 object-contain bg-slate-50"
                    />
                    <p className="text-xs text-slate-500 font-mono">
                      {report.evidence.name} ({(report.evidence.sizeBytes / 1024).toFixed(1)} KB)
                    </p>
                  </div>
                ) : report.evidence.mimeType === 'application/pdf' &&
                  report.evidence.dataUrl.startsWith('data:application/pdf') ? (
                  <div className="flex items-center justify-between rounded-md border border-slate-200 bg-slate-50 px-4 py-3">
                    <div className="flex items-center gap-2.5 text-sm text-slate-800">
                      <FileText className="w-4 h-4 text-slate-600" aria-hidden="true" />
                      <span>{report.evidence.name}</span>
                    </div>
                    <a
                      href={report.evidence.dataUrl}
                      download={report.evidence.name}
                      className="text-xs font-medium text-blue-700 hover:underline"
                    >
                      Download PDF
                    </a>
                  </div>
                ) : null}
              </div>
            )}
          </section>

          {/* Status & Reviewer Notes Timeline */}
          <section className="rounded-lg border border-slate-200 bg-white p-6 space-y-4">
            <h3 className="text-base font-semibold text-slate-900">
              Review Timeline &amp; Notes
            </h3>
            <Timeline
              notes={report.notes}
              createdAt={report.createdAt}
              reporterName={report.reporterName}
            />
          </section>
        </div>

        {/* Right: Reviewer Controls (ONLY for reviewers) + Connected Learning Module */}
        <div className="lg:col-span-4 space-y-6">
          {user.role === 'reviewer' && (
            <section className="rounded-lg border border-slate-200 bg-white p-5 space-y-4">
              <div>
                <h3 className="text-base font-semibold text-slate-900">
                  Reviewer Action Panel
                </h3>
                <p className="text-xs text-slate-600 mt-0.5">
                  Status updates and notes appear immediately on the reporter’s timeline.
                </p>
              </div>

              <form onSubmit={handleReviewerUpdate} className="space-y-4">
                <div>
                  <label
                    htmlFor="reviewer-status"
                    className="block text-xs font-semibold text-slate-700 mb-1"
                  >
                    Update Status
                  </label>
                  <select
                    id="reviewer-status"
                    value={nextStatus}
                    onChange={(e) => setNextStatus(e.target.value as ReportStatus)}
                    className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-700 focus:outline-none"
                  >
                    {STATUS_OPTIONS.map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="reviewer-note"
                    className="block text-xs font-semibold text-slate-700 mb-1"
                  >
                    Progress Note
                  </label>
                  <textarea
                    id="reviewer-note"
                    rows={4}
                    value={noteText}
                    onChange={(e) => {
                      setNoteText(e.target.value);
                      if (formError) setFormError(null);
                    }}
                    placeholder="Document triage findings, blocklist action, or guidance for the reporter..."
                    className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-700 focus:outline-none"
                  />
                </div>

                {formError && (
                  <p role="alert" className="text-xs text-red-700">
                    {formError}
                  </p>
                )}

                <button
                  type="submit"
                  className="w-full rounded-md bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-800 transition-colors"
                >
                  Save Status &amp; Add Note
                </button>
              </form>
            </section>
          )}

          {/* Connected Learning Module */}
          <section className="rounded-lg border border-slate-200 bg-white p-5 space-y-3">
            <div className="flex items-center gap-2 text-xs font-semibold text-blue-700">
              <BookOpen className="w-4 h-4" aria-hidden="true" />
              <span>Related Awareness Module</span>
            </div>
            <h3 className="text-sm font-semibold text-slate-900">
              {matchedModule.title}
            </h3>
            <p className="text-xs text-slate-600 leading-relaxed">
              {matchedModule.summary}
            </p>
            <div className="flex flex-col gap-2 pt-1">
              <button
                type="button"
                onClick={() => onOpenModule(matchedModule.id)}
                className="inline-flex items-center justify-center gap-1.5 rounded-md bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800 transition-colors"
              >
                <span>Open Learning Module</span>
                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => onOpenQuiz(matchedModule.id)}
                className="rounded-md border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-800 hover:bg-slate-50 transition-colors"
              >
                Take Related Quiz
              </button>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
