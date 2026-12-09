import { ShieldCheck } from 'lucide-react';
import { TriggeredRule } from '../lib/rules/types';

interface RuleListProps {
  triggered: TriggeredRule[];
}

export function RuleList({ triggered }: RuleListProps) {
  if (triggered.length === 0) {
    return (
      <div className="rounded-lg border border-slate-200 bg-white p-6 text-center">
        <ShieldCheck className="w-6 h-6 text-emerald-700 mx-auto mb-2" aria-hidden="true" />
        <p className="text-sm font-semibold text-slate-900">
          No predefined warning rules triggered
        </p>
        <p className="mt-1 text-sm text-slate-600 max-w-md mx-auto">
          Always verify unexpected requests independently—new scam scripts may not match static patterns yet.
        </p>
      </div>
    );
  }

  return (
    <div className="divide-y divide-slate-200 rounded-lg border border-slate-200 bg-white">
      {triggered.map((rule) => {
        const uniqueExcerpts = Array.from(
          new Set(rule.matches.map((m) => m.text.trim()).filter(Boolean))
        ).slice(0, 4);

        const typeLabel =
          rule.type === 'url'
            ? 'URL Rule'
            : rule.type === 'sender'
              ? 'Sender Rule'
              : 'Message Rule';

        return (
          <div key={rule.ruleId} className="p-4 sm:p-5">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <div>
                <h4 className="text-sm font-semibold text-slate-900">{rule.name}</h4>
                <div className="mt-0.5 flex items-center gap-2 text-xs text-slate-500">
                  <span>{typeLabel}</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono">{rule.ruleId}</span>
                </div>
              </div>
              <span
                className={`font-mono text-sm font-semibold tabular-nums ${
                  rule.weight >= 25 ? 'text-red-700' : 'text-amber-800'
                }`}
              >
                +{rule.weight} pts
              </span>
            </div>

            <p className="mt-2.5 text-sm text-slate-700 leading-relaxed">{rule.explain}</p>

            {uniqueExcerpts.length > 0 && (
              <div className="mt-3 text-xs text-slate-600">
                <span className="font-medium text-slate-700">Matched in text: </span>
                <span className="font-mono text-slate-900 break-all">
                  {uniqueExcerpts.map((ex, i) => (
                    <span key={`${rule.ruleId}-ex-${i}`}>
                      {i > 0 ? ', ' : ''}
                      &ldquo;{ex}&rdquo;
                    </span>
                  ))}
                </span>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
