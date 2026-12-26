import { describe, expect, it } from 'vitest';
import { LAST_ACT_EVENTS } from '@/data/story/chapter2/lastdays';
import { CHAPTER_LAST_MONTH, daysLeft, LAST_DAYS_MONTH, monthDate, monthLabel } from '@/features/game-engine/engine/calendar';
import { availableChoices, EVENTS_BY_ID, fill, tokens } from '@/features/game-engine/engine/engine';
import { useGameStore as g } from '@/features/game-engine/store/gameStore';
import type { CampaignState } from '@/features/game-engine/types/campaign';

const ACTS = ['act_finish', 'act_free', 'act_career', 'act_files', 'act_peace'];
const state = () => g.getState() as unknown as CampaignState;

/** Starts a game that is already in the given month of the second half of the term. */
function startAt(month: number, extra: Partial<CampaignState> = {}) {
  g.getState().resetGame();
  g.getState().startNewGame({ firstName: 'Test', lastName: 'Player', nickname: 'Testy', honorific: 'Mr.' } as never, 'easy');
  g.getState().setPhase('presidency');
  g.getState().initPresidency();
  g.getState().ensureInstitutions();
  g.getState().submitBudget();
  g.setState({ chapter: 2, chapterComplete: false, month, gameDate: monthLabel(month), queue: [], scheduled: [], context: null, ...extra } as never);
}

/** Plays to the end of the term. The election result is fixed so that both endings are covered. */
function finish(successorWon: boolean, pick: (id: string, n: number) => number) {
  const order: string[] = [];
  const shown: string[] = [];
  for (let turn = 0; turn < 12 && !state().chapterComplete && !state().flags.game_over; turn++) {
    let guard = 0;
    while (state().queue.length && guard++ < 60) {
      const id = state().queue[0];
      g.getState().openCurrentEvent(id);
      const ev = EVENTS_BY_ID[id];
      const choices = availableChoices(state(), ev);
      expect(choices.length, `${id} has no choices; acts done: ${ACTS.filter((f) => state().flags[f])}; played: ${order}`).toBeGreaterThan(0);
      if (id === 'hd_handover') shown.push(fill(ev.body[0], tokens(state())));
      g.getState().choose(id, choices[pick(id, choices.length)].id);
      g.getState().dismissReport();
      order.push(id);
      if (id === 'election_2033') g.setState({ flags: { ...state().flags, successor_won: successorWon } } as never);
    }
    if (!state().chapterComplete) g.getState().endMonth();
  }
  return { order, shown };
}

describe('the last hundred days', () => {
  it('counts down to June 30, 2033 on the 72-month calendar', () => {
    const last = CHAPTER_LAST_MONTH[2];
    expect(last).toBe(71);
    expect(daysLeft(LAST_DAYS_MONTH - 1)).toBeNull();
    expect(daysLeft(last + 1)).toBeNull();
    expect([68, 69, 70, 71].map(daysLeft)).toEqual([100, 90, 60, 29]);
    // One hundred days before June 30 falls inside the month where the countdown starts.
    const first = new Date(Date.UTC(2033, 5, 30) - 100 * 86_400_000);
    expect(monthDate(LAST_DAYS_MONTH)).toMatchObject({ month: first.getUTCMonth(), year: first.getUTCFullYear() });
  });

  for (const won of [true, false]) {
    it(`reaches the ending in month 71 when your successor ${won ? 'wins' : 'loses'}`, () => {
      startAt(67, { flags: { successor_name: 'Sen. Test Heir', opposition_candidate: 'Sen. Test Rival' } });
      const { order, shown } = finish(won, () => 0);
      expect(state().flags.game_over).toBeFalsy();
      expect(state().month).toBe(71);
      expect(state().chapterComplete).toBe(true);
      expect(shown[0]).toContain(won ? 'Sen. Test Heir' : 'Sen. Test Rival');
      const at = (id: string) => order.indexOf(id);
      expect(at('hd_handover')).toBeGreaterThan(-1);
      expect(at('the_reckoning')).toBeGreaterThan(at('hd_handover'));
      expect(at('term_end')).toBeGreaterThan(at('the_reckoning'));
    });
  }

  it('allows exactly three different last acts', () => {
    for (const last of [false, true]) {
      startAt(67);
      const { order } = finish(true, (id, n) => (last && id.startsWith('hd_act') ? n - 1 : 0));
      expect(order.filter((id) => LAST_ACT_EVENTS.some((a) => a.id === id))).toEqual(['hd_act_1', 'hd_act_2', 'hd_act_3']);
      expect(ACTS.filter((f) => state().flags[f])).toHaveLength(3);
    }
  });

  it('offers the nine boxes only if you opened the books', () => {
    startAt(71);
    const ids = () => availableChoices(state(), EVENTS_BY_ID.hd_handover).map((c) => c.id);
    expect(ids()).not.toContain('hh_books');
    g.setState({ flags: { ...state().flags, act_files: true } } as never);
    expect(ids()).toContain('hh_books');
  });

  it('lets a save from before this story, already in June 2033, reach the ending', () => {
    startAt(71, { queue: ['the_reckoning', 'term_end'] });
    const { order } = finish(false, () => 0);
    expect(order).toContain('the_reckoning');
    expect(order).not.toContain('hd_handover');
    expect(state().chapterComplete).toBe(true);
  });
});
