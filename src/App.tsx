import { useCallback, useEffect, useRef, useState } from 'react';
import { AgentWorkbench } from './components/AgentWorkbench';
import { BottomTimeline } from './components/BottomTimeline';
import { CityViewport } from './components/CityViewport';
import { LeftRail } from './components/LeftRail';
import { ResultsScreen } from './components/ResultsScreen';
import { SetupScreen } from './components/SetupScreen';
import { StoreInspector } from './components/StoreInspector';
import { TopBar, type AppTab } from './components/TopBar';
import { createDefaultConfig, STORE_IDS } from './data/catalog';
import { validateDecisionResponse } from './engine/fileBridge';
import { createInitialSeason, resolveQuarter } from './engine/simulation';
import type { CameraPreset } from './three/cityScene';
import type {
  DecisionResponsePayload,
  SeasonConfig,
  SeasonState,
  StoreId,
} from './types/simulation';
import {
  loadSeasonFromLocalStorage,
  saveSeasonToLocalStorage,
} from './utils/storage';

function loadOrCreateInitialSeason(): SeasonState {
  const autostart =
    typeof window !== 'undefined' &&
    new URLSearchParams(window.location.search).get('autostart') === '1';
  if (!autostart) {
    const saved = loadSeasonFromLocalStorage();
    if (saved) return saved;
  }
  return createInitialSeason(createDefaultConfig());
}

export default function App() {
  const [season, setSeason] = useState<SeasonState>(loadOrCreateInitialSeason);
  const [activeTab, setActiveTab] = useState<AppTab>('simulation');
  const [selectedStore, setSelectedStore] = useState<StoreId>('ALPHA');
  const [cameraPreset, setCameraPreset] = useState<CameraPreset>('overview');
  const [panelsHidden, setPanelsHidden] = useState(false);

  // Quarter simulation playback state
  const [isSimulating, setIsSimulating] = useState(false);
  const [simPaused, setSimPaused] = useState(false);
  const [speedMultiplier, setSpeedMultiplier] = useState(1);
  const pendingDecisionsRef = useRef<Partial<Record<StoreId, DecisionResponsePayload>> | null>(null);
  const simElapsedRef = useRef(0);

  // Persist season cleanly in localStorage
  useEffect(() => {
    saveSeasonToLocalStorage(season);
  }, [season]);

  // Expose lightweight testable attributes on body
  useEffect(() => {
    document.body.dataset.stage = season.stage;
    document.body.dataset.quarter = String(season.currentQuarterIndex + 1);
  }, [season.stage, season.currentQuarterIndex]);

  // Keyboard shortcuts for camera presets and panel focus toggle
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)) return;
      if (e.key === '1') setCameraPreset('overview');
      else if (e.key === '2') setCameraPreset('street');
      else if (e.key === '3') setCameraPreset('exterior');
      else if (e.key === '4') setCameraPreset('interior');
      else if (e.key.toLowerCase() === 'h' && activeTab === 'simulation') {
        setPanelsHidden((p) => !p);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeTab]);

  // Run quarter simulation visual playback timer, then deterministically commit ledger & report
  useEffect(() => {
    if (!isSimulating || simPaused) return;
    const durationMs = 2000;
    const interval = window.setInterval(() => {
      simElapsedRef.current += 100 * speedMultiplier;
      if (simElapsedRef.current >= durationMs) {
        window.clearInterval(interval);
        const decisions = pendingDecisionsRef.current;
        pendingDecisionsRef.current = null;
        simElapsedRef.current = 0;
        if (decisions) {
          setSeason((prev) => resolveQuarter(prev, decisions));
        }
        setIsSimulating(false);
        setSimPaused(false);
      }
    }, 100);
    return () => window.clearInterval(interval);
  }, [isSimulating, simPaused, speedMultiplier]);

  const computeStageAfterSlotChange = (next: SeasonState): SeasonState['stage'] => {
    if (next.stage === 'season_complete') return 'season_complete';
    const allConfirmed = STORE_IDS.every(
      (sid) =>
        next.stores[sid].bankrupt ||
        (next.currentRoundSlots[sid].validation?.valid && next.currentRoundSlots[sid].confirmed),
    );
    if (allConfirmed) return 'ready_to_run';
    const anyValidating = STORE_IDS.some(
      (sid) => next.currentRoundSlots[sid].validation !== null,
    );
    return anyValidating ? 'validating' : 'waiting_for_ai';
  };

  const handleExportStore = useCallback((storeId: StoreId) => {
    setSeason((prev) => {
      const slot = prev.currentRoundSlots[storeId];
      if (slot.status === 'bankrupt' || slot.confirmed || slot.validation?.valid) return prev;
      return {
        ...prev,
        currentRoundSlots: {
          ...prev.currentRoundSlots,
          [storeId]: {
            ...slot,
            status: 'request_exported',
            exportedAtIso: new Date().toISOString(),
          },
        },
      };
    });
  }, []);

  const handleExportAll = useCallback(() => {
    const now = new Date().toISOString();
    setSeason((prev) => {
      const nextSlots = { ...prev.currentRoundSlots };
      for (const sid of STORE_IDS) {
        const slot = nextSlots[sid];
        if (!prev.stores[sid].bankrupt && !slot.confirmed && !slot.validation?.valid) {
          nextSlots[sid] = {
            ...slot,
            status: 'request_exported',
            exportedAtIso: now,
          };
        }
      }
      return { ...prev, currentRoundSlots: nextSlots };
    });
  }, []);

  const handleImportRawJson = useCallback((storeId: StoreId, rawJson: string, filename: string) => {
    setSeason((prev) => {
      const validation = validateDecisionResponse(rawJson, prev, storeId);
      const next: SeasonState = {
        ...prev,
        currentRoundSlots: {
          ...prev.currentRoundSlots,
          [storeId]: {
            ...prev.currentRoundSlots[storeId],
            status: validation.valid ? 'response_valid' : 'response_invalid',
            importedFilename: filename,
            rawJson,
            validation,
            confirmed: false,
          },
        },
      };
      next.stage = computeStageAfterSlotChange(next);
      return next;
    });
  }, []);

  const handleToggleConfirm = useCallback((storeId: StoreId, confirmed: boolean) => {
    setSeason((prev) => {
      const slot = prev.currentRoundSlots[storeId];
      if (!slot.validation?.valid) return prev;
      const next: SeasonState = {
        ...prev,
        currentRoundSlots: {
          ...prev.currentRoundSlots,
          [storeId]: {
            ...slot,
            confirmed,
            status: confirmed ? 'decision_confirmed' : 'response_valid',
          },
        },
      };
      next.stage = computeStageAfterSlotChange(next);
      return next;
    });
  }, []);

  const handleClearSlot = useCallback((storeId: StoreId) => {
    setSeason((prev) => {
      const next: SeasonState = {
        ...prev,
        currentRoundSlots: {
          ...prev.currentRoundSlots,
          [storeId]: {
            status: 'not_exported',
            exportedAtIso: null,
            importedFilename: null,
            rawJson: null,
            validation: null,
            confirmed: false,
          },
        },
      };
      next.stage = computeStageAfterSlotChange(next);
      return next;
    });
  }, []);

  const handleRunQuarter = useCallback(() => {
    const decisions: Partial<Record<StoreId, DecisionResponsePayload>> = {};
    for (const sid of STORE_IDS) {
      if (season.stores[sid].bankrupt) continue;
      const slot = season.currentRoundSlots[sid];
      if (!slot.validation?.valid || !slot.validation.payload || !slot.confirmed) {
        return;
      }
      decisions[sid] = slot.validation.payload;
    }

    pendingDecisionsRef.current = decisions;
    simElapsedRef.current = 0;
    setSimPaused(false);
    setSeason((prev) => ({ ...prev, stage: 'simulating' }));
    setActiveTab('simulation');
    setIsSimulating(true);
  }, [season]);

  const handleStartSeason = useCallback((config: SeasonConfig) => {
    const fresh = createInitialSeason(config);
    setIsSimulating(false);
    pendingDecisionsRef.current = null;
    setSeason(fresh);
    setSelectedStore('ALPHA');
    setCameraPreset('overview');
    setActiveTab('simulation');
  }, []);

  const handleImportSeason = useCallback((imported: SeasonState) => {
    setIsSimulating(false);
    pendingDecisionsRef.current = null;
    setSeason(imported);
    setSelectedStore('ALPHA');
    setCameraPreset('overview');
    setActiveTab('simulation');
  }, []);

  const handleSelectStore = useCallback((sid: StoreId) => {
    setSelectedStore(sid);
  }, []);

  return (
    <div className="h-screen w-screen flex flex-col bg-[#F4F3EE] text-[#222831] overflow-hidden">
      <TopBar
        season={season}
        activeTab={activeTab}
        onTabChange={setActiveTab}
        isSimulating={isSimulating}
        simPaused={simPaused}
        speedMultiplier={speedMultiplier}
        onTogglePause={() => setSimPaused((p) => !p)}
        onSpeedChange={setSpeedMultiplier}
      />

      {activeTab === 'simulation' && (
        <>
          <div className="flex-1 min-h-0 flex flex-col lg:flex-row overflow-y-auto lg:overflow-hidden">
            {!panelsHidden && (
              <LeftRail
                season={season}
                selectedStore={selectedStore}
                onSelectStore={handleSelectStore}
                onOpenWorkbench={() => setActiveTab('workbench')}
              />
            )}

            <CityViewport
              season={season}
              selectedStore={selectedStore}
              onSelectStore={handleSelectStore}
              cameraPreset={cameraPreset}
              onCameraPresetChange={setCameraPreset}
              isSimulating={isSimulating}
              speedMultiplier={speedMultiplier}
              panelsHidden={panelsHidden}
              onTogglePanels={() => setPanelsHidden((p) => !p)}
            />

            {!panelsHidden && (
              <StoreInspector season={season} selectedStore={selectedStore} />
            )}
          </div>
          <BottomTimeline season={season} />
        </>
      )}

      {activeTab === 'workbench' && (
        <AgentWorkbench
          season={season}
          onExportStore={handleExportStore}
          onExportAll={handleExportAll}
          onImportRawJson={handleImportRawJson}
          onToggleConfirm={handleToggleConfirm}
          onClearSlot={handleClearSlot}
          onRunQuarter={handleRunQuarter}
        />
      )}

      {activeTab === 'results' && <ResultsScreen season={season} />}

      {activeTab === 'setup' && (
        <SetupScreen
          currentSeason={season}
          onStartSeason={handleStartSeason}
          onImportSeason={handleImportSeason}
          onResumeCurrent={() => setActiveTab('simulation')}
        />
      )}
    </div>
  );
}
