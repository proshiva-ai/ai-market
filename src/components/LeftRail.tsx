import { ArrowRight } from 'lucide-react';
import { STORE_IDS } from '../data/catalog';
import {
  computeNetWorthMinorUnits,
  formatMoney,
  getPublicBulletinEvents,
} from '../engine/simulation';
import type { SeasonState, StoreFileStatus, StoreId } from '../types/simulation';

interface LeftRailProps {
  season: SeasonState;
  selectedStore: StoreId;
  onSelectStore: (storeId: StoreId) => void;
  onOpenWorkbench: () => void;
}

const FILE_STATUS_TEXT: Record<StoreFileStatus, { label: string; color: string }> = {
  not_exported: { label: 'Not exported', color: '#6D747D' },
  request_exported: { label: 'Awaiting reply', color: '#C8892B' },
  response_invalid: { label: 'Invalid file', color: '#C64B45' },
  response_valid: { label: 'Valid (preview)', color: '#4278C7' },
  decision_confirmed: { label: 'Confirmed', color: '#37865D' },
  bankrupt: { label: 'Bankrupt', color: '#C64B45' },
};

export function LeftRail({
  season,
  selectedStore,
  onSelectStore,
  onOpenWorkbench,
}: LeftRailProps) {
  const bulletinEvents = getPublicBulletinEvents(season, season.currentQuarterIndex);
  const confirmedCount = STORE_IDS.filter(
    (id) => season.stores[id].bankrupt || season.currentRoundSlots[id].confirmed,
  ).length;

  return (
    <aside
      aria-label="Stores and town events"
      className="order-2 lg:order-none w-full lg:w-[252px] shrink-0 bg-[#FFFFFF] border-b lg:border-b-0 lg:border-r border-[#E4E2DA] flex flex-col lg:overflow-y-auto"
    >
      {/* Competitors list */}
      <div className="p-3.5 border-b border-[#E4E2DA]">
        <div className="flex items-center justify-between mb-2.5">
          <h2 className="text-xs font-semibold text-[#222831]">Supermarkets</h2>
          <span className="text-[11px] font-mono-num text-[#6D747D]">
            {confirmedCount}/3 ready
          </span>
        </div>

        <div className="flex flex-col gap-1.5">
          {STORE_IDS.map((sid) => {
            const store = season.stores[sid];
            const meta = season.config.storeMeta[sid];
            const slot = season.currentRoundSlots[sid];
            const status = FILE_STATUS_TEXT[store.bankrupt ? 'bankrupt' : slot.status];
            const isSelected = selectedStore === sid;
            const netWorth = computeNetWorthMinorUnits(store, season);

            return (
              <button
                key={sid}
                type="button"
                onClick={() => onSelectStore(sid)}
                aria-pressed={isSelected}
                className={`w-full text-left px-3 py-2.5 rounded-lg border transition-colors cursor-pointer ${
                  isSelected
                    ? 'bg-[#F9F8F4] border-[#222831]'
                    : 'bg-[#FFFFFF] border-[#E4E2DA] hover:bg-[#F9F8F4]'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="flex items-center gap-2 min-w-0">
                    <span
                      className="w-2.5 h-2.5 rounded-xs shrink-0"
                      style={{ backgroundColor: store.color }}
                    />
                    <span className="text-sm font-semibold text-[#222831] truncate">
                      {store.name}
                    </span>
                  </span>
                  <span className="text-xs font-mono-num font-medium text-[#222831] shrink-0">
                    {formatMoney(netWorth, season.config.currency, true)}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2 mt-1 text-[11px]">
                  <span className="text-[#6D747D] truncate">{meta.modelName}</span>
                  <span className="font-medium whitespace-nowrap" style={{ color: status.color }}>
                    {status.label}
                  </span>
                </div>
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={onOpenWorkbench}
          className="mt-3 w-full py-2 px-3 rounded-lg bg-[#222831] text-white text-xs font-medium flex items-center justify-center gap-1.5 hover:bg-[#323a46] transition-colors cursor-pointer"
        >
          Open AI Workbench
          <ArrowRight className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Town bulletin & events */}
      <div className="p-3.5 flex-1 min-h-0">
        <h2 className="text-xs font-semibold text-[#222831] mb-2">Town Bulletin</h2>
        {bulletinEvents.length === 0 ? (
          <p className="text-xs text-[#6D747D] leading-relaxed">
            Steady market conditions. No active district events or supplier alerts this quarter.
          </p>
        ) : (
          <div className="flex flex-col gap-3">
            {bulletinEvents.map((ev) => {
              const isFuture = ev.startQuarterIndex > season.currentQuarterIndex;
              return (
                <div key={ev.id} className="pb-3 border-b border-[#ECEAE2] last:border-b-0 last:pb-0">
                  <div className="flex items-center justify-between gap-2 text-[11px] text-[#6D747D] mb-0.5">
                    <span>{isFuture ? 'Upcoming' : 'Active'}</span>
                    <span className="font-mono-num">
                      Q{ev.startQuarterIndex + 1}
                      {ev.endQuarterIndex > ev.startQuarterIndex ? `–Q${ev.endQuarterIndex + 1}` : ''}
                    </span>
                  </div>
                  <p className="text-xs font-semibold text-[#222831]">{ev.title}</p>
                  <p className="text-xs text-[#6D747D] mt-0.5 leading-relaxed">{ev.description}</p>
                </div>
              );
            })}
          </div>
        )}

        {/* Expansion lots quick summary */}
        <div className="mt-4 pt-3.5 border-t border-[#E4E2DA]">
          <h3 className="text-xs font-semibold text-[#222831] mb-2">Expansion Plots</h3>
          <div className="flex flex-col gap-1.5 text-xs">
            {season.expansionLots.map((lot) => {
              const owner = season.claimedLotOwners[lot.id];
              return (
                <div key={lot.id} className="flex items-center justify-between gap-2">
                  <span className="flex items-center gap-1.5 text-[#222831] min-w-0">
                    <span className="font-mono-num text-[11px] text-[#6D747D] shrink-0">{lot.id}</span>
                    <span className="truncate">{lot.name}</span>
                  </span>
                  <span className="text-[11px] font-medium shrink-0 text-[#6D747D]">
                    {owner ? owner : formatMoney(lot.setupCostMinorUnits, season.config.currency, true)}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </aside>
  );
}
