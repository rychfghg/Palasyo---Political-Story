import { expect, it } from 'vitest';
import { CHAPTER_LAST_MONTH } from '@/features/game-engine/engine/calendar';
import type { Difficulty } from '@/features/game-engine/store/gameStore';
import { carefulPlayer, playTerm } from './play';

/** Each difficulty has its own test file, so the three long games run at the same time. */
export function testFullTerm(difficulty: Difficulty) {
  it(`a careful player finishes all six years on ${difficulty}`, () => {
    const res = playTerm(difficulty, carefulPlayer);
    console.log(`${difficulty}, careful: ${res.played[1]} + ${res.played[2]} decisions, month ${res.month}, approval ${Math.round(res.approval)}%, successor ${res.flags.successor_won ? 'won' : 'lost'}, ending: ${res.flags.final_fate}${res.over ? `, ended early: ${res.over}` : ''}`);
    expect(res.over, 'the presidency ended early').toBeFalsy();
    expect(res.finished).toBe(true);
    expect(res.month).toBe(CHAPTER_LAST_MONTH[2]);
    expect(res.bad).toEqual([]);

    // Every month of both chapters was played, and Chapter 2 had its share of matters.
    const all = Array.from({ length: CHAPTER_LAST_MONTH[2] + 1 }, (_, m) => m);
    expect(all.filter((m) => !res.months.includes(m)), 'months skipped').toEqual([]);
    expect(res.played[2]).toBeGreaterThan(100);

    // The election, the handover and the ending all happened.
    for (const id of ['election_2033', 'hd_handover', 'the_reckoning', 'term_end']) expect(res.resolved, id).toHaveProperty(id);
    expect(res.flags.final_fate).toBeTruthy();
    expect(Number.isFinite(res.approval) && Number.isFinite(res.debt)).toBe(true);
  });
}
