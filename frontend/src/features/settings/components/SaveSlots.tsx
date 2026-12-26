import { useEffect, useRef, useState } from 'react';
import { decompress, discardPendingSaves, flushSaves } from '@/shared/utils/saveCodec';

const AUTOSAVE = 'palasyo-autosave';
const SLOTS = [1, 2, 3];
const key = (n: number) => `palasyo-slot-${n}`;

interface SlotInfo {
  name: string;
  date: string;
  where: string;
  savedAt: string;
  difficulty: string;
}

const PHASE: Record<string, string> = { prologue: 'Prologue', election: 'Election 2027', inauguration: 'Inauguration', presidency: 'In office' };
const DIFFICULTY: Record<string, string> = { easy: 'Honeymoon', normal: 'Normal', hard: 'Crisis Republic' };

function read(raw: string | null): SlotInfo | null {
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

function get(k: string) {
  try {
    return localStorage.getItem(k);
  } catch {
    return null;
  }
}

type Action = 'save' | 'load' | 'delete';

/** Asks before a save is lost. Focus starts on Cancel, so a stray Enter changes nothing. */
function ConfirmSlot({ text, yes, onYes, onCancel }: { text: string; yes: string; onYes: () => void; onCancel: () => void }) {
  const cancel = useRef<HTMLButtonElement>(null);
  useEffect(() => cancel.current?.focus(), []);
  return (
    <div className="save-slot__confirm" role="group" aria-label={text}>
      <p>{text}</p>
      <div className="save-slot__actions">
        <button ref={cancel} className="btn btn--ghost btn--small btn--light" onClick={onCancel}>Cancel</button>
        <button className="btn btn--danger btn--small" onClick={onYes}>{yes}</button>
      </div>
    </div>
  );
}

/**
 * Three save slots in this browser, on top of the autosave. Saving copies the current game into a
 * slot; loading copies a slot back into the autosave and reloads the game from it.
 */
export function SaveSlots({ compact = false }: { compact?: boolean }) {
  const [, refresh] = useState(0);
  const [msg, setMsg] = useState('');
  const [asking, setAsking] = useState<{ n: number; action: Action } | null>(null);
  const list = useRef<HTMLDivElement>(null);
  const back = useRef<string | null>(null);
  const current = read(get(AUTOSAVE));

  const save = (n: number) => {
    flushSaves();
    const raw = get(AUTOSAVE);
    if (!raw || !current) return;
    try {
      localStorage.setItem(key(n), raw);
      setMsg(`Saved to slot ${n}.`);
    } catch {
      setMsg('Could not save — browser storage is full or blocked.');
    }
    refresh((x) => x + 1);
  };
  const load = (n: number) => {
    const raw = get(key(n));
    if (!raw) return;
    discardPendingSaves();
    try {
      localStorage.setItem(AUTOSAVE, raw);
      localStorage.removeItem('palasyo-cabinet-later');
    } catch {
      setMsg('Could not load — browser storage is blocked.');
      return;
    }
    window.location.assign('/');
  };
  const run = (n: number, action: Action) => {
    setAsking(null);
    if (action === 'save') save(n);
    else if (action === 'load') load(n);
    else remove(n);
  };
  const cancel = () => {
    back.current = asking && `${asking.action}-${asking.n}`;
    setAsking(null);
  };
  // After Cancel, return to the button that asked, so keyboard players keep their place.
  useEffect(() => {
    if (asking || !back.current) return;
    list.current?.querySelector<HTMLButtonElement>(`[data-slot-action="${back.current}"]`)?.focus();
    back.current = null;
  }, [asking]);
  const remove = (n: number) => {
    try {
      localStorage.removeItem(key(n));
      setMsg(`Slot ${n} deleted.`);
    } catch {
      setMsg('Could not delete — browser storage is blocked.');
    }
    refresh((x) => x + 1);
  };

  return (
    <div ref={list} className={`save-slots ${compact ? 'is-compact' : ''}`}>
      {SLOTS.map((n) => {
        const raw = get(key(n));
        const info = read(raw);
        const filled = raw !== null;
        const whose = info ? `${info.name}${info.date ? `, ${info.date}` : ''}` : 'a save that cannot be read';
        const ask = asking?.n === n ? asking.action : null;
        return (
          <div key={n} className={`save-slot ${filled ? '' : 'is-empty'}`}>
            <span className="save-slot__n">{n}</span>
            <div className="save-slot__info">
              {info ? (
                <>
                  <b>{info.name}</b>
                  <small>{info.where}{info.date ? ` · ${info.date}` : ''} · {info.difficulty}</small>
                  <small className="muted">Saved {info.savedAt}</small>
                </>
              ) : (
                <small className="muted">{filled ? 'This save is damaged and cannot be opened' : 'Empty slot'}</small>
              )}
            </div>
            {ask ? (
              <ConfirmSlot
                key={ask}
                text={
                  ask === 'save' ? `Replace ${whose}?`
                    : ask === 'load' ? `Leave ${current?.name}’s current game? Anything not saved in a slot will be lost.`
                    : `Delete ${whose}? This cannot be undone.`
                }
                yes={ask === 'save' ? 'Replace' : ask === 'load' ? 'Load' : 'Delete'}
                onYes={() => run(n, ask)}
                onCancel={cancel}
              />
            ) : <div className="save-slot__actions">
              <button data-slot-action={`save-${n}`} className="btn btn--ghost btn--small btn--light" disabled={!current} onClick={() => (filled ? setAsking({ n, action: 'save' }) : save(n))} title={current ? `Save ${current.name}’s game here` : 'No game in progress'}>Save</button>
              <button data-slot-action={`load-${n}`} className="btn btn--primary btn--small" disabled={!info} onClick={() => (current ? setAsking({ n, action: 'load' }) : load(n))}>Load</button>
              {filled && <button data-slot-action={`delete-${n}`} className="btn btn--ghost btn--small btn--light" onClick={() => setAsking({ n, action: 'delete' })} aria-label={`Delete slot ${n}`}>✕</button>}
            </div>}
          </div>
        );
      })}
      {msg && <p className="muted" role="status">{msg}</p>}
    </div>
  );
}
