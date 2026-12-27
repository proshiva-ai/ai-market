import { Download, Trophy } from 'lucide-react';
import { STORE_IDENTITY, STORE_IDS } from '../data/catalog';
import { buildSeasonCsv } from '../engine/fileBridge';
import { formatMoney, getLeaderboard } from '../engine/simulation';
import type { PrimaryObjective, SeasonState } from '../types/simulation';
import { downloadTextFile } from '../utils/storage';
import { MarketShareBar, MultiStoreTrendChart } from './SvgCharts';

interface ResultsScreenProps {
  season: SeasonState;
}

const OBJECTIVE_LABELS: Record<PrimaryObjective, string> = {
  net_worth: 'Final Net Worth',
  cash: 'Final Cash',
  cumulative_profit: 'Cumulative Operating Profit',
  satisfaction: 'Customer Satisfaction',
  market_share: 'Market Share',
};

export function ResultsScreen({ season }: ResultsScreenProps) {
  const currency = season.config.currency;
  const board = getLeaderboard(season);
  const leader = board[0];
  const latestReport = season.quarterReports[season.quarterReports.length - 1];

  const shares = latestReport
    ? {
        ALPHA: latestReport.stores.ALPHA.marketSharePct,
        BETA: latestReport.stores.BETA.marketSharePct,
        GAMMA: latestReport.stores.GAMMA.marketSharePct,
      }
    : { ALPHA: 33.3, BETA: 33.3, GAMMA: 33.4 };

  const allReconciled = season.quarterReports.every((qr) =>
    STORE_IDS.every((sid) => qr.stores[sid].ledgerReconciled),
  );

  const exportJson = () => {
    downloadTextFile(
      `${season.simulationId}_full_season_report.json`,
      JSON.stringify(season, null, 2),
      'application/json',
    );
  };

  const exportCsv = () => {
    downloadTextFile(
      `${season.simulationId}_quarters.csv`,
      buildSeasonCsv(season),
      'text/csv',
    );
  };

  return (
    <main className="flex-1 overflow-y-auto bg-[#F4F3EE] px-4 py-6 lg:px-8">
      <div className="max-w-5xl mx-auto space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <p className="text-xs text-[#6D747D] font-mono-num">
              {season.simulationId} · Seed {season.config.seed} · {season.quarterReports.length}/{season.totalQuarters} quarters complete
            </p>
            <h1 className="font-display text-2xl font-bold text-[#222831] tracking-tight mt-0.5">
              Experiment Results & Standings
            </h1>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={exportCsv}
              className="px-3.5 py-2 rounded-lg border border-[#E4E2DA] bg-[#FFFFFF] text-xs font-medium text-[#222831] hover:bg-[#F9F8F4] flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              Export CSV
            </button>
            <button
              type="button"
              onClick={exportJson}
              className="px-3.5 py-2 rounded-lg bg-[#222831] text-white text-xs font-medium hover:bg-[#323a46] flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              Export Season JSON
            </button>
          </div>
        </div>

        {/* Leader summary */}
        <div className="bg-[#FFFFFF] border border-[#E4E2DA] rounded-lg p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div
              className="w-10 h-10 rounded-lg flex items-center justify-center text-white shrink-0"
              style={{ backgroundColor: leader.color }}
            >
              <Trophy className="w-5 h-5" />
            </div>
            <div>
              <p className="text-xs text-[#6D747D]">
                {season.stage === 'season_complete' ? 'Season Winner' : 'Current Leader'} · Primary Metric: {OBJECTIVE_LABELS[season.config.primaryObjective]}
              </p>
              <p className="font-display text-lg font-bold text-[#222831]">
                {leader.name} — {leader.modelName}
              </p>
            </div>
          </div>
          <div className="text-left sm:text-right">
            <p className="text-xs text-[#6D747D]">Net Worth · Final Cash</p>
            <p className="font-mono-num text-base font-bold text-[#222831]">
              {formatMoney(leader.netWorthMinorUnits, currency)}
              <span className="text-[#6D747D] font-normal mx-1.5">/</span>
              <span className="font-medium text-[#222831]">{formatMoney(leader.cashMinorUnits, currency)}</span>
            </p>
          </div>
        </div>

        {/* Standings table */}
        <div className="bg-[#FFFFFF] border border-[#E4E2DA] rounded-lg overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[#E4E2DA] bg-[#FAF9F6] text-[#6D747D]">
                  <th className="py-2.5 px-4 font-medium">Rank</th>
                  <th className="py-2.5 px-4 font-medium">Store / AI Model</th>
                  <th className="py-2.5 px-4 font-medium text-right">Net Worth</th>
                  <th className="py-2.5 px-4 font-medium text-right">Cash</th>
                  <th className="py-2.5 px-4 font-medium text-right">Cum. Profit</th>
                  <th className="py-2.5 px-4 font-medium text-right">Satisfaction</th>
                  <th className="py-2.5 px-4 font-medium text-right">Market Share</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#ECEAE2]">
                {board.map((row, idx) => (
                  <tr key={row.storeId}>
                    <td className="py-3 px-4 font-mono-num text-[#6D747D]">#{idx + 1}</td>
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-2">
                        <span
                          className="w-2.5 h-2.5 rounded-xs shrink-0"
                          style={{ backgroundColor: row.color }}
                        />
                        <div>
                          <p className="font-semibold text-[#222831]">{row.name}</p>
                          <p className="text-[11px] text-[#6D747D]">
                            {row.modelName}
                            {row.bankrupt ? ' · Bankrupt' : ''}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="py-3 px-4 text-right font-mono-num font-semibold text-[#222831]">
                      {formatMoney(row.netWorthMinorUnits, currency)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono-num text-[#222831]">
                      {formatMoney(row.cashMinorUnits, currency)}
                    </td>
                    <td
                      className="py-3 px-4 text-right font-mono-num font-medium"
                      style={{ color: row.cumulativeProfitMinorUnits >= 0 ? '#37865D' : '#C64B45' }}
                    >
                      {formatMoney(row.cumulativeProfitMinorUnits, currency)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono-num text-[#222831]">
                      {row.satisfaction.toFixed(1)}/100
                    </td>
                    <td className="py-3 px-4 text-right font-mono-num text-[#222831]">
                      {row.marketSharePct.toFixed(1)}%
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="px-4 py-3 border-t border-[#ECEAE2] bg-[#FAF9F6] space-y-2">
            <div className="flex items-center justify-between text-[11px] text-[#6D747D]">
              <span>Latest Quarter Market Share Split</span>
              <span className="font-mono-num">
                Ledger check: {allReconciled ? 'Exact reconciliation (Δ $0.00)' : 'Check delta'}
              </span>
            </div>
            <MarketShareBar shares={shares} />
          </div>
        </div>

        {/* Trend charts */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <MultiStoreTrendChart
            reports={season.quarterReports}
            currency={currency}
            metric="netWorthMinorUnits"
            title="Net Worth Trajectory"
          />
          <MultiStoreTrendChart
            reports={season.quarterReports}
            currency={currency}
            metric="closingCashMinorUnits"
            title="Cash Balance Trajectory"
          />
          <MultiStoreTrendChart
            reports={season.quarterReports}
            currency={currency}
            metric="revenueMinorUnits"
            title="Quarterly Revenue"
          />
          <MultiStoreTrendChart
            reports={season.quarterReports}
            currency={currency}
            metric="netOperatingProfitMinorUnits"
            title="Quarterly Operating Profit"
          />
        </div>

        {/* Decision & Event timeline */}
        <div className="bg-[#FFFFFF] border border-[#E4E2DA] rounded-lg p-4">
          <h2 className="text-sm font-semibold text-[#222831] mb-3">
            Quarter-by-Quarter Report Ledger
          </h2>
          {season.quarterReports.length === 0 ? (
            <p className="text-xs text-[#6D747D]">
              No completed quarters yet. Head to the Workbench to run Y01_Q1.
            </p>
          ) : (
            <div className="divide-y divide-[#ECEAE2] max-h-96 overflow-y-auto">
              {[...season.quarterReports].reverse().map((qr) => (
                <div key={qr.quarterId} className="py-3 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="font-mono-num font-bold text-[#222831]">{qr.quarterId}</span>
                    <span className="text-[#6D747D] font-mono-num">
                      {qr.totalMarketVisits} visits · {formatMoney(qr.totalMarketRevenueMinorUnits, currency)} market sales · Inflation {qr.inflationIndex.toFixed(3)}x
                    </span>
                  </div>
                  {qr.activeEvents.length > 0 && (
                    <p className="text-[11px] text-[#4278C7]">
                      Events: {qr.activeEvents.map((e) => e.title).join(', ')}
                    </p>
                  )}
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-2 text-xs">
                    {STORE_IDS.map((sid) => {
                      const sr = qr.stores[sid];
                      return (
                        <div key={sid} className="bg-[#FAF9F6] rounded-md px-3 py-2 border border-[#ECEAE2]">
                          <div className="flex items-center justify-between">
                            <span className="font-semibold text-[#222831] flex items-center gap-1.5">
                              <span
                                className="w-2 h-2 rounded-xs"
                                style={{ backgroundColor: STORE_IDENTITY[sid].color }}
                              />
                              {sid}
                            </span>
                            <span
                              className="font-mono-num font-medium"
                              style={{ color: sr.netOperatingProfitMinorUnits >= 0 ? '#37865D' : '#C64B45' }}
                            >
                              {formatMoney(sr.netOperatingProfitMinorUnits, currency, true)}
                            </span>
                          </div>
                          <p className="text-[11px] text-[#6D747D] font-mono-num mt-0.5">
                            Rev {formatMoney(sr.revenueMinorUnits, currency, true)} · Share {sr.marketSharePct}% · Sat {sr.satisfactionScore}
                          </p>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </main>
  );
}
