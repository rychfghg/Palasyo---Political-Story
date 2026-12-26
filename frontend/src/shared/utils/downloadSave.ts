import { flushSaves, readSave } from './saveCodec';

/** Offers a text as a file to download. */
export function downloadText(name: string, text: string, type: string) {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  URL.revokeObjectURL(url);
}

/** Downloads the game in progress. Returns false when this browser holds no readable save. */
export function exportAutosave(): boolean {
  flushSaves();
  const raw = readSave('palasyo-autosave');
  if (!raw) return false;
  downloadText(`palasyo-save-${new Date().toISOString().slice(0, 10)}.json`, raw, 'application/json');
  return true;
}
