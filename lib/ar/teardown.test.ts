import { describe, expect, it } from 'vitest';
import { teardownMindAR, type MindARLike } from './teardown';

function fake(withController = true) {
  const calls: string[] = [];
  const track = { stop: () => calls.push('track.stop') };
  const video = { srcObject: { getTracks: () => [track] } };
  const container = { querySelector: () => video, remove: () => calls.push('container.remove') };
  const mindar: MindARLike = {
    video: video as unknown as MindARLike['video'],
    stop: () => calls.push('mindar.stop'),
    controller: withController
      ? { dispose: () => calls.push('controller.dispose'), worker: { terminate: () => calls.push('worker.terminate') } }
      : undefined,
    renderer: { setAnimationLoop: () => calls.push('loop.off'), dispose: () => calls.push('renderer.dispose'), forceContextLoss: () => calls.push('contextLoss') },
  };
  return { calls, mindar, container };
}

describe('teardownMindAR', () => {
  it('releases camera, worker, GPU context and the resize listener after a successful start', () => {
    const { calls, mindar, container } = fake();
    teardownMindAR(mindar, container);
    // MindAR's bound window resize listener is never removed; it returns early only when video is unset.
    expect(mindar.video).toBeNull();
    expect(calls).toEqual(['loop.off', 'mindar.stop', 'controller.dispose', 'worker.terminate', 'track.stop', 'renderer.dispose', 'contextLoss', 'container.remove']);
  });

  it('still stops the camera and disables the resize listener when start failed before the controller existed', () => {
    const { calls, mindar, container } = fake(false);
    teardownMindAR(mindar, container);
    expect(mindar.video).toBeNull();
    expect(calls).toEqual(['loop.off', 'track.stop', 'renderer.dispose', 'contextLoss', 'container.remove']);
  });
});
