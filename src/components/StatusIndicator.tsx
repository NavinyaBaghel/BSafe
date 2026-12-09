import { CheckCircle2, Clock, Search, XCircle } from 'lucide-react';
import { ReportStatus } from '../lib/data/types';

interface StatusIndicatorProps {
  status: ReportStatus;
}

export function StatusIndicator({ status }: StatusIndicatorProps) {
  const styles: Record<
    ReportStatus,
    { text: string; Icon: typeof Clock }
  > = {
    Submitted: {
      text: 'text-slate-700',
      Icon: Clock,
    },
    'Under Review': {
      text: 'text-amber-800',
      Icon: Search,
    },
    Resolved: {
      text: 'text-emerald-800',
      Icon: CheckCircle2,
    },
    Rejected: {
      text: 'text-red-700',
      Icon: XCircle,
    },
  };

  const { text, Icon } = styles[status];

  return (
    <span className={`inline-flex items-center gap-1.5 text-xs font-semibold whitespace-nowrap ${text}`}>
      <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      <span>{status}</span>
    </span>
  );
}
