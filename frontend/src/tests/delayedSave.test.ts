import { afterEach, describe, expect, it, vi } from 'vitest';
import { batchedStorage, discardPendingSaves, flushSaves } from '@/shared/utils/saveCodec';

afterEach(() => {
  discardPendingSaves();
  vi.unstubAllGlobals();
});

describe('delayed saves', () => {
  it('do not crash when they run without a browser, as after a test file has ended', () => {
    vi.stubGlobal('localStorage', undefined);
    vi.stubGlobal('window', undefined);
    batchedStorage.setItem('late-save', '{}');
    expect(() => flushSaves()).not.toThrow();
  });

  it('still warn the player when the browser cannot store the save', () => {
    const dispatchEvent = vi.fn();
    vi.stubGlobal('localStorage', { setItem: () => { throw new Error('full'); } });
    vi.stubGlobal('window', { dispatchEvent });
    batchedStorage.setItem('late-save', '{}');
    flushSaves();
    expect(dispatchEvent).toHaveBeenCalledOnce();
    expect(dispatchEvent.mock.calls[0][0].type).toBe('palasyo-save-failed');
  });
});
