import { beforeAll, describe, expect, it } from 'vitest';
import { useGameStore } from '@/features/game-engine/store/gameStore';
import { availableChoices, EVENTS_BY_ID } from '@/features/game-engine/engine/engine';
import type { CampaignState } from '@/features/game-engine/types/campaign';
import { compress, decompress } from '@/shared/utils/saveCodec';
import { readSaveFile, SAVE_VERSION } from '@/shared/utils/saveFile';

const g = useGameStore;
/** The same text the Export button writes. */
const exported = (version = SAVE_VERSION) => JSON.stringify({ state: g.getState(), version });
const change = (fn: (d: any) => void) => {
  const d = JSON.parse(exported());
  fn(d);
  return JSON.stringify(d);
};

describe('importing a save file', () => {
  beforeAll(() => {
    g.getState().resetGame();
    g.getState().startNewGame({ firstName: 'Ñora', lastName: 'Cruz', nickname: 'Nor', honorific: 'Ms.' } as never, 'hard');
    g.getState().setPhase('presidency');
    g.getState().initPresidency();
    g.getState().ensureInstitutions();
    for (let i = 0; i < 6; i++) {
      for (let n = 0; g.getState().queue.length && n < 40; n++) {
        const id = g.getState().queue[0];
        g.getState().openCurrentEvent(id);
        const ev = EVENTS_BY_ID[id];
        if (ev.draft) g.getState().submitDraft(id, ev.draft.knobs.map(() => 0));
        else g.getState().choose(id, availableChoices(g.getState() as unknown as CampaignState, ev)[0].id);
        g.getState().dismissReport();
      }
      g.getState().endMonth();
    }
  });

  it('gives back exactly the game that was exported', () => {
    const text = exported();
    const r = readSaveFile(text);
    if (!r.ok) throw new Error(r.error);
    expect(JSON.parse(decompress(compress(r.json)))).toEqual(JSON.parse(text));
    expect(r.info).toMatchObject({ name: 'Ñora Cruz', where: 'In office', difficulty: 'Crisis Republic', date: g.getState().gameDate });
  });

  it('accepts a compressed save and a file that starts with a byte-order mark', () => {
    expect(readSaveFile(compress(exported())).ok).toBe(true);
    expect(readSaveFile(`\uFEFF${exported()}`).ok).toBe(true);
  });

  it('accepts a game still in the prologue', () => {
    expect(readSaveFile(change((d) => { d.state.phase = 'prologue'; d.state.government = null; d.state.economy = null; })).ok).toBe(true);
  });

  it.each([
    ['an empty file', () => ''],
    ['random text', () => 'hello'],
    ['a cut-off save', () => exported().slice(0, 5000)],
    ['other JSON', () => '{"hello":1}'],
    ['a list', () => '[]'],
    ['no player', () => change((d) => { d.state.player = null; })],
    ['an unknown phase', () => change((d) => { d.state.phase = 'constructor'; })],
    ['a broken economy', () => change((d) => { d.state.economy.gdp = 'lots'; })],
    ['no senators', () => change((d) => { delete d.state.government.senators; })],
    ['no version', () => change((d) => { delete d.version; })],
  ])('refuses %s', (_name, text) => {
    expect(readSaveFile(text()).ok).toBe(false);
  });

  it('explains a save from a newer version', () => {
    const r = readSaveFile(exported(SAVE_VERSION + 1));
    expect(!r.ok && r.error).toMatch(/newer version/);
  });

  it('matches the version the game writes', () => {
    expect(g.persist.getOptions().version).toBe(SAVE_VERSION);
  });
});
