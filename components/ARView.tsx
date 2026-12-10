'use client';

import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { MindARThree } from 'mind-ar/dist/mindar-image-three.prod.js';
import type { ARStatus } from '@/lib/status';

interface Props {
  onStatus: (s: ARStatus) => void;
}

function stopCamera(container: HTMLElement) {
  const video = container.querySelector('video');
  const stream = video?.srcObject;
  if (stream instanceof MediaStream) stream.getTracks().forEach((t) => t.stop());
}

export default function ARView({ onStatus }: Props) {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    // Each effect run gets its own element: a late-finishing, cancelled start (React StrictMode
    // mounts twice in dev) must only ever stop its own camera stream, never the live one.
    const container = document.createElement('div');
    container.style.cssText = 'position:absolute;inset:0;overflow:hidden';
    containerRef.current!.appendChild(container);
    let cancelled = false;
    let started = false;

    const mindar = new MindARThree({
      container,
      imageTargetSrc: '/targets/band.mind',
      maxTrack: 1,
      uiLoading: 'no',
      uiScanning: 'no',
      uiError: 'no',
    });
    const { renderer, scene, camera } = mindar;

    const anchor = mindar.addAnchor(0);
    const cube = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.5, 0.5), new THREE.MeshNormalMaterial());
    anchor.group.add(cube);
    anchor.onTargetFound = () => onStatus('tracking');
    anchor.onTargetLost = () => onStatus('lost');

    onStatus('starting');
    mindar
      .start()
      .then(() => {
        started = true;
        if (cancelled) {
          mindar.stop();
          stopCamera(container);
          container.remove();
          return;
        }
        onStatus('scanning');
        renderer.setAnimationLoop(() => renderer.render(scene, camera));
      })
      .catch((err: unknown) => {
        console.error('[AR] start failed', err);
        if (!cancelled) onStatus('camera-error');
      });

    return () => {
      cancelled = true;
      renderer.setAnimationLoop(null);
      if (started) mindar.stop();
      stopCamera(container);
      cube.geometry.dispose();
      renderer.dispose();
      if (started) container.remove();
    };
  }, [onStatus]);

  return <div ref={containerRef} style={{ position: 'absolute', inset: 0, overflow: 'hidden' }} />;
}
