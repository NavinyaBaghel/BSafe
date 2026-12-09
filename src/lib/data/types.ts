import { CheckInputType, ReportCategory, RiskLevel, TriggeredRule } from '../rules/types';

export type UserRole = 'user' | 'reviewer';

export interface UserAccount {
  id: string;
  name: string;
  email: string;
  passwordHash: string;
  salt: string;
  iterations: number;
  role: UserRole;
  createdAt: string;
}

export interface SessionUser {
  id: string;
  name: string;
  email: string;
  role: UserRole;
}

export interface SavedCheck {
  id: string;
  userId: string;
  inputType: CheckInputType;
  content: string;
  senderAddress?: string;
  score: number;
  level: RiskLevel;
  triggered: TriggeredRule[];
  suggestedCategory: ReportCategory;
  recommendedModuleId: string;
  createdAt: string;
}

export type ReportStatus = 'Submitted' | 'Under Review' | 'Resolved' | 'Rejected';

export type ManualVerdict = 'Suspicious' | 'Legitimate' | 'Inconclusive';

export interface AutomatedSnapshot {
  score: number;
  level: RiskLevel;
  triggered: Array<{
    ruleId: string;
    name: string;
    weight: number;
    explain: string;
  }>;
  analyzedContent: string;
  analyzedAt: string;
  source: 'checker' | 'auto-run-at-submission';
}

export interface ReviewRequest {
  reason: string;
  requestedBy: string;
  requestedAt: string;
}

export interface ManualReviewEntry {
  verdict: ManualVerdict;
  reason: string;
  reviewerId: string;
  reviewerName: string;
  reviewedAt: string;
}

export interface ReportNote {
  id: string;
  reviewerId: string;
  reviewerName: string;
  note: string;
  statusChange?: ReportStatus;
  createdAt: string;
}

export interface EvidenceAttachment {
  name: string;
  mimeType: string;
  sizeBytes: number;
  dataUrl: string;
}

export interface FraudReport {
  id: string;
  userId: string;
  reporterName: string;
  reporterEmail: string;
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
  reviewRequest?: ReviewRequest;
  manualReview?: ManualReviewEntry;
  reviewHistory: ManualReviewEntry[];
  status: ReportStatus;
  createdAt: string;
  notes: ReportNote[];
}

export interface ModuleCompletion {
  userId: string;
  moduleId: string;
  completedAt: string;
}

export interface QuizAttempt {
  id: string;
  userId: string;
  moduleId: string;
  score: number;
  total: number;
  percent: number;
  passed: boolean;
  createdAt: string;
}

export interface SimulationCompletion {
  userId: string;
  simulationId: string;
  correct: boolean;
  completedAt: string;
}

export type BadgeKey =
  | 'first-quiz'
  | 'scam-spotter'
  | 'all-modules'
  | 'quiz-ace'
  | 'fraud-reporter';

export interface EarnedBadge {
  userId: string;
  badgeKey: BadgeKey;
  earnedAt: string;
}
