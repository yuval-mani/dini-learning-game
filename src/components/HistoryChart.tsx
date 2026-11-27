import type { SessionLog } from '../storage/save.ts';

export function HistoryChart({ sessions }: { sessions: SessionLog[] }) {
  const rows = [...sessions].sort((left, right) => left.at - right.at).slice(-12);
  if (rows.length === 0) return null;
  const width = 320;
  const height = 120;
  const pad = 16;
  const step = rows.length === 1 ? 0 : (width - pad * 2) / (rows.length - 1);
  const point = (index: number, value: number, max: number) => {
    const x = pad + index * step;
    const y = height - pad - ((height - pad * 2) * value) / max;
    return `${x},${y}`;
  };
  const levels = rows.map((row, index) => point(index, row.levelEnd, 6)).join(' ');
  const accuracy = rows.map((row, index) => {
    const rate = row.asked ? Math.round((100 * row.correct) / row.asked) : 0;
    return point(index, rate, 100);
  }).join(' ');
  return (
    <figure className="history-chart" data-testid="history-chart">
      <svg viewBox={`0 0 ${width} ${height}`} role="img" aria-label="רָמָה וְדִיּוּק לְאֹרֶךְ הַסִּבּוּבִים">
        <polyline points={levels} fill="none" stroke="#3f8f86" strokeWidth="4" strokeLinejoin="round" />
        <polyline points={accuracy} fill="none" stroke="#e07a5f" strokeWidth="4" strokeLinejoin="round" />
      </svg>
      <figcaption>
        <span className="swatch level">רָמָה</span>
        <span className="swatch accuracy">דִּיּוּק</span>
      </figcaption>
    </figure>
  );
}
