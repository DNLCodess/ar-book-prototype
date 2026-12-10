'use client';

import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MindARThree } from 'mind-ar/dist/mindar-image-three.prod.js';
import type { Manifest } from '@/lib/manifest';
import type { ARStatus } from '@/lib/status';
import { toNDC } from '@/lib/interaction';
import { loadPage, runTap, type LoadedPage } from '@/lib/ar/loadPage';
import { hitsModel } from '@/lib/ar/hit';
import styles from '@/app/page.module.css';

interface Props {
  manifest: Manifest;
  /** Page audio keyed by targetIndex, already unlocked by the Start tap. */
  audio: Map<number, HTMLAudioElement>;
  onStatus: (s: ARStatus) => void;
}

function pauseAll(audio: Map<number, HTMLAudioElement>) {
  audio.forEach((a) => a.pause());
}

function stopCamera(container: HTMLElement) {
  const video = container.querySelector('video');
  const stream = video?.srcObject;
  if (stream instanceof MediaStream) stream.getTracks().forEach((t) => t.stop());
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
    let started = false;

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
    scene.add(new THREE.HemisphereLight(0xffffff, 0x444444, 1.5));
    const sun = new THREE.DirectionalLight(0xffffff, 1.5);
    sun.position.set(1, 2, 1);
    scene.add(sun);

    const pages: LoadedPage[] = [];
    let visible: LoadedPage | null = null;
    const loader = new GLTFLoader();

    // Anchors must exist before start(); models fill in as they load.
    const loading = Promise.allSettled(
      manifest.pages.map(async (entry) => {
        const page = await loadPage(mindar, entry, loader);
        if (cancelled) return;
        const clip = audio.get(entry.targetIndex);
        page.anchor.onTargetFound = () => {
          visible = page;
          onStatus('tracking');
          if (clip && document.visibilityState === 'visible') {
            clip.currentTime = 0;
            clip.play().catch((e: unknown) => console.warn('[AR] audio blocked', e));
          }
        };
        page.anchor.onTargetLost = () => {
          if (visible === page) visible = null;
          clip?.pause();
          onStatus('lost');
        };
        pages.push(page);
      }),
    ).then((results) =>
      results.forEach((r, i) => {
        if (r.status === 'rejected') console.error('[AR] page', manifest.pages[i].name, r.reason);
      }),
    );

    const clock = new THREE.Clock();
    let frames = 0;
    let fpsWindow = 0;
    const render = () => {
      const dt = clock.getDelta();
      if (debugRef.current) {
        frames++;
        fpsWindow += dt;
        if (fpsWindow >= 1) {
          debugRef.current.textContent = `${Math.round(frames / fpsWindow)} fps\npage: ${visible ? visible.entry.targetIndex : '–'}`;
          frames = 0;
          fpsWindow = 0;
        }
      }
      for (const p of pages) {
        p.mixer?.update(dt);
        const z = p.spin.update(dt);
        if (z !== null) p.root.rotation.z = z;
      }
      renderer.render(scene, camera);
    };

    const raycaster = new THREE.Raycaster();
    const onPointerDown = (e: PointerEvent) => {
      if (!visible) return;
      const ndc = toNDC(e.clientX, e.clientY, host.getBoundingClientRect());
      raycaster.setFromCamera(new THREE.Vector2(ndc.x, ndc.y), camera);
      if (hitsModel(raycaster.ray, visible.root)) runTap(visible);
    };
    host.addEventListener('pointerdown', onPointerDown);

    // Don't keep playing behind the lock screen or another tab.
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') pauseAll(audio);
    };
    document.addEventListener('visibilitychange', onVisibility);

    onStatus('starting');
    // loadPage() calls addAnchor() synchronously before its first await, so every anchor exists
    // by now and the camera can start while the models are still downloading.
    void loading;
    mindar
      .start()
      .then(() => {
        if (cancelled) {
          mindar.stop();
          stopCamera(container);
          container.remove();
          return;
        }
        started = true;
        onStatus('scanning');
        clock.getDelta();
        renderer.setAnimationLoop(render);
      })
      .catch((err: unknown) => {
        // MindAR rejects with no reason when getUserMedia fails (permission denied, no camera).
        if (!cancelled) onStatus('camera-error');
        console.warn('[AR] start failed:', err instanceof Error ? err.message : String(err));
      });

    if (debug) {
      (window as unknown as { __ar: unknown }).__ar = { pages, camera, host, audio, getVisible: () => visible };
    }

    return () => {
      cancelled = true;
      host.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('visibilitychange', onVisibility);
      pauseAll(audio);
      renderer.setAnimationLoop(null);
      if (started) {
        mindar.stop();
        stopCamera(container);
        container.remove();
      }
      pages.forEach((p) => {
        p.mixer?.stopAllAction();
        disposeObject(p.root);
      });
      renderer.dispose();
    };
  }, [manifest, audio, onStatus, debug]);

  return (
    <>
      <div ref={hostRef} style={{ position: 'absolute', inset: 0, overflow: 'hidden', touchAction: 'none' }} />
      {debug && <div ref={debugRef} className={styles.debug} data-debug />}
    </>
  );
}
