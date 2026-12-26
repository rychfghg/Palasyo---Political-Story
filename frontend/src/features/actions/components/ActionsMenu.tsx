import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ACTION_GROUPS, ACTIONS_PER_MONTH, PRESIDENTIAL_ACTIONS } from '@/data/story/actions';
import { peso } from '@/features/economy/utils/finance';
import { actionLocks, actionsLeft, choiceLock } from '@/features/game-engine/engine/actions';
import { availableChoices, fill, tokens } from '@/features/game-engine/engine/engine';
import { useGameStore } from '@/features/game-engine/store/gameStore';
import type { CampaignState } from '@/features/game-engine/types/campaign';
import { affectsOf } from '@/features/narrative/utils/affects';
import { Modal } from '@/shared/components/ui/Modal';

const months = (n: number) => `${n} month${n === 1 ? '' : 's'}`;

/** What the President can choose to do this month: a list of actions, then the ways to carry one out. */
export function ActionsMenu({ onClose }: { onClose: () => void }) {
  const s = useGameStore() as unknown as CampaignState;
  const act = useGameStore((x) => x.act);
  const navigate = useNavigate();
  const [picked, setPicked] = useState<string | null>(null);
  const t = tokens(s);
  const left = actionsLeft(s);
  const chosen = PRESIDENTIAL_ACTIONS.find((a) => a.id === picked);

  if (chosen) {
    const locks = actionLocks(s, chosen);
    return (
      <Modal title={fill(chosen.title, t)} kicker="Presidential action" onClose={onClose} className="actions-modal">
        {chosen.body.map((p) => <p key={p} className="actions-modal__body">{fill(p, t)}</p>)}
        <p className="actions-modal__price">Uses <b>{chosen.action.capital} political capital</b> (you have {Math.floor(s.politics.capital)}). You can do it again after {months(chosen.action.wait)}.</p>
        <ul className="choices">
          {availableChoices(s, chosen).map((c) => {
            const lock = locks[0] ?? choiceLock(s, c);
            const affects = affectsOf(c.effects);
            return (
              <li key={c.id}>
                <button className="choice choice--dark" disabled={!!lock} onClick={() => act(chosen.id, c.id) && onClose()}>
                  <b>{fill(c.label, t)}</b>
                  <span>{fill(c.description, t)}</span>
                  {c.effects.spend ? <small>Cost: {peso(c.effects.spend)}</small> : null}
                  {affects.length > 0 && <small>Affects: {affects.join(', ')}</small>}
                  {lock && <small className="action__lock">🔒 {lock}</small>}
                </button>
              </li>
            );
          })}
        </ul>
        <button className="btn btn--ghost btn--small btn--light" onClick={() => setPicked(null)}>← All actions</button>
      </Modal>
    );
  }

  return (
    <Modal title="Presidential actions" kicker="Your move" onClose={onClose} className="actions-modal">
      <p className="actions-modal__price">
        <b>{left} of {ACTIONS_PER_MONTH}</b> actions left this month · <b>{Math.floor(s.politics.capital)}</b> political capital
      </p>
      {ACTION_GROUPS.map((g) => {
        const list = PRESIDENTIAL_ACTIONS.filter((a) => a.action.group === g.id);
        if (!list.length) return null;
        return (
          <section key={g.id} className="actions-group">
            <h3 className="section-title"><span aria-hidden>{g.icon}</span> {g.label}</h3>
            {list.map((a) => {
              const locks = actionLocks(s, a);
              return (
                <button key={a.id} className={`action ${locks.length ? 'is-locked' : ''}`} onClick={() => (a.action.at ? navigate(a.action.at) : setPicked(a.id))} disabled={locks.length > 0}>
                  <b>{fill(a.title, t)}</b>
                  <span>{fill(a.action.summary, t)}</span>
                  <small>{a.action.capital} political capital · wait {months(a.action.wait)}</small>
                  {locks.map((l) => <small key={l} className="action__lock">🔒 {l}</small>)}
                </button>
              );
            })}
          </section>
        );
      })}
    </Modal>
  );
}
