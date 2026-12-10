interface VideoLike {
  srcObject: unknown;
}

/** The parts of MindARThree (and its renderer) that teardown touches; lets tests pass a fake. */
export interface MindARLike {
  video?: VideoLike | null;
  stop: () => void;
  controller?: { dispose: () => void; worker?: { terminate: () => void } };
  renderer: { setAnimationLoop: (cb: null) => void; dispose: () => void; forceContextLoss: () => void };
}

interface ContainerLike {
  querySelector: (sel: 'video') => VideoLike | null;
  remove: () => void;
}

/**
 * Fully releases one MindAR instance. MindAR's own stop() leaves its tracking worker, GPU tensors,
 * the WebGL context and a bound window 'resize' listener behind (that listener throws if start
 * failed; it returns early once `video` is unset). Safe whether start() succeeded, failed or never
 * finished.
 */
export function teardownMindAR(mindar: MindARLike, container: ContainerLike): void {
  mindar.renderer.setAnimationLoop(null);
  const video = mindar.video ?? container.querySelector('video');
  if (mindar.controller) {
    try {
      mindar.stop();
    } catch (e) {
      console.warn('[AR] stop failed', e);
    }
    mindar.controller.dispose();
    mindar.controller.worker?.terminate();
  }
  const stream = video?.srcObject as { getTracks?: () => { stop: () => void }[] } | null | undefined;
  stream?.getTracks?.().forEach((t) => t.stop());
  mindar.video = null;
  mindar.renderer.dispose();
  mindar.renderer.forceContextLoss();
  container.remove();
}
