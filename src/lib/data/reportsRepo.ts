import { SEED_REPORTS } from '../../content/seedReports';
import { ReportCategory } from '../rules/types';
import { readStorage, writeStorage } from './storage';
import {
  EvidenceAttachment,
  FraudReport,
  ReportNote,
  ReportStatus,
  SessionUser,
} from './types';

const REPORTS_KEY = 'bsafe_reports_v1';

export const ALLOWED_EVIDENCE_MIME_TYPES = [
  'image/png',
  'image/jpeg',
  'image/webp',
  'application/pdf',
];

// Keep localStorage resilient while supporting real image/PDF uploads
export const MAX_EVIDENCE_BYTES = 1.5 * 1024 * 1024;

function ensureReports(): FraudReport[] {
  const existing = readStorage<FraudReport[] | null>(REPORTS_KEY, null);
  if (existing && existing.length > 0) return existing;
  writeStorage(REPORTS_KEY, SEED_REPORTS);
  return SEED_REPORTS;
}

export function getReportsForActor(actor: SessionUser): FraudReport[] {
  const all = ensureReports();
  const visible =
    actor.role === 'reviewer' ? all : all.filter((r) => r.userId === actor.id);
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
  if (actor.role !== 'reviewer' && report.userId !== actor.id) {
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
  if (input.evidence) {
    if (!ALLOWED_EVIDENCE_MIME_TYPES.includes(input.evidence.mimeType)) {
      return { error: 'Evidence file must be PNG, JPG, WebP, or PDF.' };
    }
    if (input.evidence.sizeBytes > MAX_EVIDENCE_BYTES) {
      return { error: 'Evidence file exceeds the 1.5 MB limit for local storage.' };
    }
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
    suspiciousContent: input.suspiciousContent?.trim() || undefined,
    evidence: input.evidence,
    checkId: input.checkId,
    triggeredRuleNames: input.triggeredRuleNames,
    status: 'Submitted',
    createdAt: new Date().toISOString(),
    notes: [],
  };

  try {
    writeStorage(REPORTS_KEY, [newReport, ...all]);
  } catch {
    return {
      error:
        'Local browser storage is full. Please attach a smaller evidence file or submit without an attachment.',
    };
  }
  return { report: newReport };
}

export function updateReportAsReviewer(
  actor: SessionUser,
  reportId: string,
  update: { status: ReportStatus; note: string }
): { report?: FraudReport; error?: string } {
  // Strict role enforcement inside the data layer (not just hidden UI controls)
  if (actor.role !== 'reviewer') {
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
  writeStorage(REPORTS_KEY, nextAll);
  return { report: updatedReport };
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
