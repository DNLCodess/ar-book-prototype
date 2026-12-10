# Design: AR Book Prototype

Date: 2026-12-10 · Source PRD: [`docs/PRD AR Book Prototype.md`](../../PRD%20AR%20Book%20Prototype.md)

## 1. Intent and why

A throwaway proof of concept, for internal validation and for showing stakeholders. It answers one question: can a phone's mobile browser recognise a printed book page and anchor animated 3D content on it reliably enough to build the full product on web AR? The result feeds the exit decision: go ahead with the full web product, adjust the approach, or move to Unity mobile sooner.

The code is disposable. What has to survive the week is **what we learn** (tracking quality, model-size limits, iOS friction), not the code.

## 2. Goals, non-goals, anti-goals

**Goals** (PRD §2–3, P1–P8)
- The camera recognises a target page in mobile Safari (iOS) and Chrome (Android).
- An animated GLB model appears anchored on the page and stays steady as the phone moves.
- Tapping the model triggers an interaction (spin, or play/restart its animation).
- A short audio clip plays when a page is detected.
- 2–3 target pages, each with its own model, audio and scale, driven by a local `pages.json`.
- Basic on-screen help: how to point the camera, plus a "page lost" message.
- Deployed to Vercel over HTTPS, with a shareable link and QR code.

**Non-goals:** accounts, unlock codes, payments, backend/DB, admin, analytics, offline caching, production design or art, custom 3D models, native apps or Unity. The .NET/PostgreSQL work starts only after approval.

**Anti-goals** (would make this a failure even if it technically works)
- Results that can't be read clearly because extra layers (wrappers, frameworks) add their own bugs on top of MindAR's.
- Content that only works on desktop or only over a local network, and not from the shared link on a real phone.
- Assets with unknown licences, or models over 3 MB.

## 3. Constraints

- Camera access requires HTTPS. Never test the camera over plain HTTP. Deploy to Vercel on Day 1.
- iOS Safari blocks audio until the user taps something. The Start tap must unlock audio before any detection-triggered playback.
- MindAR uses browser APIs (camera, WebGL, TF.js), so it must never run during server rendering.
- Each GLB is under 3 MB. Record the source and licence of every asset, and treat all of them as demo-only.
- Timeline: 5 days (PRD §9).

## 4. Approaches considered

| | Approach | Trade-off |
|---|---|---|
| **A (chosen)** | MindAR (`mind-ar/dist/mindar-image-three.prod.js`) + plain Three.js inside one client-only Next.js component | More setup code by hand (loading, animation mixers, raycasting, cleanup), but every part of tracking and rendering is visible and tunable. Matches the PRD stack. |
| B | MindAR + A-Frame | Fast for a static single page, but A-Frame's global registration and DOM ownership conflict with React/Next. Building scenes from the manifest and adding tap handlers would mean writing A-Frame components anyway. |
| C | MindAR + react-three-fiber | Most idiomatic React, but depends on small, poorly maintained MindAR wrappers. Their bugs would be hard to tell apart from tracking problems during a 5-day spike. |

**Chosen: A** (picked by the user). It's the most direct route and makes tracking behaviour easiest to interpret.

## 5. Decided by the user

- Stack: Next.js (App Router) + TypeScript, MindAR image tracking + plain Three.js (approach A), Vercel hosting (PRD §5).
- **Targets: MindAR sample target images for now.** Real book pages will be swapped in later by recompiling the `.mind` file and editing `pages.json`, with no code changes. The PRD's mitigation of including book-like art is postponed until the real pages exist.
- Content mapping through one `pages.json` manifest: target index → model, audio, scale.
- **This week is a pipeline check only.** The results prove the build works end to end. They do **not** drive the go / adjust / Unity exit decision. That decision waits for a second test round on the real book pages, which is outside this plan. `docs/findings.md` must say clearly that the results are for sample targets only.
- **One page at a time.** Readers point the phone at a single page, not an open spread. `maxTrack: 1` stays, and each target is a whole page.
- **Hosting under the user's personal GitHub and Vercel accounts, with a public repo.** Because the repo is public, every asset is redistributed, so only licences that allow redistribution are acceptable (CC0, CC-BY with credit, or equivalent). Credits go in `ASSETS.md` and in a small credits line on the Start screen. Assets that are "free to use" but not to redistribute are excluded.

## 6. Design

### 6.1 Structure

```
app/
  page.tsx              Start screen: title, short instructions, Start button
  ar/ARView.tsx         'use client'; loaded with next/dynamic { ssr: false }
lib/
  manifest.ts           types + loader for pages.json
public/
  targets/targets.mind  compiled from sample images (2–3 targets)
  targets/src/*.png     source images (also printed for testing)
  models/*.glb
  audio/*.mp3
  pages.json
ASSETS.md               source + licence + size for every asset
```

A single route is enough. The Start screen and the AR view can be states of the same page. Whether they become two routes is left to the builder.

### 6.2 Flow

1. **Start screen** (P1). One button. On tap: create/resume an `AudioContext` (or play/pause each `<audio>` element once) to unlock iOS audio, then mount the AR view. A short "Allow camera access" note appears before the browser prompt.
2. **AR start.** `new MindARThree({ container, imageTargetSrc: '/targets/targets.mind', maxTrack: 1 })`. Add an anchor for each manifest entry, then `await mindarThree.start()`. If the camera is denied or fails: show a clear message with a retry button and a hint about checking browser camera permissions.
3. **Content per anchor** (P2, P3, P6). Load the GLB with `GLTFLoader`, apply the manifest's `scale`/`position`/`rotation`, and add it to `anchor.group`. If the model has clips, create an `AnimationMixer` and play the manifest's chosen clip (default: first). Lighting: one hemisphere light + one directional light.
4. **Found/lost** (P5, P7). `anchor.onTargetFound` → play that page's audio from the start, hide the help overlay. `onTargetLost` → pause the audio, and show "Page lost — point the camera back at the page" if no target is visible.
5. **Tap** (P4). Pointer event on the container → `Raycaster` from normalized coords against the visible anchor's model meshes → run the manifest's `tap` action:
   - `"spin"`: tween a 360° Y rotation over ~1 s
   - `"animation"`: restart or play the named clip once
6. **Render loop.** `renderer.setAnimationLoop` updates mixers and tweens each frame, then renders.
7. **Cleanup.** On unmount: `mindarThree.stop()`, stop the camera tracks, dispose of renderer, geometries and textures, pause audio. This avoids a stuck camera and duplicate canvases during hot reload or navigation.

### 6.3 `pages.json`

```json
{
  "targets": "/targets/targets.mind",
  "pages": [
    {
      "targetIndex": 0,
      "name": "Sample page 1",
      "model": "/models/page1.glb",
      "scale": 0.3,
      "position": [0, 0, 0],
      "rotation": [0, 0, 0],
      "animation": "Idle",
      "tap": { "type": "spin" },
      "audio": "/audio/page1.mp3"
    }
  ]
}
```

`targetIndex` must match the order the images were compiled in. Fields other than `targetIndex` and `model` are optional with sensible defaults.

### 6.4 Help UI (P7)
- Before detection: overlay with a scanning hint ("Point your camera at a page — hold about 30 cm away, in good light").
- On lost: the "page lost" message.
- Small debug toggle (builder's call, recommended): FPS and the current target index, to support the frame-rate success criterion on the mid-range Android.

### 6.5 Deploy (P8)
Vercel project from day 1. The Start screen shows the deployed URL and a QR code (generated statically or with a small client lib). The source target images are available at a link so they can be shown on another screen or printed.

## 7. Builder's calls (stated, correctable)

- **Installing MindAR:** use the `mind-ar` npm package (1.2.5, last published Jan 2024, peer `three >=0.136`). It lists `canvas` (a native module) as a dependency, which can fail to install on macOS or Vercel. If it does, fall back to loading MindAR's prebuilt ES module from jsDelivr at a pinned version, with `three` served to it through an import map or the matching pinned CDN build. Pin a `three` version known to work with MindAR 1.2.5 rather than the latest blindly. Check on Day 1.
- **Sample targets:** use images from MindAR's own examples (2–3 of them), compiled together into one `.mind` with MindAR's online compiler. Commit the source images next to the compiled file.
- **Models and audio:** free GLBs with animations (e.g. Khronos glTF sample models, or CC0/CC-BY sources), each < 3 MB, and royalty-free short clips. Every source and licence goes in `ASSETS.md`.
- Tap animation library: none. A hand-written tween in the render loop is enough.
- Styling: plain CSS modules or Tailwind, whichever is fastest. No design system.
- Testing: no unit tests beyond the manifest loader's validation (it's a spike). The real test is the device matrix in §8.

## 8. Success criteria and test record (PRD §6–7)

Test on ≥2 iPhones (Safari) and ≥2 Android phones (Chrome), including one mid-range Android. For each device and target, record: time to first detection (target < 3 s in indoor light), visible jitter at reading distance, rough FPS, printed vs on-screen target, and any iOS camera or audio friction. Watch 5 test users try the demo flow without help. Write up the findings in `docs/findings.md`, labelled **sample targets only**. They show the pipeline works and set a baseline for the later real-page round. They are not the exit decision.

## 9. Open (from PRD §11, not blocking the build)
- Real demo pages: what they are and when they arrive. Swapping them in is a recompile plus a manifest edit, followed by a second test round that feeds the exit decision.
- Who sees the demo, and by when.
- Which test phones are available.
