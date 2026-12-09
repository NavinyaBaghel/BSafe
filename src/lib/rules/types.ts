export type CheckInputType = 'url' | 'email' | 'message';

export type RiskLevel = 'Low' | 'Medium' | 'High';

export type ReportCategory =
  | 'UPI Fraud'
  | 'Banking Scam'
  | 'Phishing'
  | 'Fake Job/Lottery'
  | 'Social Media Scam'
  | 'Other';

export interface RuleMatch {
  start: number;
  end: number;
  text: string;
  source?: 'content' | 'sender';
}

export interface RuleDefinition {
  id: string;
  name: string;
  type: 'url' | 'text' | 'sender';
  weight: number;
  explain: string;
  relatedCategory?: ReportCategory;
  relatedModuleId?: string;
  test: (input: string, context?: { sender?: string; fullText?: string }) => RuleMatch[] | null;
}

export interface TriggeredRule {
  ruleId: string;
  name: string;
  type: 'url' | 'text' | 'sender';
  weight: number;
  explain: string;
  matches: RuleMatch[];
  relatedCategory?: ReportCategory;
  relatedModuleId?: string;
}

export interface AnalysisResult {
  inputType: CheckInputType;
  content: string;
  senderAddress?: string;
  score: number;
  level: RiskLevel;
  triggered: TriggeredRule[];
  extractedUrls: string[];
  suggestedCategory: ReportCategory;
  recommendedModuleId: string;
}
