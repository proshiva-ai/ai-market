import { useEffect, useRef, useState } from 'react';
import { PanelLeftClose, PanelLeftOpen } from 'lucide-react';
import { createCityScene, type CameraPreset, type CitySceneHandle } from '../three/cityScene';
import type { SeasonState, StoreId } from '../types/simulation';

interface CityViewportProps {
  season: SeasonState;
  selectedStore: StoreId;
  onSelectStore: (storeId: StoreId) => void;
  cameraPreset: CameraPreset;
  onCameraPresetChange: (preset: CameraPreset) => void;
  isSimulating: boolean;
  speedMultiplier: number;
  panelsHidden: boolean;
  onTogglePanels: () => void;
}

const PRESETS: Array<{ id: CameraPreset; label: string }> = [
  { id: 'overview', label: 'Overview' },
  { id: 'street', label: 'Street' },
  { id: 'exterior', label: 'Store Exterior' },
  { id: 'interior', label: 'Store Interior' },
];

export function CityViewport({
  season,
  selectedStore,
  onSelectStore,
  cameraPreset,
  onCameraPresetChange,
  isSimulating,
  speedMultiplier,
  panelsHidden,
  onTogglePanels,
}: CityViewportProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const sceneRef = useRef<CitySceneHandle | null>(null);
  const onSelectRef = useRef(onSelectStore);
  const [webglError, setWebglError] = useState(false);

  onSelectRef.current = onSelectStore;

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    try {
      const handle = createCityScene(container, (storeId) => {
        onSelectRef.current(storeId);
      });
      sceneRef.current = handle;
      return () => {
        handle.dispose();
        sceneRef.current = null;
      };
    } catch {
      setWebglError(true);
    }
  }, []);

  useEffect(() => {
    sceneRef.current?.updateState(season, selectedStore, isSimulating, speedMultiplier);
  }, [season, selectedStore, isSimulating, speedMultiplier]);

  useEffect(() => {
    sceneRef.current?.setCameraPreset(cameraPreset, selectedStore);
  }, [cameraPreset, selectedStore]);

  return (
    <section
      aria-label="3D miniature city viewport"
      className="order-1 lg:order-none relative h-[340px] sm:h-[400px] shrink-0 lg:h-auto lg:flex-1 min-w-0 min-h-[320px] bg-[#DCE8F2] overflow-hidden"
    >
      {/* Dedicated empty mount node for Three.js WebGL canvas */}
      <div
        ref={mountRef}
        data-testid="city-canvas-mount"
        className="w-full h-full"
      />

      {webglError && (
        <div className="absolute inset-0 flex items-center justify-center bg-[#F4F3EE] p-6 text-center">
          <div className="max-w-sm bg-white border border-[#E4E2DA] rounded-lg p-5">
            <h2 className="text-sm font-semibold text-[#222831]">3D View Unavailable</h2>
            <p className="text-xs text-[#6D747D] mt-1.5 leading-relaxed">
              WebGL could not initialize in this browser. All economic simulation, AI file exchange, and results remain fully available.
            </p>
          </div>
        </div>
      )}

      {/* Subtle corner toggle to collapse/expand side panels for unobstructed view */}
      <div className="absolute top-3 left-3 z-10 flex items-center gap-2">
        <button
          type="button"
          onClick={onTogglePanels}
          aria-label={panelsHidden ? 'Show side panels' : 'Hide side panels'}
          className="px-2.5 py-1.5 rounded-md bg-[#FFFFFF] border border-[#E4E2DA] text-xs font-medium text-[#222831] hover:bg-[#F9F8F4] flex items-center gap-1.5 shadow-xs cursor-pointer"
        >
          {panelsHidden ? (
            <>
              <PanelLeftOpen className="w-3.5 h-3.5" />
              Show Panels
            </>
          ) : (
            <>
              <PanelLeftClose className="w-3.5 h-3.5" />
              Focus City
            </>
          )}
        </button>
      </div>

      {/* Bottom-center compact camera preset dock (solid surface, zero backdrop-blur) */}
      <div
        role="group"
        aria-label="Camera presets"
        className="absolute bottom-3 left-1/2 -translate-x-1/2 z-10 flex items-center gap-0.5 sm:gap-1 p-1 bg-[#FFFFFF] border border-[#E4E2DA] rounded-lg shadow-xs max-w-[96%] overflow-x-auto"
      >
        {PRESETS.map((preset) => {
          const active = cameraPreset === preset.id;
          return (
            <button
              key={preset.id}
              type="button"
              onClick={() => onCameraPresetChange(preset.id)}
              aria-pressed={active}
              className={`px-2 py-1 text-[11px] sm:px-3 sm:py-1.5 sm:text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                active
                  ? 'bg-[#222831] text-white'
                  : 'text-[#6D747D] hover:text-[#222831] hover:bg-[#F4F3EE]'
              }`}
            >
              {preset.label}
            </button>
          );
        })}
      </div>

      {/* Subtle simulating overlay notice only when resolving */}
      {isSimulating && (
        <div className="absolute top-3 right-3 z-10 px-3 py-1.5 rounded-md bg-[#FFFFFF] border border-[#E4E2DA] text-xs font-medium text-[#222831] shadow-xs">
          Simulating quarter…
        </div>
      )}
    </section>
  );
}
