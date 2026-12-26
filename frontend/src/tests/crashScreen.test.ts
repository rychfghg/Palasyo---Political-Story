import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { CrashNotice, crashDetails, ErrorBoundary } from '@/shared/components/ui/ErrorBoundary';

describe('crash screen', () => {
  it('offers Reload, Export save, error details and the way back', () => {
    const html = renderToStaticMarkup(createElement(CrashNotice, { kind: 'screen', details: 'boom' }));
    for (const text of ['Reload', 'Export save', 'Copy error details', 'Main menu', 'boom']) expect(html).toContain(text);
  });

  it('remembers any thrown value as an error', () => {
    const error = new Error('broken');
    expect(ErrorBoundary.getDerivedStateFromError(error).error).toBe(error);
    expect(ErrorBoundary.getDerivedStateFromError('text').error?.message).toBe('text');
  });

  it('describes the error and where it happened, and stays short', () => {
    const error = new TypeError('x is undefined');
    error.stack = Array.from({ length: 50 }, (_, i) => `line ${i}`).join('\n');
    const text = crashDetails(error, '\n  at Headlines\n  at AgendaView', '/office');
    expect(text).toContain('/office');
    expect(text).toContain('TypeError: x is undefined');
    expect(text).toContain('at Headlines');
    expect(text.split('\n').length).toBeLessThan(25);
  });
});
