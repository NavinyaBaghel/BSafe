import { ReportNote } from '../lib/data/types';
import { StatusIndicator } from './StatusIndicator';

interface TimelineProps {
  notes: ReportNote[];
  createdAt: string;
  reporterName: string;
}

function formatDateTime(iso: string): string {
  try {
    return new Date(iso).toLocaleString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return iso;
  }
}

export function Timeline({ notes, createdAt, reporterName }: TimelineProps) {
  return (
    <ol className="space-y-4">
      <li className="relative pl-6 border-l border-slate-200">
        <span
          className="absolute -left-1.5 top-1.5 h-3 w-3 rounded-full bg-slate-300 ring-4 ring-white"
          aria-hidden="true"
        />
        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
          <span className="font-medium text-slate-800">{reporterName}</span>
          <span aria-hidden="true">·</span>
          <span>Report submitted</span>
          <span aria-hidden="true">·</span>
          <time className="font-mono tabular-nums">{formatDateTime(createdAt)}</time>
        </div>
        <p className="mt-1 text-sm text-slate-600">
          Incident logged in BSafe queue for reviewer triage.
        </p>
      </li>

      {notes.map((entry) => (
        <li key={entry.id} className="relative pl-6 border-l border-slate-200">
          <span
            className="absolute -left-1.5 top-1.5 h-3 w-3 rounded-full bg-blue-700 ring-4 ring-white"
            aria-hidden="true"
          />
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
            <span className="font-semibold text-slate-900">{entry.reviewerName}</span>
            <span aria-hidden="true">·</span>
            <span>Reviewer</span>
            {entry.statusChange && (
              <>
                <span aria-hidden="true">·</span>
                <StatusIndicator status={entry.statusChange} />
              </>
            )}
            <span aria-hidden="true">·</span>
            <time className="font-mono tabular-nums">{formatDateTime(entry.createdAt)}</time>
          </div>
          <p className="mt-1.5 text-sm text-slate-800 leading-relaxed whitespace-pre-wrap">
            {entry.note}
          </p>
        </li>
      ))}

      {notes.length === 0 && (
        <li className="pl-6 text-sm text-slate-500">
          No reviewer notes yet. Updates from the review team will appear here immediately.
        </li>
      )}
    </ol>
  );
}
