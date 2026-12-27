import type { SeasonState } from '../types/simulation';

const STORAGE_KEY = 'supermarket_wars_saved_season_v1';

export function saveSeasonToLocalStorage(season: SeasonState): boolean {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(season));
    return true;
  } catch {
    return false;
  }
}

export function loadSeasonFromLocalStorage(): SeasonState | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as SeasonState;
    if (!parsed || !parsed.simulationId || !parsed.stores?.ALPHA) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function clearSavedSeason(): void {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    // ignore storage errors
  }
}

export function downloadTextFile(filename: string, content: string, mime = 'application/json'): void {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function downloadBinaryFile(filename: string, bytes: Uint8Array, mime = 'application/zip'): void {
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  const blob = new Blob([copy.buffer], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
