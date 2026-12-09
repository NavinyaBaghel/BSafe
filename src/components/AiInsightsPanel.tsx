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

const AI_CONSENT_KEY = 'bsafe_ai_consent_session';

function readSessionConsent(): boolean {
  try {
    return typeof window !== 'undefined' && window.sessionStorage.getItem(AI_CONSENT_KEY) === '1';
  } catch {
    return false;
  }
}

function writeSessionConsent(): void {
  try {
    if (typeof window !== 'undefined') {
      window.sessionStorage.setItem(AI_CONSENT_KEY, '1');
    }
  } catch {
    // Ignore storage errors
  }
}

function redactLongNumbers(text: string): { text: string; count: number } {
  let count = 0;
  const masked = text.replace(/\d{6,}/g, () => {
    count += 1;
    return '[REDACTED]';
  });
  return { text: masked, count };
}

export function AiInsightsPanel({ analysis }: AiInsightsPanelProps) {
  const aiEnabled = useAiEnabled();
  const [consented, setConsented] = useState<boolean>(() => readSessionConsent());
  const [redactNumbers, setRedactNumbers] = useState<boolean>(true);
  const [redactedCountNotice, setRedactedCountNotice] = useState<number>(0);
  const [explainLoading, setExplainLoading] = useState(false);
  const [explanation, setExplanation] = useState<string | null>(null);
  const [explainUnavailable, setExplainUnavailable] = useState(false);

  const [opinionLoading, setOpinionLoading] = useState(false);
  const [secondOpinion, setSecondOpinion] = useState<SecondOpinionState | null>(null);
  const [opinionUnavailable, setOpinionUnavailable] = useState(false);

  const [searchLoading, setSearchLoading] = useState(false);
  const [threatSearch, setThreatSearch] = useState<ThreatSearchState | null>(null);
  const [searchUnavailable, setSearchUnavailable] = useState(false);

  function preparePayloadText(raw: string): string {
    if (!redactNumbers) {
      setRedactedCountNotice(0);
      return raw;
    }
    const res = redactLongNumbers(raw);
    setRedactedCountNotice(res.count);
    return res.text;
  }

  async function handleExplainSimply() {
    if (!consented) return;
    setExplainLoading(true);
    setExplainUnavailable(false);
    try {
      const res = await fetch('/api/ai/explain', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          inputType: analysis.inputType,
          content: preparePayloadText(analysis.content),
          senderAddress: analysis.senderAddress
            ? preparePayloadText(analysis.senderAddress)
            : undefined,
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
    if (!consented) return;
    setOpinionLoading(true);
    setOpinionUnavailable(false);
    try {
      const res = await fetch('/api/ai/second-opinion', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          inputType: analysis.inputType,
          content: preparePayloadText(analysis.content),
          senderAddress: analysis.senderAddress
            ? preparePayloadText(analysis.senderAddress)
            : undefined,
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
    if (!consented) return;
    setSearchLoading(true);
    setSearchUnavailable(false);
    try {
      const res = await fetch('/api/ai/threat-search', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          inputType: analysis.inputType,
          content: preparePayloadText(analysis.content),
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

      {!consented ? (
        <div className="rounded-md border border-amber-200 bg-amber-50/70 p-4 space-y-3 text-xs text-slate-800">
          <p className="leading-relaxed">
            <strong>Privacy notice:</strong> Using Automated (AI) helpers sends the submitted text to Google&apos;s Gemini API. Do not include passwords, OTPs, bank account numbers, or personal data.
          </p>
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => {
                writeSessionConsent();
                setConsented(true);
              }}
              className="rounded-md bg-blue-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-800 transition-colors"
            >
              I understand — enable AI helpers for this session
            </button>
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          <label className="inline-flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={redactNumbers}
              onChange={(e) => setRedactNumbers(e.target.checked)}
              className="accent-blue-700"
            />
            <span>Redact numbers (masks 6+ digit runs before sending to Gemini)</span>
          </label>
          {redactedCountNotice > 0 && (
            <p className="text-xs text-blue-800" aria-live="polite">
              Redacted {redactedCountNotice} long number{redactedCountNotice === 1 ? '' : 's'} (6+ digits) before sending to AI.
            </p>
          )}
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
        </div>
      )}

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
