# Fake-camera checks

Headless Chrome is fed a video of the target images as its "camera", so tracking, taps, audio and status messages can be checked without a phone. This is how the build was verified overnight. **It's not a substitute for the real-device tests** in [`docs/device-tests.md`](../../docs/device-tests.md): a synthetic video has perfect light, focus and no hand shake.

Requires Google Chrome, Python 3 with Pillow, and `playwright-core` (`npm i --no-save playwright-core`).

```bash
# 1. Make the fake camera videos (Chrome needs the 'C420' y4m header)
python3 tools/fake-camera/make_y4m.py /tmp/both.y4m public/targets/src/raccoon.png public/targets/src/bear.png
python3 tools/fake-camera/make_tilt.py /tmp/tilt.y4m public/targets/src/raccoon.png public/targets/src/bear.png

# 2. Run against dev (npm run dev) or the deployed URL
node tools/fake-camera/tap.mjs http://localhost:3000 /tmp/tilt.y4m /tmp/shot 20          # tracking + tap per page, screenshots
node tools/fake-camera/status-audio.mjs http://localhost:3000 /tmp/both.y4m /tmp/status  # banners, audio, hidden tab, camera denied + Retry
node tools/fake-camera/review-fixes.mjs http://localhost:3000 /tmp/both.y4m             # pixel ratio, context loss, background, rotation, leaks, slow models
```

Set `CHROME=/path/to/chrome` if Chrome isn't in `/Applications`.
