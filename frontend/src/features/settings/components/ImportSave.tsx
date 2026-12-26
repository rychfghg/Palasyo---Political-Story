import { useRef, useState } from 'react';
import { useGameStore, fullName } from '@/features/game-engine/store/gameStore';
import { compress, discardPendingSaves } from '@/shared/utils/saveCodec';
import { AUTOSAVE, MAX_SAVE_FILE_BYTES, readSaveFile, type SaveInfo } from '@/shared/utils/saveFile';

/** Opens a save exported as a file. The file is checked, then the player confirms before anything is replaced. */
export function ImportSave() {
  const player = useGameStore((s) => s.player);
  const input = useRef<HTMLInputElement>(null);
  const [ready, setReady] = useState<{ json: string; info: SaveInfo } | null>(null);
  const [error, setError] = useState('');

  const pick = async (file: File | undefined) => {
    setReady(null);
    setError('');
    if (!file) return;
    if (file.size > MAX_SAVE_FILE_BYTES) return setError('This file is too large to be a Palasyo save.');
    try {
      const r = readSaveFile(await file.text());
      if (r.ok) setReady(r);
      else setError(r.error);
    } catch {
      setError('This file could not be opened.');
    }
  };

  const open = () => {
    if (!ready) return;
    try {
      localStorage.setItem(AUTOSAVE, compress(ready.json));
      localStorage.removeItem('palasyo-cabinet-later');
    } catch {
      return setError('Could not import — browser storage is full or blocked.');
    }
    // Drop unsaved changes to the old game, so they do not overwrite the imported one.
    discardPendingSaves();
    window.location.assign('/');
  };

  return (
    <div className="import-save">
      <input
        ref={input}
        type="file"
        accept=".json,application/json"
        hidden
        aria-label="Save file"
        onChange={(e) => {
          void pick(e.target.files?.[0]);
          e.target.value = ''; // so the same file can be picked again
        }}
      />
      <button className="btn btn--ghost" onClick={() => input.current?.click()}>Import save (.json)</button>
      {error && <p role="alert" className="import-save__error">{error}</p>}
      {ready && (
        <div className="import-save__confirm" role="group" aria-label="Import this save?">
          <b>{ready.info.name}</b>
          <small>{[ready.info.where, ready.info.date, ready.info.difficulty].filter(Boolean).join(' · ')}</small>
          <p>{player ? `This will replace ${fullName(player)}’s current game. Save it to a slot first if you want to keep it.` : 'Open this game?'}</p>
          <div className="row">
            <button className="btn btn--ghost btn--small" autoFocus onClick={() => setReady(null)}>Cancel</button>
            <button className="btn btn--primary btn--small" onClick={open}>{player ? 'Replace and open' : 'Open'}</button>
          </div>
        </div>
      )}
    </div>
  );
}
