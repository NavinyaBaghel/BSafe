import { FormEvent, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Clock,
  FileText,
  HelpCircle,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import {
  classifyReportAsReviewer,
  getAgreementStatus,
  getReportByIdForActor,
  requestReviewOfResult,
  updateReportAsReviewer,
} from '../lib/data/reportsRepo';
import { getModuleForCategory } from '../lib/data/categoryMap';
import {
  FraudReport,
  ManualVerdict,
  ReportStatus,
  SessionUser,
} from '../lib/data/types';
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

  const [classifyVerdict, setClassifyVerdict] = useState<ManualVerdict>(
    report?.manualReview?.verdict ?? 'Suspicious'
  );
  const [classifyReason, setClassifyReason] = useState('');
  const [classifyError, setClassifyError] = useState<string | null>(null);

  const [requestReason, setRequestReason] = useState('');
  const [requestError, setRequestError] = useState<string | null>(null);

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

  function handleClassifySubmit(e: FormEvent) {
    e.preventDefault();
    if (!report) return;
    setClassifyError(null);

    const res = classifyReportAsReviewer(user, report.id, {
      verdict: classifyVerdict,
      reason: classifyReason,
    });

    if (res.error || !res.report) {
      setClassifyError(res.error ?? 'Failed to classify report.');
      onToast('error', res.error ?? 'Failed to classify report.');
      return;
    }

    setReport(res.report);
    setNextStatus(res.report.status);
    setClassifyReason('');
    onToast(
      'success',
      res.report.manualReview?.verdict === 'Legitimate'
        ? `Classified as Legitimate — moved to Reviewed & Cleared and status set to ${res.report.status}.`
        : `Classified as ${res.report.manualReview?.verdict} — status set to ${res.report.status}.`
    );
  }

  function handleRequestReviewSubmit(e: FormEvent) {
    e.preventDefault();
    if (!report) return;
    setRequestError(null);

    const res = requestReviewOfResult(user, report.id, requestReason);
    if (res.error || !res.report) {
      setRequestError(res.error ?? 'Unable to submit review request.');
      onToast('error', res.error ?? 'Unable to submit review request.');
      return;
    }

    setReport(res.report);
    setRequestReason('');
    onToast('success', 'Review request submitted for human reviewer verification.');
  }

  const agreement = getAgreementStatus(report);
  const reviewHistory = report.reviewHistory ?? [];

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

          {/* Automated vs Manual Review Comparison */}
          <section className="rounded-lg border border-slate-200 bg-white p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-base font-semibold text-slate-900">
                  Automated Check vs. Manual Review
                </h3>
                <p className="text-xs text-slate-600 mt-0.5">
                  The rule-engine result is a frozen snapshot and is never overwritten by human review.
                </p>
              </div>
              {agreement === 'overridden' && (
                <span className="inline-flex items-center gap-1.5 rounded-full border border-blue-200 bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-800">
                  <AlertTriangle className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Reviewer overrode automated result</span>
                </span>
              )}
              {agreement === 'agreed' && (
                <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-800">
                  <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Agreed with automated result</span>
                </span>
              )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Left: Automated Result (frozen) */}
              <div className="rounded-md border border-slate-200 bg-slate-50 p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h4 className="text-xs font-semibold uppercase tracking-wide text-slate-700">
                    Automated result (rule engine, frozen)
                  </h4>
                  {report.automated && (
                    <span
                      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold font-mono tabular-nums ${
                        report.automated.level === 'High'
                          ? 'bg-red-100 text-red-800'
                          : report.automated.level === 'Medium'
                            ? 'bg-amber-100 text-amber-900'
                            : 'bg-emerald-100 text-emerald-800'
                      }`}
                    >
                      {report.automated.level} ({report.automated.score}/100)
                    </span>
                  )}
                </div>

                {!report.automated ? (
                  <p className="text-sm text-slate-600">No automated check was run.</p>
                ) : (
                  <>
                    <div className="text-xs text-slate-500 font-mono">
                      Source: {report.automated.source} ·{' '}
                      {new Date(report.automated.analyzedAt).toLocaleString('en-IN')}
                    </div>
                    {report.automated.triggered.length === 0 ? (
                      <p className="text-xs text-slate-600">
                        0 rules triggered by static rule engine.
                      </p>
                    ) : (
                      <ul className="space-y-1.5">
                        {report.automated.triggered.map((rule) => (
                          <li
                            key={rule.ruleId}
                            className="rounded border border-slate-200 bg-white px-3 py-2 text-xs"
                          >
                            <div className="flex items-center justify-between gap-2 font-semibold text-slate-900">
                              <span>{rule.name}</span>
                              <span className="font-mono text-slate-600">+{rule.weight}</span>
                            </div>
                            <p className="text-slate-600 mt-0.5">{rule.explain}</p>
                          </li>
                        ))}
                      </ul>
                    )}
                  </>
                )}
              </div>

              {/* Right: Manual Review */}
              <div className="rounded-md border border-slate-200 bg-slate-50 p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h4 className="text-xs font-semibold uppercase tracking-wide text-slate-700">
                    Manual review
                  </h4>
                  {report.manualReview ? (
                    <span
                      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                        report.manualReview.verdict === 'Legitimate'
                          ? 'bg-cyan-100 text-cyan-900'
                          : report.manualReview.verdict === 'Suspicious'
                            ? 'bg-red-100 text-red-800'
                            : 'bg-amber-100 text-amber-900'
                      }`}
                    >
                      {report.manualReview.verdict === 'Legitimate' ? (
                        <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
                      ) : report.manualReview.verdict === 'Suspicious' ? (
                        <ShieldAlert className="w-3.5 h-3.5" aria-hidden="true" />
                      ) : (
                        <HelpCircle className="w-3.5 h-3.5" aria-hidden="true" />
                      )}
                      <span>{report.manualReview.verdict}</span>
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 rounded-full bg-slate-200 px-2.5 py-0.5 text-xs font-semibold text-slate-700">
                      <Clock className="w-3 h-3" aria-hidden="true" />
                      <span>Not reviewed yet</span>
                    </span>
                  )}
                </div>

                {report.manualReview ? (
                  <div className="space-y-2 text-sm">
                    <p className="text-slate-800 leading-relaxed">{report.manualReview.reason}</p>
                    <p className="text-xs text-slate-500 font-mono">
                      Reviewed by {report.manualReview.reviewerName} ·{' '}
                      {new Date(report.manualReview.reviewedAt).toLocaleString('en-IN')}
                    </p>
                  </div>
                ) : (
                  <p className="text-sm text-slate-600">
                    Awaiting human reviewer classification. Until classified as Legitimate, this item remains in Suspicious &amp; Unresolved.
                  </p>
                )}

                {report.reviewRequest && (
                  <div className="rounded border border-blue-200 bg-blue-50/70 p-3 text-xs space-y-1">
                    <div className="font-semibold text-blue-950">
                      User review request ({report.reviewRequest.requestedBy})
                    </div>
                    <p className="text-blue-900">{report.reviewRequest.reason}</p>
                    <div className="text-blue-700 font-mono">
                      {new Date(report.reviewRequest.requestedAt).toLocaleString('en-IN')}
                    </div>
                  </div>
                )}

                {user.id === report.userId && !report.reviewRequest && (
                  <form
                    onSubmit={handleRequestReviewSubmit}
                    className="pt-2 border-t border-slate-200 space-y-2"
                  >
                    <label
                      htmlFor="detail-request-review-reason"
                      className="block text-xs font-semibold text-slate-800"
                    >
                      Request review of automated result
                    </label>
                    <textarea
                      id="detail-request-review-reason"
                      rows={2}
                      value={requestReason}
                      onChange={(e) => {
                        setRequestReason(e.target.value);
                        if (requestError) setRequestError(null);
                      }}
                      placeholder="Explain why you think the automated check is wrong or legitimate (min 10 chars)..."
                      className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-700 focus:outline-none"
                    />
                    {requestError && (
                      <p role="alert" className="text-xs text-red-700">
                        {requestError}
                      </p>
                    )}
                    <button
                      type="submit"
                      className="rounded-md bg-blue-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-800 transition-colors"
                    >
                      Request review of automated result
                    </button>
                  </form>
                )}
              </div>
            </div>

            {/* Append-only reviewHistory timeline */}
            <div className="pt-3 border-t border-slate-200 space-y-2">
              <h4 className="text-xs font-semibold uppercase tracking-wide text-slate-600">
                Manual Classification History ({reviewHistory.length})
              </h4>
              {reviewHistory.length === 0 ? (
                <p className="text-xs text-slate-500">No manual classifications recorded yet.</p>
              ) : (
                <ol className="space-y-2">
                  {[...reviewHistory].reverse().map((entry, idx) => (
                    <li
                      key={`${entry.reviewedAt}-${idx}`}
                      className="rounded-md border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs space-y-1"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-semibold text-slate-900">
                          Verdict: {entry.verdict} — {entry.reviewerName}
                        </span>
                        <span className="font-mono text-slate-500">
                          {new Date(entry.reviewedAt).toLocaleString('en-IN')}
                        </span>
                      </div>
                      <p className="text-slate-700">{entry.reason}</p>
                    </li>
                  ))}
                </ol>
              )}
            </div>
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
                <h3 className="text-base font-semibold text-slate-900">Manual review</h3>
                <p className="text-xs text-slate-600 mt-0.5">
                  Classify whether this item is Suspicious, Legitimate, or Inconclusive. This never overwrites the frozen automated result.
                </p>
              </div>

              <form onSubmit={handleClassifySubmit} className="space-y-4">
                <fieldset className="space-y-2">
                  <legend className="text-xs font-semibold text-slate-700">Verdict *</legend>
                  <div className="space-y-1.5">
                    {(['Suspicious', 'Legitimate', 'Inconclusive'] as ManualVerdict[]).map(
                      (v) => (
                        <label
                          key={v}
                          className="flex items-center gap-2.5 rounded-md border border-slate-200 px-3 py-2 text-sm text-slate-800 cursor-pointer hover:bg-slate-50"
                        >
                          <input
                            type="radio"
                            name="manual-verdict"
                            value={v}
                            checked={classifyVerdict === v}
                            onChange={() => setClassifyVerdict(v)}
                            className="accent-blue-700"
                          />
                          <span className="font-medium">{v}</span>
                        </label>
                      )
                    )}
                  </div>
                </fieldset>

                <div>
                  <label
                    htmlFor="classify-reason"
                    className="block text-xs font-semibold text-slate-700 mb-1"
                  >
                    Classification Reason *
                  </label>
                  <textarea
                    id="classify-reason"
                    rows={3}
                    value={classifyReason}
                    onChange={(e) => {
                      setClassifyReason(e.target.value);
                      if (classifyError) setClassifyError(null);
                    }}
                    placeholder="Explain your classification (min 10 characters)..."
                    className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-700 focus:outline-none"
                  />
                </div>

                {classifyError && (
                  <p role="alert" className="text-xs text-red-700">
                    {classifyError}
                  </p>
                )}

                <button
                  type="submit"
                  className="w-full rounded-md bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-800 transition-colors"
                >
                  Save Manual Verdict
                </button>
              </form>
            </section>
          )}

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
