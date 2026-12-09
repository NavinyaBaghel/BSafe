import { ChangeEvent, FormEvent, useEffect, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  FileText,
  FileWarning,
  History,
  Info,
  Loader2,
  Network,
  SearchCheck,
  Upload,
} from 'lucide-react';
import { analyzeContent } from '../lib/rules/scorer';
import {
  isSupportedCheckerFile,
  MAX_CHECKER_FILE_BYTES,
  parseUploadedCheckerText,
} from '../lib/rules/fileParser';
import { AnalysisResult, CheckInputType } from '../lib/rules/types';
import {
  getRecentChecksForUser,
  saveCheckResult,
} from '../lib/data/checksRepo';
import { getReportsForActor } from '../lib/data/reportsRepo';
import { getModuleById } from '../lib/data/categoryMap';
import { LEARNING_MODULES } from '../content/modules';
import { SavedCheck, SessionUser } from '../lib/data/types';
import { RiskGauge } from '../components/RiskGauge';
import { HighlightedText } from '../components/HighlightedText';
import { RuleList } from '../components/RuleList';
import { AiInsightsPanel } from '../components/AiInsightsPanel';
import { useAiEnabled } from '../lib/ai/health';

export interface CheckerPrefill {
  inputType: CheckInputType;
  content: string;
  senderAddress?: string;
  autoRun?: boolean;
}

interface CheckerPageProps {
  user: SessionUser;
  prefill?: CheckerPrefill | null;
  onClearPrefill: () => void;
  onReportCheck: (savedCheck: SavedCheck) => void;
  onRequestReview: (savedCheck: SavedCheck) => void;
  onLearnModule: (moduleId: string) => void;
  onToast: (type: 'success' | 'error', message: string) => void;
}

const SAMPLE_PRESETS: Array<{
  label: string;
  inputType: CheckInputType;
  senderAddress?: string;
  content: string;
}> = [
  {
    label: 'Fake SBI KYC SMS',
    inputType: 'message',
    content:
      'Dear Customer, URGENT!! Your SBI PAN KYC expired today. Update immediately within 24 hours or account will be blocked. Click http://sbi-kyc-update.xyz/verify and install AnyDesk.',
  },
  {
    label: 'OLX UPI Collect Scam',
    inputType: 'message',
    content:
      'Sir I sent Rs. 15,000 advance for your furniture. Accept collect request and enter UPI PIN to receive money immediately!',
  },
  {
    label: 'Spoofed Bank Email',
    inputType: 'email',
    senderAddress: 'hdfc.kyc.support@gmail.com',
    content:
      'Dear Valued Customer, your HDFC credit card reward points expire within 2 hours. Share your CVV and OTP at https://hdfc-rewards-claim.top/login to claim cashback.',
  },
  {
    label: 'Official SBI URL',
    inputType: 'url',
    content: 'https://www.onlinesbi.sbi/retail/login',
  },
];

interface SemanticMatchItem {
  id: string;
  kind: 'module' | 'report';
  title: string;
  subtitle: string;
  similarity: number;
  targetId: string;
}

export function CheckerPage({
  user,
  prefill,
  onClearPrefill,
  onReportCheck,
  onRequestReview,
  onLearnModule,
  onToast,
}: CheckerPageProps) {
  const aiEnabled = useAiEnabled();
  const [inputType, setInputType] = useState<CheckInputType>('url');
  const [content, setContent] = useState('');
  const [senderAddress, setSenderAddress] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [currentAnalysis, setCurrentAnalysis] = useState<AnalysisResult | null>(null);
  const [currentSavedCheck, setCurrentSavedCheck] = useState<SavedCheck | null>(null);
  const [recentChecks, setRecentChecks] = useState<SavedCheck[]>(() =>
    getRecentChecksForUser(user.id)
  );

  // Semantic similarity matching (gemini-embedding-2)
  const [matchLoading, setMatchLoading] = useState(false);
  const [semanticMatches, setSemanticMatches] = useState<SemanticMatchItem[] | null>(null);
  const [matchUnavailable, setMatchUnavailable] = useState(false);
  const [uploadedFileName, setUploadedFileName] = useState<string | null>(null);

  function executeAnalysis(type: CheckInputType, text: string, sender?: string) {
    const trimmed = text.trim();
    if (!trimmed) {
      setError('Please enter a URL, email text, or message to analyze.');
      return;
    }
    setError(null);
    const result = analyzeContent({
      inputType: type,
      content: trimmed,
      senderAddress: type === 'email' ? sender?.trim() || undefined : undefined,
    });
    const saved = saveCheckResult(user.id, result);
    if (saved.storageError) {
      onToast('error', saved.storageError);
    }
    setCurrentAnalysis(result);
    setCurrentSavedCheck(saved);
    setRecentChecks(getRecentChecksForUser(user.id));
    setSemanticMatches(null);
    setMatchUnavailable(false);
    onToast('success', `Analysis complete: ${result.level} risk (${result.score}/100).`);
  }

  useEffect(() => {
    if (!prefill) return;
    setInputType(prefill.inputType);
    setContent(prefill.content);
    setSenderAddress(prefill.senderAddress ?? '');
    if (prefill.autoRun) {
      executeAnalysis(prefill.inputType, prefill.content, prefill.senderAddress);
    }
    onClearPrefill();
  }, [prefill]);

  async function handleFileUpload(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    if (!isSupportedCheckerFile(file.name, file.type)) {
      setError('Unsupported file type. Upload a .txt, .eml, .html, .csv, .log, .md, or .json file.');
      return;
    }
    if (file.size > MAX_CHECKER_FILE_BYTES) {
      setError('File exceeds the 512 KB limit for local browser inspection.');
      return;
    }

    try {
      const text = await file.text();
      const res = parseUploadedCheckerText(file.name, text);
      if (res.error || !res.parsed) {
        setError(res.error ?? 'Could not read file contents.');
        return;
      }
      setError(null);
      setInputType(res.parsed.inputType);
      setContent(res.parsed.content);
      setSenderAddress(res.parsed.senderAddress ?? '');
      setUploadedFileName(file.name);
      executeAnalysis(res.parsed.inputType, res.parsed.content, res.parsed.senderAddress);
      onToast('success', `Loaded and analyzed "${file.name}" locally.`);
    } catch {
      setError('Could not read the selected file.');
    }
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    executeAnalysis(inputType, content, senderAddress);
  }

  function handleLoadRecent(check: SavedCheck) {
    setInputType(check.inputType);
    setContent(check.content);
    setSenderAddress(check.senderAddress ?? '');
    setError(null);
    const reAnalyzed = analyzeContent({
      inputType: check.inputType,
      content: check.content,
      senderAddress: check.senderAddress,
    });
    setCurrentAnalysis(reAnalyzed);
    setCurrentSavedCheck(check);
    setSemanticMatches(null);
    setMatchUnavailable(false);
  }

  async function handleFindSimilar() {
    if (!currentAnalysis) return;
    setMatchLoading(true);
    setMatchUnavailable(false);

    const visibleReports = getReportsForActor(user);
    const catalog: Array<{
      id: string;
      kind: 'module' | 'report';
      title: string;
      subtitle: string;
      text: string;
      targetId: string;
    }> = [
      ...LEARNING_MODULES.map((m) => ({
        id: `mod:${m.id}`,
        kind: 'module' as const,
        title: m.title,
        subtitle: `Learning Module · ${m.category}`,
        text: `${m.title}. ${m.summary} ${m.sections.map((s) => s.heading).join(' ')}`,
        targetId: m.id,
      })),
      ...visibleReports.slice(0, 8).map((r) => ({
        id: `rpt:${r.id}`,
        kind: 'report' as const,
        title: r.title,
        subtitle: `Report ${r.id} · ${r.category}`,
        text: `${r.category}: ${r.title}. ${r.description} ${r.suspiciousContent ?? ''}`,
        targetId: r.id,
      })),
    ];

    try {
      const res = await fetch('/api/ai/semantic-match', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          query: `${currentAnalysis.senderAddress ? `Sender: ${currentAnalysis.senderAddress}. ` : ''}${currentAnalysis.content}`,
          candidates: catalog.map((c) => ({ id: c.id, text: c.text })),
        }),
      });
      const data = await res.json();
      if (!res.ok || data.unavailable || !Array.isArray(data.matches)) {
        setMatchUnavailable(true);
      } else {
        const byId = new Map(catalog.map((c) => [c.id, c]));
        const ranked: SemanticMatchItem[] = data.matches
          .slice(0, 4)
          .map((m: { id: string; similarity: number }) => {
            const item = byId.get(m.id);
            if (!item) return null;
            return {
              id: item.id,
              kind: item.kind,
              title: item.title,
              subtitle: item.subtitle,
              similarity: m.similarity,
              targetId: item.targetId,
            };
          })
          .filter(Boolean) as SemanticMatchItem[];
        setSemanticMatches(ranked);
      }
    } catch {
      setMatchUnavailable(true);
    } finally {
      setMatchLoading(false);
    }
  }

  const matchedModule = currentAnalysis
    ? getModuleById(currentAnalysis.recommendedModuleId)
    : null;

  return (
    <div className="space-y-8">
      {/* Header + How it works */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <section className="lg:col-span-8 rounded-lg border border-slate-200 bg-white p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-xl font-bold text-slate-900">
                Suspicious Content Checker
              </h2>
              <p className="text-sm text-slate-600 mt-0.5">
                Inspect URLs, emails, and SMS/WhatsApp messages against BSafe’s transparent phishing rules.
              </p>
            </div>

            <div
              className="flex items-center gap-1 p-1 rounded-lg bg-slate-100"
              role="tablist"
              aria-label="Content type"
            >
              {(
                [
                  { id: 'url', label: 'URL' },
                  { id: 'email', label: 'Email' },
                  { id: 'message', label: 'Message' },
                ] as Array<{ id: CheckInputType; label: string }>
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={inputType === tab.id}
                  onClick={() => {
                    setInputType(tab.id);
                    setError(null);
                  }}
                  className={`px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                    inputType === tab.id
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          {/* Preset Examples */}
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="text-slate-500 font-medium">Try an example:</span>
            {SAMPLE_PRESETS.map((preset) => (
              <button
                key={preset.label}
                type="button"
                onClick={() => {
                  setInputType(preset.inputType);
                  setContent(preset.content);
                  setSenderAddress(preset.senderAddress ?? '');
                  setError(null);
                }}
                className="rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-slate-700 hover:bg-slate-100 hover:text-slate-900 transition-colors whitespace-nowrap"
              >
                {preset.label}
              </button>
            ))}
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {inputType === 'email' && (
              <div>
                <label
                  htmlFor="checker-sender"
                  className="block text-sm font-medium text-slate-800 mb-1"
                >
                  Sender Email Address <span className="text-slate-400 font-normal">(optional)</span>
                </label>
                <input
                  id="checker-sender"
                  type="text"
                  value={senderAddress}
                  onChange={(e) => setSenderAddress(e.target.value)}
                  placeholder="e.g., sbi.kyc.support@gmail.com"
                  className="w-full rounded-md border border-slate-300 bg-white px-3.5 py-2.5 font-mono text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-700 focus:outline-none"
                />
              </div>
            )}

            <div>
              <label
                htmlFor="checker-content"
                className="block text-sm font-medium text-slate-800 mb-1"
              >
                {inputType === 'url'
                  ? 'Website Link (URL)'
                  : inputType === 'email'
                    ? 'Email Body'
                    : 'SMS / WhatsApp Message'}
              </label>
              <textarea
                id="checker-content"
                rows={inputType === 'url' ? 3 : 5}
                value={content}
                onChange={(e) => {
                  setContent(e.target.value);
                  if (error) setError(null);
                }}
                placeholder={
                  inputType === 'url'
                    ? 'https://example.com/verify-account'
                    : inputType === 'email'
                      ? 'Paste the suspicious email text here...'
                      : 'Paste the suspicious SMS or WhatsApp message here...'
                }
                className="w-full rounded-md border border-slate-300 bg-white px-3.5 py-2.5 font-mono text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-700 focus:outline-none"
              />
            </div>

            {error && (
              <div
                role="alert"
                className="rounded-md border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-800"
              >
                {error}
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-3">
                <label className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-800 hover:bg-slate-50 cursor-pointer transition-colors">
                  <Upload className="w-3.5 h-3.5 text-blue-700" aria-hidden="true" />
                  <span>Upload file (.eml, .txt, .html)</span>
                  <input
                    type="file"
                    accept=".txt,.eml,.html,.htm,.csv,.log,.md,.json,text/plain,message/rfc822,text/html"
                    onChange={handleFileUpload}
                    className="sr-only"
                  />
                </label>

                {uploadedFileName && (
                  <span className="inline-flex items-center gap-1 rounded bg-blue-50 px-2 py-1 text-xs font-mono text-blue-900">
                    <FileText className="w-3 h-3" aria-hidden="true" />
                    <span>{uploadedFileName}</span>
                  </span>
                )}

                <button
                  type="button"
                  onClick={() => {
                    setContent('');
                    setSenderAddress('');
                    setUploadedFileName(null);
                    setCurrentAnalysis(null);
                    setCurrentSavedCheck(null);
                    setError(null);
                  }}
                  className="text-xs font-medium text-slate-600 hover:text-slate-900"
                >
                  Clear input
                </button>
              </div>
              <button
                type="submit"
                className="inline-flex items-center gap-2 rounded-md bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white hover:bg-slate-800 transition-colors whitespace-nowrap"
              >
                <SearchCheck className="w-4 h-4" aria-hidden="true" />
                <span>Analyze</span>
              </button>
            </div>
          </form>
        </section>

        {/* How it works panel */}
        <aside className="lg:col-span-4 rounded-lg border border-slate-200 bg-white p-5 space-y-3">
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
            <Info className="w-4 h-4 text-blue-700 shrink-0" aria-hidden="true" />
            <h3>How It Works</h3>
          </div>
          <p className="text-sm text-slate-600 leading-relaxed">
            Every risk score is computed locally in your browser using transparent, deterministic JavaScript rules—not a black-box AI model.
          </p>
          <ul className="space-y-2 text-xs text-slate-600 leading-relaxed">
            <li>
              <strong className="text-slate-800">URL inspection:</strong> Checks raw IPs, missing HTTPS, &ldquo;@&rdquo; redirects, shorteners, suspicious TLDs, lookalike spelling, punycode, and brand impersonation.
            </li>
            <li>
              <strong className="text-slate-800">Message &amp; email rules:</strong> Flags panic urgency, OTP/PIN/CVV requests, UPI collect traps, fake KYC claims, remote-access apps, and embedded links.
            </li>
            <li>
              <strong className="text-slate-800">Scoring scale:</strong> 0–24 Low · 25–59 Medium · 60–100 High (capped at 100).
            </li>
          </ul>
        </aside>
      </div>

      {/* Results Section */}
      {currentAnalysis && currentSavedCheck && (
        <div className="space-y-6" aria-live="polite">
          <RiskGauge
            score={currentAnalysis.score}
            level={currentAnalysis.level}
            triggeredCount={currentAnalysis.triggered.length}
          />

          {/* Highlighted Original Text */}
          <section className="rounded-lg border border-slate-200 bg-white p-5 space-y-4">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h3 className="text-base font-semibold text-slate-900">
                Highlighted Suspicious Parts
              </h3>
              <span className="text-xs text-slate-500">
                Hover over highlighted segments to see which rule matched
              </span>
            </div>

            {currentAnalysis.senderAddress && (
              <div className="space-y-1.5">
                <div className="text-xs font-medium text-slate-600">Sender Address</div>
                <HighlightedText
                  text={currentAnalysis.senderAddress}
                  triggered={currentAnalysis.triggered}
                  source="sender"
                />
              </div>
            )}

            <div className="space-y-1.5">
              <div className="text-xs font-medium text-slate-600">
                Submitted {currentAnalysis.inputType === 'url' ? 'URL' : 'Content'}
              </div>
              <HighlightedText
                text={currentAnalysis.content}
                triggered={currentAnalysis.triggered}
                source="content"
              />
            </div>

            {/* Connected Actions: Report & Learn */}
            <div className="pt-4 border-t border-slate-200 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => onReportCheck(currentSavedCheck)}
                className="inline-flex items-center gap-2 rounded-md bg-red-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-red-800 transition-colors whitespace-nowrap"
              >
                <FileWarning className="w-4 h-4" aria-hidden="true" />
                <span>Report this as fraud</span>
              </button>

              <button
                type="button"
                onClick={() => onRequestReview(currentSavedCheck)}
                className="inline-flex items-center gap-2 rounded-md border border-blue-700 bg-blue-50 px-4 py-2.5 text-sm font-semibold text-blue-900 hover:bg-blue-100 transition-colors whitespace-nowrap"
              >
                <span>I think this result is wrong: request review</span>
              </button>

              {matchedModule && (
                <button
                  type="button"
                  onClick={() => onLearnModule(matchedModule.id)}
                  className="inline-flex items-center gap-2 rounded-md border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-900 hover:bg-slate-50 transition-colors whitespace-nowrap"
                >
                  <BookOpen className="w-4 h-4 text-blue-700" aria-hidden="true" />
                  <span>Learn about this ({matchedModule.shortTitle})</span>
                </button>
              )}

              {aiEnabled && (
                <button
                  type="button"
                  onClick={handleFindSimilar}
                  disabled={matchLoading}
                  className="inline-flex items-center gap-2 rounded-md border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-800 hover:bg-slate-50 disabled:opacity-60 transition-colors whitespace-nowrap"
                >
                  {matchLoading ? (
                    <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                  ) : (
                    <Network className="w-4 h-4 text-blue-700" aria-hidden="true" />
                  )}
                  <span>Match similar guides &amp; reports</span>
                </button>
              )}
            </div>

            {matchUnavailable && (
              <div className="rounded-md border border-slate-200 bg-slate-50 px-4 py-3 text-xs text-slate-600">
                AI unavailable for semantic matching right now. Recommended module based on rule match: {matchedModule?.title}.
              </div>
            )}

            {semanticMatches && semanticMatches.length > 0 && (
              <div className="rounded-md border border-slate-200 bg-slate-50 p-4 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <h4 className="text-sm font-semibold text-slate-900">
                    Automated (AI) — Smart Semantic Matches
                  </h4>
                  <span className="text-xs text-slate-500">
                    Ranked by embedding similarity
                  </span>
                </div>
                <div className="divide-y divide-slate-200">
                  {semanticMatches.map((m) => (
                    <div
                      key={m.id}
                      className="py-2 flex items-center justify-between gap-3 text-sm"
                    >
                      <div className="min-w-0">
                        <div className="font-medium text-slate-900 truncate">{m.title}</div>
                        <div className="text-xs text-slate-500">{m.subtitle}</div>
                      </div>
                      <div className="flex items-center gap-3 shrink-0">
                        <span className="font-mono text-xs text-slate-600 tabular-nums">
                          {Math.round(m.similarity * 100)}% match
                        </span>
                        {m.kind === 'module' && (
                          <button
                            type="button"
                            onClick={() => onLearnModule(m.targetId)}
                            className="text-xs font-medium text-blue-700 hover:underline whitespace-nowrap"
                          >
                            Open
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </section>

          {/* Triggered Rules Breakdown */}
          <section className="space-y-3">
            <div className="flex items-baseline justify-between gap-2">
              <h3 className="text-base font-semibold text-slate-900">
                Triggered Rules ({currentAnalysis.triggered.length})
              </h3>
              <span className="text-xs text-slate-500 font-mono tabular-nums">
                Suggested category: {currentAnalysis.suggestedCategory}
              </span>
            </div>
            <RuleList triggered={currentAnalysis.triggered} />
          </section>

          {/* Optional AI Helper (clearly separated from rule results) */}
          <AiInsightsPanel key={currentSavedCheck.id} analysis={currentAnalysis} />
        </div>
      )}

      {/* Recent Checks History */}
      <section className="rounded-lg border border-slate-200 bg-white">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <History className="w-4 h-4 text-slate-600" aria-hidden="true" />
            <h3 className="text-base font-semibold text-slate-900">Your Recent Checks</h3>
          </div>
          <span className="font-mono text-xs text-slate-500 tabular-nums">
            {recentChecks.length} saved
          </span>
        </div>

        {recentChecks.length === 0 ? (
          <div className="p-6 text-center text-sm text-slate-500">
            Checks you analyze will appear here for quick reference.
          </div>
        ) : (
          <div className="divide-y divide-slate-200">
            {recentChecks.slice(0, 8).map((chk) => (
              <button
                key={chk.id}
                type="button"
                onClick={() => handleLoadRecent(chk)}
                className="w-full text-left px-5 py-3.5 hover:bg-slate-50 transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-2"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2 text-xs text-slate-500">
                    <span className="uppercase font-mono">{chk.inputType}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">
                      {new Date(chk.createdAt).toLocaleDateString('en-IN', {
                        day: '2-digit',
                        month: 'short',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{chk.triggered.length} rules</span>
                  </div>
                  <p className="mt-1 font-mono text-xs text-slate-800 truncate">
                    {chk.content}
                  </p>
                </div>

                <div className="flex items-center gap-3 shrink-0">
                  <span
                    className={`font-mono text-xs font-semibold tabular-nums ${
                      chk.level === 'High'
                        ? 'text-red-700'
                        : chk.level === 'Medium'
                          ? 'text-amber-800'
                          : 'text-emerald-800'
                    }`}
                  >
                    {chk.score}/100 · {chk.level}
                  </span>
                  <ArrowRight className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
                </div>
              </button>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
