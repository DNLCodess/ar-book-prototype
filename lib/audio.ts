import type { PageEntry } from './manifest';

/** The slice of HTMLAudioElement this module uses (lets tests pass a fake). */
export interface AudioLike {
  src: string;
  currentTime: number;
  muted: boolean;
  preload: string;
  play(): Promise<void>;
  pause(): void;
}

export function createPageAudio<A extends AudioLike = HTMLAudioElement>(
  pages: PageEntry[],
  make: (src: string) => A = (src) => new Audio(src) as unknown as A,
): Map<number, A> {
  const map = new Map<number, A>();
  for (const p of pages) {
    if (!p.audio) continue;
    const a = make(p.audio);
    a.preload = 'auto';
    map.set(p.targetIndex, a);
  }
  return map;
}

/**
 * iOS Safari only lets an element play sound if play() was first called during a user gesture.
 * Call this synchronously inside the Start tap handler: every play() starts within the gesture,
 * muted so nothing is heard, then each element is paused, rewound and unmuted.
 */
export async function unlockAudio(audios: Iterable<AudioLike>): Promise<void> {
  const list = [...audios];
  const plays = list.map((a) => {
    a.muted = true;
    return a.play().catch(() => undefined);
  });
  await Promise.all(plays);
  for (const a of list) {
    a.pause();
    a.currentTime = 0;
    a.muted = false;
  }
}
