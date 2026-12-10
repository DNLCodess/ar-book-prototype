# AR Book Prototype

Throwaway proof of concept: recognise a printed page with a phone camera in the mobile browser and anchor animated 3D content on it. See [`docs/PRD AR Book Prototype.md`](docs/PRD%20AR%20Book%20Prototype.md).

**Live demo:** https://ar-book-prototype-eta.vercel.app

## Run locally

```bash
npm install
npm run dev     # http://localhost:3000 (camera works on localhost; phones need the HTTPS deploy)
npm test        # unit tests (manifest, interaction, status)
```

Pushes to `main` deploy automatically to Vercel.

## Notes
- `mind-ar`'s native `canvas` dependency is only used by its Node offline compiler, so it's replaced with an empty stub through npm `overrides` (`stubs/canvas`).
- TensorFlow.js (inside mind-ar) has a Node-only `require('fs')`. It's aliased to an empty module for the browser in `next.config.ts`.
