# AR Book Prototype: Build Walkthrough

This explains every step of the build: **what** I'll do, **why** it's needed, and **how we'll know it worked**. It follows the design in [`superpowers/specs/2026-12-10-ar-book-prototype-design.md`](superpowers/specs/2026-12-10-ar-book-prototype-design.md) and the 5-day timeline in the PRD.

---

## Key ideas first

These come up in almost every step.

| Idea | Plain explanation |
|---|---|
| **Image tracking** | The camera looks for a known picture (a "target"). Once it finds one, it works out where that picture is in 3D space, frame by frame, so 3D content can be "glued" to it. |
| **MindAR** | The open-source library that does the image tracking in the browser. It turns camera frames into "target 0 is here, at this angle". |
| **`.mind` file** | MindAR can't track a raw PNG. You run your target images through MindAR's compiler once, and it extracts the visual feature points (corners, high-contrast details) into a `.mind` file. All targets go into **one** file, each with an index (0, 1, 2…) in the order you added them. |
| **Three.js** | The 3D engine that draws the models. MindAR gives us a Three.js scene, camera and renderer that are already wired to the camera feed. |
| **Anchor** | A Three.js group that MindAR moves to match a target's position on every frame. Put a model inside anchor 0's group and it sits on page 0. |
| **GLB** | A single-file 3D model format (mesh + textures + animations). |
| **AnimationMixer** | The Three.js object that plays animations stored in a GLB. It has to be "ticked" every frame. |
| **Raycasting** | How we detect a tap on the model: we fire an invisible ray from the camera through the tapped screen point and check whether it hits the model. |
| **SSR (server-side rendering)** | Next.js normally pre-renders pages on the server. The server has no camera or WebGL, so the AR code must be loaded **only in the browser**. |
| **HTTPS** | Browsers only allow camera access on secure (`https://`) pages, or on `localhost` on the same machine. A phone on your Wi-Fi hitting `http://192.168…` is **blocked**, which is why we deploy to Vercel early. |
| **iOS audio unlock** | Safari won't play sound unless it starts from a user tap. Detection is not a tap, so we "unlock" audio when the user taps Start. |

---

## Day 1: Project, camera, one target with a cube

**Goal of the day:** prove the hardest part. The camera opens on a real phone, recognises one image, and a cube sits on it.

### Step 1. Set up git and the Next.js project
- **What:** `git init`, then `npx create-next-app@latest` with TypeScript, App Router and ESLint, in this folder (keeping `docs/`).
- **Why:** Next.js + TypeScript is the stack the PRD names. Git gives us history and is what Vercel deploys from.
- **Check:** `npm run dev` shows the default page at `http://localhost:3000`.

### Step 2. Install MindAR and Three.js
- **What:** `npm install mind-ar three` plus `@types/three`, with `three` pinned to a version known to work with MindAR 1.2.5.
- **Why:** MindAR hasn't been updated since Jan 2024, and newer Three.js versions sometimes rename things it relies on. Pinning avoids mysterious breakage.
- **Risk I'm watching:** MindAR depends on `canvas`, a native module that sometimes fails to compile. **Fallback:** load MindAR's prebuilt file from the jsDelivr CDN at a fixed version instead of npm. Same API, no native build.
- **Check:** install succeeds, and importing `mind-ar/dist/mindar-image-three.prod.js` in a client component doesn't throw.

### Step 3. Get sample targets and compile the `.mind` file
- **What:** take 2–3 target images from MindAR's own examples, put them in `public/targets/src/`, run them through MindAR's online image-target compiler in one batch, and save the result as `public/targets/targets.mind`.
- **Why:** the tracker needs the compiled feature data. Compiling all pages into one file lets MindAR watch for every page at once. The compile order sets each page's index.
- **Check:** the compiler's preview shows plenty of feature points spread across each image (few points means poor tracking).

### Step 4. Build the client-only AR component
- **What:** create `app/ar/ARView.tsx` marked `'use client'`, and load it from the page with `next/dynamic(..., { ssr: false })`.
- **Why:** this is how we keep MindAR off the server (see SSR above). Without it the build crashes with "window is not defined" or similar.
- **Check:** the page builds and renders with no server errors.

### Step 5. Start MindAR and attach a cube to target 0
- **What:** inside `ARView`, on mount:
  1. `new MindARThree({ container, imageTargetSrc: '/targets/targets.mind' })`
  2. `const anchor = mindarThree.addAnchor(0)`
  3. Add a simple coloured cube to `anchor.group`
  4. `await mindarThree.start()` (this asks for camera permission and starts tracking)
  5. Start the render loop: `renderer.setAnimationLoop(() => renderer.render(scene, camera))`
- **Why:** a cube is the smallest possible test. If it shows up and stays on the page, tracking and rendering both work, and any later problems are about models or assets, not the core.
- **Check (desktop):** with a webcam on `localhost`, holding the target image up makes the cube appear on it.

### Step 6. Add cleanup
- **What:** when the component unmounts: `mindarThree.stop()`, stop the camera's video tracks, `renderer.dispose()`.
- **Why:** otherwise the camera light stays on, and during development you get two canvases or a "camera already in use" error after every hot reload.
- **Check:** navigating away turns the camera light off.

### Step 7. Deploy to Vercel immediately
- **What:** create a **public** repo on your personal GitHub, push to it, import it into your personal Vercel account, and get an `https://…vercel.app` URL. Every push to `main` then redeploys automatically.
- **Why:** this is the only way to test on a real phone (HTTPS). Finding iOS problems on Day 1 is cheap; finding them on Day 4 is not.
- **Check:** open the URL on an iPhone and an Android, point at the target on a laptop screen or a printout, and see the cube.

> ✅ **End of Day 1:** the riskiest technical question (does browser image tracking work on our phones?) has a first answer.

---

## Day 2: Real model, animation, tap

### Step 8. Choose and document a free model
- **What:** pick an animated GLB under 3 MB from a free source (e.g. Khronos glTF sample models, or CC0/CC-BY sites). Record the source, author, licence and file size in `ASSETS.md`.
- **Why:** the PRD requires licences to be checked and models to be light enough for mid-range phones. Because the repo is public, anything we commit is redistributed, so only licences that allow redistribution are acceptable (CC0, or CC-BY with a credit line on the Start screen).
- **Check:** the file opens in an online glTF viewer and its animation plays.

### Step 9. Load the model onto the anchor
- **What:** use Three.js's `GLTFLoader` to load `/models/page1.glb` and add `gltf.scene` to `anchor.group` instead of the cube. Add a hemisphere light and a directional light to the scene.
- **Why:** GLBs use realistic (PBR) materials, which look black without lights.
- **Check:** the model appears on the page. The scale will probably be wrong at first. MindAR treats the target's width as 1 unit, so I'll tune the `scale` value until the model fits the page.

### Step 10. Play the model's animation
- **What:** `const mixer = new AnimationMixer(gltf.scene)`, then `mixer.clipAction(gltf.animations[0]).play()`. In the render loop, call `mixer.update(delta)` every frame, using a `Clock` to get `delta` (time since the last frame).
- **Why:** animations only advance when the mixer is ticked. Using real elapsed time keeps the speed correct on slow and fast phones.
- **Check:** the model animates while it's tracked.

### Step 11. Tap to interact (raycast)
- **What:** on `pointerdown` on the AR container:
  1. Convert the tap position into coordinates from −1 to +1 across the screen.
  2. `raycaster.setFromCamera(coords, camera)`
  3. `raycaster.intersectObject(model, true)`. If it hits, run the action.
  4. Action "spin": smoothly rotate the model 360° over ~1 s, updated in the render loop. Action "animation": restart a named clip.
- **Why:** this is the PRD's interaction requirement (P4), and tapping the model itself (not just the screen) shows that the 3D hit-testing works.
- **Check:** tapping the model spins it, and tapping empty space does nothing.

> ✅ **End of Day 2:** one page looks like the real experience.

---

## Day 3: Multiple pages, manifest, audio, help

### Step 12. Write `pages.json` and a typed loader
- **What:** `public/pages.json` lists each page: `targetIndex`, `model`, `scale`, `position`, `rotation`, `animation`, `tap`, `audio`. `lib/manifest.ts` fetches it, checks that the required fields exist, and fills in defaults.
- **Why:** content lives in data, not code. When the real book pages arrive, we recompile `targets.mind` and edit this file, with no code changes. This is also roughly how the future backend will feed content.
- **Check:** a typo in the JSON shows a clear error instead of a blank screen.

### Step 13. Build anchors from the manifest
- **What:** loop over `pages`, call `addAnchor(page.targetIndex)` for each, and load each page's model and mixer as in Steps 9–10. The render loop updates every mixer. The tap raycast checks only the page currently visible.
- **Why:** this is the "move to the next page and its own content appears" part of the demo flow.
- **Check:** switching between the printed targets shows different models.

### Step 14. Audio per page
- **What:** create one `<audio>` element per page. When the user taps **Start**, quickly play and pause each one. That counts as user-initiated, so iOS unlocks them. Then `anchor.onTargetFound` → `audio.currentTime = 0; audio.play()`, and `onTargetLost` → `audio.pause()`.
- **Why:** without the unlock on the Start tap, iPhones play no sound at all (see Key ideas).
- **Check:** each page plays its own clip on an iPhone, not just on desktop.

### Step 15. Start screen and on-screen help
- **What:**
  - **Start screen:** title, one sentence of instructions, a Start button, and a note that the browser will ask for camera access.
  - **Scanning hint** (until a page is found): "Point your camera at a page, about 30 cm away, in good light."
  - **Page lost:** "Page lost: point the camera back at the page."
  - **Camera error:** if permission is denied, explain how to allow it and offer a Retry button.
  - **Debug toggle:** small FPS + current-page readout for testing.
- **Why:** PRD P1 and P7, plus the success criterion that 5 users finish without help. The FPS readout gives us the frame-rate measurement on the mid-range Android.
- **Check:** someone who hasn't seen it gets through the flow without asking you anything.

> ✅ **End of Day 3:** the full demo flow from the PRD §4 works.

---

## Day 4: Deploy and test on real devices

### Step 16. Final deploy, QR code, printable targets
- **What:** redeploy, generate a QR code for the URL, and make the target images available to print or show on a second screen.
- **Why:** PRD P8. Anyone can try it on their own phone.

### Step 17. Device test matrix
- **What:** on ≥2 iPhones and ≥2 Androids (one mid-range), for each target, record:
  - time until first detection (target: under 3 s)
  - jitter at reading distance
  - FPS (from the debug readout)
  - printed vs on-screen target
  - any iOS camera or audio friction
- **Why:** these numbers show the pipeline works on real phones and set a baseline. Because the sample images track unusually well, the numbers that decide go / adjust / Unity come from the later round on your real pages.

---

## Day 5: Fix, write up, demo

### Step 18. Fix what testing found
Typical fixes: reduce model size or texture resolution, tune MindAR's smoothing filter (`filterMinCF`, `filterBeta`) to reduce jitter, and adjust scale.

### Step 19. Write `docs/findings.md`
The results table, plus answers to the PRD §7 questions (printed vs screen, how much contrast the art needs, model-size limits, iOS friction, web AR vs Unity). It's clearly labelled **sample targets only**. This week proves the pipeline works. The go / adjust / Unity decision comes after a second round on your real book pages.

### Step 20. Stakeholder demo
Show the QR code, have people scan the printed pages, and walk through the findings.

---

## What's deliberately left out
No backend, accounts, analytics, offline mode, custom art or Unity (PRD non-goals). Real book pages come later, as a `.mind` recompile plus a `pages.json` edit.
