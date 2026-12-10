# Device test sheet

**Sample targets only.** This round checks the pipeline. The go / adjust / Unity decision comes from a later round on the real book pages.

- **Demo:** https://ar-book-prototype-eta.vercel.app
- **Targets:** https://ar-book-prototype-eta.vercel.app/share (print it, or show it on a second screen)
- **Debug readout:** add `?debug=1` to the demo URL to show FPS and the page being tracked (top left).

## How to time detection
Start a stopwatch when the target first fills roughly the middle of the camera view, and stop it when the model appears. Do it 3 times per row and write down the median.

## Results

Jitter: **none** / **slight** (visible if you look for it) / **bad** (distracting).

| # | Device | OS / browser | Target | Printed or screen | Light | Detect (s, median of 3) | Jitter | FPS | Audio OK | Tap OK | Notes |
|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | iPhone … | iOS … / Safari | 1 raccoon | printed | indoor | | | | | | |
| 2 | iPhone … | iOS … / Safari | 2 bear | printed | indoor | | | | | | |
| 3 | iPhone … | iOS … / Safari | 1 raccoon | screen | indoor | | | | | | |
| 4 | iPhone #2 … | | | | | | | | | | |
| 5 | Android … | Android … / Chrome | 1 raccoon | printed | indoor | | | | | | |
| 6 | Android … | | 2 bear | printed | indoor | | | | | | |
| 7 | Mid-range Android … | | | | | | | | | | |
| 8 | Mid-range Android … | | | | | | | | | | |

Targets from the PRD: detection under 3 s indoors, no visible jitter at reading distance, usable FPS on the mid-range Android (aim for ≥ 24).

## Things to try on each phone
- [ ] Deny camera access the first time → is the message clear? Does Retry work after allowing it in settings?
- [ ] Lock the phone while a page is playing sound → the sound stops.
- [ ] Switch quickly between the two pages → the right model and sound each time.
- [ ] Hold the phone very close to the page and then far from it: at what distances does tracking drop?
- [ ] Tilt the phone steeply over the page.
- [ ] iPhone: is the first page's sound heard? (This tests the iOS audio unlock.)
- [ ] iPhone: flip the silent switch on, then off. Is the sound heard in each case? (Silent mode muting web audio is normal iOS behaviour; just note it.)
- [ ] Rotate the phone to landscape while tracking, then back. AR should restart by itself and track again.
- [ ] Lock the phone while tracking, unlock it, and come back. Does the camera resume, or does it show "AR stopped" with a working Retry?
- [ ] On iPhone: deny camera, tap Retry (the page reloads), allow, Start. Does it work?

## Unassisted user runs (5 people)

Give them only the link or QR code and the printed pages, and say nothing else.

| # | Phone | Completed without help? | Where they hesitated or got stuck | Time to first model |
|---|---|---|---|---|
| 1 | | | | |
| 2 | | | | |
| 3 | | | | |
| 4 | | | | |
| 5 | | | | |
