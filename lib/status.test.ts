import { describe, expect, it } from 'vitest';
import { statusMessage } from './status';

describe('statusMessage', () => {
  it.each([
    ['starting', 'Starting camera…'],
    ['scanning', 'Point your camera at a page — hold about 30 cm away, in good light.'],
    ['lost', 'Page lost — point the camera back at the page.'],
    ['camera-error', 'Camera unavailable. Allow camera access for this site in your browser settings, then tap Retry.'],
  ] as const)('%s shows the spec copy', (status, text) => {
    expect(statusMessage(status)).toBe(text);
  });

  it('shows nothing while tracking', () => {
    expect(statusMessage('tracking')).toBeNull();
  });
});
