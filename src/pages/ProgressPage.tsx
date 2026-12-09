import { Award, CheckCircle2, Circle, ArrowRight } from 'lucide-react';
import { LEARNING_MODULES } from '../content/modules';
import { SCAM_SIMULATIONS } from '../content/simulations';
import {
  BADGE_DEFINITIONS,
  getBestScoreByModule,
  getCompletedModulesForUser,
  getEarnedBadgesForUser,
  getOverallProgressSummary,
  getQuizAttemptsForUser,
} from '../lib/data/learningRepo';
import { getModuleById } from '../lib/data/categoryMap';
import { SessionUser } from '../lib/data/types';
import { ScoreHistoryChart } from '../components/ScoreHistoryChart';

interface ProgressPageProps {
  user: SessionUser;
  onOpenModule: (moduleId: string) => void;
  onStartQuiz: (moduleId: string) => void;
}

export function ProgressPage({
  user,
  onOpenModule,
  onStartQuiz,
}: ProgressPageProps) {
  const summary = getOverallProgressSummary(user.id);
  const completedModules = getCompletedModulesForUser(user.id);
  const completedMap = new Map(completedModules.map((c) => [c.moduleId, c.completedAt]));
  const bestByModule = getBestScoreByModule(user.id);
  const attempts = getQuizAttemptsForUser(user.id);
  const earnedBadges = getEarnedBadgesForUser(user.id);
  const earnedBadgeMap = new Map(earnedBadges.map((b) => [b.badgeKey, b.earnedAt]));

  return (
    <div className="space-y-8">
      <div>
        <h2 className="font-display text-2xl font-bold text-slate-900">
          Your Learning Progress
        </h2>
        <p className="mt-1 text-sm text-slate-600">
          Track completed awareness modules, quiz scores over time, and earned digital safety badges.
        </p>
      </div>

      {/* Overall Progress Bar & KPIs */}
      <section className="rounded-lg border border-slate-200 bg-white p-6 space-y-5">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <h3 className="text-base font-semibold text-slate-900">
              Overall Readiness Progress
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Combines your 5 learning modules and 5 passing module quizzes (60%+).
            </p>
          </div>
          <span className="font-mono text-2xl font-bold text-slate-900 tabular-nums">
            {summary.overallPercent}%
          </span>
        </div>

        <div className="h-3 rounded-full bg-slate-100 overflow-hidden">
          <div
            className="h-full rounded-full bg-blue-700"
            style={{ width: `${summary.overallPercent}%` }}
          />
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-2 border-t border-slate-200">
          <div>
            <div className="text-xs text-slate-500">Modules Completed</div>
            <div className="mt-1 font-mono text-xl font-semibold text-slate-900 tabular-nums">
              {summary.completedModules} / {summary.totalModules}
            </div>
          </div>
          <div>
            <div className="text-xs text-slate-500">Quizzes Passed</div>
            <div className="mt-1 font-mono text-xl font-semibold text-slate-900 tabular-nums">
              {summary.passedQuizzes} / {summary.totalQuizzes}
            </div>
          </div>
          <div>
            <div className="text-xs text-slate-500">Spot the Scam Tried</div>
            <div className="mt-1 font-mono text-xl font-semibold text-slate-900 tabular-nums">
              {summary.completedSimulations} / {SCAM_SIMULATIONS.length}
            </div>
          </div>
          <div>
            <div className="text-xs text-slate-500">Badges Earned</div>
            <div className="mt-1 font-mono text-xl font-semibold text-slate-900 tabular-nums">
              {earnedBadges.length} / {BADGE_DEFINITIONS.length}
            </div>
          </div>
        </div>
      </section>

      {/* Score History Chart */}
      <ScoreHistoryChart attempts={attempts} />

      {/* Module Checklist + Best Quiz Scores */}
      <section className="rounded-lg border border-slate-200 bg-white">
        <div className="px-5 py-4 border-b border-slate-200">
          <h3 className="text-base font-semibold text-slate-900">
            Module Completion &amp; Best Quiz Scores
          </h3>
        </div>
        <div className="divide-y divide-slate-200">
          {LEARNING_MODULES.map((mod) => {
            const completedAt = completedMap.get(mod.id);
            const best = bestByModule[mod.id];

            return (
              <div
                key={mod.id}
                className="px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div className="flex items-start gap-3 min-w-0">
                  {completedAt ? (
                    <CheckCircle2
                      className="w-5 h-5 text-emerald-700 shrink-0 mt-0.5"
                      aria-hidden="true"
                    />
                  ) : (
                    <Circle
                      className="w-5 h-5 text-slate-300 shrink-0 mt-0.5"
                      aria-hidden="true"
                    />
                  )}
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-slate-900">{mod.title}</div>
                    <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-slate-500">
                      <span>
                        {completedAt
                          ? `Completed ${new Date(completedAt).toLocaleDateString('en-IN', {
                              day: '2-digit',
                              month: 'short',
                            })}`
                          : 'Not completed yet'}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">
                        Best quiz:{' '}
                        {best
                          ? `${best.score}/${best.total} (${best.percent}%)`
                          : 'Not attempted'}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => onOpenModule(mod.id)}
                    className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-800 hover:bg-slate-50 whitespace-nowrap"
                  >
                    {completedAt ? 'Review' : 'Read'}
                  </button>
                  <button
                    type="button"
                    onClick={() => onStartQuiz(mod.id)}
                    className="inline-flex items-center gap-1 rounded-md bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 whitespace-nowrap"
                  >
                    <span>{best ? 'Retake' : 'Take Quiz'}</span>
                    <ArrowRight className="w-3 h-3" aria-hidden="true" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Badges */}
      <section className="space-y-3">
        <h3 className="text-base font-semibold text-slate-900">Earned Badges</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {BADGE_DEFINITIONS.map((badge) => {
            const earnedAt = earnedBadgeMap.get(badge.key);
            return (
              <div
                key={badge.key}
                className={`rounded-lg border p-4 space-y-2 ${
                  earnedAt
                    ? 'border-blue-200 bg-white'
                    : 'border-slate-200 bg-slate-50/70 opacity-75'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Award
                      className={`w-4 h-4 shrink-0 ${
                        earnedAt ? 'text-blue-700' : 'text-slate-400'
                      }`}
                      aria-hidden="true"
                    />
                    <span className="text-sm font-semibold text-slate-900">
                      {badge.title}
                    </span>
                  </div>
                  <span
                    className={`text-xs font-mono ${
                      earnedAt ? 'text-emerald-700 font-semibold' : 'text-slate-400'
                    }`}
                  >
                    {earnedAt ? 'Earned' : 'Locked'}
                  </span>
                </div>
                <p className="text-xs text-slate-600 leading-relaxed">
                  {badge.description}
                </p>
                {earnedAt && (
                  <p className="text-xs font-mono text-slate-500 tabular-nums">
                    Unlocked{' '}
                    {new Date(earnedAt).toLocaleDateString('en-IN', {
                      day: '2-digit',
                      month: 'short',
                      year: 'numeric',
                    })}
                  </p>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* Recent Quiz Attempts Table */}
      {attempts.length > 0 && (
        <section className="rounded-lg border border-slate-200 bg-white overflow-x-auto">
          <div className="px-5 py-4 border-b border-slate-200">
            <h3 className="text-base font-semibold text-slate-900">Quiz Attempt History</h3>
          </div>
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                <th className="py-3 px-4">Module</th>
                <th className="py-3 px-4">Date</th>
                <th className="py-3 px-4 text-right">Score</th>
                <th className="py-3 px-4 text-right">Result</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {[...attempts].reverse().map((a) => (
                <tr key={a.id}>
                  <td className="py-3 px-4 font-medium text-slate-900">
                    {getModuleById(a.moduleId).title}
                  </td>
                  <td className="py-3 px-4 font-mono text-xs text-slate-600 tabular-nums">
                    {new Date(a.createdAt).toLocaleString('en-IN', {
                      day: '2-digit',
                      month: 'short',
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </td>
                  <td className="py-3 px-4 text-right font-mono text-xs font-semibold text-slate-900 tabular-nums">
                    {a.score}/{a.total} ({a.percent}%)
                  </td>
                  <td
                    className={`py-3 px-4 text-right text-xs font-semibold ${
                      a.passed ? 'text-emerald-700' : 'text-red-700'
                    }`}
                  >
                    {a.passed ? 'Passed' : 'Below 60%'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}
    </div>
  );
}
