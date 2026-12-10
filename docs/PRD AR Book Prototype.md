# PRD: AR Book Prototype

Dec 9, 2026 · @Aboderin Daniel

## 1. Purpose

A throwaway proof of concept that shows an AR book page working in a mobile browser. It answers one question: can we recognise a printed page with the phone camera and show 3D content on it, reliably enough to build the full product? It is for internal validation and for showing stakeholders, not for readers.

## 2. Goals and non-goals

**Goals**

- A printed page is recognised by the camera in mobile Safari and Chrome.
- A 3D model appears anchored on the page and stays steady as the phone moves.
- At least one interaction works (tap to spin or play an animation).
- A short demo link and QR code that anyone can open on their own phone.

**Non-goals**

- Accounts, unlock codes, payments, backend or database.
- Admin panel, analytics, offline caching.
- Production design, final art or custom 3D models.
- Native apps or Unity.

## 3. Scope

| # | Feature | Notes |
| --- | --- | --- |
| P1 | Single-page web app with a Start button and camera permission screen | Next.js + TypeScript |
| P2 | Image tracking on 2 to 3 target pages | MindAR, targets compiled to one `.mind` file |
| P3 | Free sample GLB model per page, with its animation playing | Free sources only, licence checked |
| P4 | Tap interaction: spin or trigger animation | Raycast on the model |
| P5 | Audio clip per page, played on detection | Short royalty-free clip |
| P6 | Page content set from a local JSON manifest | Target index to model, audio, scale |
| P7 | On-screen help: how to point the camera, "page lost" message | Basic UX only |
| P8 | Deployed over HTTPS with a shareable link | Vercel; HTTPS is required for camera access |

## 4. Demo flow

1. Open the link on a phone and tap Start.
2. Allow camera access.
3. Point at a printed (or on-screen) target page.
4. The model and audio appear on the page.
5. Tap the model to interact.
6. Move to the next page; its own content appears.

## 5. Technical approach

- **Frontend:** Next.js (App Router), TypeScript.
- **AR:** MindAR image tracking with Three.js (A-Frame acceptable if faster).
- **Assets:** free GLB models, hosted as static files in the project.
- **Content mapping:** one `pages.json` manifest.
- **Hosting:** Vercel.
- **Out:** no backend. The .NET and PostgreSQL work starts after the prototype is approved.

## 6. Success criteria

- Works on at least 2 iPhones (Safari) and 2 Android phones (Chrome), including one mid-range Android.
- Recognises each target in under 3 seconds in normal indoor light.
- Model stays anchored without visible jitter at a normal reading distance.
- Runs at a usable frame rate on the mid-range Android.
- 5 test users can complete the demo flow without help.

## 7. What we will learn

- Tracking quality on real printed pages versus on-screen images.
- How much artwork contrast and detail the tracker needs.
- Model size and complexity limits for mid-range phones.
- Where iOS Safari camera behaviour causes friction.
- Whether web AR is good enough for v1 or Unity mobile must come sooner.

## 8. Risks

| Risk | Mitigation |
| --- | --- |
| Sample targets track well but real book art does not | Include 1 to 2 page images that resemble real book art from the start |
| Camera fails without HTTPS | Deploy to Vercel early; never test camera on plain HTTP |
| Free model licences block later reuse | Record the licence of each asset; treat all as demo-only |
| Heavy models lag on cheap phones | Keep each model under 3 MB |

## 9. Timeline

- **Day 1:** project set up, camera and one image target working with a placeholder cube.
- **Day 2:** sample model with animation and tap interaction.
- **Day 3:** multi-page manifest, audio, on-screen help.
- **Day 4:** deploy, test on real devices.
- **Day 5:** fix issues, record findings, demo to stakeholders.

## 10. Exit decision

After testing, decide one of three: proceed to the full web product, adjust the approach (for example heavier art or simpler models), or move to Unity mobile earlier.

## 11. Open questions

- Which 2 to 3 pages are used as demo targets, and what do they look like?
- Who needs to see the demo, and by when?
- Which phones are available for testing?
