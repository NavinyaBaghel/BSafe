import { SEED_REPORTS } from '../../content/seedReports';
import { analyzeContent } from '../rules/scorer';
import { ReportCategory } from '../rules/types';
import { getAccountRoleById } from './authRepo';
import { readStorage, writeStorage } from './storage';
import {
  AutomatedSnapshot,
  EvidenceAttachment,
  FraudReport,
  ManualReviewEntry,
  ManualVerdict,
  ReportNote,
  ReportStatus,
  SessionUser,
} from './types';

const REPORTS_KEY = 'bsafe_reports_v2';

export const ALLOWED_EVIDENCE_MIME_TYPES = [
  'image/png',
  'image/jpeg',
  'image/webp',
  'application/pdf',
];

// Keep localStorage resilient while supporting real image/PDF uploads
export const MAX_EVIDENCE_BYTES = 1.5 * 1024 * 1024;
export const MAX_PDF_BYTES = 800 * 1024;

function normalizeReport(r: FraudReport): FraudReport {
  return {
    ...r,
    notes: Array.isArray(r.notes) ? r.notes : [],
    reviewHistory: Array.isArray(r.reviewHistory) ? r.reviewHistory : [],
  };
}

function ensureReports(): FraudReport[] {
  const existing = readStorage<FraudReport[] | null>(REPORTS_KEY, null);
  if (existing && Array.isArray(existing) && existing.length > 0) {
    return existing.map(normalizeReport);
  }
  writeStorage(REPORTS_KEY, SEED_REPORTS);
  return SEED_REPORTS.map(normalizeReport);
}

export function resetDemoReports(): FraudReport[] {
  writeStorage(REPORTS_KEY, SEED_REPORTS);
  return SEED_REPORTS.map(normalizeReport);
}

export function isVerifiedReviewer(actor: SessionUser): boolean {
  // Never trust actor.role from the session object alone; re-resolve from the accounts store
  return getAccountRoleById(actor.id) === 'reviewer';
}

export function getReportsForActor(actor: SessionUser): FraudReport[] {
  const all = ensureReports();
  const visible = isVerifiedReviewer(actor)
    ? all
    : all.filter((r) => r.userId === actor.id);
  return [...visible].sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );
}

export function getReportByIdForActor(
  actor: SessionUser,
  reportId: string
): FraudReport | null {
  const all = ensureReports();
  const report = all.find((r) => r.id === reportId);
  if (!report) return null;
  if (!isVerifiedReviewer(actor) && report.userId !== actor.id) {
    return null;
  }
  return report;
}

export interface CreateReportInput {
  category: ReportCategory;
  title: string;
  description: string;
  incidentDate: string;
  amountLost?: number;
  suspiciousContent?: string;
  evidence?: EvidenceAttachment;
  checkId?: string;
  triggeredRuleNames?: string[];
  automated?: AutomatedSnapshot;
  reviewRequestReason?: string;
}

function freezeSnapshot(snapshot: AutomatedSnapshot): AutomatedSnapshot {
  return {
    score: snapshot.score,
    level: snapshot.level,
    triggered: snapshot.triggered.map((t) => ({
      ruleId: t.ruleId,
      name: t.name,
      weight: t.weight,
      explain: t.explain,
    })),
    analyzedContent: snapshot.analyzedContent,
    analyzedAt: snapshot.analyzedAt,
    source: snapshot.source,
  };
}

export function createFraudReport(
  actor: SessionUser,
  input: CreateReportInput
): { report?: FraudReport; error?: string } {
  const title = input.title.trim();
  const description = input.description.trim();

  if (title.length < 5) {
    return { error: 'Please provide a descriptive title (at least 5 characters).' };
  }
  if (description.length < 15) {
    return { error: 'Please describe what happened (at least 15 characters).' };
  }
  if (!input.incidentDate) {
    return { error: 'Please select the date of the incident.' };
  }
  if (input.amountLost !== undefined && (Number.isNaN(input.amountLost) || input.amountLost < 0)) {
    return { error: 'Amount lost must be a valid non-negative number.' };
  }
  if (input.reviewRequestReason !== undefined && input.reviewRequestReason.trim().length < 10) {
    return {
      error: 'Please explain why you think the result is wrong or legitimate (at least 10 characters).',
    };
  }
  if (input.evidence) {
    if (!ALLOWED_EVIDENCE_MIME_TYPES.includes(input.evidence.mimeType)) {
      return { error: 'Evidence file must be PNG, JPG, WebP, or PDF.' };
    }
    const maxBytes =
      input.evidence.mimeType === 'application/pdf' ? MAX_PDF_BYTES : MAX_EVIDENCE_BYTES;
    if (input.evidence.sizeBytes > maxBytes) {
      return {
        error:
          input.evidence.mimeType === 'application/pdf'
            ? 'PDF file exceeds the 800 KB limit for local browser storage.'
            : 'Evidence file exceeds the 1.5 MB limit for local storage.',
      };
    }
    const expectedPrefix = `data:${input.evidence.mimeType};`;
    if (!input.evidence.dataUrl.startsWith(expectedPrefix)) {
      return { error: 'Evidence file content does not match the declared file type.' };
    }
  }

  const trimmedSuspicious = input.suspiciousContent?.trim() || undefined;
  const nowIso = new Date().toISOString();

  let automated: AutomatedSnapshot | undefined;
  if (input.automated) {
    automated = freezeSnapshot(input.automated);
  } else if (trimmedSuspicious) {
    const res = analyzeContent({ inputType: 'message', content: trimmedSuspicious });
    automated = {
      score: res.score,
      level: res.level,
      triggered: res.triggered.map((r) => ({
        ruleId: r.ruleId,
        name: r.name,
        weight: r.weight,
        explain: r.explain,
      })),
      analyzedContent: trimmedSuspicious,
      analyzedAt: nowIso,
      source: 'auto-run-at-submission',
    };
  }

  const all = ensureReports();
  const nextNumber = 1010 + all.length;
  const newReport: FraudReport = {
    id: `RPT-2026-${nextNumber}`,
    userId: actor.id,
    reporterName: actor.name,
    reporterEmail: actor.email,
    category: input.category,
    title,
    description,
    incidentDate: input.incidentDate,
    amountLost: input.amountLost ?? 0,
    suspiciousContent: trimmedSuspicious,
    evidence: input.evidence,
    checkId: input.checkId,
    triggeredRuleNames:
      input.triggeredRuleNames ?? automated?.triggered.map((r) => r.name),
    automated,
    reviewRequest: input.reviewRequestReason?.trim()
      ? {
          reason: input.reviewRequestReason.trim(),
          requestedBy: actor.name,
          requestedAt: nowIso,
        }
      : undefined,
    reviewHistory: [],
    status: 'Submitted',
    createdAt: nowIso,
    notes: [],
  };

  const writeRes = writeStorage(REPORTS_KEY, [newReport, ...all]);
  if (!writeRes.ok) {
    return {
      error:
        writeRes.error ??
        'Browser storage is full. Remove old reports or use a smaller file.',
    };
  }
  return { report: newReport };
}

export function updateReportAsReviewer(
  actor: SessionUser,
  reportId: string,
  update: { status: ReportStatus; note: string }
): { report?: FraudReport; error?: string } {
  // Re-resolve role from accounts store instead of trusting session role
  if (!isVerifiedReviewer(actor)) {
    return { error: 'Unauthorized: Only reviewers can update report status or add reviewer notes.' };
  }

  const trimmedNote = update.note.trim();
  const all = ensureReports();
  const index = all.findIndex((r) => r.id === reportId);
  if (index === -1) {
    return { error: 'Report not found.' };
  }

  const existing = all[index];
  const statusChanged = existing.status !== update.status;

  if (!statusChanged && !trimmedNote) {
    return { error: 'Please change the status or enter a progress note.' };
  }

  const newNote: ReportNote = {
    id: `note-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    reviewerId: actor.id,
    reviewerName: actor.name,
    note:
      trimmedNote ||
      `Status updated from ${existing.status} to ${update.status}.`,
    statusChange: statusChanged ? update.status : undefined,
    createdAt: new Date().toISOString(),
  };

  const updatedReport: FraudReport = {
    ...existing,
    status: update.status,
    notes: [...existing.notes, newNote],
  };

  const nextAll = [...all];
  nextAll[index] = updatedReport;
  const writeRes = writeStorage(REPORTS_KEY, nextAll);
  if (!writeRes.ok) {
    return { error: writeRes.error ?? 'Browser storage is full. Remove old reports or use a smaller file.' };
  }
  return { report: updatedReport };
}

const VERDICT_TO_STATUS: Record<ManualVerdict, ReportStatus> = {
  Legitimate: 'Resolved',
  Suspicious: 'Under Review',
  Inconclusive: 'Under Review',
};

export function classifyReportAsReviewer(
  actor: SessionUser,
  reportId: string,
  input: { verdict: ManualVerdict; reason: string }
): { report?: FraudReport; error?: string } {
  if (!isVerifiedReviewer(actor)) {
    return { error: 'Unauthorized: Only reviewers can classify reports.' };
  }

  const trimmedReason = input.reason.trim();
  if (trimmedReason.length < 10) {
    return { error: 'Please provide a classification reason (at least 10 characters).' };
  }

  const all = ensureReports();
  const index = all.findIndex((r) => r.id === reportId);
  if (index === -1) {
    return { error: 'Report not found.' };
  }

  const existing = all[index];
  const entry: ManualReviewEntry = {
    verdict: input.verdict,
    reason: trimmedReason,
    reviewerId: actor.id,
    reviewerName: actor.name,
    reviewedAt: new Date().toISOString(),
  };

  // Never modify `automated` — keep the frozen snapshot intact
  const updatedReport: FraudReport = {
    ...existing,
    automated: existing.automated,
    manualReview: entry,
    reviewHistory: [...(existing.reviewHistory ?? []), entry],
    status: VERDICT_TO_STATUS[input.verdict],
  };

  const nextAll = [...all];
  nextAll[index] = updatedReport;
  const writeRes = writeStorage(REPORTS_KEY, nextAll);
  if (!writeRes.ok) {
    return { error: writeRes.error ?? 'Browser storage is full. Remove old reports or use a smaller file.' };
  }
  return { report: updatedReport };
}

export function requestReviewOfResult(
  actor: SessionUser,
  reportId: string,
  reason: string
): { report?: FraudReport; error?: string } {
  const all = ensureReports();
  const index = all.findIndex((r) => r.id === reportId);
  if (index === -1) {
    return { error: 'Report not found.' };
  }

  const existing = all[index];
  if (existing.userId !== actor.id) {
    return { error: 'Unauthorized: You can only request a review on your own reports.' };
  }

  if (existing.reviewRequest) {
    return { error: 'A review request has already been submitted for this report.' };
  }

  const trimmedReason = reason.trim();
  if (trimmedReason.length < 10) {
    return {
      error: 'Please explain why you think the automated result is wrong or legitimate (at least 10 characters).',
    };
  }

  const updatedReport: FraudReport = {
    ...existing,
    reviewRequest: {
      reason: trimmedReason,
      requestedBy: actor.name,
      requestedAt: new Date().toISOString(),
    },
  };

  const nextAll = [...all];
  nextAll[index] = updatedReport;
  const writeRes = writeStorage(REPORTS_KEY, nextAll);
  if (!writeRes.ok) {
    return { error: writeRes.error ?? 'Browser storage is full. Remove old reports or use a smaller file.' };
  }
  return { report: updatedReport };
}

export type DefencePlacement =
  | 'jarvis'
  | 'ultron'
  | 'ultron-neutralised'
  | 'rejected';

export function getDefencePanelPlacement(report: FraudReport): DefencePlacement {
  if (report.status === 'Rejected') {
    return 'rejected';
  }
  if (report.manualReview?.verdict === 'Legitimate') {
    return 'jarvis';
  }
  if (report.manualReview?.verdict === 'Suspicious' && report.status === 'Resolved') {
    return 'ultron-neutralised';
  }
  return 'ultron';
}

export type AgreementStatus =
  | 'agreed'
  | 'overridden'
  | 'inconclusive'
  | 'unreviewed'
  | 'no-automated';

export function getAgreementStatus(report: FraudReport): AgreementStatus {
  if (!report.manualReview) return 'unreviewed';
  if (report.manualReview.verdict === 'Inconclusive') return 'inconclusive';
  if (!report.automated) return 'no-automated';

  const autoIsFlagged =
    report.automated.level === 'High' || report.automated.level === 'Medium';
  const manualIsSuspicious = report.manualReview.verdict === 'Suspicious';
  return autoIsFlagged === manualIsSuspicious ? 'agreed' : 'overridden';
}

export type ThreatIndicatorLevel = 'Calm' | 'Elevated' | 'Critical';

export interface ThreatBreakdownItem {
  reportId: string;
  title: string;
  points: number;
  detail: string;
}

export function calculateThreatIndicator(reports: FraudReport[]): {
  totalPoints: number;
  level: ThreatIndicatorLevel;
  breakdown: ThreatBreakdownItem[];
} {
  const breakdown: ThreatBreakdownItem[] = [];
  let totalPoints = 0;

  for (const report of reports) {
    if (getDefencePanelPlacement(report) !== 'ultron') continue;
    if (report.manualReview?.verdict === 'Inconclusive') continue;

    let points = 0;
    const parts: string[] = [];

    if (report.automated) {
      const autoPts =
        report.automated.level === 'High'
          ? 3
          : report.automated.level === 'Medium'
            ? 2
            : 1;
      points += autoPts;
      parts.push(`Automated ${report.automated.level} (+${autoPts})`);
    }

    if (report.manualReview?.verdict === 'Suspicious') {
      points += 1;
      parts.push('Confirmed Suspicious (+1)');
    }

    if (points > 0) {
      totalPoints += points;
      breakdown.push({
        reportId: report.id,
        title: report.title,
        points,
        detail: parts.join(' + '),
      });
    }
  }

  const level: ThreatIndicatorLevel =
    totalPoints >= 9 ? 'Critical' : totalPoints >= 4 ? 'Elevated' : 'Calm';

  return { totalPoints, level, breakdown };
}

export function getReportSummaryCounts(reports: FraudReport[]): {
  total: number;
  submitted: number;
  underReview: number;
  resolved: number;
  rejected: number;
} {
  return {
    total: reports.length,
    submitted: reports.filter((r) => r.status === 'Submitted').length,
    underReview: reports.filter((r) => r.status === 'Under Review').length,
    resolved: reports.filter((r) => r.status === 'Resolved').length,
    rejected: reports.filter((r) => r.status === 'Rejected').length,
  };
}
