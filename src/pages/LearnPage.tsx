import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Eye,
  HelpCircle,
  Loader2,
  SearchCheck,
  Sparkles,
} from 'lucide-react';
import { LEARNING_MODULES, LearningModule } from '../content/modules';
import { SCAM_SIMULATIONS, ScamSimulation } from '../content/simulations';
import { QuizQuestion } from '../content/quizzes';
import {
  getCompletedModulesForUser,
  getSimulationCompletionsForUser,
  recordSimulationCompletion,
  toggleModuleComplete,
} from '../lib/data/learningRepo';
import { SessionUser } from '../lib/data/types';
import { useAiEnabled } from '../lib/ai/health';
import { CheckerPrefill } from './CheckerPage';

interface LearnPageProps {
  user: SessionUser;
  initialModuleId?: string | null;
  onClearInitialModule: () => void;
  onTryInChecker: (prefill: CheckerPrefill) => void;
  onStartQuiz: (moduleId: string) => void;
  onToast: (type: 'success' | 'error', message: string) => void;
}

export function LearnPage({
  user,
  initialModuleId,
  onClearInitialModule,
  onTryInChecker,
  onStartQuiz,
  onToast,
}: LearnPageProps) {
  const [activeTab, setActiveTab] = useState<'modules' | 'simulations'>('modules');
  const [selectedModuleId, setSelectedModuleId] = useState<string | null>(
    initialModuleId ?? null
  );
  const [completedIds, setCompletedIds] = useState<Set<string>>(
    () => new Set(getCompletedModulesForUser(user.id).map((m) => m.moduleId))
  );

  // Spot-the-scam interactive state
  const [simIndex, setSimIndex] = useState(0);
  const [clickedSpans, setClickedSpans] = useState<Record<string, string[]>>({});
  const [simVerdicts, setSimVerdicts] = useState<
    Record<string, { choice: 'scam' | 'legit'; correct: boolean }>
  >({});
  const [completedSims, setCompletedSims] = useState(() =>
    getSimulationCompletionsForUser(user.id)
  );

  // AI-generated practice question state inside module reader
  const aiEnabled = useAiEnabled();
  const [aiQuestionLoading, setAiQuestionLoading] = useState(false);
  const [aiQuestion, setAiQuestion] = useState<QuizQuestion | null>(null);
  const [aiSelectedOption, setAiSelectedOption] = useState<number | null>(null);
  const [aiUnavailable, setAiUnavailable] = useState(false);

  useEffect(() => {
    if (initialModuleId) {
      setActiveTab('modules');
      setSelectedModuleId(initialModuleId);
      setAiQuestion(null);
      setAiSelectedOption(null);
      setAiUnavailable(false);
      onClearInitialModule();
    }
  }, [initialModuleId]);

  const activeModule: LearningModule | null = selectedModuleId
    ? LEARNING_MODULES.find((m) => m.id === selectedModuleId) ?? null
    : null;

  function handleToggleComplete(moduleId: string) {
    const res = toggleModuleComplete(user.id, moduleId);
    setCompletedIds(new Set(getCompletedModulesForUser(user.id).map((m) => m.moduleId)));
    if (res.completed) {
      onToast(
        'success',
        res.newlyEarnedBadges.includes('all-modules')
          ? 'Module completed! You earned the "All Modules Complete" badge.'
          : 'Module marked as complete.'
      );
    } else {
      onToast('success', 'Module marked as incomplete.');
    }
  }

  async function handleGeneratePracticeQuestion(mod: LearningModule) {
    setAiQuestionLoading(true);
    setAiUnavailable(false);
    setAiSelectedOption(null);
    try {
      const res = await fetch('/api/ai/quiz', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          moduleTitle: mod.title,
          moduleSummary: mod.summary,
        }),
      });
      const data = await res.json();
      if (!res.ok || data.unavailable || !data.practiceQuestion) {
        setAiUnavailable(true);
      } else {
        setAiQuestion(data.practiceQuestion);
      }
    } catch {
      setAiUnavailable(true);
    } finally {
      setAiQuestionLoading(false);
    }
  }

  function handleToggleSpan(simId: string, spanId: string) {
    if (simVerdicts[simId]) return;
    setClickedSpans((prev) => {
      const current = prev[simId] ?? [];
      const exists = current.includes(spanId);
      return {
        ...prev,
        [simId]: exists ? current.filter((id) => id !== spanId) : [...current, spanId],
      };
    });
  }

  function handleSubmitSimulation(sim: ScamSimulation, choice: 'scam' | 'legit') {
    const isCorrect = (choice === 'scam') === sim.isScam;
    setSimVerdicts((prev) => ({
      ...prev,
      [sim.id]: { choice, correct: isCorrect },
    }));
    const res = recordSimulationCompletion({
      userId: user.id,
      simulationId: sim.id,
      correct: isCorrect,
    });
    setCompletedSims(getSimulationCompletionsForUser(user.id));

    if (res.newlyEarnedBadges.includes('scam-spotter')) {
      onToast('success', 'Spot on! You unlocked the "Scam Spotter" badge.');
    }
  }

  // Single Module Reader View
  if (activeTab === 'modules' && activeModule) {
    const isDone = completedIds.has(activeModule.id);

    return (
      <div className="space-y-6 max-w-4xl">
        <button
          type="button"
          onClick={() => {
            setSelectedModuleId(null);
            setAiQuestion(null);
            setAiUnavailable(false);
          }}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          <span>All Learning Modules</span>
        </button>

        <section className="rounded-lg border border-slate-200 bg-white p-6 sm:p-8 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4 pb-5 border-b border-slate-200">
            <div>
              <div className="flex items-center gap-2 text-xs text-slate-500">
                <span>{activeModule.category}</span>
                <span aria-hidden="true">·</span>
                <span>{activeModule.readMinutes} min read</span>
                <span aria-hidden="true">·</span>
                <span>{activeModule.sections.length} key lessons</span>
              </div>
              <h2 className="mt-1.5 font-display text-2xl font-bold text-slate-900">
                {activeModule.title}
              </h2>
              <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                {activeModule.summary}
              </p>
            </div>

            <button
              type="button"
              onClick={() => handleToggleComplete(activeModule.id)}
              className={`inline-flex items-center gap-2 rounded-md px-4 py-2 text-sm font-semibold transition-colors whitespace-nowrap shrink-0 ${
                isDone
                  ? 'bg-emerald-700 text-white hover:bg-emerald-800'
                  : 'border border-slate-300 bg-white text-slate-900 hover:bg-slate-50'
              }`}
            >
              <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
              <span>{isDone ? 'Completed' : 'Mark as complete'}</span>
            </button>
          </div>

          <div className="space-y-6">
            {activeModule.sections.map((section, idx) => (
              <article key={section.id} className="space-y-2">
                <h3 className="text-base font-semibold text-slate-900">
                  {String(idx + 1).padStart(2, '0')}. {section.heading}
                </h3>
                <p className="text-sm text-slate-700 leading-relaxed">{section.body}</p>
                <p className="text-xs font-medium text-slate-800 bg-slate-50 border border-slate-200 rounded-md px-3.5 py-2.5">
                  Key habit: {section.keyTakeaway}
                </p>
              </article>
            ))}
          </div>

          {/* Connected Actions: Try in Checker & Take Quiz */}
          <div className="pt-6 border-t border-slate-200 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() =>
                onTryInChecker({
                  inputType: activeModule.checkerExample.inputType,
                  content: activeModule.checkerExample.content,
                  senderAddress: activeModule.checkerExample.senderAddress,
                  autoRun: true,
                })
              }
              className="inline-flex items-center gap-2 rounded-md bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-800 transition-colors whitespace-nowrap"
            >
              <SearchCheck className="w-4 h-4" aria-hidden="true" />
              <span>Try it in the checker</span>
            </button>

            <button
              type="button"
              onClick={() => onStartQuiz(activeModule.id)}
              className="inline-flex items-center gap-2 rounded-md bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-800 transition-colors whitespace-nowrap"
            >
              <HelpCircle className="w-4 h-4" aria-hidden="true" />
              <span>Take Module Quiz</span>
            </button>

            {aiEnabled ? (
              <button
                type="button"
                onClick={() => handleGeneratePracticeQuestion(activeModule)}
                disabled={aiQuestionLoading}
                className="inline-flex items-center gap-2 rounded-md border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-900 hover:bg-slate-50 disabled:opacity-60 transition-colors whitespace-nowrap"
              >
                {aiQuestionLoading ? (
                  <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                ) : (
                  <Sparkles className="w-4 h-4 text-blue-700" aria-hidden="true" />
                )}
                <span>Generate a new practice question</span>
              </button>
            ) : (
              <span className="text-xs text-slate-500">
                AI helpers are off; all checks and quizzes use built-in content.
              </span>
            )}
          </div>

          {aiUnavailable && (
            <div className="rounded-md border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-700">
              AI unavailable right now. You can still take the full 5-question quiz for this module.
            </div>
          )}

          {aiQuestion && (
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h4 className="text-sm font-semibold text-slate-900">
                  AI Practice Question
                </h4>
                <span className="text-xs text-slate-500">
                  AI-generated explanation. Not a guarantee of safety.
                </span>
              </div>
              <p className="text-sm font-medium text-slate-900">{aiQuestion.question}</p>
              <div className="space-y-2">
                {aiQuestion.options.map((opt, idx) => {
                  const chosen = aiSelectedOption === idx;
                  const answered = aiSelectedOption !== null;
                  const isCorrect = idx === aiQuestion.correctIndex;
                  let cls =
                    'border-slate-300 bg-white text-slate-800 hover:bg-slate-100';
                  if (answered && isCorrect) {
                    cls = 'border-emerald-600 bg-emerald-50 text-emerald-950 font-medium';
                  } else if (answered && chosen && !isCorrect) {
                    cls = 'border-red-600 bg-red-50 text-red-950';
                  }

                  return (
                    <button
                      key={idx}
                      type="button"
                      disabled={answered}
                      onClick={() => setAiSelectedOption(idx)}
                      className={`w-full text-left rounded-md border px-3.5 py-2.5 text-sm transition-colors ${cls}`}
                    >
                      {opt}
                    </button>
                  );
                })}
              </div>
              {aiSelectedOption !== null && (
                <div className="rounded-md border border-slate-200 bg-white p-3.5 text-sm text-slate-700">
                  <span className="font-semibold text-slate-900">
                    {aiSelectedOption === aiQuestion.correctIndex ? 'Correct: ' : 'Not quite: '}
                  </span>
                  {aiQuestion.explanation}
                </div>
              )}
            </div>
          )}
        </section>
      </div>
    );
  }

  const activeSim = SCAM_SIMULATIONS[simIndex];
  const simVerdict = simVerdicts[activeSim.id];
  const selectedSpanIds = clickedSpans[activeSim.id] ?? [];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-bold text-slate-900">
            Cybersecurity Awareness &amp; Interactive Learning
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Master practical habits through short Indian-context guides and realistic &ldquo;Spot the Scam&rdquo; exercises.
          </p>
        </div>

        <div
          className="flex items-center gap-1 p-1 rounded-lg bg-slate-200/70 self-start sm:self-auto"
          role="tablist"
          aria-label="Learning sections"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'modules'}
            onClick={() => setActiveTab('modules')}
            className={`px-4 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
              activeTab === 'modules'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Learning Modules ({LEARNING_MODULES.length})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'simulations'}
            onClick={() => setActiveTab('simulations')}
            className={`px-4 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
              activeTab === 'simulations'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Spot the Scam ({SCAM_SIMULATIONS.length})
          </button>
        </div>
      </div>

      {activeTab === 'modules' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {LEARNING_MODULES.map((mod, idx) => {
            const isDone = completedIds.has(mod.id);
            return (
              <article
                key={mod.id}
                className="rounded-lg border border-slate-200 bg-white p-6 flex flex-col justify-between space-y-5"
              >
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
                    <span>
                      {String(idx + 1).padStart(2, '0')}. {mod.category} · {mod.readMinutes} min
                    </span>
                    {isDone && (
                      <span className="inline-flex items-center gap-1 font-semibold text-emerald-700">
                        <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Completed</span>
                      </span>
                    )}
                  </div>
                  <h3 className="font-display text-lg font-bold text-slate-900">
                    {mod.title}
                  </h3>
                  <p className="text-sm text-slate-600 leading-relaxed">{mod.summary}</p>
                </div>

                <div className="pt-4 border-t border-slate-200 flex flex-wrap items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => setSelectedModuleId(mod.id)}
                    className="inline-flex items-center gap-1.5 rounded-md bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800 transition-colors whitespace-nowrap"
                  >
                    <span>Read Module</span>
                    <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onTryInChecker({
                        inputType: mod.checkerExample.inputType,
                        content: mod.checkerExample.content,
                        senderAddress: mod.checkerExample.senderAddress,
                        autoRun: true,
                      })
                    }
                    className="rounded-md border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-800 hover:bg-slate-50 transition-colors whitespace-nowrap"
                  >
                    Try in checker
                  </button>
                  <button
                    type="button"
                    onClick={() => onStartQuiz(mod.id)}
                    className="text-xs font-medium text-blue-700 hover:underline ml-auto whitespace-nowrap"
                  >
                    Quiz
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        /* Spot the Scam Interactive Lab */
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Scenario selector list */}
          <aside className="lg:col-span-4 rounded-lg border border-slate-200 bg-white divide-y divide-slate-200">
            <div className="p-4 flex items-center justify-between">
              <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                <Eye className="w-4 h-4 text-blue-700" aria-hidden="true" />
                <span>Scenarios</span>
              </div>
              <span className="font-mono text-xs text-slate-500 tabular-nums">
                {completedSims.filter((s) => s.correct).length}/{SCAM_SIMULATIONS.length} correct
              </span>
            </div>

            {SCAM_SIMULATIONS.map((sim, idx) => {
              const saved = completedSims.find((s) => s.simulationId === sim.id);
              const isSelected = idx === simIndex;
              return (
                <button
                  key={sim.id}
                  type="button"
                  onClick={() => setSimIndex(idx)}
                  className={`w-full text-left px-4 py-3 flex items-center justify-between gap-2 transition-colors ${
                    isSelected ? 'bg-slate-100' : 'hover:bg-slate-50'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-slate-900 truncate">
                      #{idx + 1} · {sim.channel}
                    </div>
                    <div className="text-xs text-slate-500 truncate">{sim.senderLabel}</div>
                  </div>
                  {saved && (
                    <span
                      className={`text-xs font-semibold shrink-0 ${
                        saved.correct ? 'text-emerald-700' : 'text-red-700'
                      }`}
                    >
                      {saved.correct ? 'Correct' : 'Reviewed'}
                    </span>
                  )}
                </button>
              );
            })}
          </aside>

          {/* Active Simulation Stage */}
          <section className="lg:col-span-8 rounded-lg border border-slate-200 bg-white p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-slate-200">
              <div>
                <p className="text-xs font-semibold text-blue-700">
                  Scenario {simIndex + 1} of {SCAM_SIMULATIONS.length} · {activeSim.channel}
                </p>
                <h3 className="mt-0.5 text-base font-semibold text-slate-900">
                  Tap any phrases that look suspicious, then choose your verdict
                </h3>
              </div>
              <span className="font-mono text-xs text-slate-500">
                Includes both scams &amp; genuine messages
              </span>
            </div>

            {/* Simulated Message Card */}
            <div className="rounded-lg border border-slate-300 bg-slate-50 overflow-hidden">
              <div className="px-4 py-3 bg-white border-b border-slate-200 flex flex-wrap items-center justify-between gap-2 text-xs">
                <div>
                  <span className="text-slate-500">From: </span>
                  <span className="font-mono font-semibold text-slate-900">
                    {activeSim.senderLabel}
                  </span>
                </div>
                <span className="font-mono text-slate-500">{activeSim.timestamp}</span>
              </div>

              {activeSim.subject && (
                <div className="px-4 py-2 bg-white border-b border-slate-200 text-xs">
                  <span className="text-slate-500">Subject: </span>
                  <span className="font-semibold text-slate-900">{activeSim.subject}</span>
                </div>
              )}

              <div className="p-5 text-sm leading-relaxed text-slate-900">
                {activeSim.spans.map((span) => {
                  const isUserMarked = selectedSpanIds.includes(span.id);
                  const revealed = Boolean(simVerdict);

                  let spanClass =
                    'rounded-xs px-0.5 transition-colors cursor-pointer hover:bg-amber-100/70';
                  if (!revealed && isUserMarked) {
                    spanClass =
                      'rounded-xs px-0.5 bg-amber-200 text-slate-950 underline decoration-amber-600 decoration-2 cursor-pointer';
                  } else if (revealed && span.isSuspicious) {
                    spanClass =
                      'rounded-xs px-0.5 bg-red-100 text-red-950 underline decoration-red-600 decoration-2';
                  } else if (revealed && isUserMarked && !span.isSuspicious) {
                    spanClass = 'rounded-xs px-0.5 bg-slate-200 text-slate-700';
                  }

                  return (
                    <button
                      key={span.id}
                      type="button"
                      onClick={() => handleToggleSpan(activeSim.id, span.id)}
                      disabled={revealed}
                      className={`inline text-left font-normal ${spanClass}`}
                    >
                      {span.text}
                    </button>
                  );
                })}
              </div>
            </div>

            {!simVerdict ? (
              <div className="flex flex-wrap items-center justify-between gap-3">
                <span className="text-xs text-slate-500 tabular-nums">
                  {selectedSpanIds.length} phrase{selectedSpanIds.length === 1 ? '' : 's'} marked
                </span>
                <div className="flex flex-wrap gap-3">
                  <button
                    type="button"
                    onClick={() => handleSubmitSimulation(activeSim, 'scam')}
                    className="rounded-md bg-red-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-red-800 transition-colors"
                  >
                    Flag as Scam
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSubmitSimulation(activeSim, 'legit')}
                    className="rounded-md border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-900 hover:bg-slate-50 transition-colors"
                  >
                    Looks Fine
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                <div
                  className={`rounded-md border p-4 space-y-2 ${
                    simVerdict.correct
                      ? 'border-emerald-200 bg-emerald-50/70'
                      : 'border-amber-200 bg-amber-50/70'
                  }`}
                >
                  <p className="text-sm font-semibold text-slate-900">
                    {simVerdict.correct
                      ? 'Correct call!'
                      : `Good practice — this message actually ${activeSim.isScam ? 'IS a scam' : 'looks legitimate'}.`}
                  </p>
                  <p className="text-sm text-slate-800 leading-relaxed">
                    {activeSim.summaryExplanation}
                  </p>

                  {activeSim.isScam && (
                    <ul className="pt-2 space-y-1.5 text-xs text-slate-700 list-disc pl-5">
                      {activeSim.spans
                        .filter((sp) => sp.isSuspicious && sp.reason)
                        .map((sp) => (
                          <li key={sp.id}>
                            <span className="font-mono font-semibold text-red-900">
                              &ldquo;{sp.text.trim()}&rdquo;
                            </span>{' '}
                            — {sp.reason}
                          </li>
                        ))}
                    </ul>
                  )}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      setActiveTab('modules');
                      setSelectedModuleId(activeSim.moduleId);
                    }}
                    className="text-xs font-medium text-blue-700 hover:underline"
                  >
                    Read related learning module
                  </button>

                  {simIndex < SCAM_SIMULATIONS.length - 1 && (
                    <button
                      type="button"
                      onClick={() => setSimIndex(simIndex + 1)}
                      className="inline-flex items-center gap-1.5 rounded-md bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800"
                    >
                      <span>Next Scenario</span>
                      <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  )}
                </div>
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
