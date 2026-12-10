import * as THREE from 'three';
import type { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import type { MindARAnchor, MindARThree } from 'mind-ar/dist/mindar-image-three.prod.js';
import type { PageEntry } from '@/lib/manifest';
import { SpinTween } from '@/lib/interaction';

export interface LoadedPage {
  entry: PageEntry;
  anchor: MindARAnchor;
  root: THREE.Object3D;
  mixer: THREE.AnimationMixer | null;
  actions: Map<string, THREE.AnimationAction>;
  idle: THREE.AnimationAction | null;
  spin: SpinTween;
}

export interface PageHandlers {
  /** `page` is null if the target was found before its model finished loading. */
  onFound: (entry: PageEntry, page: LoadedPage | null) => void;
  onLost: (entry: PageEntry) => void;
}

/**
 * Creates the anchor for a page (synchronously, so it exists before mindar.start()), attaches the
 * found/lost handlers straight away, then loads the model onto it with its idle animation playing.
 */
export async function loadPage(
  mindar: MindARThree,
  entry: PageEntry,
  loader: GLTFLoader,
  handlers: PageHandlers,
): Promise<LoadedPage> {
  const anchor = mindar.addAnchor(entry.targetIndex);
  let loaded: LoadedPage | null = null;
  anchor.onTargetFound = () => handlers.onFound(entry, loaded);
  anchor.onTargetLost = () => handlers.onLost(entry);

  const gltf = await loader.loadAsync(entry.model);

  // Wrap the model so the spin (around the page's normal once rotated upright) doesn't fight
  // the manifest's base rotation.
  const root = new THREE.Group();
  root.add(gltf.scene);
  gltf.scene.scale.setScalar(entry.scale);
  gltf.scene.position.set(...entry.position);
  gltf.scene.rotation.set(...entry.rotation);
  anchor.group.add(root);

  const actions = new Map<string, THREE.AnimationAction>();
  let mixer: THREE.AnimationMixer | null = null;
  let idle: THREE.AnimationAction | null = null;
  if (gltf.animations.length > 0) {
    mixer = new THREE.AnimationMixer(gltf.scene);
    gltf.animations.forEach((clip, i) => actions.set(clip.name || `clip${i}`, mixer!.clipAction(clip)));
    const idleClip = entry.animation ? gltf.animations.find((c) => c.name === entry.animation) : gltf.animations[0];
    if (!idleClip) console.warn(`[AR] page "${entry.name}": animation "${entry.animation}" not found`);
    idle = mixer.clipAction(idleClip ?? gltf.animations[0]);
    idle.play();
  }

  loaded = { entry, anchor, root, mixer, actions, idle, spin: new SpinTween(1) };
  return loaded;
}

/** Runs the page's tap action. */
export function runTap(page: LoadedPage): void {
  const { tap } = page.entry;
  if (tap.type === 'spin') {
    page.spin.start(page.root.rotation.z);
    return;
  }
  const action = page.actions.get(tap.clip);
  if (!action || !page.mixer) {
    console.warn(`[AR] page "${page.entry.name}": tap clip "${tap.clip}" not found, spinning instead`);
    page.spin.start(page.root.rotation.z);
    return;
  }
  if (action.isRunning()) return;
  action.reset().setLoop(THREE.LoopOnce, 1);
  action.clampWhenFinished = true;
  if (page.idle && page.idle !== action) action.crossFadeFrom(page.idle, 0.2, false);
  action.play();
  const mixer = page.mixer;
  const onFinished = (e: { action: THREE.AnimationAction }) => {
    if (e.action !== action) return;
    mixer.removeEventListener('finished', onFinished);
    if (page.idle && page.idle !== action) {
      page.idle.reset().play();
      page.idle.crossFadeFrom(action, 0.3, false);
    }
  };
  mixer.addEventListener('finished', onFinished);
}
