import { decompress } from './saveCodec';

export const AUTOSAVE = 'palasyo-autosave';
/** The newest save format this version can open (matches `version` in the game store). */
export const SAVE_VERSION = 2;
/** Far larger than any real save, so a wrong file is refused before it is read. */
export const MAX_SAVE_FILE_BYTES = 20 * 1024 * 1024;

export interface SaveInfo {
  name: string;
  date: string;
  where: string;
  savedAt: string;
  difficulty: string;
}

const PHASE: Record<string, string> = { prologue: 'Prologue', election: 'Election 2027', inauguration: 'Inauguration', presidency: 'In office' };
const DIFFICULTY: Record<string, string> = { easy: 'Honeymoon', normal: 'Normal', hard: 'Crisis Republic' };

/** Who and where a save is, for lists and confirmations. Null if it cannot be read. */
export function describeSave(raw: string | null): SaveInfo | null {
  if (!raw) return null;
  try {
    const st = JSON.parse(decompress(raw)).state;
    if (!st?.player) return null;
    return {
      name: `${st.player.firstName} ${st.player.lastName}`,
      date: st.phase === 'presidency' ? st.gameDate : '',
      where: PHASE[st.phase] ?? 'Not started',
      savedAt: st.lastSavedAt ? new Date(st.lastSavedAt).toLocaleString() : '',
      difficulty: DIFFICULTY[String(st.flags?.difficulty ?? 'normal')] ?? 'Normal',
    };
  } catch {
    return null;
  }
}

const isObject = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x);
const isNumber = (x: unknown) => typeof x === 'number' && Number.isFinite(x);

/** Whether the parts every screen relies on are there, so a wrong file is refused instead of crashing the game. */
function looksLikeGame(st: Record<string, unknown>): boolean {
  const { player, phase, flags } = st;
  if (!isObject(player) || typeof player.firstName !== 'string' || typeof player.lastName !== 'string') return false;
  if (typeof phase !== 'string' || !Object.keys(PHASE).includes(phase) || !isObject(flags)) return false;
  // Before the inauguration there is no government yet.
  if (phase !== 'presidency' || (st.government == null && st.economy == null)) return true;
  const { economy, government, politics } = st;
  return (
    isObject(economy) && ['gdp', 'debt', 'treasury', 'approval', 'inflation'].every((k) => isNumber(economy[k])) &&
    isObject(government) && Array.isArray(government.senators) && isObject(government.house) &&
    isObject(politics) && Object.values(politics).every(isNumber) &&
    isNumber(st.month) && Array.isArray(st.cabinet) && Array.isArray(st.queue) && isObject(st.resolved)
  );
}

export type SaveFileResult = { ok: true; json: string; info: SaveInfo } | { ok: false; error: string };

/** Checks the text of an exported save file. */
export function readSaveFile(text: string): SaveFileResult {
  let data: unknown;
  try {
    data = JSON.parse(decompress(text.replace(/^\uFEFF/, '')));
  } catch {
    return { ok: false, error: 'This file is damaged or is not a Palasyo save.' };
  }
  if (!isObject(data) || !isObject(data.state) || !looksLikeGame(data.state)) return { ok: false, error: 'This file is not a Palasyo save.' };
  if (!isNumber(data.version)) return { ok: false, error: 'This file is not a Palasyo save.' };
  if ((data.version as number) > SAVE_VERSION) return { ok: false, error: 'This save is from a newer version of the game. Refresh the page and try again.' };
  const json = JSON.stringify(data);
  return { ok: true, json, info: describeSave(json)! };
}
