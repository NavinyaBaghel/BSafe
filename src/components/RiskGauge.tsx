import { AlertOctagon, AlertTriangle, ShieldCheck } from 'lucide-react';
import { RiskLevel } from '../lib/rules/types';

interface RiskGaugeProps {
  score: number;
  level: RiskLevel;
  triggeredCount: number;
}

export function RiskGauge({ score, level, triggeredCount }: RiskGaugeProps) {
  const clamped = Math.max(0, Math.min(100, score));
  const radius = 64;
  const circumference = Math.PI * radius;
  const dashOffset = circumference * (1 - clamped / 100);

  const palette =
    level === 'High'
      ? {
          stroke: '#dc2626',
          barBg: 'bg-red-600',
          text: 'text-red-700',
          surface: 'bg-red-50/70 border-red-200',
          label: 'High Risk',
          Icon: AlertOctagon,
        }
      : level === 'Medium'
        ? {
            stroke: '#d97706',
            barBg: 'bg-amber-600',
            text: 'text-amber-800',
            surface: 'bg-amber-50/70 border-amber-200',
            label: 'Medium Risk',
            Icon: AlertTriangle,
          }
        : {
            stroke: '#047857',
            barBg: 'bg-emerald-600',
            text: 'text-emerald-800',
            surface: 'bg-emerald-50/60 border-emerald-200',
            label: 'Low Risk',
            Icon: ShieldCheck,
          };

  const { Icon } = palette;

  return (
    <div
      className={`rounded-lg border p-5 ${palette.surface}`}
      aria-live="polite"
      aria-label={`Risk assessment: ${clamped} out of 100, ${palette.label}`}
    >
      <div className="flex flex-col sm:flex-row sm:items-center gap-6">
        <div className="relative flex flex-col items-center justify-center shrink-0">
          <svg
            width="160"
            height="92"
            viewBox="0 0 160 92"
            role="img"
            aria-label={`Risk score gauge showing ${clamped} out of 100`}
          >
            <path
              d="M 16 80 A 64 64 0 0 1 144 80"
              fill="none"
              stroke="#e2e8f0"
              strokeWidth="12"
              strokeLinecap="round"
            />
            <path
              d="M 16 80 A 64 64 0 0 1 144 80"
              fill="none"
              stroke={palette.stroke}
              strokeWidth="12"
              strokeLinecap="round"
              strokeDasharray={circumference}
              strokeDashoffset={dashOffset}
              style={{ transition: 'stroke-dashoffset 220ms cubic-bezier(0.16, 1, 0.3, 1)' }}
            />
          </svg>
          <div className="absolute bottom-1 text-center">
            <div className="font-mono text-3xl font-semibold tracking-tight text-slate-900 tabular-nums">
              {clamped}
            </div>
            <div className="text-xs text-slate-500 font-mono">/ 100</div>
          </div>
        </div>

        <div className="flex-1 min-w-0 space-y-3">
          <div className={`flex items-center gap-2 text-lg font-semibold ${palette.text}`}>
            <Icon className="w-5 h-5 shrink-0" aria-hidden="true" />
            <span>{palette.label}</span>
          </div>

          <p className="text-sm text-slate-700 leading-relaxed">
            {level === 'High'
              ? 'Multiple strong scam or phishing indicators were detected by BSafe rules. Do not click links, share OTPs/PINs, or send money.'
              : level === 'Medium'
                ? 'Some suspicious patterns were flagged. Verify directly through the official app or helpline before taking any action.'
                : 'Few or no static red flags matched this input. Remember that rule checks cannot guarantee legitimacy—always stay cautious.'}
          </p>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs text-slate-600 tabular-nums">
              <span>Rule-based risk meter</span>
              <span>
                {triggeredCount} {triggeredCount === 1 ? 'rule' : 'rules'} triggered
              </span>
            </div>
            <div className="h-2 w-full rounded-full bg-slate-200/80 overflow-hidden">
              <div
                className={`h-full rounded-full ${palette.barBg}`}
                style={{
                  width: `${clamped}%`,
                  transition: 'width 220ms cubic-bezier(0.16, 1, 0.3, 1)',
                }}
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
