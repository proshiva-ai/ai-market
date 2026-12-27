import { useRef, useState } from 'react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  ClipboardPaste,
  Download,
  FileArchive,
  Play,
  RotateCcw,
  Upload,
} from 'lucide-react';
import { STORE_IDS } from '../data/catalog';
import {
  buildDecisionRequest,
  buildExampleResponse,
  buildZipBundle,
} from '../engine/fileBridge';
import { formatMoney, getQuarterId } from '../engine/simulation';
import type { SeasonState, StoreId } from '../types/simulation';
import { downloadBinaryFile, downloadTextFile } from '../utils/storage';

interface AgentWorkbenchProps {
  season: SeasonState;
  onExportStore: (storeId: StoreId) => void;
  onExportAll: () => void;
  onImportRawJson: (storeId: StoreId, rawJson: string, filename: string) => void;
  onToggleConfirm: (storeId: StoreId, confirmed: boolean) => void;
  onClearSlot: (storeId: StoreId) => void;
  onRunQuarter: () => void;
  onLoadAllSamples?: () => void;
}

export function AgentWorkbench({
  season,
  onExportStore,
  onExportAll,
  onImportRawJson,
  onToggleConfirm,
  onClearSlot,
  onRunQuarter,
}: AgentWorkbenchProps) {
  const [pasteTarget, setPasteTarget] = useState<StoreId | null>(null);
  const [pasteText, setPasteText] = useState('');
  const [multiMessage, setMultiMessage] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const multiFileRef = useRef<HTMLInputElement | null>(null);

  const quarterId = getQuarterId(season.currentQuarterIndex);
  const seasonComplete = season.stage === 'season_complete';
  const currency = season.config.currency;

  const allReady =
    !seasonComplete &&
    STORE_IDS.every((sid) => {
      const store = season.stores[sid];
      const slot = season.currentRoundSlots[sid];
      return store.bankrupt || (slot.validation?.valid && slot.confirmed);
    });

  const handleExportOne = (sid: StoreId) => {
    const req = buildDecisionRequest(season, sid);
    downloadTextFile(`${quarterId}_${sid}_request.json`, JSON.stringify(req, null, 2));
    onExportStore(sid);
  };

  const handleExportZip = () => {
    const files = STORE_IDS.filter((sid) => !season.stores[sid].bankrupt).map((sid) => ({
      name: `${quarterId}_${sid}_request.json`,
      content: JSON.stringify(buildDecisionRequest(season, sid), null, 2),
    }));
    const bytes = buildZipBundle(files);
    downloadBinaryFile(`${season.simulationId}_${quarterId}_requests.zip`, bytes, 'application/zip');
    onExportAll();
  };

  const handleLoadSample = (sid: StoreId) => {
    const profile = sid === 'ALPHA' ? 'balanced' : sid === 'BETA' ? 'value' : 'premium';
    const sample = buildExampleResponse(season, sid, profile);
    onImportRawJson(sid, JSON.stringify(sample, null, 2), `${quarterId}_${sid}_sample_response.json`);
  };

  const handleSingleFile = async (sid: StoreId, file: File | undefined) => {
    if (!file) return;
    const text = await file.text();
    onImportRawJson(sid, text, file.name);
  };

  const handleMultiFiles = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    const routed: string[] = [];
    const skipped: string[] = [];
    for (const file of Array.from(fileList)) {
      try {
        const text = await file.text();
        const parsed = JSON.parse(text) as { store_id?: string };
        const sid = parsed.store_id as StoreId | undefined;
        if (sid && STORE_IDS.includes(sid)) {
          onImportRawJson(sid, text, file.name);
          routed.push(`${file.name} → ${sid}`);
        } else {
          skipped.push(`${file.name} (missing store_id)`);
        }
      } catch {
        skipped.push(`${file.name} (invalid JSON)`);
      }
    }
    const parts: string[] = [];
    if (routed.length > 0) parts.push(`Imported: ${routed.join(', ')}`);
    if (skipped.length > 0) parts.push(`Skipped: ${skipped.join(', ')}`);
    setMultiMessage(parts.join(' · '));
  };

  const openPasteModal = (sid: StoreId) => {
    setPasteTarget(sid);
    setPasteText(season.currentRoundSlots[sid].rawJson ?? '');
  };

  const submitPaste = () => {
    if (!pasteTarget) return;
    onImportRawJson(pasteTarget, pasteText, `${quarterId}_${pasteTarget}_pasted.json`);
    setPasteTarget(null);
    setPasteText('');
  };

  const confirmedCount = STORE_IDS.filter(
    (sid) => season.stores[sid].bankrupt || (season.currentRoundSlots[sid].validation?.valid && season.currentRoundSlots[sid].confirmed),
  ).length;

  return (
    <main className="flex-1 overflow-y-auto bg-[#F4F3EE] px-4 py-6 lg:px-8">
      <div className="max-w-5xl mx-auto space-y-6">
        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div>
            <p className="text-xs text-[#6D747D] font-mono-num">
              {season.simulationId} · {quarterId} · {season.config.experimentMode === 'benchmark' ? 'Model Benchmark' : 'Strategy Sandbox'}
            </p>
            <h1 className="font-display text-2xl font-bold text-[#222831] tracking-tight mt-0.5">
              AI Decision Workbench
            </h1>
            <p className="text-sm text-[#6D747D] mt-1 max-w-2xl">
              Export one private request JSON per store, run it with your chosen AI externally, import the three JSON responses, review validation previews, and execute the quarter.
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleExportZip}
              disabled={seasonComplete}
              className="px-3.5 py-2 rounded-lg border border-[#E4E2DA] bg-[#FFFFFF] text-xs font-medium text-[#222831] hover:bg-[#F9F8F4] disabled:opacity-50 flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <FileArchive className="w-3.5 h-3.5" />
              Export All (.zip)
            </button>
            <button
              type="button"
              onClick={onRunQuarter}
              disabled={!allReady}
              data-testid="run-quarter-btn"
              className="px-4 py-2 rounded-lg bg-[#222831] text-white text-xs font-semibold hover:bg-[#323a46] disabled:opacity-40 disabled:cursor-not-allowed flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <Play className="w-3.5 h-3.5" />
              Run Quarter ({confirmedCount}/3)
            </button>
          </div>
        </div>

        {/* Multi-file drop zone */}
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setIsDragging(false);
            void handleMultiFiles(e.dataTransfer.files);
          }}
          className={`bg-[#FFFFFF] border border-dashed rounded-lg px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-colors ${
            isDragging ? 'border-[#222831] bg-[#F9F8F4]' : 'border-[#CFCBC0]'
          }`}
        >
          <div>
            <p className="text-sm font-medium text-[#222831]">
              Drop all three AI response files here
            </p>
            <p className="text-xs text-[#6D747D] mt-0.5">
              Files are validated strictly and routed automatically by their <span className="font-mono-num">store_id</span>.
            </p>
            {multiMessage && (
              <p className="text-xs font-medium text-[#37865D] mt-1">{multiMessage}</p>
            )}
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <input
              ref={multiFileRef}
              type="file"
              accept="application/json,.json"
              multiple
              className="sr-only"
              onChange={(e) => void handleMultiFiles(e.target.files)}
            />
            <button
              type="button"
              onClick={() => multiFileRef.current?.click()}
              disabled={seasonComplete}
              className="px-3.5 py-2 rounded-lg border border-[#E4E2DA] bg-[#F9F8F4] text-xs font-medium text-[#222831] hover:bg-[#EFECE4] disabled:opacity-50 flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <Upload className="w-3.5 h-3.5" />
              Browse JSON Files
            </button>
          </div>
        </div>

        {/* Store workflow rows */}
        <div className="space-y-4">
          {STORE_IDS.map((sid) => {
            const store = season.stores[sid];
            const meta = season.config.storeMeta[sid];
            const slot = season.currentRoundSlots[sid];
            const val = slot.validation;
            const prev = val?.preview;

            return (
              <section
                key={sid}
                aria-label={`${store.name} file exchange`}
                className="bg-[#FFFFFF] border border-[#E4E2DA] rounded-lg overflow-hidden"
              >
                {/* Row Header */}
                <div className="p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-[#ECEAE2]">
                  <div className="flex items-start gap-3 min-w-0">
                    <span
                      className="w-3.5 h-3.5 rounded-xs mt-1 shrink-0"
                      style={{ backgroundColor: store.color }}
                    />
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                        <h2 className="font-display text-base font-bold text-[#222831]">
                          {store.name}
                        </h2>
                        <span className="text-xs text-[#6D747D]">
                          · {meta.modelName}
                          {meta.provider && meta.provider !== 'Unassigned' ? ` (${meta.provider})` : ''}
                        </span>
                      </div>
                      <p className="text-xs text-[#6D747D] font-mono-num mt-0.5">
                        Cash {formatMoney(store.cashMinorUnits, currency)} · Staff {store.staffCount} · Rep {store.reputation.toFixed(2)}
                        {store.bankrupt ? ' · BANKRUPT' : ''}
                      </p>
                    </div>
                  </div>

                  {!store.bankrupt && !seasonComplete && (
                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleExportOne(sid)}
                        className="px-3 py-1.5 rounded-md border border-[#E4E2DA] bg-[#FFFFFF] text-xs font-medium text-[#222831] hover:bg-[#F4F3EE] flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                      >
                        <Download className="w-3.5 h-3.5" />
                        Export Request
                      </button>

                      <label className="px-3 py-1.5 rounded-md border border-[#E4E2DA] bg-[#FFFFFF] text-xs font-medium text-[#222831] hover:bg-[#F4F3EE] flex items-center gap-1.5 cursor-pointer whitespace-nowrap">
                        <Upload className="w-3.5 h-3.5" />
                        Import Response
                        <input
                          type="file"
                          accept="application/json,.json"
                          className="sr-only"
                          onChange={(e) => {
                            void handleSingleFile(sid, e.target.files?.[0]);
                            e.target.value = '';
                          }}
                        />
                      </label>

                      <button
                        type="button"
                        onClick={() => openPasteModal(sid)}
                        className="px-3 py-1.5 rounded-md border border-[#E4E2DA] bg-[#FFFFFF] text-xs font-medium text-[#222831] hover:bg-[#F4F3EE] flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                      >
                        <ClipboardPaste className="w-3.5 h-3.5" />
                        Paste JSON
                      </button>

                      <button
                        type="button"
                        onClick={() => handleLoadSample(sid)}
                        data-testid={`load-sample-${sid}`}
                        className="px-3 py-1.5 rounded-md bg-[#F4F3EE] text-xs font-medium text-[#222831] hover:bg-[#E7E4DA] cursor-pointer whitespace-nowrap"
                        title="Loads a deterministic sample response JSON matching the exact schema for testing"
                      >
                        Load Sample JSON
                      </button>
                    </div>
                  )}
                </div>

                {/* Validation / Preview body */}
                <div className="p-4 bg-[#FAF9F6]">
                  {store.bankrupt ? (
                    <p className="text-xs text-[#C64B45]">
                      This store entered bankruptcy in {store.bankruptAtQuarterId}. No further decisions are accepted.
                    </p>
                  ) : !slot.rawJson ? (
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#6D747D]">
                      <span>
                        {slot.status === 'request_exported'
                          ? `Request exported. Waiting for ${quarterId}_${sid}_response.json.`
                          : `Step 1: Export ${quarterId}_${sid}_request.json and provide it to your assigned AI.`}
                      </span>
                    </div>
                  ) : val && !val.valid ? (
                    <div className="space-y-2">
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-center gap-1.5 text-xs font-semibold text-[#C64B45]">
                          <AlertCircle className="w-4 h-4 shrink-0" />
                          Validation failed ({slot.importedFilename})
                        </div>
                        <button
                          type="button"
                          onClick={() => onClearSlot(sid)}
                          className="text-xs text-[#6D747D] hover:text-[#222831] flex items-center gap-1 cursor-pointer"
                        >
                          <RotateCcw className="w-3 h-3" />
                          Clear
                        </button>
                      </div>
                      <ul className="space-y-1 text-xs text-[#C64B45] pl-5 list-disc">
                        {val.errors.map((err, i) => (
                          <li key={i}>{err}</li>
                        ))}
                      </ul>
                    </div>
                  ) : prev ? (
                    <div className="space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="flex items-center gap-1.5 text-xs font-semibold text-[#37865D]">
                          <CheckCircle2 className="w-4 h-4 shrink-0" />
                          Valid response ({slot.importedFilename})
                        </div>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => onClearSlot(sid)}
                            className="px-2.5 py-1 text-xs text-[#6D747D] hover:text-[#222831] cursor-pointer"
                          >
                            Replace
                          </button>
                          <button
                            type="button"
                            onClick={() => onToggleConfirm(sid, !slot.confirmed)}
                            data-testid={`confirm-${sid}`}
                            aria-pressed={slot.confirmed}
                            className={`px-3 py-1.5 rounded-md text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition-colors ${
                              slot.confirmed
                                ? 'bg-[#37865D] text-white hover:bg-[#2f7350]'
                                : 'border border-[#222831] bg-[#FFFFFF] text-[#222831] hover:bg-[#F4F3EE]'
                            }`}
                          >
                            <Check className="w-3.5 h-3.5" />
                            {slot.confirmed ? 'Decision Confirmed' : 'Confirm Decision'}
                          </button>
                        </div>
                      </div>

                      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 text-xs bg-white border border-[#E4E2DA] rounded-md p-3">
                        <div>
                          <p className="text-[11px] text-[#6D747D]">Price Updates</p>
                          <p className="font-mono-num font-semibold text-[#222831]">{prev.priceChanges} SKUs</p>
                        </div>
                        <div>
                          <p className="text-[11px] text-[#6D747D]">Purchase Orders</p>
                          <p className="font-mono-num font-semibold text-[#222831]">
                            {prev.orderLines} ({prev.totalOrderUnits} u)
                          </p>
                        </div>
                        <div>
                          <p className="text-[11px] text-[#6D747D]">Order Cost</p>
                          <p className="font-mono-num font-semibold text-[#222831]">
                            {formatMoney(prev.estimatedOrderCostMinorUnits, currency, true)}
                          </p>
                        </div>
                        <div>
                          <p className="text-[11px] text-[#6D747D]">Payroll</p>
                          <p className="font-mono-num font-semibold text-[#222831]">
                            {formatMoney(prev.payrollMinorUnits, currency, true)} ({prev.targetStaff})
                          </p>
                        </div>
                        <div>
                          <p className="text-[11px] text-[#6D747D]">Total Commit</p>
                          <p className="font-mono-num font-semibold text-[#222831]">
                            {formatMoney(prev.totalCashCommitmentMinorUnits, currency, true)}
                          </p>
                        </div>
                        <div>
                          <p className="text-[11px] text-[#6D747D]">Cash Buffer</p>
                          <p
                            className="font-mono-num font-semibold"
                            style={{ color: prev.remainingCashAfterCommitMinorUnits < 0 ? '#C8892B' : '#37865D' }}
                          >
                            {formatMoney(prev.remainingCashAfterCommitMinorUnits, currency, true)}
                          </p>
                        </div>
                      </div>

                      <div className="text-xs space-y-1">
                        <p className="text-[#222831]">
                          <span className="font-semibold">Summary: </span>
                          {prev.reasoningSummary}
                        </p>
                        {val?.warnings && val.warnings.length > 0 && (
                          <p className="text-[#C8892B]">
                            Note: {val.warnings.join(' · ')}
                          </p>
                        )}
                      </div>
                    </div>
                  ) : null}
                </div>
              </section>
            );
          })}
        </div>

        {/* Bottom run reminder */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2 border-t border-[#E4E2DA] text-xs text-[#6D747D]">
          <span>
            AI output is treated strictly as untrusted structured data. Only validated decision fields affect the simulation.
          </span>
          <span className="font-mono-num shrink-0">Schema v{season.schemaVersion}</span>
        </div>
      </div>

      {/* Paste JSON Modal */}
      {pasteTarget && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Paste JSON response for ${season.stores[pasteTarget].name}`}
          className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4"
        >
          <div className="bg-[#FFFFFF] border border-[#E4E2DA] rounded-xl w-full max-w-2xl p-5 space-y-4 shadow-lg">
            <div>
              <h2 className="font-display text-base font-bold text-[#222831]">
                Paste Response JSON — {season.stores[pasteTarget].name}
              </h2>
              <p className="text-xs text-[#6D747D] mt-0.5">
                Paste the JSON object returned by your assigned AI for {quarterId}.
              </p>
            </div>
            <textarea
              value={pasteText}
              onChange={(e) => setPasteText(e.target.value)}
              rows={12}
              placeholder={`{\n  "schema_version": "${season.schemaVersion}",\n  "simulation_id": "${season.simulationId}",\n  "quarter_id": "${quarterId}",\n  "store_id": "${pasteTarget}",\n  ...\n}`}
              className="w-full p-3 rounded-lg border border-[#E4E2DA] bg-[#FAF9F6] text-xs font-mono-num text-[#222831]"
            />
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setPasteTarget(null)}
                className="px-3.5 py-2 rounded-lg border border-[#E4E2DA] text-xs font-medium text-[#222831] hover:bg-[#F4F3EE] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={submitPaste}
                className="px-4 py-2 rounded-lg bg-[#222831] text-white text-xs font-semibold hover:bg-[#323a46] cursor-pointer"
              >
                Validate JSON
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
