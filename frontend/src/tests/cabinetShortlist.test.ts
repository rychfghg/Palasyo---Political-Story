import { beforeEach, describe, expect, it, vi } from 'vitest';
import { CABINET_POSTS, VP_NOMINEE_ID } from '@/data/government/cabinet';
import { generateShortlist } from '@/data/government/generated';
import { candidatesFor, hasCandidate, isNewShortlist } from '@/features/cabinet/utils/candidates';
import { useGameStore as g } from '@/features/game-engine/store/gameStore';

// The Commission's answer is fixed per test; the real vote is used unless a test overrides it.
const verdict = vi.hoisted(() => ({ value: null as boolean | null }));
vi.mock('@/features/appointments/utils/hearing', async (original) => {
  const real = await original<typeof import('@/features/appointments/utils/hearing')>();
  return {
    ...real,
    holdHearing: (...args: Parameters<typeof real.holdHearing>) =>
      verdict.value === null ? real.holdHearing(...args) : { confirmed: verdict.value, yes: verdict.value ? 13 : 11, no: verdict.value ? 11 : 13, tieBrokenByChair: false },
  };
});

const posts = CABINET_POSTS.filter((p) => p.requiresConfirmation);
const seatOf = (id: string) => g.getState().cabinet.find((c) => c.postId === id)!;
const open = (id: string) => {
  const s = g.getState();
  const rejected = seatOf(id).rejectedIds;
  return candidatesFor(CABINET_POSTS.find((p) => p.id === id)!, s.flags, s.extraNominees, rejected).filter((n) => !rejected.includes(n.id) && n.id !== VP_NOMINEE_ID);
};

beforeEach(() => {
  verdict.value = null;
  g.getState().resetGame();
  g.getState().startNewGame({ firstName: 'Test', lastName: 'Player', nickname: 'T', honorific: 'Mr.' } as never, 'hard');
  g.getState().setPhase('presidency');
  g.getState().initPresidency();
  g.getState().ensureInstitutions();
  // The Vice President needs no vote and would always be a way out, so they sit elsewhere here.
  g.setState({ flags: { ...g.getState().flags, vp_in_cabinet: 'executive' } });
});

describe('new Cabinet candidates after rejections', () => {
  it('never leaves a post without a candidate, however often the Commission says no', () => {
    verdict.value = false;
    for (const post of posts) {
      const names = new Set<string>();
      for (let vote = 0; vote < 12; vote++) {
        const pick = open(post.id)[0];
        expect(pick, `${post.id}, vote ${vote + 1}`).toBeDefined();
        expect(names.has(pick.name), `${pick.name} was already rejected`).toBe(false);
        names.add(pick.name);
        expect(g.getState().appoint(post.id, pick.id)?.outcome).toBe('rejected');
      }
      const seat = seatOf(post.id);
      expect(hasCandidate(post, g.getState().flags, g.getState().extraNominees, seat.rejectedIds)).toBe(true);
    }
  });

  it('shows only the new names once they arrive, and lets one take the post', () => {
    const post = posts.find((p) => p.id === 'justice')!;
    verdict.value = false;
    const first = open(post.id);
    first.forEach((n) => g.getState().appoint(post.id, n.id));
    const seat = seatOf(post.id);
    const s = g.getState();
    expect(isNewShortlist(post.id, s.extraNominees, seat.rejectedIds)).toBe(true);
    const shown = candidatesFor(post, s.flags, s.extraNominees, seat.rejectedIds);
    expect(shown.some((n) => first.includes(n))).toBe(false);
    verdict.value = true;
    expect(s.appoint(post.id, open(post.id)[0].id)?.outcome).toBe('confirmed');
    expect(seatOf(post.id).nomineeId).toBeTruthy();
  });

  it('repairs a saved game that is already stuck after a dismissal', () => {
    const post = posts.find((p) => p.id === 'justice')!;
    const dead = generateShortlist('justice', 'old-save', 2);
    g.setState({
      extraNominees: { justice: dead },
      flags: { ...g.getState().flags, fired_justice: true },
      cabinet: g.getState().cabinet.map((c) => (c.postId === 'justice' ? { ...c, status: 'rejected' as const, rejectedIds: dead.map((n) => n.id) } : c)),
    });
    expect(open(post.id)).toHaveLength(0);
    g.getState().ensureInstitutions();
    expect(open(post.id)).toHaveLength(2);
  });

  it('includes a compromise the real Commission usually accepts, even on the hardest difficulty', () => {
    let yes = 0;
    const tries = 60;
    for (let i = 0; i < tries; i++) {
      const names = generateShortlist('justice', `seed-${i}`, 2);
      g.setState({ extraNominees: { justice: names }, cabinet: g.getState().cabinet.map((c) => (c.postId === 'justice' ? { ...c, nomineeId: null, status: 'vacant' as const, rejectedIds: [] } : c)) });
      if (g.getState().appoint('justice', names[1].id)?.outcome === 'confirmed') yes++;
    }
    console.log(`compromise confirmed ${yes} of ${tries}`);
    expect(yes / tries).toBeGreaterThan(0.8);
  });
});
