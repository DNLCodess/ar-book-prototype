'use client';

import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MindARThree } from 'mind-ar/dist/mindar-image-three.prod.js';
import type { Manifest } from '@/lib/manifest';
import type { ARStatus } from '@/lib/status';
import { toNDC } from '@/lib/interaction';
import { loadPage, runTap, type LoadedPage } from '@/lib/ar/loadPage';
import { hitsModel } from '@/lib/ar/hit';

interface Props {
  manifest: Manifest;
  onStatus: (s: ARStatus) => void;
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

export default function ARView({ manifest, onStatus }: Props) {
  const hostRef = useRef<HTMLDivElement>(null);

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
        page.anchor.onTargetFound = () => {
          visible = page;
          onStatus('tracking');
        };
        page.anchor.onTargetLost = () => {
          if (visible === page) visible = null;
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
    const render = () => {
      const dt = clock.getDelta();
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
        console.error('[AR] start failed', err);
        if (!cancelled) onStatus('camera-error');
      });

    if (new URLSearchParams(window.location.search).has('debug')) {
      (window as unknown as { __ar: unknown }).__ar = { pages, camera, host, getVisible: () => visible };
    }

    return () => {
      cancelled = true;
      host.removeEventListener('pointerdown', onPointerDown);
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
  }, [manifest, onStatus]);

  return <div ref={hostRef} style={{ position: 'absolute', inset: 0, overflow: 'hidden', touchAction: 'none' }} />;
}
