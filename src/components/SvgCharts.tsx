import { STORE_IDENTITY, STORE_IDS } from '../data/catalog';
import { formatMoney } from '../engine/simulation';
import type { CurrencyCode, QuarterReport, StoreId } from '../types/simulation';

interface MultiLineChartProps {
  reports: QuarterReport[];
  currency: CurrencyCode;
  metric: 'netWorthMinorUnits' | 'closingCashMinorUnits' | 'revenueMinorUnits' | 'netOperatingProfitMinorUnits';
  title: string;
}

export function MultiStoreTrendChart({ reports, currency, metric, title }: MultiLineChartProps) {
  if (reports.length === 0) {
    return (
      <div className="bg-white border border-[#E4E2DA] rounded-lg p-5 h-60 flex flex-col items-center justify-center text-center">
        <p className="text-sm font-medium text-[#222831]">{title}</p>
        <p className="text-xs text-[#6D747D] mt-1">Run at least one quarter to plot store trends.</p>
      </div>
    );
  }

  const width = 620;
  const height = 210;
  const padL = 62;
  const padR = 16;
  const padT = 18;
  const padB = 30;
  const innerW = width - padL - padR;
  const innerH = height - padT - padB;

  const allValues: number[] = [];
  for (const r of reports) {
    for (const sid of STORE_IDS) {
      allValues.push(r.stores[sid][metric]);
    }
  }
  let minVal = Math.min(...allValues);
  let maxVal = Math.max(...allValues);
  if (minVal === maxVal) {
    minVal -= 10000;
    maxVal += 10000;
  } else {
    const pad = (maxVal - minVal) * 0.1;
    minVal -= pad;
    maxVal += pad;
  }

  const xAt = (idx: number) =>
    reports.length === 1 ? padL + innerW / 2 : padL + (idx / (reports.length - 1)) * innerW;
  const yAt = (val: number) => padT + innerH - ((val - minVal) / (maxVal - minVal)) * innerH;

  const yTicks = [minVal, (minVal + maxVal) / 2, maxVal];

  return (
    <div className="bg-white border border-[#E4E2DA] rounded-lg p-4">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
        <h3 className="text-sm font-semibold text-[#222831]">{title}</h3>
        <div className="flex items-center gap-4 text-xs text-[#6D747D]">
          {STORE_IDS.map((sid) => (
            <span key={sid} className="flex items-center gap-1.5 whitespace-nowrap">
              <span
                className="inline-block w-2.5 h-2.5 rounded-xs"
                style={{ backgroundColor: STORE_IDENTITY[sid].color }}
              />
              {STORE_IDENTITY[sid].name}
            </span>
          ))}
        </div>
      </div>

      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full h-auto"
        role="img"
        aria-label={title}
      >
        {yTicks.map((tv, i) => {
          const y = yAt(tv);
          return (
            <g key={i}>
              <line x1={padL} x2={width - padR} y1={y} y2={y} stroke="#ECEAE2" strokeWidth="1" />
              <text
                x={padL - 8}
                y={y + 4}
                textAnchor="end"
                fill="#6D747D"
                fontSize="10"
                fontFamily="IBM Plex Mono, monospace"
              >
                {formatMoney(Math.round(tv), currency, true)}
              </text>
            </g>
          );
        })}

        {STORE_IDS.map((sid: StoreId) => {
          const pts = reports
            .map((r, idx) => `${xAt(idx).toFixed(1)},${yAt(r.stores[sid][metric]).toFixed(1)}`)
            .join(' ');
          return (
            <g key={sid}>
              <polyline
                fill="none"
                stroke={STORE_IDENTITY[sid].color}
                strokeWidth="2.4"
                strokeLinejoin="round"
                strokeLinecap="round"
                points={pts}
              />
              {reports.length <= 16 &&
                reports.map((r, idx) => (
                  <circle
                    key={idx}
                    cx={xAt(idx)}
                    cy={yAt(r.stores[sid][metric])}
                    r="3.2"
                    fill="#FFFFFF"
                    stroke={STORE_IDENTITY[sid].color}
                    strokeWidth="2"
                  />
                ))}
            </g>
          );
        })}

        {/* X axis labels */}
        <text
          x={xAt(0)}
          y={height - 8}
          textAnchor={reports.length === 1 ? 'middle' : 'start'}
          fill="#6D747D"
          fontSize="10"
          fontFamily="IBM Plex Mono, monospace"
        >
          {reports[0].quarterId}
        </text>
        {reports.length > 1 && (
          <text
            x={xAt(reports.length - 1)}
            y={height - 8}
            textAnchor="end"
            fill="#6D747D"
            fontSize="10"
            fontFamily="IBM Plex Mono, monospace"
          >
            {reports[reports.length - 1].quarterId}
          </text>
        )}
      </svg>
    </div>
  );
}

interface MarketShareBarProps {
  shares: Record<StoreId, number>;
}

export function MarketShareBar({ shares }: MarketShareBarProps) {
  const total = Math.max(0.01, shares.ALPHA + shares.BETA + shares.GAMMA);
  return (
    <div className="w-full h-2.5 rounded-sm overflow-hidden flex bg-[#ECEAE2]">
      {STORE_IDS.map((sid) => {
        const pct = (shares[sid] / total) * 100;
        return (
          <div
            key={sid}
            style={{ width: `${pct}%`, backgroundColor: STORE_IDENTITY[sid].color }}
            title={`${STORE_IDENTITY[sid].name}: ${shares[sid].toFixed(1)}%`}
          />
        );
      })}
    </div>
  );
}
