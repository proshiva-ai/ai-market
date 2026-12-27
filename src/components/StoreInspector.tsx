import { useState } from 'react';
import { CATEGORY_LABELS, CATEGORY_LIST, STARTER_CATALOG } from '../data/catalog';
import {
  computeInventoryValueMinorUnits,
  computeNetWorthMinorUnits,
  formatMoney,
  getStoreStockAvailabilityPct,
} from '../engine/simulation';
import type { ProductCategory, SeasonState, StoreId } from '../types/simulation';

interface StoreInspectorProps {
  season: SeasonState;
  selectedStore: StoreId;
}

type InspectorTab = 'summary' | 'inventory' | 'operations';

export function StoreInspector({ season, selectedStore }: StoreInspectorProps) {
  const [tab, setTab] = useState<InspectorTab>('summary');
  const [catFilter, setCatFilter] = useState<ProductCategory | 'all'>('all');

  const store = season.stores[selectedStore];
  const meta = season.config.storeMeta[selectedStore];
  const report = store.lastQuarterReport;
  const invValue = computeInventoryValueMinorUnits(store);
  const netWorth = computeNetWorthMinorUnits(store, season);
  const stockAvail = getStoreStockAvailabilityPct(store);
  const lastDecision = store.decisionHistory[store.decisionHistory.length - 1];
  const currency = season.config.currency;

  const filteredProducts =
    catFilter === 'all'
      ? STARTER_CATALOG
      : STARTER_CATALOG.filter((p) => p.category === catFilter);

  return (
    <aside
      aria-label="Store inspector"
      className="order-3 lg:order-none w-full lg:w-[292px] shrink-0 bg-[#FFFFFF] border-t lg:border-t-0 lg:border-l border-[#E4E2DA] flex flex-col lg:overflow-hidden"
    >
      {/* Header */}
      <div className="p-3.5 border-b border-[#E4E2DA]">
        <div className="flex items-center gap-2">
          <span
            className="w-3 h-3 rounded-xs shrink-0"
            style={{ backgroundColor: store.color }}
          />
          <h2 className="font-display text-sm font-bold text-[#222831] truncate">
            {store.name}
          </h2>
          {store.bankrupt && (
            <span className="ml-auto text-[11px] font-semibold text-[#C64B45]">
              Bankrupt
            </span>
          )}
        </div>
        <p className="text-xs text-[#6D747D] mt-0.5 truncate">
          {meta.modelName}
          {meta.provider && meta.provider !== 'Unassigned' ? ` · ${meta.provider}` : ''}
        </p>

        {/* Tabs */}
        <div className="flex items-center gap-1 p-1 bg-[#F4F3EE] rounded-md mt-3">
          {([
            ['summary', 'Overview'],
            ['inventory', 'Inventory'],
            ['operations', 'Staff & Ops'],
          ] as const).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`flex-1 py-1 text-[11px] font-medium rounded-sm transition-colors whitespace-nowrap cursor-pointer ${
                tab === id
                  ? 'bg-[#FFFFFF] text-[#222831] shadow-xs'
                  : 'text-[#6D747D] hover:text-[#222831]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* Body */}
      <div className="flex-1 lg:overflow-y-auto p-3.5 space-y-4">
        {tab === 'summary' && (
          <>
            <div className="grid grid-cols-2 gap-x-3 gap-y-3">
              <div>
                <p className="text-[11px] text-[#6D747D]">Cash Balance</p>
                <p className="font-mono-num text-sm font-semibold text-[#222831]">
                  {formatMoney(store.cashMinorUnits, currency)}
                </p>
              </div>
              <div>
                <p className="text-[11px] text-[#6D747D]">Net Worth</p>
                <p className="font-mono-num text-sm font-semibold text-[#222831]">
                  {formatMoney(netWorth, currency)}
                </p>
              </div>
              <div>
                <p className="text-[11px] text-[#6D747D]">Last Revenue</p>
                <p className="font-mono-num text-sm font-medium text-[#222831]">
                  {report ? formatMoney(report.revenueMinorUnits, currency) : '—'}
                </p>
              </div>
              <div>
                <p className="text-[11px] text-[#6D747D]">Op. Profit</p>
                <p
                  className="font-mono-num text-sm font-medium"
                  style={{
                    color: !report
                      ? '#222831'
                      : report.netOperatingProfitMinorUnits >= 0
                        ? '#37865D'
                        : '#C64B45',
                  }}
                >
                  {report ? formatMoney(report.netOperatingProfitMinorUnits, currency) : '—'}
                </p>
              </div>
              <div>
                <p className="text-[11px] text-[#6D747D]">Stock Availability</p>
                <p className="font-mono-num text-sm font-medium text-[#222831]">
                  {stockAvail.toFixed(0)}%
                </p>
              </div>
              <div>
                <p className="text-[11px] text-[#6D747D]">Reputation</p>
                <p className="font-mono-num text-sm font-medium text-[#222831]">
                  {store.reputation.toFixed(2)} / 5.0
                </p>
              </div>
              <div>
                <p className="text-[11px] text-[#6D747D]">Market Share</p>
                <p className="font-mono-num text-sm font-medium text-[#222831]">
                  {report ? `${report.marketSharePct.toFixed(1)}%` : '33.3%'}
                </p>
              </div>
              <div>
                <p className="text-[11px] text-[#6D747D]">Inventory Value</p>
                <p className="font-mono-num text-sm font-medium text-[#222831]">
                  {formatMoney(invValue, currency)}
                </p>
              </div>
            </div>

            {report && (
              <div className="pt-3 border-t border-[#E4E2DA]">
                <h3 className="text-xs font-semibold text-[#222831] mb-1.5">
                  Quarter Drivers ({report.quarterId})
                </h3>
                <ul className="space-y-1 text-xs text-[#6D747D] leading-relaxed">
                  {report.drivers.map((drv, idx) => (
                    <li key={idx}>• {drv}</li>
                  ))}
                </ul>
                <div className="mt-2.5 grid grid-cols-2 gap-2 text-[11px] text-[#6D747D]">
                  <span>Visits: <strong className="font-mono-num text-[#222831]">{report.visits}</strong></span>
                  <span>Sold: <strong className="font-mono-num text-[#222831]">{report.unitsSold}</strong></span>
                  <span>Queue loss: <strong className="font-mono-num text-[#222831]">{report.lostVisitsQueue}</strong></span>
                  <span>Spoiled: <strong className="font-mono-num text-[#222831]">{report.unitsSpoiled}</strong></span>
                </div>
              </div>
            )}

            <div className="pt-3 border-t border-[#E4E2DA]">
              <h3 className="text-xs font-semibold text-[#222831] mb-1">Latest Decision</h3>
              {lastDecision ? (
                <div className="space-y-1.5 text-xs">
                  <p className="text-[#222831] leading-relaxed">{lastDecision.reasoningSummary}</p>
                  <p className="text-[11px] text-[#6D747D] font-mono-num">
                    {lastDecision.quarterId} · {lastDecision.impactSummary}
                  </p>
                </div>
              ) : (
                <p className="text-xs text-[#6D747D] leading-relaxed">
                  No decisions executed yet. Open the AI Workbench to export briefs and import JSON responses.
                </p>
              )}
            </div>
          </>
        )}

        {tab === 'inventory' && (
          <div className="space-y-2.5">
            <label className="block">
              <span className="sr-only">Filter inventory by category</span>
              <select
                value={catFilter}
                onChange={(e) => setCatFilter(e.target.value as ProductCategory | 'all')}
                className="w-full px-2.5 py-1.5 text-xs rounded-md border border-[#E4E2DA] bg-[#FFFFFF] text-[#222831]"
              >
                <option value="all">All categories (30 SKUs)</option>
                {CATEGORY_LIST.map((cat) => (
                  <option key={cat} value={cat}>
                    {CATEGORY_LABELS[cat]}
                  </option>
                ))}
              </select>
            </label>

            <div className="divide-y divide-[#ECEAE2]">
              {filteredProducts.map((p) => {
                const inv = store.inventory[p.id];
                const low = inv.stock <= 20;
                const empty = inv.stock <= 0;
                return (
                  <div key={p.id} className="py-2 flex items-center justify-between gap-2 text-xs">
                    <div className="min-w-0">
                      <p className="text-[#222831] font-medium truncate">{p.name}</p>
                      <p className="text-[11px] text-[#6D747D] font-mono-num">
                        {p.id} · {formatMoney(inv.retailPriceMinorUnits, currency)}
                      </p>
                    </div>
                    <div className="text-right shrink-0">
                      <p
                        className="font-mono-num font-semibold"
                        style={{ color: empty ? '#C64B45' : low ? '#C8892B' : '#222831' }}
                      >
                        {inv.stock}
                      </p>
                      <p className="text-[10px] text-[#6D747D]">
                        {inv.soldUnits > 0 ? `${inv.soldUnits} sold` : 'in stock'}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {tab === 'operations' && (
          <div className="space-y-4 text-xs">
            <div className="space-y-2">
              <h3 className="font-semibold text-[#222831]">Staffing</h3>
              <div className="flex justify-between">
                <span className="text-[#6D747D]">Headcount</span>
                <span className="font-mono-num font-medium text-[#222831]">{store.staffCount} staff</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#6D747D]">Wage / employee / qtr</span>
                <span className="font-mono-num font-medium text-[#222831]">
                  {formatMoney(store.wagePerEmployeeMinorUnits, currency)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#6D747D]">Open outlets</span>
                <span className="font-mono-num font-medium text-[#222831]">
                  {store.baseOutlets + store.expansions.filter((e) => e.status === 'open').length}
                </span>
              </div>
            </div>

            <div className="pt-3 border-t border-[#E4E2DA] space-y-2">
              <h3 className="font-semibold text-[#222831]">Operations</h3>
              <div className="flex justify-between">
                <span className="text-[#6D747D]">Opening hours</span>
                <span className="font-mono-num font-medium text-[#222831]">
                  {store.operations.openingHoursPerDay}h / day
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#6D747D]">Service investment</span>
                <span className="font-mono-num font-medium text-[#222831]">
                  {formatMoney(store.operations.serviceInvestmentMinorUnits, currency)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#6D747D]">Training budget</span>
                <span className="font-mono-num font-medium text-[#222831]">
                  {formatMoney(store.operations.trainingBudgetMinorUnits, currency)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#6D747D]">Waste policy</span>
                <span className="font-medium text-[#222831] capitalize">
                  {store.operations.wasteHandlingPolicy.replace('_', ' ')}
                </span>
              </div>
            </div>

            <div className="pt-3 border-t border-[#E4E2DA] space-y-2">
              <h3 className="font-semibold text-[#222831]">Marketing</h3>
              <div className="flex justify-between">
                <span className="text-[#6D747D]">Local flyers</span>
                <span className="font-mono-num font-medium text-[#222831]">
                  {formatMoney(store.marketing.flyersMinorUnits, currency)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#6D747D]">Digital ads</span>
                <span className="font-mono-num font-medium text-[#222831]">
                  {formatMoney(store.marketing.digitalAdsMinorUnits, currency)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#6D747D]">Promotions</span>
                <span className="font-mono-num font-medium text-[#222831]">
                  {formatMoney(store.marketing.promotionsMinorUnits, currency)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#6D747D]">Awareness index</span>
                <span className="font-mono-num font-medium text-[#222831]">
                  {store.marketing.awarenessScore.toFixed(1)} / 100
                </span>
              </div>
            </div>

            <div className="pt-3 border-t border-[#E4E2DA] space-y-1.5">
              <h3 className="font-semibold text-[#222831]">Pending Deliveries</h3>
              <p className="text-[#6D747D] font-mono-num">
                {store.pendingOrders.length} active purchase order line(s)
              </p>
            </div>
          </div>
        )}
      </div>
    </aside>
  );
}
