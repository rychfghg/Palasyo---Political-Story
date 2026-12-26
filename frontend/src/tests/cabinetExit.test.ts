import { expect, it } from 'vitest';
import { CABINET_POSTS } from '@/data/government/cabinet';
import { availableChoices, EVENTS_BY_ID, fill, tokens } from '@/features/game-engine/engine/engine';
import { useGameStore as g } from '@/features/game-engine/store/gameStore';
import type { CampaignState } from '@/features/game-engine/types/campaign';

const state = () => g.getState() as unknown as CampaignState;

/** Plays from the first month, fires one secretary in month 4, and returns the follow-ups seen by month 10. */
function fireAndPlay(trust: number) {
  g.getState().resetGame();
  g.getState().startNewGame({ firstName: 'Test', lastName: 'Player', nickname: 'Testy', honorific: 'Mr.' } as never, 'normal');
  g.getState().setPhase('presidency');
  g.getState().initPresidency();
  g.getState().ensureInstitutions();
  g.setState({ cabinet: state().cabinet.map((c) => ({ ...c, nomineeId: CABINET_POSTS.find((p) => p.id === c.postId)!.nominees[0].id, status: 'confirmed' as const })) });
  g.getState().submitBudget();
  g.getState().refreshQueue();
  const seen: string[] = [];
  while (state().month < 10) {
    if (state().month === 4) {
      const id = state().cabinet.find((c) => c.postId === 'energy')!.nomineeId;
      g.setState({ trust: { ...state().trust, [`cab:energy:${id}`]: trust }, politics: { ...state().politics, capital: 60 } });
      expect(g.getState().changeCabinet('results', 'energy')).not.toBeNull();
      g.getState().dismissReport();
    }
    while (state().queue.length) {
      const id = state().queue[0];
      g.getState().openCurrentEvent(id);
      const e = EVENTS_BY_ID[id];
      if (id.startsWith('ex_')) seen.push(fill(e.body[0], tokens(state())));
      expect(g.getState().choose(id, availableChoices(state(), e)[0].id)).not.toBeNull();
      g.getState().dismissReport();
    }
    g.getState().endMonth();
  }
  return seen;
}

it('a secretary fired with a grudge comes back within six months, and a loyal one does not', () => {
  const angry = fireAndPlay(5);
  expect(angry).toHaveLength(1);
  expect(angry[0]).toContain('your former Secretary of Energy');
  expect(fireAndPlay(95)).toEqual([]);
});
