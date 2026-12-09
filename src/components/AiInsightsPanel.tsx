import { useState } from 'react';
import { ExternalLink, Globe, Loader2, Sparkles, BrainCircuit } from 'lucide-react';
import { useAiEnabled } from '../lib/ai/health';
import { AnalysisResult } from '../lib/rules/types';

interface AiInsightsPanelProps {
  analysis: AnalysisResult;
}

interface SecondOpinionState {
  summary: string;
  extraSignals: string[];
  verificationTip: string;
}

interface ThreatSearchState {
  brief: string;
  sources: Array<{ title: string; uri: string }>;
}

export function AiInsightsPanel({ analysis }: AiInsightsPanelProps) {
  const aiEnabled = useAiEnabled();
  const [explainLoading, setExplainLoading] = useState(false);
  const [explanation, setExplanation] = useState<string | null>(null);
  const [explainUnavailable, setExplainUnavailable] = useState(false);

  const [opinionLoading, setOpinionLoading] = useState(false);
  const [secondOpinion, setSecondOpinion] = useState<SecondOpinionState | null>(null);
  const [opinionUnavailable, setOpinionUnavailable] = useState(false);

  const [searchLoading, setSearchLoading] = useState(false);
  const [threatSearch, setThreatSearch] = useState<ThreatSearchState | null>(null);
  const [searchUnavailable, setSearchUnavailable] = useState(false);

  async function handleExplainSimply() {
    setExplainLoading(true);
    setExplainUnavailable(false);
    try {
      const res = await fetch('/api/ai/explain', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          inputType: analysis.inputType,
          content: analysis.content,
          senderAddress: analysis.senderAddress,
          triggeredRules: analysis.triggered.map((r) => ({
            name: r.name,
            explain: r.explain,
          })),
        }),
      });
      const data = await res.json();
      if (!res.ok || data.unavailable || !data.explanation) {
        setExplainUnavailable(true);
      } else {
        setExplanation(data.explanation);
      }
    } catch {
      setExplainUnavailable(true);
    } finally {
      setExplainLoading(false);
    }
  }

  async function handleSecondOpinion() {
    setOpinionLoading(true);
    setOpinionUnavailable(false);
    try {
      const res = await fetch('/api/ai/second-opinion', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          inputType: analysis.inputType,
          content: analysis.content,
          senderAddress: analysis.senderAddress,
          triggeredRuleNames: analysis.triggered.map((r) => r.name),
        }),
      });
      const data = await res.json();
      if (!res.ok || data.unavailable) {
        setOpinionUnavailable(true);
      } else {
        setSecondOpinion({
          summary: data.summary,
          extraSignals: data.extraSignals ?? [],
          verificationTip: data.verificationTip,
        });
      }
    } catch {
      setOpinionUnavailable(true);
    } finally {
      setOpinionLoading(false);
    }
  }

  async function handleThreatSearch() {
    setSearchLoading(true);
    setSearchUnavailable(false);
    try {
      const res = await fetch('/api/ai/threat-search', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          inputType: analysis.inputType,
          content: analysis.content,
        }),
      });
      const data = await res.json();
      if (!res.ok || data.unavailable || !data.brief) {
        setSearchUnavailable(true);
      } else {
        setThreatSearch({
          brief: data.brief,
          sources: Array.isArray(data.sources) ? data.sources : [],
        });
      }
    } catch {
      setSearchUnavailable(true);
    } finally {
      setSearchLoading(false);
    }
  }

  if (!aiEnabled) {
    return (
      <p className="text-xs text-slate-500">
        AI helpers are off; all checks use the built-in rules.
      </p>
    );
  }

  return (
    <section
      className="rounded-lg border border-slate-200 bg-white p-5 space-y-5"
      aria-label="Optional AI helper tools"
    >
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h3 className="text-base font-semibold text-slate-900">
            Automated (AI) — Optional Assistance (Separate from Rule Score)
          </h3>
          <p className="text-xs text-slate-600 mt-0.5">
            Your risk score ({analysis.score}/100) and level ({analysis.level}) are determined strictly by transparent JavaScript rules. AI helpers are optional and never alter the score.
          </p>
        </div>
      </div>

      <div className="flex flex-wrap gap-3">
        <button
          type="button"
          onClick={handleExplainSimply}
          disabled={explainLoading}
          className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-900 hover:bg-slate-50 disabled:opacity-60 transition-colors whitespace-nowrap"
        >
          {explainLoading ? (
            <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
          ) : (
            <Sparkles className="w-4 h-4 text-blue-700" aria-hidden="true" />
          )}
          <span>Explain simply</span>
        </button>

        <button
          type="button"
          onClick={handleSecondOpinion}
          disabled={opinionLoading}
          className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-900 hover:bg-slate-50 disabled:opacity-60 transition-colors whitespace-nowrap"
        >
          {opinionLoading ? (
            <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
          ) : (
            <BrainCircuit className="w-4 h-4 text-blue-700" aria-hidden="true" />
          )}
          <span>AI second opinion</span>
        </button>

        <button
          type="button"
          onClick={handleThreatSearch}
          disabled={searchLoading}
          className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-900 hover:bg-slate-50 disabled:opacity-60 transition-colors whitespace-nowrap"
        >
          {searchLoading ? (
            <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
          ) : (
            <Globe className="w-4 h-4 text-blue-700" aria-hidden="true" />
          )}
          <span>Check live advisories</span>
        </button>
      </div>

      {explainUnavailable && (
        <div className="rounded-md border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-700">
          AI unavailable right now. All deterministic rule results above remain complete and accurate.
        </div>
      )}

      {explanation && (
        <div className="rounded-md border border-slate-200 bg-slate-50 p-4 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h4 className="text-sm font-semibold text-slate-900">
              Automated (AI) — Plain-Language Explanation
            </h4>
            <span className="text-xs text-slate-500">
              AI-generated explanation. Not a guarantee of safety.
            </span>
          </div>
          <p className="text-sm text-slate-800 whitespace-pre-wrap leading-relaxed">
            {explanation}
          </p>
        </div>
      )}

      {opinionUnavailable && (
        <div className="rounded-md border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-700">
          AI unavailable for second opinion. Use the deterministic rule explanations above to decide next steps.
        </div>
      )}

      {secondOpinion && (
        <div className="rounded-md border border-slate-200 bg-slate-50 p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h4 className="text-sm font-semibold text-slate-900">
              Automated (AI) — Second Opinion &amp; Contextual Signals
            </h4>
            <span className="text-xs text-slate-500">
              AI-generated explanation. Not a guarantee of safety.
            </span>
          </div>
          <p className="text-sm text-slate-800 leading-relaxed">{secondOpinion.summary}</p>
          {secondOpinion.extraSignals.length > 0 && (
            <ul className="list-disc pl-5 space-y-1.5 text-sm text-slate-700">
              {secondOpinion.extraSignals.map((sig, idx) => (
                <li key={idx}>{sig}</li>
              ))}
            </ul>
          )}
          {secondOpinion.verificationTip && (
            <p className="text-xs text-slate-600 pt-2 border-t border-slate-200">
              <span className="font-semibold text-slate-800">Verification tip: </span>
              {secondOpinion.verificationTip}
            </p>
          )}
        </div>
      )}

      {searchUnavailable && (
        <div className="rounded-md border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-700">
          AI unavailable for live web advisory lookup. You can still review official advisories at cybercrime.gov.in.
        </div>
      )}

      {threatSearch && (
        <div className="rounded-md border border-slate-200 bg-slate-50 p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h4 className="text-sm font-semibold text-slate-900">
              Automated (AI) — Live Web Threat Advisories
            </h4>
            <span className="text-xs text-slate-500">
              AI-generated explanation. Not a guarantee of safety.
            </span>
          </div>
          <p className="text-sm text-slate-800 whitespace-pre-wrap leading-relaxed">
            {threatSearch.brief}
          </p>
          {threatSearch.sources.length > 0 && (
            <div className="pt-2 border-t border-slate-200 space-y-1">
              <p className="text-xs font-semibold text-slate-700">Grounded references</p>
              <ul className="space-y-1">
                {threatSearch.sources.map((src) => (
                  <li key={src.uri}>
                    <a
                      href={src.uri}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 text-xs text-blue-700 hover:underline break-all"
                    >
                      <ExternalLink className="w-3 h-3 shrink-0" aria-hidden="true" />
                      <span>{src.title}</span>
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
