import { FormEvent, useMemo, useState } from 'react';
import { LayoutGroup, motion } from 'motion/react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  HelpCircle,
  Info,
  RotateCcw,
  SearchCheck,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import {
  calculateThreatIndicator,
  classifyReportAsReviewer,
  getAgreementStatus,
  getDefencePanelPlacement,
  getReportsForActor,
  resetDemoReports,
} from '../lib/data/reportsRepo';
import { FraudReport, ManualVerdict, SessionUser } from '../lib/data/types';
import { CheckerPrefill } from './CheckerPage';

interface DefencePageProps {
  user: SessionUser;
  onOpenReport: (reportId: string) => void;
  onTryDemoSample: (prefill: CheckerPrefill) => void;
  onToast: (type: 'success' | 'error', message: string) => void;
}

const JIO_DEMO_SAMPLE =
  'Dear Customer, your mobile bill of Rs.599 is overdue. Pay within 24 hours to avoid disconnection of services: https://www.jio.com/pay';

export function DefencePage({
  user,
  onOpenReport,
  onTryDemoSample,
  onToast,
}: DefencePageProps) {
  const [reports, setReports] = useState<FraudReport[]>(() =>
    getReportsForActor(user)
  );
  const [formulaOpen, setFormulaOpen] = useState(false);
  const [neutralisedOpen, setNeutralisedOpen] = useState(false);
  const [activeClassifyId, setActiveClassifyId] = useState<string | null>(null);
  const [classifyVerdict, setClassifyVerdict] = useState<ManualVerdict>('Legitimate');
  const [classifyReason, setClassifyReason] = useState('');
  const [classifyError, setClassifyError] = useState<string | null>(null);

  const isReviewer = user.role === 'reviewer';

  const { jarvisItems, ultronItems, neutralisedItems, rejectedCount } = useMemo(() => {
    const jarvis: FraudReport[] = [];
    const ultron: FraudReport[] = [];
    const neutralised: FraudReport[] = [];
    let rejected = 0;

    for (const r of reports) {
      const placement = getDefencePanelPlacement(r);
      if (placement === 'rejected') {
        rejected += 1;
      } else if (placement === 'jarvis') {
        jarvis.push(r);
      } else if (placement === 'ultron-neutralised') {
        neutralised.push(r);
      } else {
        ultron.push(r);
      }
    }
    return {
      jarvisItems: jarvis,
      ultronItems: ultron,
      neutralisedItems: neutralised,
      rejectedCount: rejected,
    };
  }, [reports]);

  const threat = useMemo(() => calculateThreatIndicator(reports), [reports]);

  const stats = useMemo(() => {
    let reviewed = 0;
    let agreed = 0;
    let overridden = 0;
    let autoFlaggedCount = 0;
    let autoFlaggedCleared = 0;

    for (const r of reports) {
      if (r.automated && (r.automated.level === 'High' || r.automated.level === 'Medium')) {
        autoFlaggedCount += 1;
        if (r.manualReview?.verdict === 'Legitimate') {
          autoFlaggedCleared += 1;
        }
      }
      if (r.manualReview) {
        reviewed += 1;
        const ag = getAgreementStatus(r);
        if (ag === 'agreed') agreed += 1;
        if (ag === 'overridden') overridden += 1;
      }
    }

    return {
      reviewed,
      agreed,
      overridden,
      autoFlaggedCount,
      autoFlaggedCleared,
    };
  }, [reports]);

  function openClassifyForm(report: FraudReport) {
    setActiveClassifyId(report.id);
    setClassifyVerdict(report.manualReview?.verdict ?? 'Legitimate');
    setClassifyReason('');
    setClassifyError(null);
  }

  function handleClassifySubmit(e: FormEvent, reportId: string) {
    e.preventDefault();
    setClassifyError(null);

    const res = classifyReportAsReviewer(user, reportId, {
      verdict: classifyVerdict,
      reason: classifyReason,
    });

    if (res.error || !res.report) {
      setClassifyError(res.error ?? 'Failed to classify report.');
      onToast('error', res.error ?? 'Failed to classify report.');
      return;
    }

    setReports(getReportsForActor(user));
    setActiveClassifyId(null);
    setClassifyReason('');
    onToast(
      'success',
      res.report.manualReview?.verdict === 'Legitimate'
        ? `${res.report.id} cleared as Legitimate — moved to Reviewed & Cleared.`
        : `${res.report.id} classified as ${res.report.manualReview?.verdict} — remains in Suspicious & Unresolved.`
    );
  }

  function handleResetDemo() {
    resetDemoReports();
    setReports(getReportsForActor(user));
    setActiveClassifyId(null);
    onToast('success', 'Demo reports restored to seeded Phase 2 state.');
  }

  const threatStyles =
    threat.level === 'Critical'
      ? {
          container: 'border-red-300 bg-red-50/70',
          badge: 'bg-red-700 text-white',
          Icon: ShieldAlert,
        }
      : threat.level === 'Elevated'
        ? {
            container: 'border-amber-300 bg-amber-50/70',
            badge: 'bg-amber-600 text-white',
            Icon: AlertTriangle,
          }
        : {
            container: 'border-cyan-300 bg-cyan-50/70',
            badge: 'bg-cyan-700 text-white',
            Icon: ShieldCheck,
          };

  const ThreatIcon = threatStyles.Icon;

  function renderReportCard(report: FraudReport, panel: 'jarvis' | 'ultron') {
    const agreement = getAgreementStatus(report);
    const isEditing = activeClassifyId === report.id;

    return (
      <motion.article
        key={report.id}
        layout
        layoutId={report.id}
        transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
        className={`rounded-lg border bg-white p-4 space-y-3 ${
          panel === 'jarvis' ? 'border-cyan-200' : 'border-red-200'
        }`}
      >
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
              <span className="font-mono font-semibold text-slate-800">{report.id}</span>
              <span aria-hidden="true">·</span>
              <span>{report.category}</span>
            </div>
            <h4 className="text-sm font-semibold text-slate-900 leading-snug">
              {report.title}
            </h4>
          </div>

          {panel === 'ultron' && (
            <span
              className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold shrink-0 ${
                report.manualReview?.verdict === 'Suspicious'
                  ? 'bg-red-100 text-red-800'
                  : report.manualReview?.verdict === 'Inconclusive'
                    ? 'bg-amber-100 text-amber-900'
                    : 'bg-amber-100 text-amber-900'
              }`}
            >
              {report.manualReview ? (
                <>
                  <AlertTriangle className="w-3 h-3" aria-hidden="true" />
                  <span>
                    {report.manualReview.verdict === 'Inconclusive'
                      ? 'Unresolved (Inconclusive)'
                      : 'Unresolved'}
                  </span>
                </>
              ) : (
                <>
                  <Clock className="w-3 h-3" aria-hidden="true" />
                  <span>Awaiting review</span>
                </>
              )}
            </span>
          )}
        </div>

        {/* Chips: Automated + Manual + Agreement */}
        <div className="flex flex-wrap items-center gap-2 text-xs">
          {report.automated ? (
            <span
              className={`inline-flex items-center rounded-md px-2 py-1 font-mono font-semibold tabular-nums ${
                report.automated.level === 'High'
                  ? 'bg-red-50 text-red-800 border border-red-200'
                  : report.automated.level === 'Medium'
                    ? 'bg-amber-50 text-amber-900 border border-amber-200'
                    : 'bg-emerald-50 text-emerald-800 border border-emerald-200'
              }`}
            >
              Automated: {report.automated.level} {report.automated.score}
            </span>
          ) : (
            <span className="inline-flex items-center rounded-md border border-slate-200 bg-slate-50 px-2 py-1 font-mono text-slate-700">
              Automated: None
            </span>
          )}

          <span
            className={`inline-flex items-center gap-1 rounded-md px-2 py-1 font-semibold ${
              report.manualReview?.verdict === 'Legitimate'
                ? 'bg-cyan-50 text-cyan-900 border border-cyan-200'
                : report.manualReview?.verdict === 'Suspicious'
                  ? 'bg-red-50 text-red-800 border border-red-200'
                  : report.manualReview?.verdict === 'Inconclusive'
                    ? 'bg-amber-50 text-amber-900 border border-amber-200'
                    : 'bg-slate-100 text-slate-700 border border-slate-200'
            }`}
          >
            {report.manualReview ? (
              <>
                {report.manualReview.verdict === 'Legitimate' ? (
                  <CheckCircle2 className="w-3 h-3" aria-hidden="true" />
                ) : report.manualReview.verdict === 'Suspicious' ? (
                  <ShieldAlert className="w-3 h-3" aria-hidden="true" />
                ) : (
                  <HelpCircle className="w-3 h-3" aria-hidden="true" />
                )}
                <span>Manual: {report.manualReview.verdict}</span>
              </>
            ) : (
              <span>Manual: Not reviewed yet</span>
            )}
          </span>

          {agreement === 'overridden' && (
            <span className="inline-flex items-center gap-1 rounded-md border border-blue-200 bg-blue-50 px-2 py-1 font-semibold text-blue-900">
              <AlertTriangle className="w-3 h-3" aria-hidden="true" />
              <span>Reviewer overrode automated result</span>
            </span>
          )}
          {agreement === 'agreed' && (
            <span className="inline-flex items-center gap-1 rounded-md border border-emerald-200 bg-emerald-50 px-2 py-1 font-semibold text-emerald-900">
              <CheckCircle2 className="w-3 h-3" aria-hidden="true" />
              <span>Agreed</span>
            </span>
          )}
        </div>

        {report.reviewRequest && !report.manualReview && (
          <div className="rounded border border-blue-200 bg-blue-50/70 px-3 py-2 text-xs text-blue-950">
            <span className="font-semibold">User requested review: </span>
            {report.reviewRequest.reason}
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-slate-100">
          <button
            type="button"
            onClick={() => onOpenReport(report.id)}
            className="inline-flex items-center gap-1 text-xs font-semibold text-blue-700 hover:underline"
          >
            <span>Open full report</span>
            <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
          </button>

          {isReviewer && !isEditing && (
            <button
              type="button"
              onClick={() => openClassifyForm(report)}
              className="rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs font-semibold text-slate-800 hover:bg-slate-50 transition-colors"
            >
              {report.manualReview ? 'Re-classify' : 'Classify'}
            </button>
          )}
        </div>

        {isReviewer && isEditing && (
          <form
            onSubmit={(e) => handleClassifySubmit(e, report.id)}
            className="rounded-md border border-slate-200 bg-slate-50 p-3 space-y-2.5"
          >
            <div className="flex flex-wrap gap-2">
              {(['Legitimate', 'Suspicious', 'Inconclusive'] as ManualVerdict[]).map(
                (v) => (
                  <label
                    key={v}
                    className="inline-flex items-center gap-1.5 rounded border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-800 cursor-pointer"
                  >
                    <input
                      type="radio"
                      name={`classify-${report.id}`}
                      value={v}
                      checked={classifyVerdict === v}
                      onChange={() => setClassifyVerdict(v)}
                      className="accent-blue-700"
                    />
                    <span>{v}</span>
                  </label>
                )
              )}
            </div>
            <textarea
              rows={2}
              value={classifyReason}
              onChange={(e) => {
                setClassifyReason(e.target.value);
                if (classifyError) setClassifyError(null);
              }}
              placeholder="Reason for verdict (min 10 chars)..."
              className="w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 focus:border-blue-700 focus:outline-none"
            />
            {classifyError && (
              <p role="alert" className="text-xs text-red-700">
                {classifyError}
              </p>
            )}
            <div className="flex items-center gap-2">
              <button
                type="submit"
                className="rounded bg-blue-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-800"
              >
                Save Verdict
              </button>
              <button
                type="button"
                onClick={() => setActiveClassifyId(null)}
                className="rounded border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
            </div>
          </form>
        )}
      </motion.article>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header + Actions */}
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
        <div>
          <p className="text-xs font-semibold text-blue-700 uppercase tracking-wide">
            Human-in-the-Loop Triage
          </p>
          <h2 className="mt-1 font-display text-2xl font-bold text-slate-900">
            Review Triage Board
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Separating frozen automated rule results from human verification across Reviewed &amp; Cleared and Suspicious &amp; Unresolved.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() =>
              onTryDemoSample({
                inputType: 'message',
                content: JIO_DEMO_SAMPLE,
                autoRun: true,
              })
            }
            className="inline-flex items-center gap-2 rounded-md bg-blue-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-800 transition-colors whitespace-nowrap"
          >
            <SearchCheck className="w-4 h-4" aria-hidden="true" />
            <span>Try the demo sample</span>
          </button>

          {isReviewer && (
            <button
              type="button"
              onClick={handleResetDemo}
              className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 transition-colors whitespace-nowrap"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Reset demo data</span>
            </button>
          )}
        </div>
      </div>

      {/* Overall Threat Indicator */}
      <section
        className={`rounded-lg border p-5 space-y-3 ${threatStyles.container}`}
        aria-label="Overall threat indicator"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold uppercase tracking-wide ${threatStyles.badge}`}
            >
              <ThreatIcon className="w-4 h-4" aria-hidden="true" />
              <span>Threat Level: {threat.level}</span>
            </span>
            <span className="font-mono text-sm font-semibold text-slate-900 tabular-nums">
              {threat.totalPoints} pts
            </span>
          </div>

          <button
            type="button"
            onClick={() => setFormulaOpen((prev) => !prev)}
            className="inline-flex items-center gap-1 text-xs font-semibold text-slate-800 hover:underline"
          >
            <span>How is this calculated?</span>
            {formulaOpen ? (
              <ChevronUp className="w-4 h-4" aria-hidden="true" />
            ) : (
              <ChevronDown className="w-4 h-4" aria-hidden="true" />
            )}
          </button>
        </div>

        {formulaOpen && (
          <div className="rounded-md border border-slate-200 bg-white p-4 text-xs text-slate-700 space-y-2">
            <p className="font-medium text-slate-900">
              Formula: Active Suspicious &amp; Unresolved items contribute points by automated level (High = 3, Medium = 2, Low = 1), plus +1 if manually confirmed Suspicious. Inconclusive, Reviewed &amp; Cleared, and neutralised items add 0. Thresholds: Calm (0–3), Elevated (4–8), Critical (9+).
            </p>
            {threat.breakdown.length === 0 ? (
              <p className="text-slate-500">No active Suspicious &amp; Unresolved items contributing points.</p>
            ) : (
              <ul className="divide-y divide-slate-100">
                {threat.breakdown.map((item) => (
                  <li
                    key={item.reportId}
                    className="py-1.5 flex flex-wrap items-center justify-between gap-2"
                  >
                    <span className="font-medium text-slate-900">
                      <span className="font-mono">{item.reportId}</span> — {item.title}
                    </span>
                    <span className="font-mono text-slate-700">
                      {item.detail} = {item.points} pts
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </section>

      {/* Automated vs Manual Summary */}
      <section className="rounded-lg border border-slate-200 bg-white p-5 space-y-3">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h3 className="text-sm font-semibold text-slate-900">
            Automated vs. Manual Review Summary
          </h3>
          <span className="text-xs text-slate-500 italic">
            small sample; illustrative only
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="rounded-md border border-slate-200 bg-slate-50 p-3">
            <div className="text-xs text-slate-500">Reviewed</div>
            <div className="mt-1 font-mono text-xl font-bold text-slate-900 tabular-nums">
              {stats.reviewed}
            </div>
          </div>
          <div className="rounded-md border border-slate-200 bg-slate-50 p-3">
            <div className="text-xs text-slate-500">Agreed</div>
            <div className="mt-1 font-mono text-xl font-bold text-emerald-800 tabular-nums">
              {stats.agreed}
            </div>
          </div>
          <div className="rounded-md border border-slate-200 bg-slate-50 p-3">
            <div className="text-xs text-slate-500">Overridden</div>
            <div className="mt-1 font-mono text-xl font-bold text-blue-800 tabular-nums">
              {stats.overridden}
            </div>
          </div>
          <div className="rounded-md border border-slate-200 bg-slate-50 p-3">
            <div className="text-xs text-slate-500">Cleared False Positives</div>
            <div className="mt-1 text-sm font-semibold text-slate-900 tabular-nums">
              Automated flags later cleared by reviewers: {stats.autoFlaggedCleared} of{' '}
              {stats.autoFlaggedCount}
            </div>
          </div>
        </div>
      </section>

      {/* One-line placement rule explanation + Rejected count */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-blue-200 bg-blue-50/70 px-4 py-2.5 text-xs text-blue-950">
        <span>
          Only a human <span className="font-semibold">Legitimate</span> verdict places an item in Reviewed &amp; Cleared — an automated Low result alone never clears an item.
        </span>
        <span className="font-mono text-slate-700">
          Rejected reports excluded: {rejectedCount}
        </span>
      </div>

      {/* Two Panels: J.A.R.V.I.S. and U.L.T.R.O.N. */}
      <LayoutGroup>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
          {/* Reviewed & Cleared */}
          <section
            aria-label="Reviewed and Cleared"
            className="rounded-lg border-2 border-cyan-300 bg-cyan-50/40 p-5 space-y-4"
          >
            <div className="flex items-center justify-between gap-2 border-b border-cyan-200 pb-3">
              <div
                className="flex items-center gap-2 text-cyan-950"
                title="Items verified and classified as Legitimate by a human reviewer."
              >
                <ShieldCheck className="w-5 h-5 text-cyan-700 shrink-0" aria-hidden="true" />
                <div>
                  <h3 className="font-display text-base font-bold">
                    Reviewed &amp; Cleared
                  </h3>
                  <p className="text-xs text-cyan-900/80">
                    Human-verified Legitimate items (automated score preserved for audit).
                  </p>
                </div>
              </div>
              <span className="rounded-full bg-cyan-100 px-2.5 py-0.5 font-mono text-xs font-bold text-cyan-900">
                {jarvisItems.length}
              </span>
            </div>

            {jarvisItems.length === 0 ? (
              <p className="text-sm text-cyan-900/80 py-4 text-center">
                No items have been cleared as Legitimate by a human reviewer yet.
              </p>
            ) : (
              <div className="space-y-3">
                {jarvisItems.map((r) => renderReportCard(r, 'jarvis'))}
              </div>
            )}
          </section>

          {/* Suspicious & Unresolved */}
          <section
            aria-label="Suspicious and Unresolved"
            className="rounded-lg border-2 border-red-300 bg-red-50/40 p-5 space-y-4"
          >
            <div className="flex items-center justify-between gap-2 border-b border-red-200 pb-3">
              <div
                className="flex items-center gap-2 text-red-950"
                title="Items awaiting human review, marked Inconclusive, or confirmed Suspicious."
              >
                <ShieldAlert className="w-5 h-5 text-red-700 shrink-0" aria-hidden="true" />
                <div>
                  <h3 className="font-display text-base font-bold">
                    Suspicious &amp; Unresolved
                  </h3>
                  <p className="text-xs text-red-900/80">
                    Unreviewed, Inconclusive, or active Suspicious reports requiring attention.
                  </p>
                </div>
              </div>
              <span className="rounded-full bg-red-100 px-2.5 py-0.5 font-mono text-xs font-bold text-red-900">
                {ultronItems.length}
              </span>
            </div>

            {ultronItems.length === 0 ? (
              <p className="text-sm text-red-900/80 py-4 text-center">
                No active unresolved or suspicious items right now.
              </p>
            ) : (
              <div className="space-y-3">
                {ultronItems.map((r) => renderReportCard(r, 'ultron'))}
              </div>
            )}

            {/* Collapsed Neutralised threats strip */}
            <div className="pt-2 border-t border-red-200">
              <button
                type="button"
                onClick={() => setNeutralisedOpen((prev) => !prev)}
                className="w-full flex items-center justify-between rounded-md border border-amber-300 bg-amber-50 px-3.5 py-2 text-xs font-semibold text-amber-950 hover:bg-amber-100/70 transition-colors"
              >
                <span>Neutralised threats ({neutralisedItems.length})</span>
                {neutralisedOpen ? (
                  <ChevronUp className="w-4 h-4" aria-hidden="true" />
                ) : (
                  <ChevronDown className="w-4 h-4" aria-hidden="true" />
                )}
              </button>

              {neutralisedOpen && (
                <div className="mt-3 space-y-3">
                  {neutralisedItems.length === 0 ? (
                    <p className="text-xs text-slate-600 px-1">
                      No resolved suspicious threats yet.
                    </p>
                  ) : (
                    neutralisedItems.map((r) => renderReportCard(r, 'ultron'))
                  )}
                </div>
              )}
            </div>
          </section>
        </div>
      </LayoutGroup>

      {/* What automated checks cannot do */}
      <section className="rounded-lg border border-slate-200 bg-white p-6 space-y-3">
        <div className="flex items-center gap-2 text-slate-900">
          <Info className="w-4 h-4 text-blue-700 shrink-0" aria-hidden="true" />
          <h3 className="text-base font-semibold">What automated checks cannot do</h3>
        </div>
        <ul className="list-disc pl-5 space-y-1.5 text-sm text-slate-700">
          <li>Keywords cannot tell a real bank or telecom operator from an imitation.</li>
          <li>
            Negation is not understood — a genuine warning like &ldquo;never share your OTP&rdquo; can still trigger the credentials rule.
          </li>
          <li>Legitimate firms also use urgency and short links in overdue bill or delivery reminders.</li>
          <li>Sender identity cannot be verified from pasted text alone.</li>
        </ul>
        <p className="text-xs text-slate-600 pt-2 border-t border-slate-100">
          A Low automated result is not clearance, and a human Legitimate verdict is a judgment based on context — not a guarantee.
        </p>
      </section>
    </div>
  );
}
