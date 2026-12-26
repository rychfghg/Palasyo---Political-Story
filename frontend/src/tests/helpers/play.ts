import { availableChoices, EVENTS_BY_ID } from '@/features/game-engine/engine/engine';
import { useGameStore as g, type Difficulty } from '@/features/game-engine/store/gameStore';
import type { CampaignState } from '@/features/game-engine/types/campaign';
import type { Choice, Effects } from '@/features/narrative/types/event';

/** Text that should never reach the player: missing values and unfilled {names}. */
const BAD_TEXT = /undefined|NaN|\{[a-zA-Z_][a-zA-Z0-9_]*\}/;

export type Player = (choices: Choice[]) => Choice;

/** Picks at random, the same way every time for the same seed. */
export function randomPlayer(seed: number): Player {
  let r = seed;
  return (choices) => {
    r = (r * 1103515245 + 12345) % 2147483648;
    return choices[Math.floor((r / 2147483648) * choices.length)];
  };
}

/** How much a careful President likes a change of one point in each number. */
const LIKES: Record<string, number> = {
  approval: 1, capital: 0.3, cohesion: 0.5, cabinetCohesion: 0.2, investor: 0.3, church: 0.2, tribes: 0.2, military: 0.4, family: 0.1, growth: 4,
  media: -0.2, protest: -0.6, corruption: -0.4, crime: -0.3, ombudsman: -0.4, courtTension: -0.2, sovereignty: -0.2, inflation: -5, unemployment: -5, poverty: -3,
};

function score(fx: Effects | undefined): number {
  if (!fx) return 0;
  let n = Object.entries(fx.stats ?? {}).reduce((sum, [k, v]) => sum + (LIKES[k] ?? 0) * (v ?? 0), 0);
  n += ((fx.income ?? 0) - (fx.spend ?? 0) - (fx.debt ?? 0)) / 20 + (fx.houseShift ?? 0) / 5;
  if (fx.gameOver) n -= 1000;
  if (fx.trial) n -= 20;
  if (fx.vote) n += (score(fx.vote.onPass) + score(fx.vote.onFail)) / 2;
  return n;
}

/** Always takes the choice with the best direct effects. */
export const carefulPlayer: Player = (choices) => choices.reduce((best, c) => (score(c.effects) > score(best.effects) ? c : best));

const state = () => g.getState() as unknown as CampaignState;

/** Plays from the first month until the term ends, one way or another, and returns what happened. */
export function playTerm(difficulty: Difficulty, player: Player) {
  g.getState().resetGame();
  g.getState().startNewGame({ firstName: 'Test', lastName: 'Player', nickname: 'Testy', honorific: 'Mr.' } as never, difficulty);
  g.getState().setPhase('presidency');
  g.getState().initPresidency();
  g.getState().ensureInstitutions();
  g.getState().submitBudget();
  g.getState().refreshQueue();
  const bad: string[] = [];
  const months: number[] = [];
  const played: Record<number, number> = { 1: 0, 2: 0 };

  for (let turn = 0; turn < 90; turn++) {
    if (!months.includes(state().month)) months.push(state().month);
    for (let guard = 0; state().queue.length && guard < 60; guard++) {
      const id = state().queue[0];
      g.getState().openCurrentEvent(id);
      const ev = EVENTS_BY_ID[id];
      const choices = availableChoices(state(), ev);
      const report = ev.draft ? g.getState().submitDraft(id, ev.draft.knobs.map(() => 0)) : choices.length ? g.getState().choose(id, player(choices).id) : null;
      if (!report) bad.push(`${id}: could not be decided (${choices.length} choices)`);
      else if (BAD_TEXT.test(JSON.stringify(report))) bad.push(`${id}: ${JSON.stringify(report).match(BAD_TEXT)?.[0]}`);
      g.getState().dismissReport();
      played[state().chapter ?? 1]++;
    }
    if (state().flags.game_over) break;
    if (state().chapterComplete) {
      if ((state().chapter ?? 1) >= 2) break;
      g.getState().startChapter2();
    } else g.getState().endMonth();
    const notes = JSON.stringify(state().monthReport ?? '');
    if (BAD_TEXT.test(notes)) bad.push(`month ${state().month - 1} report: ${notes.match(BAD_TEXT)?.[0]}`);
  }

  const s = state();
  const lapsed = Object.keys(s.flags).filter((k) => k.startsWith('lapsed_')).length;
  return { bad, months, played, decisions: played[1] + played[2], lapsed, month: s.month, approval: s.economy?.approval ?? NaN, debt: s.economy?.debt ?? NaN, over: s.flags.game_over, finished: s.chapterComplete, resolved: s.resolved, flags: s.flags };
}
