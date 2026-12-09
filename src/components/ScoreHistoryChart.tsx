import { QuizAttempt } from '../lib/data/types';
import { getModuleById } from '../lib/data/categoryMap';

interface ScoreHistoryChartProps {
  attempts: QuizAttempt[];
}

export function ScoreHistoryChart({ attempts }: ScoreHistoryChartProps) {
  if (attempts.length === 0) {
    return (
      <div className="rounded-lg border border-slate-200 bg-white p-8 text-center text-sm text-slate-600">
        Complete your first quiz to see your score history chart here.
      </div>
    );
  }

  const width = 640;
  const height = 232;
  const padLeft = 48;
  const padRight = 44;
  const padTop = 30;
  const padBottom = 38;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;

  const recent = attempts.slice(-10);
  const points = recent.map((a, idx) => {
    const x =
      recent.length === 1
        ? padLeft + plotW / 2
        : padLeft + (idx / (recent.length - 1)) * plotW;
    const y = padTop + plotH * (1 - a.percent / 100);
    return { x, y, attempt: a };
  });

  const linePath = points
    .map((pt, i) => `${i === 0 ? 'M' : 'L'} ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`)
    .join(' ');

  const passY = padTop + plotH * (1 - 0.6);

  return (
    <div className="rounded-lg border border-slate-200 bg-white p-5">
      <div className="flex flex-wrap items-baseline justify-between gap-2 mb-4">
        <h3 className="text-base font-semibold text-slate-900">Quiz Score History</h3>
        <span className="text-xs text-slate-500 font-mono tabular-nums">
          Pass mark: 60% · Last {recent.length} {recent.length === 1 ? 'attempt' : 'attempts'}
        </span>
      </div>

      <div className="w-full overflow-x-auto">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="w-full h-auto min-w-[360px]"
          role="img"
          aria-label="Line chart of quiz attempt percentage scores over time"
        >
          {[0, 20, 40, 60, 80, 100].map((val) => {
            const y = padTop + plotH * (1 - val / 100);
            return (
              <g key={val}>
                <line
                  x1={padLeft}
                  y1={y}
                  x2={width - padRight}
                  y2={y}
                  stroke="#e2e8f0"
                  strokeWidth="1"
                />
                <text
                  x={padLeft - 8}
                  y={y + 4}
                  textAnchor="end"
                  className="fill-slate-500 font-mono text-[10px]"
                >
                  {val}%
                </text>
              </g>
            );
          })}

          {/* 60% pass threshold */}
          <line
            x1={padLeft}
            y1={passY}
            x2={width - padRight}
            y2={passY}
            stroke="#047857"
            strokeDasharray="4 4"
            strokeWidth="1.25"
          />
          <text
            x={width - padRight}
            y={passY - 5}
            textAnchor="end"
            className="fill-emerald-700 font-mono text-[10px]"
          >
            60% Pass
          </text>

          {points.length > 1 && (
            <path
              d={linePath}
              fill="none"
              stroke="#1d4ed8"
              strokeWidth="2.5"
              strokeLinejoin="round"
              strokeLinecap="round"
            />
          )}

          {points.map((pt, i) => {
            const mod = getModuleById(pt.attempt.moduleId);
            const label = new Date(pt.attempt.createdAt).toLocaleDateString('en-IN', {
              day: '2-digit',
              month: 'short',
            });
            return (
              <g key={pt.attempt.id}>
                <circle
                  cx={pt.x}
                  cy={pt.y}
                  r="5"
                  fill={pt.attempt.passed ? '#1d4ed8' : '#b91c1c'}
                  stroke="#ffffff"
                  strokeWidth="2"
                >
                  <title>{`${mod.shortTitle}: ${pt.attempt.score}/${pt.attempt.total} (${pt.attempt.percent}%) on ${label}`}</title>
                </circle>
                <text
                  x={pt.x}
                  y={pt.y - 10}
                  textAnchor="middle"
                  className="fill-slate-800 font-mono text-[10px] font-semibold"
                >
                  {pt.attempt.percent}%
                </text>
                <text
                  x={pt.x}
                  y={height - 12}
                  textAnchor="middle"
                  className="fill-slate-500 font-mono text-[10px]"
                >
                  #{i + 1} · {label}
                </text>
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );
}
