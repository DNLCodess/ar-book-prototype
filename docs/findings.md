# Findings: AR Book Prototype

> **Sample targets only: a pipeline check, not the exit decision.** These results show the build works end to end. The go / adjust / move-to-Unity decision needs a second round on the real book pages.

Status: **template, partly filled in.** The simulated results below come from the overnight build. Fill in the real-device sections from [`device-tests.md`](device-tests.md).

## 1. Simulated results (headless Chrome, fake camera, 2026-12-10)

Run with [`tools/fake-camera`](../tools/fake-camera/README.md): synthetic 640×480 video of each target, frontal and ~40° tilted.

| Check | Result |
|---|---|
| Camera start → scanning | ~1–2 s (local dev and production HTTPS) |
| Target detected after it appears | ~0.5–1.5 s, both targets, frontal and tilted |
| Correct content per page | raccoon (0) → figure, bear (1) → fox |
| Model orientation | Both stand upright on the page |
| Tap | Figure spins 360°; fox plays Run once, then returns to Survey |
| Audio | Each page's chime plays on detection, stops on loss and when the tab is hidden |
| Missing model | Other page still works; console shows `[AR] page <name> …` |
| Camera denied | Message + Retry; after allowing access, Retry starts tracking |
| Render loop | ~60 fps headless on a Mac (says nothing about phones) |

**Not tested by simulation:** real camera focus/exposure, hand shake (jitter), printed paper, lighting, iOS Safari audio unlock, phone performance.

## 2. Real-device results
_Summarise `device-tests.md` here: per-device detection time, jitter, FPS, audio, tap._

## 3. What we learned (PRD §7)
- **Printed pages vs on-screen images:**
- **How much contrast and detail the art needs:** _(the samples are high-detail, high-contrast; real book art may track worse)_
- **Model size and complexity limits on mid-range phones:** _(current models: 50 KB and 163 KB GLB)_
- **iOS Safari camera behaviour:**
- **Is web AR good enough for v1?** _(provisional, decided after the real-page round)_

## 4. Fixes made during testing
- Overnight build: StrictMode double start stopping the live camera (fixed). Camera-denied state not shown (fixed). Thin model hard to tap (padded hit box).

## 5. Next: real-page round
1. Compile the real pages into one `.mind` file with the [MindAR compiler](https://hiukim.github.io/mind-ar-js-doc/tools/compile). Note the order: it sets each page's `targetIndex`.
2. Replace `public/targets/band.mind` (or add a new file and update `targets` in `public/pages.json`).
3. Update `public/pages.json` entries (`targetIndex`, model, scale, audio) and the images on the share page.
4. Rerun `device-tests.md` on the real pages. Those results feed the exit decision.
