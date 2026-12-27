import { Pause, Play } from 'lucide-react';
import { getQuarterId, getYearAndQuarter } from '../engine/simulation';
import type { RoundStage, SeasonState } from '../types/simulation';

export type AppTab = 'simulation' | 'workbench' | 'results' | 'setup';

interface TopBarProps {
  season: SeasonState;
  activeTab: AppTab;
  onTabChange: (tab: AppTab) => void;
  isSimulating: boolean;
  simPaused: boolean;
  speedMultiplier: number;
  onTogglePause: () => void;
  onSpeedChange: (speed: number) => void;
}

const STAGE_LABEL: Record<RoundStage, string> = {
  preparing: 'Preparing',
  waiting_for_ai: 'Waiting for AI',
  validating: 'Validating',
  ready_to_run: 'Ready to Run',
  simulating: 'Simulating',
  report_ready: 'Report Ready',
  season_complete: 'Season Complete',
};

export function TopBar({
  season,
  activeTab,
  onTabChange,
  isSimulating,
  simPaused,
  speedMultiplier,
  onTogglePause,
  onSpeedChange,
}: TopBarProps) {
  const displayIdx = Math.min(season.currentQuarterIndex, season.totalQuarters - 1);
  const { year, quarter } = getYearAndQuarter(displayIdx);
  const quarterCode = getQuarterId(displayIdx);

  const navItems: Array<{ id: AppTab; label: string }> = [
    { id: 'simulation', label: 'City' },
    { id: 'workbench', label: 'Workbench' },
    { id: 'results', label: 'Results' },
    { id: 'setup', label: 'Setup' },
  ];

  return (
    <header className="h-auto min-h-14 sm:h-14 shrink-0 bg-[#FFFFFF] border-b border-[#E4E2DA] px-3 sm:px-4 lg:px-5 py-2 sm:py-0 flex flex-wrap sm:flex-nowrap items-center justify-between gap-x-3 gap-y-2 z-30">
      {/* Left: Brand wordmark + quiet metadata */}
      <div className="flex items-center gap-2 sm:gap-3 min-w-0 order-1">
        <span className="font-display text-sm sm:text-base font-bold tracking-tight text-[#222831] whitespace-nowrap shrink-0">
          Supermarket Wars
        </span>
        <span className="hidden md:inline text-[#D1CEC4]" aria-hidden="true">·</span>
        <span className="hidden md:inline text-xs text-[#6D747D] truncate max-w-[200px]">
          {season.config.name}
        </span>
      </div>

      {/* Center: Navigation tabs */}
      <nav
        aria-label="Primary"
        className="order-3 sm:order-2 w-full sm:w-auto flex items-center gap-1 p-1 bg-[#F4F3EE] rounded-lg shrink-0"
      >
        {navItems.map((item) => {
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onTabChange(item.id)}
              className={`flex-1 sm:flex-none px-2.5 sm:px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                active
                  ? 'bg-[#FFFFFF] text-[#222831] shadow-xs border border-[#E4E2DA]'
                  : 'text-[#6D747D] hover:text-[#222831] border border-transparent'
              }`}
              aria-current={active ? 'page' : undefined}
            >
              {item.label}
            </button>
          );
        })}
      </nav>

      {/* Right: Period, stage & simulation playback */}
      <div className="flex items-center gap-2 sm:gap-3 shrink-0 order-2 sm:order-3">
        <div className="flex items-center gap-1.5 sm:gap-2 text-[11px] sm:text-xs text-[#6D747D] whitespace-nowrap">
          <span className="font-mono-num font-semibold text-[#222831]" data-testid="quarter-indicator">
            Y{year} Q{quarter}
          </span>
          <span aria-hidden="true">·</span>
          <span
            className="font-medium"
            style={{
              color:
                season.stage === 'ready_to_run' || season.stage === 'report_ready'
                  ? '#37865D'
                  : season.stage === 'waiting_for_ai'
                    ? '#C8892B'
                    : '#222831',
            }}
          >
            {STAGE_LABEL[season.stage]}
          </span>
          <span className="sr-only">({quarterCode})</span>
        </div>

        {isSimulating && (
          <div className="flex items-center gap-1 pl-2 border-l border-[#E4E2DA]">
            <button
              type="button"
              onClick={onTogglePause}
              aria-label={simPaused ? 'Resume simulation playback' : 'Pause simulation playback'}
              className="w-7 h-7 flex items-center justify-center rounded-md border border-[#E4E2DA] bg-[#FFFFFF] text-[#222831] hover:bg-[#F4F3EE] cursor-pointer"
            >
              {simPaused ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
            </button>
            {[1, 2, 4].map((spd) => (
              <button
                key={spd}
                type="button"
                onClick={() => onSpeedChange(spd)}
                className={`px-2 py-1 text-xs font-mono-num rounded-md cursor-pointer ${
                  speedMultiplier === spd
                    ? 'bg-[#222831] text-white'
                    : 'text-[#6D747D] hover:bg-[#F4F3EE]'
                }`}
              >
                {spd}x
              </button>
            ))}
          </div>
        )}
      </div>
    </header>
  );
}
