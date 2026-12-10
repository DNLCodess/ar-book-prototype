import { describe, expect, it } from 'vitest';
import { ManifestError, loadManifest, parseManifest } from './manifest';

const base = { targets: '/t.mind' };

function errorOf(raw: unknown): string {
  try {
    parseManifest(raw);
  } catch (e) {
    expect(e).toBeInstanceOf(ManifestError);
    return (e as Error).message;
  }
  throw new Error('expected parseManifest to throw');
}

describe('parseManifest', () => {
  it('parses a minimal page and applies defaults', () => {
    const m = parseManifest({ ...base, pages: [{ targetIndex: 0, model: '/m.glb' }] });
    expect(m.targets).toBe('/t.mind');
    expect(m.pages[0]).toEqual({
      targetIndex: 0,
      name: 'Page 1',
      model: '/m.glb',
      scale: 1,
      position: [0, 0, 0],
      rotation: [0, 0, 0],
      animation: undefined,
      tap: { type: 'spin' },
      audio: undefined,
    });
  });

  it('keeps provided fields', () => {
    const m = parseManifest({
      ...base,
      pages: [
        {
          targetIndex: 1,
          name: 'Bear',
          model: '/m.glb',
          scale: 0.3,
          position: [0, 0.1, 0],
          rotation: [1.57, 0, 0],
          animation: 'Walk',
          tap: { type: 'animation', clip: 'Run' },
          audio: '/a.wav',
        },
      ],
    });
    const p = m.pages[0];
    expect(p.name).toBe('Bear');
    expect(p.scale).toBe(0.3);
    expect(p.position).toEqual([0, 0.1, 0]);
    expect(p.rotation).toEqual([1.57, 0, 0]);
    expect(p.animation).toBe('Walk');
    expect(p.tap).toEqual({ type: 'animation', clip: 'Run' });
    expect(p.audio).toBe('/a.wav');
  });

  it('rejects missing model', () => {
    expect(errorOf({ ...base, pages: [{ targetIndex: 0 }] })).toContain('pages[0].model');
  });

  it('rejects non-integer targetIndex', () => {
    expect(errorOf({ ...base, pages: [{ targetIndex: 1.5, model: '/m.glb' }] })).toContain(
      'pages[0].targetIndex',
    );
  });

  it('rejects duplicate targetIndex', () => {
    const msg = errorOf({
      ...base,
      pages: [
        { targetIndex: 0, model: '/a.glb' },
        { targetIndex: 0, model: '/b.glb' },
      ],
    });
    expect(msg).toContain('duplicate targetIndex 0');
  });

  it('rejects missing targets or empty pages', () => {
    expect(errorOf({ pages: [{ targetIndex: 0, model: '/m.glb' }] })).toContain('targets');
    expect(errorOf({ ...base, pages: [] })).toContain('pages');
    expect(errorOf(null)).toContain('manifest');
  });

  it('rejects animation tap without clip', () => {
    expect(
      errorOf({ ...base, pages: [{ targetIndex: 0, model: '/m.glb', tap: { type: 'animation' } }] }),
    ).toContain('pages[0].tap.clip');
  });

  it('rejects a malformed position vector', () => {
    expect(
      errorOf({ ...base, pages: [{ targetIndex: 0, model: '/m.glb', position: [0, 1] }] }),
    ).toContain('pages[0].position');
  });
});

describe('public/pages.json', () => {
  it('real pages.json parses and points at files that exist', async () => {
    const { readFileSync, existsSync } = await import('node:fs');
    const m = parseManifest(JSON.parse(readFileSync('public/pages.json', 'utf8')));
    expect(m.pages.length).toBeGreaterThanOrEqual(2);
    for (const path of [m.targets, ...m.pages.flatMap((p) => [p.model, p.audio ?? m.targets])]) {
      expect(existsSync(`public${path}`), path).toBe(true);
    }
  });
});

describe('loadManifest', () => {
  const good = { targets: '/t.mind', pages: [{ targetIndex: 0, model: '/m.glb' }] };
  const stubFetch = (handler: (url: string, init?: RequestInit) => Response) => {
    const original = globalThis.fetch;
    globalThis.fetch = (async (url: string, init?: RequestInit) => handler(url, init)) as typeof fetch;
    return () => (globalThis.fetch = original);
  };

  it('fails with a clear error when the targets file is missing', async () => {
    const restore = stubFetch((url) =>
      url === '/pages.json' ? new Response(JSON.stringify(good)) : new Response('Not found', { status: 404 }),
    );
    try {
      await expect(loadManifest()).rejects.toThrow('targets file /t.mind not found (HTTP 404)');
    } finally {
      restore();
    }
  });

  it('loads when the targets file exists', async () => {
    const restore = stubFetch((url) => (url === '/pages.json' ? new Response(JSON.stringify(good)) : new Response('')));
    try {
      await expect(loadManifest()).resolves.toMatchObject({ targets: '/t.mind' });
    } finally {
      restore();
    }
  });
});
