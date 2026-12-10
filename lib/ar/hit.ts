import * as THREE from 'three';

const box = new THREE.Box3();
const size = new THREE.Vector3();

/**
 * Forgiving tap test: hits anywhere inside the model's world bounding box, padded by
 * `padding` × its largest dimension. Thin models (stick figures, tails) are otherwise very hard to tap.
 */
export function hitsModel(ray: THREE.Ray, root: THREE.Object3D, padding = 0.15): boolean {
  box.setFromObject(root);
  if (box.isEmpty()) return false;
  box.getSize(size);
  box.expandByScalar(Math.max(size.x, size.y, size.z) * padding);
  return ray.intersectsBox(box);
}
