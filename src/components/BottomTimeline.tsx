import type { SeasonState } from '../types/simulation';

interface BottomTimelineProps {
  season: SeasonState;
}

export function BottomTimeline({ season }: BottomTimelineProps) {
  const completed = season.quarterReports.length;
  const pct = season.totalQuarters > 0 ? Math.min(100, (completed / season.totalQuarters) * 100) : 0;
  const recentLogs = season.logs.slice(-4).reverse();

  return (
    <footer
      aria-label="Season timeline and simulation log"
      className="shrink-0 bg-[#FFFFFF] border-t border-[#E4E2DA] px-4 py-2.5 flex flex-col md:flex-row md:items-center gap-3 md:gap-6 z-20"
    >
      {/* Season progress */}
      <div className="w-full md:w-56 shrink-0">
        <div className="flex items-center justify-between text-[11px] text-[#6D747D] mb-1">
          <span className="font-medium text-[#222831]">Season Progress</span>
          <span className="font-mono-num">
            {completed}/{season.totalQuarters} qtrs
          </span>
        </div>
        <div className="w-full h-1.5 bg-[#ECEAE2] rounded-full overflow-hidden">
          <div
            className="h-full bg-[#222831] transition-all duration-300"
            style={{ width: `${pct}%` }}
          />
        </div>
      </div>

      {/* Recent simulation log */}
      <div className="flex-1 min-w-0 flex items-center gap-4 overflow-x-auto text-xs">
        {recentLogs.map((log, idx) => (
          <div
            key={log.id}
            className={`flex items-center gap-2 shrink-0 max-w-[360px] ${
              idx > 0 ? 'pl-4 border-l border-[#ECEAE2]' : ''
            }`}
          >
            <span className="font-mono-num text-[11px] text-[#6D747D] shrink-0">
              {log.quarterId}
            </span>
            <span
              className="truncate"
              style={{
                color:
                  log.level === 'error'
                    ? '#C64B45'
                    : log.level === 'warning'
                      ? '#C8892B'
                      : log.level === 'event'
                        ? '#4278C7'
                        : '#222831',
              }}
              title={log.message}
            >
              {log.message}
            </span>
          </div>
        ))}
      </div>
    </footer>
  );
}
