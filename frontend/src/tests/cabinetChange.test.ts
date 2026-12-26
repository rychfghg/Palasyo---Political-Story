import { beforeEach, describe, expect, it } from 'vitest';
import { CABINET_POSTS, VP_NOMINEE_ID } from '@/data/government/cabinet';
import { candidatesFor, hasCandidate } from '@/features/cabinet/utils/candidates';
import { cabinetChangeLocks, moveOptions } from '@/features/game-engine/engine/cabinetChange';
import { EVENTS_BY_ID, findNominee } from '@/features/game-engine/engine/engine';
import { resolveBetrayal } from '@/features/game-engine/engine/society';
import { useGameStore as g } from '@/features/game-engine/store/gameStore';
import type { CampaignState } from '@/features/game-engine/types/campaign';

const state = () => g.getState() as unknown as CampaignState;
const trust = () => state().trust ?? {};
const seat = (post: string) => state().cabinet.find((c) => c.postId === post)!;
const key = (post: string) => `cab:${post}:${seat(post).nomineeId}`;
const change = (choice: string, post: string, to?: string) => {
  const r = g.getState().changeCabinet(choice, post, to);
  g.getState().dismissReport();
  return r;
};
/** Lets the waiting time pass without playing the month. */
const later = () => g.setState({ month: state().month + 1, politics: { ...state().politics, capital: 60 } });
const trustOf = (post: string, n: number) => g.setState({ trust: { ...state().trust, [key(post)]: n } });
const exEvents = () => state().scheduled.map((x) => x.event).filter((id) => id.startsWith('ex_'));

beforeEach(() => {
  g.getState().resetGame();
  g.getState().startNewGame({ firstName: 'Test', lastName: 'Player', nickname: 'Testy', honorific: 'Mr.' } as never, 'normal');
  g.getState().setPhase('presidency');
  g.getState().initPresidency();
  g.getState().ensureInstitutions();
  g.setState({
    month: 8,
    scheduled: [],
    politics: { ...state().politics, capital: 60 },
    cabinet: state().cabinet.map((c) => {
      const p = CABINET_POSTS.find((x) => x.id === c.postId)!;
      return { ...c, nomineeId: p.nominees.find((n) => n.id !== VP_NOMINEE_ID)!.id, status: p.requiresConfirmation ? ('confirmed' as const) : ('no_confirmation' as const) };
    }),
  });
});

describe('firing a secretary', () => {
  it('leaves one vacancy that can be filled, and clears their trust', () => {
    trustOf('health', 70);
    const gone = key('health');
    const name = findNominee(state(), 'health', seat('health').nomineeId)!.name;
    const report = change('results', 'health')!;
    expect(report.outcome).toContain(name);
    expect(state().cabinet.filter((c) => !c.nomineeId).map((c) => c.postId)).toEqual(['health']);
    expect(gone in trust()).toBe(false);
    const post = CABINET_POSTS.find((p) => p.id === 'health')!;
    expect(hasCandidate(post, state().flags, state().extraNominees, seat('health').rejectedIds)).toBe(true);
    expect(cabinetChangeLocks(state(), 'health')).toEqual(['This post is vacant.']);
  });

  it('makes the others more nervous each time', () => {
    trustOf('education', 60);
    change('results', 'health');
    const first = 60 - trust()[key('education')];
    later();
    trustOf('education', 60);
    change('results', 'labor');
    const second = 60 - trust()[key('education')];
    expect(first).toBeGreaterThan(0);
    expect(second).toBeGreaterThan(first);
  });

  it('gets a different farewell depending on trust, and only the bitter come back', () => {
    const moods = [90, 45, 10].map((t, i) => {
      const post = ['health', 'labor', 'energy'][i];
      trustOf(post, t);
      const r = change('results', post)!;
      later();
      return [r.reactions[0].mood, exEvents().length];
    });
    expect(moods).toEqual([['pos', 0], ['neutral', 0], ['neg', 1]]);
    expect(state().flags.ex_role).toBe('Secretary of Energy');
  });

  it('can lead to a book, testimony or an opposition rally', () => {
    const seen = new Set<string>();
    g.setState({ flags: { ...state().flags, ch2_abuse: true } });
    for (const p of CABINET_POSTS) {
      trustOf(p.id, 5);
      change('results', p.id);
      for (const id of exEvents()) seen.add(id.split('_')[1]);
      for (const id of exEvents()) expect(EVENTS_BY_ID[id], id).toBeTruthy();
      g.setState({ scheduled: [] });
      later();
    }
    expect([...seen].sort()).toEqual(['leak', 'rally', 'testify']);
  });

  it('for corruption only works if the record supports it', () => {
    const crooked = state().cabinet.find((c) => findNominee(state(), c.postId, c.nomineeId)!.integrity <= 4)!.postId;
    const clean = state().cabinet.find((c) => findNominee(state(), c.postId, c.nomineeId)!.integrity > 6)!.postId;
    expect(change('graft', clean)).toBeNull();
    expect(change('false_graft', crooked)).toBeNull();
    expect(change('graft', crooked)).not.toBeNull();
    later();
    expect(change('false_graft', clean)).not.toBeNull();
  });

  it('stops a betrayal that was already planned, and never blames the replacement', () => {
    const traitor = key('health');
    const planned = { betrayer_pending: true, betrayer_key: traitor, betrayer_name: 'X' };
    g.setState({ flags: { ...state().flags, ...planned }, scheduled: [{ event: 'b_leak_1', month: 9 }] });
    change('results', 'health');
    expect(state().scheduled.some((x) => x.event === 'b_leak_1')).toBe(false);
    expect(state().flags.betrayer_pending).toBe(false);
    g.setState({ cabinet: state().cabinet.map((c) => (c.postId === 'health' ? { ...c, nomineeId: state().extraNominees.health.at(-1)!.id } : c)) });
    expect(resolveBetrayal({ ...state(), flags: { ...state().flags, ...planned } }, 'fire', [])).toBeUndefined();
  });

  it('changes nothing when it is not possible', () => {
    const blocked = (choice: string, post: string, to?: string) => {
      const before = JSON.stringify(g.getState());
      expect(g.getState().changeCabinet(choice, post, to)).toBeNull();
      expect(JSON.stringify(g.getState())).toBe(before);
    };
    blocked('move', 'health'); // no new post picked
    blocked('move', 'adviserLegal', 'health'); // never confirmed by the Commission
    expect(g.getState().act('act_cabinet_change', 'results')).toBeNull();
    // The three spy suspects stay where they are during the hunt.
    g.setState({ flags: { ...state().flags, spy_s1: 'health', spy_s2: 'labor', spy_s3: 'energy' }, scheduled: [{ event: 'tw_spy_clues', month: 11 }] });
    blocked('results', 'labor');
    blocked('move', 'education', 'labor');
    g.setState({ politics: { ...state().politics, capital: 1 } });
    blocked('results', 'education');
  });
});

describe('moving a secretary', () => {
  const holders = () => state().cabinet.map((c) => c.nomineeId).filter(Boolean);

  it('trades places, and trust and secrets follow the person', () => {
    trustOf('health', 80);
    trustOf('labor', 50);
    const [a, b] = [seat('health').nomineeId, seat('labor').nomineeId];
    g.setState({ flags: { ...state().flags, spy_post: 'health', betrayer_key: key('health') } });
    change('move', 'health', 'labor');
    expect([seat('labor').nomineeId, seat('health').nomineeId]).toEqual([a, b]);
    expect(trust()[key('labor')]).toBeGreaterThan(trust()[key('health')]);
    expect(trust()[`cab:health:${a}`]).toBeUndefined();
    expect(state().flags).toMatchObject({ spy_post: 'labor', betrayer_key: key('labor'), cabinet_labor: a, cabinet_health: b });
    expect(findNominee(state(), 'labor', a)?.name).toBeTruthy();
  });

  it('leaves the old post open for new names', () => {
    const mover = seat('health').nomineeId!;
    g.setState({ cabinet: state().cabinet.map((c) => (c.postId === 'labor' ? { ...c, nomineeId: null, status: 'vacant' as const } : c)) });
    change('move', 'health', 'labor');
    expect(seat('health').nomineeId).toBeNull();
    const post = CABINET_POSTS.find((p) => p.id === 'health')!;
    const names = candidatesFor(post, state().flags, state().extraNominees, seat('health').rejectedIds);
    expect(names.length).toBeGreaterThan(0);
    expect(names.some((n) => n.id === mover)).toBe(false);
  });

  it('never puts one person in two posts, whatever the order of moves, firings and appointments', () => {
    let r = 7;
    const roll = (n: number) => (r = (r * 1103515245 + 12345) % 2147483648) % n;
    let done = 0;
    for (let i = 0; i < 150; i++) {
      g.setState({ scheduled: [], month: 8 + (i % 60), cooldowns: {}, flags: { ...state().flags, actions_used: 0 }, politics: { ...state().politics, capital: 60 } });
      const post = CABINET_POSTS[roll(CABINET_POSTS.length)];
      const s = seat(post.id);
      if (!s.nomineeId) {
        const pick = candidatesFor(post, state().flags, state().extraNominees, s.rejectedIds).find((n) => !s.rejectedIds.includes(n.id) && !(n.id === VP_NOMINEE_ID && state().flags.vp_in_cabinet));
        expect(pick, post.id).toBeTruthy();
        g.getState().appoint(post.id, pick!.id);
      } else if (roll(3) === 0) {
        if (change('results', post.id)) done++;
      } else {
        const options = moveOptions(state(), post.id);
        if (options.length && change('move', post.id, options[roll(options.length)].post)) done++;
      }
      const ids = holders();
      expect(new Set(ids).size, `step ${i}`).toBe(ids.length);
      for (const c of state().cabinet) if (c.nomineeId) expect(findNominee(state(), c.postId, c.nomineeId), c.postId).toBeTruthy();
    }
    expect(done).toBeGreaterThan(80);
  });
});
