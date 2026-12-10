import { describe, expect, it } from 'vitest';
import { needsRetry, statusMessage } from './status';

describe('statusMessage', () => {
  it.each([
    ['starting', 'Starting camera…'],
    ['scanning', 'Point your camera at a page — hold about 30 cm away, in good light.'],
    ['lost', 'Page lost — point the camera back at the page.'],
    ['camera-error', 'Camera unavailable. Allow camera access for this site in your browser settings, then tap Retry.'],
    ['interrupted', 'AR stopped — check your connection, then tap Retry.'],
  ] as const)('%s shows the spec copy', (status, text) => {
    expect(statusMessage(status)).toBe(text);
  });

  it('offers Retry for both failure states only', () => {
    expect(needsRetry('camera-error')).toBe(true);
    expect(needsRetry('interrupted')).toBe(true);
    expect(needsRetry('lost')).toBe(false);
  });

  it('shows nothing while tracking', () => {
    expect(statusMessage('tracking')).toBeNull();
  });
});
