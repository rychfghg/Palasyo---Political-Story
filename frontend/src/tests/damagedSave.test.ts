import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const KEY = 'palasyo-autosave';
const good = JSON.stringify({ state: { player: { firstName: 'Test' }, ledger: Array.from({ length: 200 }, (_, i) => ({ id: i, label: 'Spending' })) }, version: 2 });

describe('damaged saves', () => {
  let store: Map<string, string>;
  let full = false;

  beforeEach(() => {
    store = new Map();
    full = false;
    vi.resetModules(); // each test starts the game fresh
    vi.stubGlobal('localStorage', {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => {
        if (full) throw new Error('QuotaExceededError');
        store.set(k, v);
      },
      removeItem: (k: string) => void store.delete(k),
    });
  });
  afterEach(() => vi.unstubAllGlobals());

  it('loads a good save and reports nothing', async () => {
    const codec = await import('@/shared/utils/saveCodec');
    store.set(KEY, codec.compress(good));
    expect(codec.compressedStorage.getItem(KEY)).toBe(good);
    expect(codec.damagedSave()).toBeNull();
    expect(store.has(`${KEY}-damaged`)).toBe(false);
  });

  it('reports nothing when there is no save', async () => {
    const codec = await import('@/shared/utils/saveCodec');
    expect(codec.compressedStorage.getItem(KEY)).toBeNull();
    expect(codec.damagedSave()).toBeNull();
  });

  for (const [name, spoil] of [
    ['a cut-off save', (x: string) => x.slice(0, x.length / 2)],
    ['a save with changed characters', (x: string) => `${x.slice(0, 20)}\uC000\uC000${x.slice(22)}`],
    ['an old plain save that was cut off', () => good.slice(0, 500)],
    ['text that is not a save', () => '{"hello":1}'],
  ] as const)
    it(`keeps a copy of ${name}, even after the next autosave`, async () => {
      const codec = await import('@/shared/utils/saveCodec');
      const raw = spoil(codec.compress(good));
      store.set(KEY, raw);
      expect(codec.compressedStorage.getItem(KEY)).toBeNull();
      expect(codec.damagedSave()).toEqual({ raw, copied: true });
      codec.compressedStorage.setItem(KEY, good);
      expect(store.get(`${KEY}-damaged`)).toBe(raw);
    });

  it('still reports the damage when storage is full', async () => {
    const codec = await import('@/shared/utils/saveCodec');
    store.set(KEY, 'LZ1:broken');
    full = true;
    expect(codec.compressedStorage.getItem(KEY)).toBeNull();
    expect(codec.damagedSave()).toEqual({ raw: 'LZ1:broken', copied: false });
  });
});
