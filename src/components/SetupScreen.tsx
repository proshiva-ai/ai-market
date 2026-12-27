import { useRef, useState } from 'react';
import { Upload } from 'lucide-react';
import { createDefaultConfig, STORE_IDENTITY, STORE_IDS } from '../data/catalog';
import type {
  CurrencyCode,
  ExperimentMode,
  PrimaryObjective,
  SeasonConfig,
  SeasonState,
  StoreId,
} from '../types/simulation';

interface SetupScreenProps {
  currentSeason: SeasonState | null;
  onStartSeason: (config: SeasonConfig) => void;
  onImportSeason: (season: SeasonState) => void;
  onResumeCurrent?: () => void;
}

export function SetupScreen({
  currentSeason,
  onStartSeason,
  onImportSeason,
  onResumeCurrent,
}: SetupScreenProps) {
  const [config, setConfig] = useState<SeasonConfig>(() =>
    currentSeason ? structuredClone(currentSeason.config) : createDefaultConfig(),
  );
  const [importError, setImportError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);

  const updateMeta = (sid: StoreId, field: 'provider' | 'modelName' | 'strategyNote', value: string) => {
    setConfig((prev) => ({
      ...prev,
      storeMeta: {
        ...prev.storeMeta,
        [sid]: {
          ...prev.storeMeta[sid],
          [field]: value,
        },
      },
    }));
  };

  const handleImportFile = async (file: File | undefined) => {
    if (!file) return;
    setImportError(null);
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as SeasonState;
      if (!parsed.simulationId || !parsed.stores?.ALPHA || !parsed.config) {
        setImportError('File is not a valid Supermarket Wars season save.');
        return;
      }
      onImportSeason(parsed);
    } catch {
      setImportError('Could not parse JSON backup file.');
    }
  };

  return (
    <main className="flex-1 overflow-y-auto bg-[#F4F3EE] px-4 py-8 lg:px-8">
      <div className="max-w-4xl mx-auto space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <h1 className="font-display text-3xl font-bold text-[#222831] tracking-tight">
              Supermarket Wars
            </h1>
            <p className="text-sm text-[#6D747D] mt-1 max-w-2xl">
              Configure a reproducible 3-agent retail competition. All three supermarkets start with identical cash, staff, reputation, and catalog access.
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <input
              ref={fileRef}
              type="file"
              accept="application/json,.json"
              className="sr-only"
              onChange={(e) => {
                void handleImportFile(e.target.files?.[0]);
                e.target.value = '';
              }}
            />
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="px-3.5 py-2 rounded-lg border border-[#E4E2DA] bg-[#FFFFFF] text-xs font-medium text-[#222831] hover:bg-[#F9F8F4] flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <Upload className="w-3.5 h-3.5" />
              Import Season Backup
            </button>
            {currentSeason && onResumeCurrent && (
              <button
                type="button"
                onClick={onResumeCurrent}
                className="px-3.5 py-2 rounded-lg border border-[#222831] bg-[#FFFFFF] text-xs font-medium text-[#222831] hover:bg-[#F9F8F4] cursor-pointer whitespace-nowrap"
              >
                Resume Active Season
              </button>
            )}
          </div>
        </div>

        {importError && (
          <div className="bg-[#FDF2F2] border border-[#EFC2C0] text-[#C64B45] rounded-lg px-4 py-2.5 text-xs">
            {importError}
          </div>
        )}

        <form
          onSubmit={(e) => {
            e.preventDefault();
            onStartSeason(config);
          }}
          className="space-y-5"
        >
          {/* Experiment parameters */}
          <section className="bg-[#FFFFFF] border border-[#E4E2DA] rounded-lg p-5 space-y-4">
            <h2 className="text-sm font-semibold text-[#222831]">Season Ruleset</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 text-xs">
              <label className="block sm:col-span-2 lg:col-span-1">
                <span className="text-[#6D747D] font-medium">Season Name</span>
                <input
                  type="text"
                  value={config.name}
                  onChange={(e) => setConfig({ ...config, name: e.target.value })}
                  required
                  className="mt-1 w-full px-3 py-2 rounded-md border border-[#E4E2DA] bg-[#FFFFFF] text-[#222831]"
                />
              </label>

              <label className="block">
                <span className="text-[#6D747D] font-medium">Experiment Mode</span>
                <select
                  value={config.experimentMode}
                  onChange={(e) =>
                    setConfig({ ...config, experimentMode: e.target.value as ExperimentMode })
                  }
                  className="mt-1 w-full px-3 py-2 rounded-md border border-[#E4E2DA] bg-[#FFFFFF] text-[#222831]"
                >
                  <option value="benchmark">Model Benchmark (Neutral prompt)</option>
                  <option value="sandbox">Strategy Sandbox (Custom briefs)</option>
                </select>
              </label>

              <label className="block">
                <span className="text-[#6D747D] font-medium">Primary Trophy Metric</span>
                <select
                  value={config.primaryObjective}
                  onChange={(e) =>
                    setConfig({ ...config, primaryObjective: e.target.value as PrimaryObjective })
                  }
                  className="mt-1 w-full px-3 py-2 rounded-md border border-[#E4E2DA] bg-[#FFFFFF] text-[#222831]"
                >
                  <option value="net_worth">Final Net Worth (Recommended)</option>
                  <option value="cash">Final Cash Only</option>
                  <option value="cumulative_profit">Cumulative Operating Profit</option>
                  <option value="satisfaction">Customer Satisfaction</option>
                  <option value="market_share">Market Share</option>
                </select>
              </label>

              <label className="block">
                <span className="text-[#6D747D] font-medium">Duration (Years)</span>
                <input
                  type="number"
                  min={1}
                  max={20}
                  value={config.durationYears}
                  onChange={(e) =>
                    setConfig({ ...config, durationYears: Math.max(1, Math.min(20, Number(e.target.value) || 1)) })
                  }
                  className="mt-1 w-full px-3 py-2 rounded-md border border-[#E4E2DA] bg-[#FFFFFF] text-[#222831] font-mono-num"
                />
              </label>

              <label className="block">
                <span className="text-[#6D747D] font-medium">City Seed (Integer)</span>
                <input
                  type="number"
                  value={config.seed}
                  onChange={(e) => setConfig({ ...config, seed: Math.round(Number(e.target.value) || 0) })}
                  className="mt-1 w-full px-3 py-2 rounded-md border border-[#E4E2DA] bg-[#FFFFFF] text-[#222831] font-mono-num"
                />
              </label>

              <label className="block">
                <span className="text-[#6D747D] font-medium">Currency</span>
                <select
                  value={config.currency}
                  onChange={(e) => setConfig({ ...config, currency: e.target.value as CurrencyCode })}
                  className="mt-1 w-full px-3 py-2 rounded-md border border-[#E4E2DA] bg-[#FFFFFF] text-[#222831]"
                >
                  <option value="USD">USD ($)</option>
                  <option value="EUR">EUR (€)</option>
                  <option value="GBP">GBP (£)</option>
                </select>
              </label>

              <label className="block">
                <span className="text-[#6D747D] font-medium">Starting Cash (Major Units)</span>
                <input
                  type="number"
                  min={10000}
                  step={5000}
                  value={Math.round(config.startingCashMinorUnits / 100)}
                  onChange={(e) =>
                    setConfig({
                      ...config,
                      startingCashMinorUnits: Math.max(10000, Number(e.target.value) || 100000) * 100,
                    })
                  }
                  className="mt-1 w-full px-3 py-2 rounded-md border border-[#E4E2DA] bg-[#FFFFFF] text-[#222831] font-mono-num"
                />
              </label>

              <label className="block">
                <span className="text-[#6D747D] font-medium">Starting Staff per Store</span>
                <input
                  type="number"
                  min={2}
                  max={10}
                  value={config.startingStaff}
                  onChange={(e) =>
                    setConfig({
                      ...config,
                      startingStaff: Math.max(2, Math.min(10, Number(e.target.value) || 4)),
                    })
                  }
                  className="mt-1 w-full px-3 py-2 rounded-md border border-[#E4E2DA] bg-[#FFFFFF] text-[#222831] font-mono-num"
                />
              </label>

              <label className="block">
                <span className="text-[#6D747D] font-medium">Starting Reputation (1–5)</span>
                <input
                  type="number"
                  min={1}
                  max={5}
                  step={0.1}
                  value={config.startingReputation}
                  onChange={(e) =>
                    setConfig({
                      ...config,
                      startingReputation: Math.max(1, Math.min(5, Number(e.target.value) || 3.5)),
                    })
                  }
                  className="mt-1 w-full px-3 py-2 rounded-md border border-[#E4E2DA] bg-[#FFFFFF] text-[#222831] font-mono-num"
                />
              </label>
            </div>
          </section>

          {/* AI Competitor Labels */}
          <section className="bg-[#FFFFFF] border border-[#E4E2DA] rounded-lg p-5 space-y-4">
            <div>
              <h2 className="text-sm font-semibold text-[#222831]">Assigned AI Competitor Labels</h2>
              <p className="text-xs text-[#6D747D] mt-0.5">
                Optional experiment metadata recorded with each run. No API keys or automatic model calls are used.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {STORE_IDS.map((sid) => {
                const identity = STORE_IDENTITY[sid];
                const meta = config.storeMeta[sid];
                return (
                  <div
                    key={sid}
                    className="border border-[#E4E2DA] rounded-lg p-3.5 space-y-2.5 bg-[#FAF9F6]"
                  >
                    <div className="flex items-center gap-2">
                      <span
                        className="w-3 h-3 rounded-xs shrink-0"
                        style={{ backgroundColor: identity.color }}
                      />
                      <span className="text-sm font-semibold text-[#222831]">{identity.name}</span>
                    </div>

                    <label className="block text-xs">
                      <span className="text-[#6D747D]">Model Name / ID</span>
                      <input
                        type="text"
                        value={meta.modelName}
                        onChange={(e) => updateMeta(sid, 'modelName', e.target.value)}
                        className="mt-1 w-full px-2.5 py-1.5 rounded-md border border-[#E4E2DA] bg-[#FFFFFF] text-[#222831]"
                      />
                    </label>

                    <label className="block text-xs">
                      <span className="text-[#6D747D]">Provider</span>
                      <input
                        type="text"
                        value={meta.provider}
                        onChange={(e) => updateMeta(sid, 'provider', e.target.value)}
                        placeholder="e.g. Manual, Local, OpenAI, Google"
                        className="mt-1 w-full px-2.5 py-1.5 rounded-md border border-[#E4E2DA] bg-[#FFFFFF] text-[#222831]"
                      />
                    </label>

                    {config.experimentMode === 'sandbox' && (
                      <label className="block text-xs">
                        <span className="text-[#6D747D]">Strategy Brief (Sandbox only)</span>
                        <input
                          type="text"
                          value={meta.strategyNote}
                          onChange={(e) => updateMeta(sid, 'strategyNote', e.target.value)}
                          placeholder="e.g. Aggressive low-price leader"
                          className="mt-1 w-full px-2.5 py-1.5 rounded-md border border-[#E4E2DA] bg-[#FFFFFF] text-[#222831]"
                        />
                      </label>
                    )}
                  </div>
                );
              })}
            </div>
          </section>

          <div className="flex items-center justify-between gap-4 pt-1">
            <p className="text-xs text-[#6D747D]">
              Saved automatically in local browser storage. Export JSON backups anytime in Results.
            </p>
            <button
              type="submit"
              data-testid="start-season-btn"
              className="px-6 py-2.5 rounded-lg bg-[#222831] text-white text-sm font-semibold hover:bg-[#323a46] transition-colors cursor-pointer whitespace-nowrap"
            >
              Start Season
            </button>
          </div>
        </form>
      </div>
    </main>
  );
}
