# AR Book Prototype Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A mobile-web AR demo. Tap Start, point the phone at one of the sample target pages, and an animated GLB with a sound clip appears anchored to it. Tapping the model spins it. It's deployed to Vercel with a QR code.

**Architecture:** Next.js App Router shell (Start screen + overlays) with one client-only `ARView` component, loaded through `next/dynamic({ ssr: false })`. It owns a `MindARThree` instance and a plain Three.js scene. Content comes from `public/pages.json`. Pure logic (manifest parsing, tap coordinates, spin tween, status messages) lives in `lib/` and is unit-tested with Vitest. Camera and tracking are verified by hand on devices.

**Tech Stack:** Next.js 16 (App Router) + TypeScript, `mind-ar@1.2.5`, `three@0.160.1` (pinned), Vitest, Vercel, `qrcode`.

**Spec:** [`docs/superpowers/specs/2026-12-10-ar-book-prototype-design.md`](../specs/2026-12-10-ar-book-prototype-design.md). The user-facing explanation is in [`docs/build-walkthrough.md`](../../build-walkthrough.md).

## Global Constraints

- HTTPS for every camera test on a phone. Never test the camera over plain HTTP on a LAN IP.
- MindAR/Three code must never run on the server. Import it only inside `components/ARView.tsx`, which is loaded with `ssr: false`.
- Import path: `mind-ar/dist/mindar-image-three.prod.js` (it imports `three` and `three/addons/renderers/CSS3DRenderer.js`). Pin `three` to exactly `0.160.1`.
- `maxTrack: 1` (one page at a time).
- Each GLB is under 3 MB.
- The repo is public, so assets must be CC0, CC-BY (credited), MIT, or self-made. Record each one in `ASSETS.md`. Credits also appear on the Start screen.
- iOS audio is unlocked inside the Start button's click handler, before `mindarThree.start()`.
- Targets: MindAR's prebuilt `band.mind` (2 targets: bear, raccoon, from the MIT-licensed mind-ar-js repo). Confirm the index order on a device in Task 4.
- Findings are labelled "sample targets only". They are not the exit decision.
- Hosting: the user's personal GitHub (`gh` is logged in as the user) with a **public** repo, and the user's personal Vercel account.

## Review Focus

1. **React StrictMode double-mount in dev:** `ARView` must not start two MindAR instances or two camera streams. A start that has been cancelled must stop cleanly. (Task 4: cancelled-flag guard; manual check that dev shows one canvas.)
2. **Camera permission denied or no camera:** show the camera-error message with Retry, not a blank or black screen. (Task 8: `statusMessage('camera-error')` test + manual deny test.)
3. **One page's asset fails to load (404 or corrupt GLB/audio):** the other pages still work, and the failure is logged with the page name. (Task 7: per-page try/catch; manual test with a broken path.)
4. **Manifest with a bad entry (missing `model`, non-integer or duplicate `targetIndex`):** a clear error naming the field, not a crash deep inside Three.js. (Task 2 tests.)
5. **App backgrounded or tab switched while a page is tracked:** audio stops and doesn't stay playing behind the lock screen. (Task 8: `visibilitychange` → pause all; manual check.)

---

### Task 1: Scaffold the project, dependencies, git

**Files:**
- Create (via create-next-app): `package.json`, `app/layout.tsx`, `app/page.tsx`, `tsconfig.json`, `next.config.ts`
- Create: `vitest.config.ts`, `types/mind-ar.d.ts`, `.gitignore` (from scaffold)

**Interfaces:**
- Produces: `npm run dev`, `npm run build`, `npm test` (Vitest, `lib/**/*.test.ts`). A module declaration for `mind-ar/dist/mindar-image-three.prod.js` exporting `MindARThree` with `constructor(opts: { container: HTMLElement; imageTargetSrc: string; maxTrack?: number; uiLoading?: string; uiScanning?: string; uiError?: string; filterMinCF?: number; filterBeta?: number })`, `renderer: THREE.WebGLRenderer`, `scene: THREE.Scene`, `camera: THREE.PerspectiveCamera`, `addAnchor(i: number): { group: THREE.Group; onTargetFound?: () => void; onTargetLost?: () => void }`, `start(): Promise<void>`, `stop(): void`.

- [ ] **Step 1:** `git init` in `/Users/mac/Developer/ar`. Run `npx create-next-app@latest . --ts --app --eslint --no-tailwind --no-src-dir --import-alias "@/*" --use-npm` (keep the existing `docs/`; if the tool refuses a non-empty dir, scaffold in a temp dir and move the files in).
- [ ] **Step 2:** `npm install mind-ar@1.2.5 three@0.160.1 qrcode` and `npm install -D @types/three@0.160.0 @types/qrcode vitest`.
  Expected: success. **If `canvas` fails to build:** retry with `npm install --omit=optional`. If it still fails, switch to the CDN fallback: load `https://cdn.jsdelivr.net/npm/mind-ar@1.2.5/dist/mindar-image-three.prod.js` as an ES module with an import map pointing `three` to `https://cdn.jsdelivr.net/npm/three@0.160.1/build/three.module.js` and `three/addons/` to `https://cdn.jsdelivr.net/npm/three@0.160.1/examples/jsm/`. Record which path was taken in the commit message.
- [ ] **Step 3:** Add `"test": "vitest run"` to scripts, plus `vitest.config.ts` (environment `node`, include `lib/**/*.test.ts`, alias `@` → root). Write `types/mind-ar.d.ts` per Interfaces.
- [ ] **Step 4:** Verify: `npm run build` succeeds, and `npm test` reports "No test files found" (exit is fine for now) or passes once a test exists.
- [ ] **Step 5:** Commit: `chore: scaffold Next.js app with mind-ar and three`.

### Task 2: Manifest types and parser

**Files:**
- Create: `lib/manifest.ts`, `lib/manifest.test.ts`

**Interfaces:**
- Produces:
  ```ts
  type TapAction = { type: 'spin' } | { type: 'animation'; clip: string };
  interface PageEntry { targetIndex: number; name: string; model: string; scale: number;
    position: [number, number, number]; rotation: [number, number, number];
    animation?: string; tap: TapAction; audio?: string; }
  interface Manifest { targets: string; pages: PageEntry[]; }
  function parseManifest(raw: unknown): Manifest   // throws ManifestError
  class ManifestError extends Error {}
  async function loadManifest(url = '/pages.json'): Promise<Manifest>
  ```

- [ ] **Step 1: Write failing tests** in `lib/manifest.test.ts`:
  - `parses a minimal page and applies defaults`: input `{targets:'/t.mind',pages:[{targetIndex:0,model:'/m.glb'}]}` → `scale 1`, `position [0,0,0]`, `rotation [0,0,0]`, `tap {type:'spin'}`, `name 'Page 1'`, `animation undefined`, `audio undefined`.
  - `keeps provided fields`: `scale 0.3`, `tap {type:'animation',clip:'Run'}`, `audio '/a.wav'` are preserved.
  - `rejects missing model`: throws `ManifestError` with a message containing `pages[0].model`.
  - `rejects non-integer targetIndex`: `targetIndex: 1.5` → message contains `pages[0].targetIndex`.
  - `rejects duplicate targetIndex`: two entries with index 0 → message contains `duplicate targetIndex 0`.
  - `rejects missing targets or empty pages`: messages contain `targets` / `pages`.
  - `rejects animation tap without clip`: message contains `pages[0].tap.clip`.
- [ ] **Step 2:** `npm test` → FAIL (module not found).
- [ ] **Step 3:** Implement `parseManifest` (hand-written validation, no schema library), `ManifestError`, and `loadManifest` (fetch → `res.ok` check → `parseManifest`).
- [ ] **Step 4:** `npm test` → all pass.
- [ ] **Step 5:** Commit: `feat: manifest parser with validation and defaults`.

### Task 3: Pure interaction helpers

**Files:**
- Create: `lib/interaction.ts`, `lib/interaction.test.ts`

**Interfaces:**
- Produces:
  ```ts
  function toNDC(clientX: number, clientY: number, rect: {left:number;top:number;width:number;height:number}): {x:number;y:number}
  class SpinTween { constructor(durationSec = 1); start(fromY: number): void; update(dt: number): number | null; get active(): boolean }
  ```
  `update` returns the new Y rotation while active and `null` when idle. It eases (easeInOutCubic) from `fromY` to `fromY + 2π`. Calling `start` while active is ignored.

- [ ] **Step 1: Write failing tests:**
  - `toNDC centre → {x:0,y:0}`; `top-left corner → {x:-1,y:1}`; `bottom-right → {x:1,y:-1}`; works with a non-zero `rect.left/top`.
  - `SpinTween idle returns null`; `after start(0), update(0.5) ≈ π (±0.01)`; `update(1.0) total returns 2π and active becomes false`; `start while active does not restart` (after `start(0); update(0.5); start(5)`, the next `update(0.5)` returns `≈ 2π`).
- [ ] **Step 2:** `npm test` → FAIL.
- [ ] **Step 3:** Implement both.
- [ ] **Step 4:** `npm test` → PASS.
- [ ] **Step 5:** Commit: `feat: tap NDC conversion and spin tween`.

### Task 4: Start screen + client-only ARView with a cube on target 0

**Files:**
- Create: `components/ARView.tsx`, `components/StartScreen.tsx`, `app/page.module.css`
- Modify: `app/page.tsx`, `app/layout.tsx` (title "AR Book Prototype", viewport `width=device-width, initial-scale=1, viewport-fit=cover`), `app/globals.css` (full-height, black body, no scroll)
- Add: `public/targets/band.mind`, `public/targets/src/bear.png`, `public/targets/src/raccoon.png` (download from `https://raw.githubusercontent.com/hiukim/mind-ar-js/master/examples/image-tracking/assets/band-example/`)

**Interfaces:**
- Consumes: `MindARThree` typing (Task 1).
- Produces: `ARView` props: `{ onStatus: (s: ARStatus) => void; manifest?: Manifest; debug?: boolean }`, where `type ARStatus = 'starting' | 'scanning' | 'tracking' | 'lost' | 'camera-error'` (export the type from `lib/status.ts`, created here as a type-only file and extended in Task 8). `app/page.tsx` state: `'idle' | 'running'`. Start's click handler sets `running`.

- [ ] **Step 1:** Download the three target files. Check that `band.mind` is about 1.5 MB.
- [ ] **Step 2:** `StartScreen`: title, one-sentence instructions, a Start button, and the note "Your browser will ask for camera access." `app/page.tsx` swaps to `ARView` (loaded with `dynamic(() => import('@/components/ARView'), { ssr: false })`) when Start is tapped.
- [ ] **Step 3:** `ARView` in `useEffect`: create `MindARThree({ container, imageTargetSrc: '/targets/band.mind', maxTrack: 1, uiScanning: 'no', uiLoading: 'no' })`, `addAnchor(0)`, add a 0.5-unit `MeshNormalMaterial` cube to `anchor.group`, `await start()`, `setAnimationLoop(render)`. Use a `cancelled` flag. If unmount happens before `start()` resolves, call `stop()` right after it resolves. Cleanup: `setAnimationLoop(null)`, `mindarThree.stop()`, stop every track on `container.querySelector('video')?.srcObject`, `renderer.dispose()`. Catch a `start()` rejection → `onStatus('camera-error')`.
- [ ] **Step 4:** Verify on desktop: `npm run dev`, open `http://localhost:3000` in Chrome with a webcam, tap Start, and hold `bear.png` (shown on a phone) up to the camera. The cube appears on it. Also hold up `raccoon.png` with temporary `addAnchor(1)` to record which index is which. Write the result in the commit message. Dev mode shows exactly one canvas (StrictMode check), and navigating away turns the camera light off.
- [ ] **Step 5:** `npm run build` passes. Commit: `feat: start screen and ARView with cube on target 0`.

### Task 5: Deploy (GitHub public repo + Vercel)

**Files:** none new.

- [ ] **Step 1:** `gh repo create ar-book-prototype --public --source . --push`. **Confirm the repo name with the user before running.** This publishes the code publicly.
- [ ] **Step 2:** `vercel link` then `vercel --prod` (or import the repo in the Vercel dashboard so pushes to `main` deploy automatically). If the Vercel CLI isn't logged in, ask the user to run `vercel login`.
- [ ] **Step 3:** Verify: the `https://…vercel.app` URL opens on the user's iPhone (Safari) and Android (Chrome), the camera prompt appears, and the cube appears on the bear target. **The user does this check.** Record the URL in `README.md`.
- [ ] **Step 4:** Commit README: `docs: add deployed URL`.

### Task 6: Assets (models, audio, licences)

**Files:**
- Create: `public/models/fox.glb`, `public/models/cesium-man.glb` (or equivalent animated, redistributable GLBs from `KhronosGroup/glTF-Sample-Assets`, licence read from each model's README), `scripts/gen-audio.mjs`, `public/audio/page0.wav`, `public/audio/page1.wav`, `ASSETS.md`, `public/pages.json`

**Interfaces:**
- Produces: `public/pages.json` that passes `parseManifest`, with `targets: '/targets/band.mind'`, one entry per target index (0 and 1), each with `model`, `scale`, `animation` (a clip name that exists in the GLB), `tap`, `audio`. Page 0 uses `tap: spin`, page 1 uses `tap: animation` with a second clip if the model has one, otherwise spin.

- [ ] **Step 1:** Download the GLBs. For each one, check the size is under 3 MB (`ls -l`), list the clip names (a small node script using `@gltf-transform/core` or reading the JSON chunk), and read the licence in the asset's README.
- [ ] **Step 2:** `scripts/gen-audio.mjs`: writes two 16-bit mono 44.1 kHz WAV files (~1.5 s each: a two-note chime, with different pitches per page and a short fade-out) using only Node built-ins. They're self-made, so there's no licence concern. Run it: `node scripts/gen-audio.mjs`.
- [ ] **Step 3:** Write `ASSETS.md` with a table: file, source URL, author, licence, size, required credit text. Include the MindAR target files (MIT, hiukim/mind-ar-js).
- [ ] **Step 4:** Write `public/pages.json`. Add `lib/manifest.test.ts` case `real pages.json parses` (read the file from disk with `fs` and call `parseManifest`). `npm test` → PASS.
- [ ] **Step 5:** Commit: `feat: sample models, generated audio, pages.json, asset licences`.

### Task 7: Manifest-driven anchors, models, animation, tap

**Files:**
- Create: `lib/ar/loadPage.ts`
- Modify: `components/ARView.tsx`

**Interfaces:**
- Consumes: `loadManifest`, `PageEntry` (Task 2); `toNDC`, `SpinTween` (Task 3).
- Produces:
  ```ts
  interface LoadedPage { entry: PageEntry; anchor: ReturnType<MindARThree['addAnchor']>; root: THREE.Object3D;
    mixer: THREE.AnimationMixer | null; actions: Map<string, THREE.AnimationAction>; spin: SpinTween; }
  async function loadPage(mindar: MindARThree, entry: PageEntry, loader: GLTFLoader): Promise<LoadedPage>
  ```
  `ARView` keeps `pages: LoadedPage[]` and `visibleIndex: number | null` (set in `onTargetFound`/`onTargetLost`; used in Task 8).

- [ ] **Step 1:** `page.tsx` loads the manifest after Start (`loadManifest()`) and passes it to `ARView`. A `ManifestError` is shown as on-screen text.
- [ ] **Step 2:** `loadPage`: `addAnchor(entry.targetIndex)`, `GLTFLoader.loadAsync(entry.model)`, apply scale/position/rotation to the root, add it to `anchor.group`, create a mixer if `gltf.animations.length`, map the clips by name, and play `entry.animation ?? first clip` looping.
- [ ] **Step 3:** `ARView`: replace the cube. Add `HemisphereLight(0xffffff, 0x444444, 1.5)` + `DirectionalLight(0xffffff, 1.5)` at `(1,2,1)`. Run all anchors through `Promise.allSettled(manifest.pages.map(loadPage))`. Log rejected pages with `console.error('[AR] page', name, err)` and keep the rest (Review Focus 3). Set `renderer.outputColorSpace = SRGBColorSpace`.
- [ ] **Step 4:** Render loop: `dt = clock.getDelta()`. Each page: `mixer?.update(dt)`, and if `spin.update(dt)` isn't null, set `root.rotation.y` to it.
- [ ] **Step 5:** Tap: `pointerdown` on the container → `toNDC` → `raycaster.setFromCamera` → `intersectObject(visiblePage.root, true)`. On a hit: `spin` → `spin.start(root.rotation.y)`; `animation` → play `actions.get(clip)` once (`LoopOnce`, `clampWhenFinished`, `reset().play()`), then fade back to the looping clip on the mixer's `finished` event.
- [ ] **Step 6:** Verify on localhost: each target shows its own model animating, and tapping the model triggers its action. Tune `scale` in `pages.json` until each model fits the page (about 0.5–0.8 of the target width). Break one model path temporarily → the other page still works and the console shows `[AR] page`. `npm test` + `npm run build` pass.
- [ ] **Step 7:** Commit + push (auto-deploys): `feat: manifest-driven pages with animated models and tap actions`.

### Task 8: Audio, status overlays, debug readout

**Files:**
- Create: `lib/audio.ts`, `lib/status.test.ts`, `components/Overlay.tsx`
- Modify: `lib/status.ts`, `components/ARView.tsx`, `app/page.tsx`, `components/StartScreen.tsx`

**Interfaces:**
- Produces:
  ```ts
  // lib/status.ts
  function statusMessage(s: ARStatus): string | null
  // lib/audio.ts
  function createPageAudio(pages: PageEntry[]): Map<number, HTMLAudioElement>  // keyed by targetIndex
  function unlockAudio(audios: Iterable<HTMLAudioElement>): void              // play()+pause() each, swallow rejections
  ```
  The exact copy (from the spec):
  - `starting` → `"Starting camera…"`
  - `scanning` → `"Point your camera at a page — hold about 30 cm away, in good light."`
  - `tracking` → `null`
  - `lost` → `"Page lost — point the camera back at the page."`
  - `camera-error` → `"Camera unavailable. Allow camera access for this site in your browser settings, then tap Retry."`

- [ ] **Step 1: Failing tests** `lib/status.test.ts`: each status maps to the exact string above, and `tracking` → `null`.
- [ ] **Step 2:** `npm test` → FAIL. Implement `statusMessage`. → PASS.
- [ ] **Step 3:** Audio: `page.tsx` loads the manifest **before** showing Start (so it's ready). In the Start click handler, call `createPageAudio` and `unlockAudio` synchronously, then switch to running and pass the map to `ARView`. In `ARView`: `onTargetFound` → `onStatus('tracking')`, set `visibleIndex`, `audio.currentTime = 0; audio.play().catch(() => {})`. `onTargetLost` → pause that audio, `visibleIndex = null`, `onStatus('lost')`. After `start()` resolves → `onStatus('scanning')`. `document.visibilitychange` hidden → pause all audio (Review Focus 5). Cleanup pauses everything.
- [ ] **Step 4:** `Overlay`: shows `statusMessage(status)` in a bottom banner. On `camera-error`, a Retry button remounts `ARView` (bump a `key`). `StartScreen` adds a small credits line built from `ASSETS.md`'s credit text (hard-coded copy).
- [ ] **Step 5:** Debug: `?debug=1` in the URL shows a top-left readout with FPS (frames over a 1 s window, counted in the render loop) and the visible target index.
- [ ] **Step 6:** Verify on desktop: messages change scanning → tracking → lost as expected, blocking the camera in site settings shows the camera-error message and Retry works, and audio plays on found and stops on lost and when the tab is hidden. Push, then **ask the user to check audio on their iPhone**.
- [ ] **Step 7:** Commit + push: `feat: page audio with iOS unlock, status overlays, debug readout`.

### Task 9: Share page (QR + targets)

**Files:**
- Create: `app/share/page.tsx`

- [ ] **Step 1:** `/share` shows: the app URL (from `window.location.origin`), a QR code rendered client-side with `qrcode`'s `toDataURL`, and both target images (`/targets/src/*.png`) at full width, ready to print or show on a second screen, plus a "Print" hint.
- [ ] **Step 2:** Verify: scanning the QR with a phone opens the app, and printing the page gives usable targets. `npm run build` passes.
- [ ] **Step 3:** Commit + push: `feat: share page with QR code and printable targets`.

### Task 10: Device test sheet and findings template

**Files:**
- Create: `docs/device-tests.md`, `docs/findings.md`

- [ ] **Step 1:** `docs/device-tests.md`: a table to fill in. Rows = device × target × (printed | on-screen). Columns: device/OS/browser, time to first detection (s), jitter (none/slight/bad), FPS (from `?debug=1`), audio OK, tap OK, notes. Plus a section for the 5-user unassisted runs (completed Y/N, where they got stuck).
- [ ] **Step 2:** `docs/findings.md`: header "**Sample targets only — pipeline check, not the exit decision.**" Sections answering PRD §7 (printed vs on-screen, contrast/detail observations, model size vs FPS, iOS friction, web AR viability notes), "Fixes made", and "Next: real-page round".
- [ ] **Step 3:** Commit + push: `docs: device test sheet and findings template`.
- [ ] **Step 4 (user-led, Days 4–5):** The user runs the matrix on ≥2 iPhones and ≥2 Androids (one mid-range). We fix issues (scale, model weight, `filterMinCF`/`filterBeta` for jitter) and fill in the findings.
