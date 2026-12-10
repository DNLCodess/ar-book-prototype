import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { hitsModel } from './hit';

// A thin "stick figure": two narrow bars forming an L, leaving empty space inside the bounding box.
function figure() {
  const root = new THREE.Group();
  const bar = (w: number, h: number, x: number, y: number) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.05), new THREE.MeshBasicMaterial());
    m.position.set(x, y, 0);
    root.add(m);
  };
  bar(0.05, 1, -0.5, 0); // vertical bar on the left
  bar(1, 0.05, 0, -0.5); // horizontal bar at the bottom
  root.updateMatrixWorld(true);
  return root;
}

const rayAt = (x: number, y: number) => new THREE.Ray(new THREE.Vector3(x, y, 5), new THREE.Vector3(0, 0, -1));

describe('hitsModel', () => {
  it('counts a tap in the empty space inside the model bounds as a hit', () => {
    expect(hitsModel(rayAt(0.1, 0.1), figure())).toBe(true);
  });
  it('counts a tap just outside the bounds (within padding) as a hit', () => {
    expect(hitsModel(rayAt(0.6, 0), figure())).toBe(true);
  });
  it('ignores a tap well away from the model', () => {
    expect(hitsModel(rayAt(2, 2), figure())).toBe(false);
  });
});
