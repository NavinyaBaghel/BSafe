import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Award,
  CheckCircle2,
  RotateCcw,
  XCircle,
} from 'lucide-react';
import { MODULE_QUIZZES, ModuleQuiz } from '../content/quizzes';
import { getModuleById } from '../lib/data/categoryMap';
import {
  getBestScoreByModule,
  getQuizAttemptsForUser,
  recordQuizAttempt,
} from '../lib/data/learningRepo';
import { SessionUser } from '../lib/data/types';

interface QuizzesPageProps {
  user: SessionUser;
  initialModuleId?: string | null;
  onClearInitialModule: () => void;
  onOpenProgress: () => void;
  onToast: (type: 'success' | 'error', message: string) => void;
}

export function QuizzesPage({
  user,
  initialModuleId,
  onClearInitialModule,
  onOpenProgress,
  onToast,
}: QuizzesPageProps) {
  const [activeQuizId, setActiveQuizId] = useState<string | null>(
    initialModuleId ?? null
  );
  const [questionIndex, setQuestionIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [finished, setFinished] = useState(false);
  const [lastAttemptPercent, setLastAttemptPercent] = useState<number | null>(null);

  const [bestByModule, setBestByModule] = useState(() =>
    getBestScoreByModule(user.id)
  );
  const [attempts, setAttempts] = useState(() => getQuizAttemptsForUser(user.id));

  useEffect(() => {
    if (initialModuleId) {
      startQuiz(initialModuleId);
      onClearInitialModule();
    }
  }, [initialModuleId]);

  function startQuiz(moduleId: string) {
    setActiveQuizId(moduleId);
    setQuestionIndex(0);
    setAnswers({});
    setFinished(false);
    setLastAttemptPercent(null);
  }

  const activeQuiz: ModuleQuiz | null = activeQuizId
    ? MODULE_QUIZZES.find((q) => q.moduleId === activeQuizId) ?? null
    : null;

  function handleSelectOption(questionId: string, optionIdx: number) {
    if (answers[questionId] !== undefined) return;
    setAnswers((prev) => ({ ...prev, [questionId]: optionIdx }));
  }

  function handleFinishQuiz(quiz: ModuleQuiz) {
    const score = quiz.questions.reduce((acc, q) => {
      return acc + (answers[q.id] === q.correctIndex ? 1 : 0);
    }, 0);

    const res = recordQuizAttempt({
      userId: user.id,
      moduleId: quiz.moduleId,
      score,
      total: quiz.questions.length,
    });

    setBestByModule(getBestScoreByModule(user.id));
    setAttempts(getQuizAttemptsForUser(user.id));
    setLastAttemptPercent(res.attempt.percent);
    setFinished(true);

    if (res.newlyEarnedBadges.length > 0) {
      onToast(
        'success',
        `Quiz saved (${res.attempt.percent}%). New badge unlocked!`
      );
    } else if (res.attempt.passed) {
      onToast('success', `Passed! You scored ${score}/${quiz.questions.length} (${res.attempt.percent}%).`);
    } else {
      onToast('error', `Scored ${score}/${quiz.questions.length} (${res.attempt.percent}%). Need 60% to pass—try again!`);
    }
  }

  if (activeQuiz) {
    const currentQ = activeQuiz.questions[questionIndex];
    const selectedIdx = answers[currentQ.id];
    const isAnswered = selectedIdx !== undefined;

    if (finished) {
      const score = activeQuiz.questions.reduce(
        (acc, q) => acc + (answers[q.id] === q.correctIndex ? 1 : 0),
        0
      );
      const percent = lastAttemptPercent ?? Math.round((score / activeQuiz.questions.length) * 100);
      const passed = percent >= activeQuiz.passPercent;

      return (
        <div className="max-w-2xl mx-auto space-y-6">
          <section className="rounded-lg border border-slate-200 bg-white p-6 sm:p-8 space-y-6 text-center">
            <div className="flex justify-center">
              {passed ? (
                <CheckCircle2 className="w-10 h-10 text-emerald-700" aria-hidden="true" />
              ) : (
                <XCircle className="w-10 h-10 text-red-700" aria-hidden="true" />
              )}
            </div>

            <div>
              <p className="text-xs font-semibold text-slate-500">{activeQuiz.title}</p>
              <h2 className="mt-1 font-display text-2xl font-bold text-slate-900">
                {passed ? 'Quiz Passed!' : 'Keep Practicing'}
              </h2>
              <p className="mt-2 font-mono text-3xl font-bold text-slate-900 tabular-nums">
                {score} / {activeQuiz.questions.length} ({percent}%)
              </p>
              <p className="mt-1 text-sm text-slate-600">
                Pass mark is {activeQuiz.passPercent}%. Your attempt has been saved to your Progress dashboard.
              </p>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => startQuiz(activeQuiz.moduleId)}
                className="inline-flex items-center gap-2 rounded-md border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-900 hover:bg-slate-50 transition-colors"
              >
                <RotateCcw className="w-4 h-4" aria-hidden="true" />
                <span>Retake Quiz</span>
              </button>
              <button
                type="button"
                onClick={onOpenProgress}
                className="inline-flex items-center gap-2 rounded-md bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-800 transition-colors"
              >
                <Award className="w-4 h-4" aria-hidden="true" />
                <span>View Progress</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveQuizId(null)}
                className="text-sm font-medium text-blue-700 hover:underline px-2"
              >
                All Quizzes
              </button>
            </div>
          </section>
        </div>
      );
    }

    return (
      <div className="max-w-3xl space-y-6">
        <button
          type="button"
          onClick={() => setActiveQuizId(null)}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          <span>All Quizzes</span>
        </button>

        <section className="rounded-lg border border-slate-200 bg-white p-6 sm:p-8 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-slate-200">
            <div>
              <h2 className="font-display text-xl font-bold text-slate-900">
                {activeQuiz.title}
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Pass mark: {activeQuiz.passPercent}% · Instant feedback on every question
              </p>
            </div>
            <span className="font-mono text-xs font-semibold text-slate-700 tabular-nums">
              Question {questionIndex + 1} of {activeQuiz.questions.length}
            </span>
          </div>

          <div className="h-1.5 rounded-full bg-slate-100 overflow-hidden">
            <div
              className="h-full rounded-full bg-blue-700"
              style={{
                width: `${((questionIndex + 1) / activeQuiz.questions.length) * 100}%`,
              }}
            />
          </div>

          <h3 className="text-base sm:text-lg font-semibold text-slate-900 leading-snug">
            {currentQ.question}
          </h3>

          <div className="space-y-2.5" role="radiogroup" aria-label="Answer choices">
            {currentQ.options.map((opt, idx) => {
              const isSelected = selectedIdx === idx;
              const isCorrect = idx === currentQ.correctIndex;

              let cls =
                'border-slate-300 bg-white text-slate-800 hover:border-slate-400 hover:bg-slate-50';
              if (isAnswered && isCorrect) {
                cls = 'border-emerald-600 bg-emerald-50 text-emerald-950 font-medium';
              } else if (isAnswered && isSelected && !isCorrect) {
                cls = 'border-red-600 bg-red-50 text-red-950';
              }

              return (
                <button
                  key={idx}
                  type="button"
                  disabled={isAnswered}
                  onClick={() => handleSelectOption(currentQ.id, idx)}
                  className={`w-full text-left rounded-md border px-4 py-3 text-sm transition-colors flex items-start gap-3 ${cls}`}
                >
                  <span className="font-mono text-xs text-slate-500 mt-0.5 shrink-0">
                    {String.fromCharCode(65 + idx)}.
                  </span>
                  <span>{opt}</span>
                </button>
              );
            })}
          </div>

          {isAnswered && (
            <div
              className={`rounded-md border p-4 text-sm leading-relaxed ${
                selectedIdx === currentQ.correctIndex
                  ? 'border-emerald-200 bg-emerald-50/70 text-emerald-950'
                  : 'border-amber-200 bg-amber-50/70 text-slate-900'
              }`}
            >
              <span className="font-semibold">
                {selectedIdx === currentQ.correctIndex ? 'Correct — ' : 'Explanation — '}
              </span>
              {currentQ.explanation}
            </div>
          )}

          <div className="pt-2 flex items-center justify-end">
            {questionIndex < activeQuiz.questions.length - 1 ? (
              <button
                type="button"
                disabled={!isAnswered}
                onClick={() => setQuestionIndex(questionIndex + 1)}
                className="inline-flex items-center gap-2 rounded-md bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-40 transition-colors"
              >
                <span>Next Question</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
            ) : (
              <button
                type="button"
                disabled={!isAnswered}
                onClick={() => handleFinishQuiz(activeQuiz)}
                className="inline-flex items-center gap-2 rounded-md bg-blue-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-800 disabled:opacity-40 transition-colors"
              >
                <span>Finish &amp; See Score</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
            )}
          </div>
        </section>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-2xl font-bold text-slate-900">
          Knowledge Quizzes
        </h2>
        <p className="mt-1 text-sm text-slate-600">
          Test your scam recognition skills. Each module quiz has 5 multiple-choice questions with instant explanations and a 60% pass mark.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {MODULE_QUIZZES.map((quiz) => {
          const mod = getModuleById(quiz.moduleId);
          const best = bestByModule[quiz.moduleId];
          const modAttempts = attempts.filter((a) => a.moduleId === quiz.moduleId);

          return (
            <article
              key={quiz.moduleId}
              className="rounded-lg border border-slate-200 bg-white p-6 flex flex-col justify-between space-y-5"
            >
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
                  <span>
                    {mod.category} · {quiz.questions.length} questions
                  </span>
                  {best && (
                    <span
                      className={`font-mono font-semibold tabular-nums ${
                        best.passed ? 'text-emerald-700' : 'text-amber-800'
                      }`}
                    >
                      Best: {best.percent}% ({best.passed ? 'Passed' : 'Retry'})
                    </span>
                  )}
                </div>
                <h3 className="font-display text-lg font-bold text-slate-900">
                  {quiz.title}
                </h3>
                <p className="text-xs text-slate-500 font-mono tabular-nums">
                  {modAttempts.length === 0
                    ? 'Not attempted yet'
                    : `${modAttempts.length} ${modAttempts.length === 1 ? 'attempt' : 'attempts'} logged`}
                </p>
              </div>

              <div className="pt-4 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => startQuiz(quiz.moduleId)}
                  className="inline-flex items-center gap-2 rounded-md bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 transition-colors"
                >
                  <span>{best ? 'Retake Quiz' : 'Start Quiz'}</span>
                  <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}
