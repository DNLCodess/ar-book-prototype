import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import type { GLTF, GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import type { MindARAnchor, MindARThree } from 'mind-ar/dist/mindar-image-three.prod.js';
import { loadPage, type PageHandlers } from './loadPage';
import type { PageEntry } from '@/lib/manifest';

const entry: PageEntry = { targetIndex: 0, name: 'p', model: '/m.glb', scale: 1, position: [0, 0, 0], rotation: [0, 0, 0], tap: { type: 'spin' } };

function fakes() {
  const anchors: MindARAnchor[] = [];
  const mindar = { addAnchor: (i: number) => { const a = { group: new THREE.Group(), targetIndex: i } as MindARAnchor; anchors.push(a); return a; } } as unknown as MindARThree;
  let resolveModel!: (g: GLTF) => void;
  const loader = { loadAsync: () => new Promise<GLTF>((r) => (resolveModel = r)) } as unknown as GLTFLoader;
  const gltf = { scene: new THREE.Group(), animations: [] } as unknown as GLTF;
  return { anchors, mindar, loader, finish: () => resolveModel(gltf) };
}

describe('loadPage', () => {
  it('reports found/lost for a page that is detected before its model has loaded', async () => {
    const { anchors, mindar, loader, finish } = fakes();
    const events: string[] = [];
    const handlers: PageHandlers = {
      onFound: (e, page) => events.push(`found ${e.targetIndex} loaded=${page !== null}`),
      onLost: (e) => events.push(`lost ${e.targetIndex}`),
    };
    const pending = loadPage(mindar, entry, loader, handlers);
    anchors[0].onTargetFound!();
    finish();
    const page = await pending;
    anchors[0].onTargetLost!();
    anchors[0].onTargetFound!();
    expect(events).toEqual(['found 0 loaded=false', 'lost 0', 'found 0 loaded=true']);
    expect(page.root.parent).toBe(anchors[0].group);
  });
});
