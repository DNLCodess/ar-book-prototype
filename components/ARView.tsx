'use client';

import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MindARThree } from 'mind-ar/dist/mindar-image-three.prod.js';
import type { Manifest } from '@/lib/manifest';
import type { ARStatus } from '@/lib/status';
import { toNDC } from '@/lib/interaction';
import { withTimeout } from '@/lib/async';
import { loadPage, runTap, type LoadedPage } from '@/lib/ar/loadPage';
import { hitsModel } from '@/lib/ar/hit';
import { teardownMindAR } from '@/lib/ar/teardown';
import styles from '@/app/page.module.css';

interface Props {
  manifest: Manifest;
  /** Page audio keyed by targetIndex, already unlocked by the Start tap. */
  audio: Map<number, HTMLAudioElement>;
  onStatus: (s: ARStatus) => void;
}

/** MindAR's start() never settles if loading the targets or the tracker throws inside it. */
const START_TIMEOUT_MS = 20_000;

function pauseAll(audio: Map<number, HTMLAudioElement>) {
  audio.forEach((a) => a.pause());
}

function disposeObject(root: THREE.Object3D) {
  root.traverse((o) => {
    const mesh = o as THREE.Mesh;
    mesh.geometry?.dispose();
    const mats = Array.isArray(mesh.material) ? mesh.material : mesh.material ? [mesh.material] : [];
    mats.forEach((m) => {
      Object.values(m).forEach((v) => v instanceof THREE.Texture && v.dispose());
      m.dispose();
    });
  });
}

function cameraTrackEnded(video: HTMLVideoElement | null | undefined): boolean {
  const stream = video?.srcObject;
  return stream instanceof MediaStream && stream.getVideoTracks().every((t) => t.readyState === 'ended');
}

export default function ARView({ manifest, audio, onStatus }: Props) {
  // This component only ever renders in the browser (ssr: false), so reading the URL here is safe.
  const [debug] = useState(() => new URLSearchParams(window.location.search).has('debug'));
  const hostRef = useRef<HTMLDivElement>(null);
  const debugRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const host = hostRef.current!;
    // Each effect run gets its own element: a late-finishing, cancelled start (React StrictMode
    // mounts twice in dev) must only ever stop its own camera stream, never the live one.
    const container = document.createElement('div');
    container.style.cssText = 'position:absolute;inset:0;overflow:hidden';
    host.appendChild(container);
    let cancelled = false;
    let tornDown = false;

    const mindar = new MindARThree({
      container,
      imageTargetSrc: manifest.targets,
      maxTrack: 1,
      uiLoading: 'no',
      uiScanning: 'no',
      uiError: 'no',
    });
    const { renderer, scene, camera } = mindar;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    // Phones report DPR 3; rendering 9× the pixels competes with tracking for the GPU.
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    scene.add(new THREE.HemisphereLight(0xffffff, 0x444444, 1.5));
    const sun = new THREE.DirectionalLight(0xffffff, 1.5);
    sun.position.set(1, 2, 1);
    scene.add(sun);

    const pages = new Map<number, LoadedPage>();
    let visibleIndex: number | null = null;
    const loader = new GLTFLoader();

    const teardown = () => {
      if (tornDown) return;
      tornDown = true;
      teardownMindAR(mindar, container);
    };

    const fail = (status: 'camera-error' | 'interrupted', why: unknown) => {
      if (cancelled) return;
      console.warn(`[AR] ${status}:`, why instanceof Error ? why.message : String(why));
      pauseAll(audio);
      teardown();
      onStatus(status);
    };

    // Anchors and their found/lost handlers are created synchronously inside loadPage, so they
    // exist before start() and work even if a page is found before its model has loaded.
    manifest.pages.forEach((entry) => {
      const clip = audio.get(entry.targetIndex);
      loadPage(mindar, entry, loader, {
        onFound: () => {
          visibleIndex = entry.targetIndex;
          onStatus('tracking');
          if (clip && document.visibilityState === 'visible') {
            clip.currentTime = 0;
            clip.play().catch((e: unknown) => console.warn('[AR] audio blocked', e));
          }
        },
        onLost: () => {
          if (visibleIndex === entry.targetIndex) visibleIndex = null;
          clip?.pause();
          onStatus('lost');
        },
      }).then(
        (page) => {
          if (cancelled) disposeObject(page.root);
          else pages.set(entry.targetIndex, page);
        },
        (err: unknown) => console.error('[AR] page', entry.name, err),
      );
    });

    const clock = new THREE.Clock();
    let frames = 0;
    let fpsWindow = 0;
    const render = () => {
      const dt = clock.getDelta();
      if (debugRef.current) {
        frames++;
        fpsWindow += dt;
        if (fpsWindow >= 1) {
          debugRef.current.textContent = `${Math.round(frames / fpsWindow)} fps\npage: ${visibleIndex ?? '–'}`;
          frames = 0;
          fpsWindow = 0;
        }
      }
      for (const p of pages.values()) {
        p.mixer?.update(dt);
        const z = p.spin.update(dt);
        if (z !== null) p.root.rotation.z = z;
      }
      renderer.render(scene, camera);
    };

    const raycaster = new THREE.Raycaster();
    const onPointerDown = (e: PointerEvent) => {
      const visible = visibleIndex === null ? undefined : pages.get(visibleIndex);
      if (!visible) return;
      const ndc = toNDC(e.clientX, e.clientY, host.getBoundingClientRect());
      raycaster.setFromCamera(new THREE.Vector2(ndc.x, ndc.y), camera);
      if (hitsModel(raycaster.ray, visible.root)) runTap(visible);
    };
    host.addEventListener('pointerdown', onPointerDown);

    // Backgrounding: stop sound; on return, wake the camera or offer Retry if the OS ended it.
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') {
        pauseAll(audio);
        return;
      }
      if (tornDown || !mindar.video) return;
      if (cameraTrackEnded(mindar.video)) fail('interrupted', 'camera track ended while in background');
      else mindar.video.play().catch(() => undefined);
    };
    document.addEventListener('visibilitychange', onVisibility);

    const onContextLost = (e: Event) => {
      e.preventDefault();
      fail('interrupted', 'WebGL context lost');
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);

    onStatus('starting');
    withTimeout(mindar.start(), START_TIMEOUT_MS)
      .then(() => {
        if (cancelled) {
          teardown();
          return;
        }
        onStatus('scanning');
        clock.getDelta();
        renderer.setAnimationLoop(render);
      })
      .catch((err: unknown) => {
        if (cancelled) {
          teardown();
          return;
        }
        // MindAR rejects with no reason when getUserMedia fails (permission denied, no camera).
        // Anything else (targets/tracker failed to load, or the start timed out) is 'interrupted'.
        const cameraLive = mindar.video?.srcObject instanceof MediaStream && !cameraTrackEnded(mindar.video);
        fail(cameraLive ? 'interrupted' : 'camera-error', err);
      });

    if (debug) {
      (window as unknown as { __ar: unknown }).__ar = {
        pages,
        camera,
        host,
        audio,
        mindar,
        getVisible: () => (visibleIndex === null ? null : (pages.get(visibleIndex) ?? null)),
      };
    }

    return () => {
      cancelled = true;
      host.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('visibilitychange', onVisibility);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      pauseAll(audio);
      pages.forEach((p) => {
        p.mixer?.stopAllAction();
        disposeObject(p.root);
      });
      // If start() is still pending, its settle handler tears down (stopping the camera it opens).
      if (mindar.controller || !mindar.video) teardown();
    };
  }, [manifest, audio, onStatus, debug]);

  return (
    <>
      <div ref={hostRef} style={{ position: 'absolute', inset: 0, overflow: 'hidden', touchAction: 'none' }} />
      {debug && <div ref={debugRef} className={styles.debug} data-debug />}
    </>
  );
}
