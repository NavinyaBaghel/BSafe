import { LEARNING_MODULES } from '../../content/modules';
import { readStorage, writeStorage } from './storage';
import {
  BadgeKey,
  EarnedBadge,
  ModuleCompletion,
  QuizAttempt,
  SimulationCompletion,
} from './types';

const MODULES_KEY = 'bsafe_module_completions_v1';
const QUIZZES_KEY = 'bsafe_quiz_attempts_v1';
const SIMS_KEY = 'bsafe_sim_completions_v1';
const BADGES_KEY = 'bsafe_badges_v1';

export interface BadgeDefinition {
  key: BadgeKey;
  title: string;
  description: string;
}

export const BADGE_DEFINITIONS: BadgeDefinition[] = [
  {
    key: 'first-quiz',
    title: 'First Quiz Passed',
    description: 'Passed your first cybersecurity knowledge quiz with 60% or higher.',
  },
  {
    key: 'scam-spotter',
    title: 'Scam Spotter',
    description: 'Correctly evaluated at least 4 interactive "Spot the Scam" examples.',
  },
  {
    key: 'all-modules',
    title: 'All Modules Complete',
    description: 'Completed every core cybersecurity awareness learning module.',
  },
  {
    key: 'quiz-ace',
    title: 'Perfect Score Ace',
    description: 'Scored 100% (5/5) on any cybersecurity module quiz.',
  },
  {
    key: 'fraud-reporter',
    title: 'Community Guardian',
    description: 'Submitted a cyber fraud report to help track scam campaigns.',
  },
];

const SEED_MODULES: ModuleCompletion[] = [
  {
    userId: 'demo-user',
    moduleId: 'mod-phishing-links',
    completedAt: '2026-12-05T14:20:00.000Z',
  },
  {
    userId: 'demo-user',
    moduleId: 'mod-upi-scams',
    completedAt: '2026-12-06T11:10:00.000Z',
  },
];

const SEED_QUIZZES: QuizAttempt[] = [
  {
    id: 'qa-seed-1',
    userId: 'demo-user',
    moduleId: 'mod-phishing-links',
    score: 4,
    total: 5,
    percent: 80,
    passed: true,
    createdAt: '2026-12-05T14:32:00.000Z',
  },
  {
    id: 'qa-seed-2',
    userId: 'demo-user',
    moduleId: 'mod-upi-scams',
    score: 5,
    total: 5,
    percent: 100,
    passed: true,
    createdAt: '2026-12-06T11:25:00.000Z',
  },
];

const SEED_BADGES: EarnedBadge[] = [
  {
    userId: 'demo-user',
    badgeKey: 'first-quiz',
    earnedAt: '2026-12-05T14:32:00.000Z',
  },
  {
    userId: 'demo-user',
    badgeKey: 'quiz-ace',
    earnedAt: '2026-12-06T11:25:00.000Z',
  },
];

function ensureModules(): ModuleCompletion[] {
  const existing = readStorage<ModuleCompletion[] | null>(MODULES_KEY, null);
  if (existing) return existing;
  writeStorage(MODULES_KEY, SEED_MODULES);
  return SEED_MODULES;
}

function ensureQuizzes(): QuizAttempt[] {
  const existing = readStorage<QuizAttempt[] | null>(QUIZZES_KEY, null);
  if (existing) return existing;
  writeStorage(QUIZZES_KEY, SEED_QUIZZES);
  return SEED_QUIZZES;
}

function ensureSims(): SimulationCompletion[] {
  const existing = readStorage<SimulationCompletion[] | null>(SIMS_KEY, null);
  if (existing) return existing;
  writeStorage(SIMS_KEY, []);
  return [];
}

function ensureBadges(): EarnedBadge[] {
  const existing = readStorage<EarnedBadge[] | null>(BADGES_KEY, null);
  if (existing) return existing;
  writeStorage(BADGES_KEY, SEED_BADGES);
  return SEED_BADGES;
}

export function awardBadge(userId: string, badgeKey: BadgeKey): boolean {
  const all = ensureBadges();
  if (all.some((b) => b.userId === userId && b.badgeKey === badgeKey)) {
    return false;
  }
  const res = writeStorage(BADGES_KEY, [
    ...all,
    { userId, badgeKey, earnedAt: new Date().toISOString() },
  ]);
  return res.ok;
}

export function getCompletedModulesForUser(userId: string): ModuleCompletion[] {
  return ensureModules().filter((m) => m.userId === userId);
}

export function toggleModuleComplete(userId: string, moduleId: string): {
  completed: boolean;
  newlyEarnedBadges: BadgeKey[];
  storageError?: string;
} {
  const all = ensureModules();
  const exists = all.some((m) => m.userId === userId && m.moduleId === moduleId);
  const newlyEarnedBadges: BadgeKey[] = [];

  if (exists) {
    const next = all.filter((m) => !(m.userId === userId && m.moduleId === moduleId));
    const res = writeStorage(MODULES_KEY, next);
    if (!res.ok) {
      return { completed: true, newlyEarnedBadges, storageError: res.error };
    }
    return { completed: false, newlyEarnedBadges };
  }

  const next = [
    ...all,
    { userId, moduleId, completedAt: new Date().toISOString() },
  ];
  const res = writeStorage(MODULES_KEY, next);
  if (!res.ok) {
    return { completed: false, newlyEarnedBadges, storageError: res.error };
  }

  const userCompletedCount = next.filter((m) => m.userId === userId).length;
  if (userCompletedCount >= LEARNING_MODULES.length) {
    if (awardBadge(userId, 'all-modules')) {
      newlyEarnedBadges.push('all-modules');
    }
  }

  return { completed: true, newlyEarnedBadges };
}

export function getQuizAttemptsForUser(userId: string): QuizAttempt[] {
  return ensureQuizzes()
    .filter((q) => q.userId === userId)
    .sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());
}

export function recordQuizAttempt(params: {
  userId: string;
  moduleId: string;
  score: number;
  total: number;
}): { attempt: QuizAttempt; newlyEarnedBadges: BadgeKey[]; storageError?: string } {
  const percent = params.total > 0 ? Math.round((params.score / params.total) * 100) : 0;
  const passed = percent >= 60;
  const attempt: QuizAttempt = {
    id: `qa-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    userId: params.userId,
    moduleId: params.moduleId,
    score: params.score,
    total: params.total,
    percent,
    passed,
    createdAt: new Date().toISOString(),
  };

  const all = ensureQuizzes();
  const res = writeStorage(QUIZZES_KEY, [...all, attempt]);
  if (!res.ok) {
    return { attempt, newlyEarnedBadges: [], storageError: res.error };
  }

  const newlyEarnedBadges: BadgeKey[] = [];
  if (passed && awardBadge(params.userId, 'first-quiz')) {
    newlyEarnedBadges.push('first-quiz');
  }
  if (percent === 100 && awardBadge(params.userId, 'quiz-ace')) {
    newlyEarnedBadges.push('quiz-ace');
  }

  return { attempt, newlyEarnedBadges };
}

export function getSimulationCompletionsForUser(userId: string): SimulationCompletion[] {
  return ensureSims().filter((s) => s.userId === userId);
}

export function recordSimulationCompletion(params: {
  userId: string;
  simulationId: string;
  correct: boolean;
}): { newlyEarnedBadges: BadgeKey[]; storageError?: string } {
  const all = ensureSims();
  const filtered = all.filter(
    (s) => !(s.userId === params.userId && s.simulationId === params.simulationId)
  );
  const next: SimulationCompletion[] = [
    ...filtered,
    {
      userId: params.userId,
      simulationId: params.simulationId,
      correct: params.correct,
      completedAt: new Date().toISOString(),
    },
  ];
  const res = writeStorage(SIMS_KEY, next);
  if (!res.ok) {
    return { newlyEarnedBadges: [], storageError: res.error };
  }

  const newlyEarnedBadges: BadgeKey[] = [];
  const correctCount = next.filter((s) => s.userId === params.userId && s.correct).length;
  if (correctCount >= 4 && awardBadge(params.userId, 'scam-spotter')) {
    newlyEarnedBadges.push('scam-spotter');
  }

  return { newlyEarnedBadges };
}

export function getEarnedBadgesForUser(userId: string): EarnedBadge[] {
  return ensureBadges().filter((b) => b.userId === userId);
}

export function getBestScoreByModule(userId: string): Record<string, QuizAttempt | undefined> {
  const attempts = getQuizAttemptsForUser(userId);
  const map: Record<string, QuizAttempt | undefined> = {};
  for (const a of attempts) {
    const existing = map[a.moduleId];
    if (!existing || a.percent > existing.percent) {
      map[a.moduleId] = a;
    }
  }
  return map;
}

export function getOverallProgressSummary(userId: string): {
  completedModules: number;
  totalModules: number;
  passedQuizzes: number;
  totalQuizzes: number;
  completedSimulations: number;
  overallPercent: number;
  nextRecommendedModuleId: string;
} {
  const completed = getCompletedModulesForUser(userId);
  const completedIds = new Set(completed.map((c) => c.moduleId));
  const bestByModule = getBestScoreByModule(userId);
  const passedQuizzes = LEARNING_MODULES.filter((m) => bestByModule[m.id]?.passed).length;
  const sims = getSimulationCompletionsForUser(userId);

  const totalUnits = LEARNING_MODULES.length * 2; // 5 modules + 5 quizzes
  const earnedUnits = completedIds.size + passedQuizzes;
  const overallPercent = Math.round((earnedUnits / totalUnits) * 100);

  const nextUnfinished = LEARNING_MODULES.find((m) => !completedIds.has(m.id));
  const nextUnpassedQuiz = LEARNING_MODULES.find((m) => !bestByModule[m.id]?.passed);
  const nextRecommendedModuleId =
    nextUnfinished?.id ?? nextUnpassedQuiz?.id ?? LEARNING_MODULES[0].id;

  return {
    completedModules: completedIds.size,
    totalModules: LEARNING_MODULES.length,
    passedQuizzes,
    totalQuizzes: LEARNING_MODULES.length,
    completedSimulations: sims.length,
    overallPercent,
    nextRecommendedModuleId,
  };
}
