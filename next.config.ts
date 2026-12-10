import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    resolveAlias: {
      // TensorFlow.js (bundled in mind-ar) has a Node-only branch that requires 'fs'.
      // It never runs in the browser, so point it at an empty module there.
      fs: { browser: './stubs/empty.js' },
    },
  },
};

export default nextConfig;
