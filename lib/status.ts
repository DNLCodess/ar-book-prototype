export type ARStatus = 'starting' | 'scanning' | 'tracking' | 'lost' | 'camera-error';

const MESSAGES: Record<ARStatus, string | null> = {
  starting: 'Starting camera…',
  scanning: 'Point your camera at a page — hold about 30 cm away, in good light.',
  tracking: null,
  lost: 'Page lost — point the camera back at the page.',
  'camera-error': 'Camera unavailable. Allow camera access for this site in your browser settings, then tap Retry.',
};

export function statusMessage(s: ARStatus): string | null {
  return MESSAGES[s];
}
