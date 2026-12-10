import { describe, expect, it } from 'vitest';
import { createPageAudio, unlockAudio, type AudioLike } from './audio';
import type { PageEntry } from './manifest';

class FakeAudio implements AudioLike {
  calls: string[] = [];
  currentTime = 0;
  muted = false;
  preload = '';
  constructor(public src: string, private rejectPlay = false) {}
  play() {
    this.calls.push(`play(muted=${this.muted})`);
    return this.rejectPlay ? Promise.reject(new Error('NotAllowedError')) : Promise.resolve();
  }
  pause() {
    this.calls.push('pause');
  }
}

const page = (targetIndex: number, audio?: string) =>
  ({ targetIndex, name: `p${targetIndex}`, model: '/m.glb', scale: 1, position: [0, 0, 0], rotation: [0, 0, 0], tap: { type: 'spin' }, audio }) as PageEntry;

describe('createPageAudio', () => {
  it('creates one preloaded element per page with audio, keyed by targetIndex', () => {
    const map = createPageAudio([page(0, '/a.wav'), page(1), page(2, '/c.wav')], (src) => new FakeAudio(src));
    expect([...map.keys()]).toEqual([0, 2]);
    expect(map.get(2)!.src).toBe('/c.wav');
    expect(map.get(0)!.preload).toBe('auto');
  });
});

describe('unlockAudio', () => {
  it('plays muted then pauses and unmutes each element', async () => {
    const a = new FakeAudio('/a.wav');
    await unlockAudio([a]);
    expect(a.calls).toEqual(['play(muted=true)', 'pause']);
    expect(a.muted).toBe(false);
    expect(a.currentTime).toBe(0);
  });

  it('swallows a rejected play and still unmutes', async () => {
    const a = new FakeAudio('/a.wav', true);
    await expect(unlockAudio([a])).resolves.toBeUndefined();
    expect(a.muted).toBe(false);
  });
});
