import { ChangeEvent, FormEvent, useEffect, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  FileText,
  Upload,
  X,
} from 'lucide-react';
import {
  ALLOWED_EVIDENCE_MIME_TYPES,
  createFraudReport,
  MAX_EVIDENCE_BYTES,
  MAX_PDF_BYTES,
} from '../lib/data/reportsRepo';
import {
  getModuleForCategory,
  REPORT_CATEGORIES,
} from '../lib/data/categoryMap';
import { awardBadge } from '../lib/data/learningRepo';
import {
  AutomatedSnapshot,
  EvidenceAttachment,
  FraudReport,
  SavedCheck,
  SessionUser,
} from '../lib/data/types';
import { ReportCategory } from '../lib/rules/types';

interface ReportFormPageProps {
  user: SessionUser;
  prefillCheck?: SavedCheck | null;
  prefillMode?: 'fraud' | 'review-request';
  onClearPrefill: () => void;
  onViewReport: (reportId: string) => void;
  onOpenModule: (moduleId: string) => void;
  onOpenQuiz: (moduleId: string) => void;
  onToast: (type: 'success' | 'error', message: string) => void;
}

export function ReportFormPage({
  user,
  prefillCheck,
  prefillMode = 'fraud',
  onClearPrefill,
  onViewReport,
  onOpenModule,
  onOpenQuiz,
  onToast,
}: ReportFormPageProps) {
  const todayStr = new Date().toISOString().slice(0, 10);

  const [category, setCategory] = useState<ReportCategory>('Phishing');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [incidentDate, setIncidentDate] = useState(todayStr);
  const [amountLost, setAmountLost] = useState('');
  const [suspiciousContent, setSuspiciousContent] = useState('');
  const [evidence, setEvidence] = useState<EvidenceAttachment | undefined>(undefined);
  const [linkedCheckId, setLinkedCheckId] = useState<string | undefined>(undefined);
  const [triggeredRuleNames, setTriggeredRuleNames] = useState<string[] | undefined>(undefined);
  const [frozenAutomated, setFrozenAutomated] = useState<AutomatedSnapshot | undefined>(undefined);
  const [isReviewRequest, setIsReviewRequest] = useState<boolean>(prefillMode === 'review-request');
  const [reviewRequestReason, setReviewRequestReason] = useState('');

  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [submittedReport, setSubmittedReport] = useState<FraudReport | null>(null);

  useEffect(() => {
    if (!prefillCheck) return;
    setCategory(prefillCheck.suggestedCategory);
    setSuspiciousContent(
      prefillCheck.senderAddress
        ? `Sender: ${prefillCheck.senderAddress}\n${prefillCheck.content}`
        : prefillCheck.content
    );
    const ruleSummary =
      prefillCheck.triggered.length > 0
        ? `Flagged by BSafe Checker (${prefillCheck.score}/100, ${prefillCheck.level} Risk):\n${prefillCheck.triggered
            .map((r) => `- ${r.name} (+${r.weight} pts)`)
            .join('\n')}`
        : `Submitted from BSafe Checker (${prefillCheck.score}/100, ${prefillCheck.level} Risk).`;

    const requestMode = prefillMode === 'review-request';
    setIsReviewRequest(requestMode);
    setTitle(
      requestMode
        ? `Review request for ${prefillCheck.inputType.toUpperCase()} check — ${prefillCheck.suggestedCategory}`
        : `Suspicious ${prefillCheck.inputType.toUpperCase()} — ${prefillCheck.suggestedCategory}`
    );
    setDescription(ruleSummary);
    setLinkedCheckId(prefillCheck.id);
    setTriggeredRuleNames(prefillCheck.triggered.map((r) => r.name));
    setFrozenAutomated({
      score: prefillCheck.score,
      level: prefillCheck.level,
      triggered: prefillCheck.triggered.map((r) => ({
        ruleId: r.ruleId,
        name: r.name,
        weight: r.weight,
        explain: r.explain,
      })),
      analyzedContent: prefillCheck.content,
      analyzedAt: prefillCheck.createdAt,
      source: 'checker',
    });
    setSubmittedReport(null);
    onClearPrefill();
  }, [prefillCheck, prefillMode]);

  function clearEvidenceError() {
    setFieldErrors((prev) => {
      const next = { ...prev };
      delete next.evidence;
      return next;
    });
  }

  function downscaleImageToJpeg(
    file: File
  ): Promise<{ dataUrl: string; mimeType: string; sizeBytes: number }> {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = () => reject(new Error('Failed to read image file.'));
      reader.onload = () => {
        if (typeof reader.result !== 'string') {
          reject(new Error('Invalid image file data.'));
          return;
        }
        const rawUrl = reader.result;
        const img = new Image();
        img.onerror = () => reject(new Error('Could not decode image.'));
        img.onload = () => {
          const maxSide = 1280;
          const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
          const targetW = Math.max(1, Math.round(img.width * scale));
          const targetH = Math.max(1, Math.round(img.height * scale));
          const canvas = document.createElement('canvas');
          canvas.width = targetW;
          canvas.height = targetH;
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            resolve({ dataUrl: rawUrl, mimeType: file.type, sizeBytes: file.size });
            return;
          }
          ctx.drawImage(img, 0, 0, targetW, targetH);
          const jpegUrl = canvas.toDataURL('image/jpeg', 0.8);
          const approxBytes = Math.round(((jpegUrl.split(',')[1]?.length ?? 0) * 3) / 4);
          resolve({
            dataUrl: jpegUrl,
            mimeType: 'image/jpeg',
            sizeBytes: approxBytes,
          });
        };
        img.src = rawUrl;
      };
      reader.readAsDataURL(file);
    });
  }

  async function handleFileChange(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!ALLOWED_EVIDENCE_MIME_TYPES.includes(file.type)) {
      setFieldErrors((prev) => ({
        ...prev,
        evidence: 'Only PNG, JPG, WebP images or PDF files are supported.',
      }));
      return;
    }

    if (file.type === 'application/pdf') {
      if (file.size > MAX_PDF_BYTES) {
        setFieldErrors((prev) => ({
          ...prev,
          evidence:
            'PDF files are limited to 800 KB because browser localStorage has a ~5 MB total quota.',
        }));
        return;
      }
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === 'string') {
          setEvidence({
            name: file.name,
            mimeType: file.type,
            sizeBytes: file.size,
            dataUrl: reader.result,
          });
          clearEvidenceError();
        }
      };
      reader.readAsDataURL(file);
      return;
    }

    try {
      const compressed = await downscaleImageToJpeg(file);
      if (compressed.sizeBytes > MAX_EVIDENCE_BYTES) {
        setFieldErrors((prev) => ({
          ...prev,
          evidence: 'Compressed image still exceeds the 1.5 MB limit for browser storage.',
        }));
        return;
      }
      setEvidence({
        name: file.name.replace(/\.[^.]+$/, '.jpg'),
        mimeType: compressed.mimeType,
        sizeBytes: compressed.sizeBytes,
        dataUrl: compressed.dataUrl,
      });
      clearEvidenceError();
    } catch {
      setFieldErrors((prev) => ({
        ...prev,
        evidence: 'Could not process the selected image file.',
      }));
    }
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const errors: Record<string, string> = {};

    if (title.trim().length < 5) {
      errors.title = 'Enter a clear summary title (at least 5 characters).';
    }
    if (description.trim().length < 15) {
      errors.description = 'Describe what happened (at least 15 characters).';
    }
    if (!incidentDate) {
      errors.incidentDate = 'Select the date of the incident.';
    }
    if (amountLost.trim() !== '') {
      const parsed = Number(amountLost);
      if (Number.isNaN(parsed) || parsed < 0) {
        errors.amountLost = 'Enter a valid non-negative amount in INR.';
      }
    }

    if (isReviewRequest && reviewRequestReason.trim().length < 10) {
      errors.reviewRequestReason =
        'Please explain why you think it is legitimate or wrong (at least 10 characters).';
    }

    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      onToast('error', 'Please correct the highlighted fields before submitting.');
      return;
    }

    const res = createFraudReport(user, {
      category,
      title: title.trim(),
      description: description.trim(),
      incidentDate,
      amountLost: amountLost.trim() ? Number(amountLost) : 0,
      suspiciousContent: suspiciousContent.trim() || undefined,
      evidence,
      checkId: linkedCheckId,
      triggeredRuleNames,
      automated: frozenAutomated,
      reviewRequestReason: isReviewRequest ? reviewRequestReason.trim() : undefined,
    });

    if (res.error || !res.report) {
      setFieldErrors({ form: res.error ?? 'Failed to save report.' });
      onToast('error', res.error ?? 'Failed to save report.');
      return;
    }

    awardBadge(user.id, 'fraud-reporter');
    setFieldErrors({});
    setSubmittedReport(res.report);
    onToast('success', `Report ${res.report.id} submitted successfully.`);
  }

  if (submittedReport) {
    const recommendedModule = getModuleForCategory(submittedReport.category);
    return (
      <div className="max-w-2xl mx-auto space-y-6">
        <section className="rounded-lg border border-emerald-200 bg-white p-6 sm:p-8 space-y-5">
          <div className="flex items-start gap-3">
            <CheckCircle2 className="w-6 h-6 text-emerald-700 shrink-0 mt-0.5" aria-hidden="true" />
            <div>
              <h2 className="font-display text-xl font-bold text-slate-900">
                Fraud Report Submitted
              </h2>
              <p className="mt-1 text-sm text-slate-600">
                Your report has been queued for review. Keep this Report ID for tracking status updates.
              </p>
            </div>
          </div>

          <div className="rounded-md border border-slate-200 bg-slate-50 p-4 flex flex-wrap items-center justify-between gap-4">
            <div>
              <div className="text-xs text-slate-500">Report ID</div>
              <div className="font-mono text-lg font-bold text-slate-900 tabular-nums">
                {submittedReport.id}
              </div>
            </div>
            <div>
              <div className="text-xs text-slate-500">Category</div>
              <div className="text-sm font-semibold text-slate-900">
                {submittedReport.category}
              </div>
            </div>
            <div>
              <div className="text-xs text-slate-500">Current Status</div>
              <div className="text-sm font-semibold text-slate-900">
                {submittedReport.status}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => onViewReport(submittedReport.id)}
              className="inline-flex items-center gap-2 rounded-md bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-800 transition-colors"
            >
              <span>Track Report Status</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => {
                setSubmittedReport(null);
                setTitle('');
                setDescription('');
                setAmountLost('');
                setSuspiciousContent('');
                setEvidence(undefined);
                setLinkedCheckId(undefined);
                setTriggeredRuleNames(undefined);
              }}
              className="rounded-md border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-800 hover:bg-slate-50 transition-colors"
            >
              Submit Another Report
            </button>
          </div>
        </section>

        {/* Connected Recommended Learning Module */}
        <section className="rounded-lg border border-slate-200 bg-white p-6 space-y-4">
          <div className="flex items-center gap-2 text-xs font-semibold text-blue-700">
            <BookOpen className="w-4 h-4" aria-hidden="true" />
            <span>Recommended Guide for {submittedReport.category}</span>
          </div>
          <div>
            <h3 className="text-base font-semibold text-slate-900">
              {recommendedModule.title}
            </h3>
            <p className="mt-1 text-sm text-slate-600 leading-relaxed">
              {recommendedModule.summary}
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => onOpenModule(recommendedModule.id)}
              className="inline-flex items-center gap-2 rounded-md bg-blue-700 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-800 transition-colors"
            >
              <span>Read Module</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => onOpenQuiz(recommendedModule.id)}
              className="rounded-md border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-800 hover:bg-slate-50 transition-colors"
            >
              Take Related Quiz
            </button>
          </div>
        </section>
      </div>
    );
  }

  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <h2 className="font-display text-2xl font-bold text-slate-900">
          Report Cyber Fraud
        </h2>
        <p className="mt-1 text-sm text-slate-600">
          Log phishing links, fake UPI collect requests, KYC scams, or social engineering attempts. Reviewers will update status notes directly on your report.
        </p>
      </div>

      <form
        onSubmit={handleSubmit}
        noValidate
        className="rounded-lg border border-slate-200 bg-white p-6 space-y-5"
      >
        {linkedCheckId && (
          <div className="rounded-md border border-blue-200 bg-blue-50/70 px-4 py-3 text-xs text-blue-900 space-y-1">
            <div>
              {isReviewRequest
                ? 'False-positive / review request pre-filled from your Suspicious Content Checker analysis. The automated rule snapshot below is frozen for reviewer comparison.'
                : 'Pre-filled from your Suspicious Content Checker analysis. Review or edit any details below before submitting.'}
            </div>
            {frozenAutomated && (
              <div className="font-mono text-xs text-blue-950">
                Frozen Automated Result: {frozenAutomated.level} ({frozenAutomated.score}/100,{' '}
                {frozenAutomated.triggered.length} rule{frozenAutomated.triggered.length === 1 ? '' : 's'})
              </div>
            )}
          </div>
        )}

        {isReviewRequest && (
          <div>
            <label
              htmlFor="review-request-reason"
              className="block text-sm font-medium text-slate-800 mb-1"
            >
              Why do you think it is legitimate or wrong? *
            </label>
            <textarea
              id="review-request-reason"
              rows={3}
              value={reviewRequestReason}
              onChange={(e) => {
                setReviewRequestReason(e.target.value);
                if (fieldErrors.reviewRequestReason) {
                  setFieldErrors((prev) => {
                    const next = { ...prev };
                    delete next.reviewRequestReason;
                    return next;
                  });
                }
              }}
              placeholder="Explain why you believe this message/link is legitimate or why the automated score is wrong (min 10 characters)..."
              className="w-full rounded-md border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-700 focus:outline-none"
            />
            {fieldErrors.reviewRequestReason && (
              <p role="alert" className="mt-1 text-xs text-red-700">
                {fieldErrors.reviewRequestReason}
              </p>
            )}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label
              htmlFor="report-category"
              className="block text-sm font-medium text-slate-800 mb-1"
            >
              Fraud Category *
            </label>
            <select
              id="report-category"
              value={category}
              onChange={(e) => setCategory(e.target.value as ReportCategory)}
              className="w-full rounded-md border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-700 focus:outline-none"
            >
              {REPORT_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="report-date"
              className="block text-sm font-medium text-slate-800 mb-1"
            >
              Date of Incident *
            </label>
            <input
              id="report-date"
              type="date"
              max={todayStr}
              value={incidentDate}
              onChange={(e) => setIncidentDate(e.target.value)}
              className="w-full rounded-md border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 font-mono focus:border-blue-700 focus:outline-none"
            />
            {fieldErrors.incidentDate && (
              <p role="alert" className="mt-1 text-xs text-red-700">
                {fieldErrors.incidentDate}
              </p>
            )}
          </div>
        </div>

        <div>
          <label
            htmlFor="report-title"
            className="block text-sm font-medium text-slate-800 mb-1"
          >
            Incident Title *
          </label>
          <input
            id="report-title"
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g., Fake SBI KYC expiry SMS with .xyz link"
            className="w-full rounded-md border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-700 focus:outline-none"
          />
          {fieldErrors.title && (
            <p role="alert" className="mt-1 text-xs text-red-700">
              {fieldErrors.title}
            </p>
          )}
        </div>

        <div>
          <label
            htmlFor="report-description"
            className="block text-sm font-medium text-slate-800 mb-1"
          >
            What Happened (Description &amp; Notes) *
          </label>
          <textarea
            id="report-description"
            rows={5}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Describe how the scammer contacted you, what they asked for, and any actions taken..."
            className="w-full rounded-md border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-700 focus:outline-none"
          />
          {fieldErrors.description && (
            <p role="alert" className="mt-1 text-xs text-red-700">
              {fieldErrors.description}
            </p>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label
              htmlFor="report-amount"
              className="block text-sm font-medium text-slate-800 mb-1"
            >
              Amount Lost (INR) <span className="text-slate-400 font-normal">(optional)</span>
            </label>
            <input
              id="report-amount"
              type="number"
              min="0"
              step="1"
              value={amountLost}
              onChange={(e) => setAmountLost(e.target.value)}
              placeholder="0"
              className="w-full rounded-md border border-slate-300 bg-white px-3.5 py-2.5 text-sm font-mono tabular-nums text-slate-900 placeholder:text-slate-400 focus:border-blue-700 focus:outline-none"
            />
            {fieldErrors.amountLost && (
              <p role="alert" className="mt-1 text-xs text-red-700">
                {fieldErrors.amountLost}
              </p>
            )}
          </div>

          <div>
            <label
              htmlFor="report-evidence"
              className="block text-sm font-medium text-slate-800 mb-1"
            >
              Supporting Evidence <span className="text-slate-400 font-normal">(PNG/JPG/PDF, max 1.5 MB)</span>
            </label>
            <label
              htmlFor="report-evidence"
              className="flex items-center justify-center gap-2 rounded-md border border-dashed border-slate-300 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-700 hover:bg-slate-100 cursor-pointer transition-colors"
            >
              <Upload className="w-4 h-4 text-slate-500" aria-hidden="true" />
              <span className="truncate">
                {evidence ? evidence.name : 'Upload screenshot or PDF'}
              </span>
            </label>
            <input
              id="report-evidence"
              type="file"
              accept="image/png,image/jpeg,image/webp,application/pdf"
              onChange={handleFileChange}
              className="sr-only"
            />
            {fieldErrors.evidence && (
              <p role="alert" className="mt-1 text-xs text-red-700">
                {fieldErrors.evidence}
              </p>
            )}
          </div>
        </div>

        {/* Evidence Preview */}
        {evidence && (
          <div className="rounded-md border border-slate-200 bg-slate-50 p-3 flex items-center justify-between gap-4">
            <div className="flex items-center gap-3 min-w-0">
              {evidence.mimeType.startsWith('image/') &&
              evidence.dataUrl.startsWith('data:image/') ? (
                <img
                  src={evidence.dataUrl}
                  alt={`Preview of ${evidence.name}`}
                  className="h-14 w-14 rounded object-cover border border-slate-200 shrink-0"
                />
              ) : (
                <span className="h-14 w-14 rounded bg-white border border-slate-200 flex items-center justify-center shrink-0">
                  <FileText className="w-5 h-5 text-slate-600" aria-hidden="true" />
                </span>
              )}
              <div className="min-w-0">
                <p className="text-sm font-medium text-slate-900 truncate">{evidence.name}</p>
                <p className="text-xs text-slate-500 font-mono tabular-nums">
                  {(evidence.sizeBytes / 1024).toFixed(1)} KB
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setEvidence(undefined)}
              aria-label="Remove attached evidence"
              className="p-1.5 text-slate-500 hover:text-slate-900"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        )}

        <div>
          <label
            htmlFor="report-suspicious"
            className="block text-sm font-medium text-slate-800 mb-1"
          >
            Suspicious URL / SMS / Email Content{' '}
            <span className="text-slate-400 font-normal">(optional)</span>
          </label>
          <textarea
            id="report-suspicious"
            rows={3}
            value={suspiciousContent}
            onChange={(e) => setSuspiciousContent(e.target.value)}
            placeholder="Paste the exact suspicious link, phone number, or text message..."
            className="w-full rounded-md border border-slate-300 bg-white px-3.5 py-2.5 font-mono text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-700 focus:outline-none"
          />
        </div>

        {fieldErrors.form && (
          <div
            role="alert"
            className="rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
          >
            {fieldErrors.form}
          </div>
        )}

        <div className="pt-2 flex items-center justify-end gap-3">
          <button
            type="submit"
            className="inline-flex items-center gap-2 rounded-md bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white hover:bg-slate-800 transition-colors"
          >
            <span>Submit Fraud Report</span>
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      </form>
    </div>
  );
}
