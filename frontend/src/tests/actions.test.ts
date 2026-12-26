import { beforeEach, describe, expect, it } from 'vitest';
import { ALL_EVENTS } from '@/data/story';
import { ACTIONS_PER_MONTH, PRESIDENTIAL_ACTIONS } from '@/data/story/actions';
import { actionLocks, actionsLeft } from '@/features/game-engine/engine/actions';
import { EVENTS_BY_ID, fill, tokens } from '@/features/game-engine/engine/engine';
import { useGameStore as g } from '@/features/game-engine/store/gameStore';
import type { CampaignState } from '@/features/game-engine/types/campaign';

const state = () => g.getState() as unknown as CampaignState;
/** Everything the save holds, to prove that nothing moved. */
const saved = () => JSON.stringify(g.getState());
const dinner = EVENTS_BY_ID.act_coalition_dinner;

beforeEach(() => {
  g.getState().resetGame();
  g.getState().startNewGame({ firstName: 'Test', lastName: 'Player', nickname: 'Testy', honorific: 'Mr.' } as never, 'normal');
  g.getState().setPhase('presidency');
  g.getState().initPresidency();
  g.getState().ensureInstitutions();
  g.setState({ month: 8, politics: { ...state().politics, capital: 60, cohesion: 50 }, economy: { ...state().economy!, treasury: 200 } });
});

describe('presidential actions', () => {
  it('charge their cost once and start their wait', () => {
    const report = g.getState().act(dinner.id, 'promises')!;
    expect(report.outcome).toBeTruthy();
    expect(state().politics.capital).toBe(60 - dinner.action!.capital);
    expect(state().politics.cohesion).toBe(58);
    expect(state().economy!.treasury).toBeCloseTo(192, 5);
    expect(state().lastReport).toEqual(report);

    g.getState().dismissReport();
    const after = saved();
    expect(g.getState().act(dinner.id, 'promises')).toBeNull();
    expect(saved()).toBe(after);

    g.setState({ month: 8 + dinner.action!.wait - 1 });
    expect(actionLocks(state(), dinner)).toEqual(['You did this recently. Wait 1 more month.']);
    g.setState({ month: 8 + dinner.action!.wait });
    expect(actionLocks(state(), dinner)).toEqual([]);
  });

  it('change nothing when they are locked or cannot be paid for', () => {
    const blocked = (id: string, choice: string) => {
      const before = saved();
      expect(g.getState().act(id, choice)).toBeNull();
      expect(saved()).toBe(before);
    };
    blocked('act_spending_review', 'gentle'); // no Budget Secretary yet
    blocked(dinner.id, 'no_such_choice');
    g.setState({ economy: { ...state().economy!, treasury: 2 } });
    blocked(dinner.id, 'promises');
    g.setState({ politics: { ...state().politics, capital: dinner.action!.capital - 1 } });
    blocked(dinner.id, 'simple');
    g.setState({ month: -1, politics: { ...state().politics, capital: 60 } });
    blocked(dinner.id, 'simple');
  });

  it('are limited each month', () => {
    g.getState().act(dinner.id, 'simple');
    g.getState().dismissReport();
    g.getState().act('act_open_palace', 'listen');
    g.getState().dismissReport();
    expect(ACTIONS_PER_MONTH).toBe(2);
    expect(actionsLeft(state())).toBe(0);
    expect(g.getState().act('act_visit_troops', 'meal')).toBeNull();
    g.setState({ month: 9 });
    expect(actionsLeft(state())).toBe(2);
    expect(g.getState().act('act_visit_troops', 'meal')).not.toBeNull();
  });

  it('reach the newspapers, and leave the matters on the desk alone', () => {
    const context = { eventId: 'other', ruling: { upheld: true, yes: 9, no: 6 } } as never;
    g.setState({ context, queue: ['other'] });
    const resolved = state().resolved;
    g.getState().act(dinner.id, 'simple');
    expect(state().monthLog?.at(-1)?.eventId).toBe(dinner.id);
    expect(state().news[0].headline).toContain('Tinola');
    expect(state().context).toEqual(context);
    expect(state().queue).toEqual(['other']);
    expect(state().resolved).toEqual(resolved);
    expect(g.getState().canReconsider()).toBe(false);
  });

  it('work in saves made before the menu existed', () => {
    g.setState({ cooldowns: undefined as never });
    expect(g.getState().act(dinner.id, 'simple')).not.toBeNull();
  });

  it('are written properly and never arrive by themselves', () => {
    const t = tokens(state());
    for (const a of PRESIDENTIAL_ACTIONS) {
      expect(ALL_EVENTS.some((e) => e.id === a.id), a.id).toBe(false);
      expect(a.month ?? a.window, a.id).toBeUndefined();
      expect(a.action.wait, a.id).toBeGreaterThan(0);
      expect(a.choices.length, a.id).toBeGreaterThan(1);
      const text = [a.title, a.location, a.speaker ?? '', a.action.summary, ...a.body, ...a.choices.flatMap((c) => [c.label, c.description, c.outcome, c.headline ?? ''])];
      for (const x of text) expect(fill(x, t), a.id).not.toMatch(/\{[^}]*\}/);
    }
  });
});
