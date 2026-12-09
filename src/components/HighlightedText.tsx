import { TriggeredRule } from '../lib/rules/types';

interface HighlightedTextProps {
  text: string;
  triggered: TriggeredRule[];
  source?: 'content' | 'sender';
}

interface MergedSpan {
  start: number;
  end: number;
  reasons: string[];
  maxWeight: number;
}

export function HighlightedText({
  text,
  triggered,
  source = 'content',
}: HighlightedTextProps) {
  const rawSpans: Array<{ start: number; end: number; reason: string; weight: number }> = [];

  for (const rule of triggered) {
    for (const match of rule.matches) {
      const matchSource = match.source ?? 'content';
      if (matchSource !== source) continue;
      const start = Math.max(0, Math.min(text.length, match.start));
      const end = Math.max(start, Math.min(text.length, match.end));
      if (end > start) {
        rawSpans.push({
          start,
          end,
          reason: `${rule.name} (+${rule.weight} pts)`,
          weight: rule.weight,
        });
      }
    }
  }

  if (rawSpans.length === 0) {
    return (
      <div className="rounded-md border border-slate-200 bg-slate-50 px-4 py-3 font-mono text-sm text-slate-800 whitespace-pre-wrap break-words leading-relaxed">
        {text}
      </div>
    );
  }

  rawSpans.sort((a, b) => a.start - b.start || b.end - a.end);

  const merged: MergedSpan[] = [];
  for (const span of rawSpans) {
    const prev = merged[merged.length - 1];
    if (prev && span.start <= prev.end) {
      prev.end = Math.max(prev.end, span.end);
      if (!prev.reasons.includes(span.reason)) {
        prev.reasons.push(span.reason);
      }
      prev.maxWeight = Math.max(prev.maxWeight, span.weight);
    } else {
      merged.push({
        start: span.start,
        end: span.end,
        reasons: [span.reason],
        maxWeight: span.weight,
      });
    }
  }

  const segments: Array<{ key: string; content: string; highlight?: MergedSpan }> = [];
  let cursor = 0;

  for (const span of merged) {
    if (span.start > cursor) {
      segments.push({
        key: `plain-${cursor}`,
        content: text.slice(cursor, span.start),
      });
    }
    segments.push({
      key: `mark-${span.start}-${span.end}`,
      content: text.slice(span.start, span.end),
      highlight: span,
    });
    cursor = span.end;
  }

  if (cursor < text.length) {
    segments.push({
      key: `plain-${cursor}`,
      content: text.slice(cursor),
    });
  }

  return (
    <div
      className="rounded-md border border-slate-200 bg-slate-50 px-4 py-3 font-mono text-sm text-slate-900 whitespace-pre-wrap break-words leading-relaxed"
      aria-label="Analyzed text with suspicious phrases highlighted"
    >
      {segments.map((seg) =>
        seg.highlight ? (
          <mark
            key={seg.key}
            title={seg.highlight.reasons.join(' | ')}
            aria-label={`${seg.content} — flagged by: ${seg.highlight.reasons.join(', ')}`}
            className={
              seg.highlight.maxWeight >= 25
                ? 'rounded-xs bg-red-100 text-red-950 underline decoration-red-500 decoration-2 underline-offset-2 px-0.5'
                : 'rounded-xs bg-amber-100 text-amber-950 underline decoration-amber-500 decoration-2 underline-offset-2 px-0.5'
            }
          >
            {seg.content}
          </mark>
        ) : (
          <span key={seg.key}>{seg.content}</span>
        )
      )}
    </div>
  );
}
