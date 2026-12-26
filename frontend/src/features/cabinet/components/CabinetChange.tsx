import { useState } from 'react';
import { EVENTS_BY_ID, fill } from '@/features/game-engine/engine/engine';
import { CABINET_CHANGE, cabinetChangeLocks, cabinetChoices, moveOptions, recentRemovals } from '@/features/game-engine/engine/cabinetChange';
import { useGameStore } from '@/features/game-engine/store/gameStore';
import type { CampaignState } from '@/features/game-engine/types/campaign';
import type { Nominee } from '@/data/government/cabinet';
import { affectsOf } from '@/features/narrative/utils/affects';
import { Modal } from '@/shared/components/ui/Modal';
import { Portrait } from '@/shared/components/ui/Portrait';

/** Fire a secretary, ask them to resign, or move them. Choosing one of the options is the confirmation. */
export function CabinetChange({ postId, title, holder, onClose }: { postId: string; title: string; holder: Nominee; onClose: () => void }) {
  const s = useGameStore() as unknown as CampaignState;
  const change = useGameStore((x) => x.changeCabinet);
  const [to, setTo] = useState('');
  const action = EVENTS_BY_ID[CABINET_CHANGE].action!;
  const locks = cabinetChangeLocks(s, postId);
  const options = moveOptions(s, postId);
  const target = options.find((o) => o.post === to);
  const exits = recentRemovals(s).length;
  const names = { target: holder.name, targetRole: title };
  const act = (choiceId: string, dest?: string) => change(choiceId, postId, dest) && onClose();

  return (
    <Modal title={holder.name} kicker={title} onClose={onClose} className="actions-modal">
      <div className="cabinet-change__who">
        <Portrait name={holder.name} size={64} />
        <p className="actions-modal__price">Uses <b>{action.capital} political capital</b> (you have {Math.floor(s.politics.capital)}). One Cabinet change a month.</p>
      </div>
      {locks.map((l) => <p key={l} className="alert alert--info" role="status">🔒 {l}</p>)}
      {exits > 0 && <p className="nominee__warn">⚠ {exits === 1 ? 'One person has' : `${exits} people have`} left your Cabinet in the last year. Another exit will make the rest more nervous.</p>}

      <h3 className="section-title">Let them go</h3>
      <ul className="choices">
        {cabinetChoices(s, postId).map((c) => (
          <li key={c.id}>
            <button className="choice choice--dark" disabled={locks.length > 0} onClick={() => act(c.id)}>
              <b>{fill(c.label, names)}</b>
              <span>{fill(c.description, names)}</span>
              <small>Affects: {affectsOf(c.effects).join(', ')}</small>
            </button>
          </li>
        ))}
      </ul>

      <h3 className="section-title">Move them</h3>
      <div className="cabinet-change__move">
        <label htmlFor="cabinet-move">New post</label>
        <select id="cabinet-move" value={to} disabled={locks.length > 0 || !options.length} onChange={(e) => setTo(e.target.value)}>
          <option value="">Choose a post</option>
          {options.map((o) => <option key={o.post} value={o.post}>{o.title} · {o.holder ? `trade with ${o.holder}` : 'vacant'}</option>)}
        </select>
        <button className="btn btn--primary btn--small" disabled={locks.length > 0 || !target} onClick={() => act('move', to)}>Move</button>
      </div>
      <p className="muted">
        {target
          ? target.holder ? `${holder.name} becomes ${target.title}, and ${target.holder} becomes ${title}. Neither will like it.` : `${holder.name} becomes ${target.title}, and ${title} becomes vacant.`
          : 'Only people the Commission on Appointments has confirmed can move to a department.'}
      </p>
    </Modal>
  );
}
