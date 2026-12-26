import { beforeEach, describe, expect, it } from 'vitest';
import { useGameStore } from '@/features/game-engine/store/gameStore';
import { EVENTS_BY_ID, resolveChoice } from '@/features/game-engine/engine/engine';
import { peso } from '@/features/economy/utils/finance';
import type { CampaignState } from '@/features/game-engine/types/campaign';

/** A choice whose only money effect is a change to the national debt. */
function debtChoice(sign: 1 | -1) {
  for (const e of Object.values(EVENTS_BY_ID))
    for (const c of e.choices) {
      const fx = c.effects;
      if (!e.draft && !e.court && Math.sign(fx.debt ?? 0) === sign && !fx.spend && !fx.income && !fx.vote && !fx.project && !fx.program) return { eventId: e.id, choiceId: c.id, amount: Math.abs(fx.debt!) };
    }
  throw new Error('no such choice');
}

const debtLine = (sign: 1 | -1) => {
  const { eventId, choiceId, amount } = debtChoice(sign);
  const s = structuredClone(JSON.parse(JSON.stringify(useGameStore.getState()))) as CampaignState;
  const line = resolveChoice(s, eventId, choiceId)?.deltas.find((d) => d.label === 'Debt');
  return { line, amount };
};

describe('debt on the result card', () => {
  beforeEach(() => {
    const g = useGameStore.getState();
    g.resetGame();
    g.startNewGame({ firstName: 'Test', lastName: 'Player', nickname: 'Testy', honorific: 'Mr.' } as never, 'normal');
    g.initPresidency();
  });

  it('shows less debt as good news, with a minus sign', () => {
    const { line, amount } = debtLine(-1);
    expect(line?.good).toBe(true);
    expect(line?.value).toBe(peso(-amount));
    expect(line?.value).toMatch(/^−₱/);
  });

  it('shows more debt as bad news, with a plus sign', () => {
    const { line, amount } = debtLine(1);
    expect(line?.good).toBe(false);
    expect(line?.value).toBe(`+${peso(amount)}`);
  });
});
