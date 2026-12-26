import { useState } from 'react';
import { damagedSave } from '@/shared/utils/saveCodec';

/** Tells the player their last game could not be opened, and what they can do about it. */
export function DamagedSaveNotice({ onLoad }: { onLoad: () => void }) {
  const [hidden, setHidden] = useState(false);
  const damaged = damagedSave();
  if (!damaged || hidden) return null;

  const download = () => {
    const url = URL.createObjectURL(new Blob([damaged.raw], { type: 'text/plain' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `palasyo-damaged-save-${new Date().toISOString().slice(0, 10)}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="damaged-save" role="alert">
      <b>Your last game could not be opened.</b>
      <p>
        The autosave is damaged. {damaged.copied ? 'A copy was kept in this browser.' : 'This browser’s storage is full, so no copy could be kept. Download it now if you want one.'} Your save slots were not changed.
      </p>
      <div className="row">
        <button className="btn btn--primary btn--small" onClick={onLoad}>Open a save slot</button>
        <button className="btn btn--ghost btn--small btn--light" onClick={download}>Download the damaged save</button>
        <button className="btn btn--ghost btn--small btn--light" onClick={() => setHidden(true)}>Dismiss</button>
      </div>
    </div>
  );
}
