import { AnalysisResult } from '../rules/types';
import { readStorage, writeStorage } from './storage';
import { SavedCheck } from './types';

const CHECKS_KEY = 'bsafe_checks_v1';

const SEED_CHECKS: SavedCheck[] = [
  {
    id: 'chk-seed-1',
    userId: 'demo-user',
    inputType: 'url',
    content: 'http://sbi-kyc-update-in.xyz/login',
    score: 100,
    level: 'High',
    triggered: [
      {
        ruleId: 'url-brand-impersonation',
        name: 'Trusted Brand Name in Unofficial Domain',
        type: 'url',
        weight: 32,
        explain:
          'The link contains the name of a major bank, UPI app, or service inside a domain that is NOT its official website—a classic phishing impersonation tactic.',
        matches: [{ start: 7, end: 10, text: 'sbi', source: 'content' }],
      },
      {
        ruleId: 'url-suspicious-tld',
        name: 'High-Risk / Suspicious Top-Level Domain',
        type: 'url',
        weight: 20,
        explain:
          'Domains ending in low-cost extensions like .xyz, .top, .click, or .loan are disproportionately used for disposable phishing pages.',
        matches: [{ start: 24, end: 28, text: '.xyz', source: 'content' }],
      },
    ],
    suggestedCategory: 'Phishing',
    recommendedModuleId: 'mod-phishing-links',
    createdAt: '2026-12-07T09:15:00.000Z',
  },
  {
    id: 'chk-seed-2',
    userId: 'demo-user',
    inputType: 'url',
    content: 'https://www.onlinesbi.sbi/retail/login',
    score: 0,
    level: 'Low',
    triggered: [],
    suggestedCategory: 'Phishing',
    recommendedModuleId: 'mod-phishing-links',
    createdAt: '2026-12-06T16:40:00.000Z',
  },
];

function ensureChecks(): SavedCheck[] {
  const existing = readStorage<SavedCheck[] | null>(CHECKS_KEY, null);
  if (existing) return existing;
  writeStorage(CHECKS_KEY, SEED_CHECKS);
  return SEED_CHECKS;
}

export function getRecentChecksForUser(userId: string): SavedCheck[] {
  return ensureChecks()
    .filter((c) => c.userId === userId)
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
}

export function getCheckById(userId: string, checkId: string): SavedCheck | undefined {
  return ensureChecks().find((c) => c.id === checkId && c.userId === userId);
}

export function saveCheckResult(
  userId: string,
  analysis: AnalysisResult
): SavedCheck & { storageError?: string } {
  const all = ensureChecks();
  const saved: SavedCheck = {
    id: `chk-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    userId,
    inputType: analysis.inputType,
    content: analysis.content,
    senderAddress: analysis.senderAddress,
    score: analysis.score,
    level: analysis.level,
    triggered: analysis.triggered,
    suggestedCategory: analysis.suggestedCategory,
    recommendedModuleId: analysis.recommendedModuleId,
    createdAt: new Date().toISOString(),
  };
  const writeRes = writeStorage(CHECKS_KEY, [saved, ...all].slice(0, 100));
  if (!writeRes.ok) {
    return { ...saved, storageError: writeRes.error };
  }
  return saved;
}
