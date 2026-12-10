export type TapAction = { type: 'spin' } | { type: 'animation'; clip: string };

export type Vec3 = [number, number, number];

export interface PageEntry {
  targetIndex: number;
  name: string;
  model: string;
  scale: number;
  position: Vec3;
  rotation: Vec3;
  animation?: string;
  tap: TapAction;
  audio?: string;
}

export interface Manifest {
  targets: string;
  pages: PageEntry[];
}

export class ManifestError extends Error {
  constructor(message: string) {
    super(`Invalid pages manifest: ${message}`);
    this.name = 'ManifestError';
  }
}

type Obj = Record<string, unknown>;

const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v);
const isNonEmptyString = (v: unknown): v is string => typeof v === 'string' && v.length > 0;

function optionalString(page: Obj, key: string, at: string): string | undefined {
  const v = page[key];
  if (v === undefined) return undefined;
  if (!isNonEmptyString(v)) throw new ManifestError(`${at}.${key} must be a non-empty string`);
  return v;
}

function vec3(page: Obj, key: string, at: string): Vec3 {
  const v = page[key];
  if (v === undefined) return [0, 0, 0];
  if (!Array.isArray(v) || v.length !== 3 || !v.every((n) => typeof n === 'number' && Number.isFinite(n))) {
    throw new ManifestError(`${at}.${key} must be an array of 3 numbers`);
  }
  return [v[0], v[1], v[2]];
}

function tapAction(page: Obj, at: string): TapAction {
  const v = page.tap;
  if (v === undefined) return { type: 'spin' };
  if (!isObj(v)) throw new ManifestError(`${at}.tap must be an object`);
  if (v.type === 'spin') return { type: 'spin' };
  if (v.type === 'animation') {
    if (!isNonEmptyString(v.clip)) throw new ManifestError(`${at}.tap.clip is required for an animation tap`);
    return { type: 'animation', clip: v.clip };
  }
  throw new ManifestError(`${at}.tap.type must be "spin" or "animation"`);
}

function parsePage(raw: unknown, i: number): PageEntry {
  const at = `pages[${i}]`;
  if (!isObj(raw)) throw new ManifestError(`${at} must be an object`);

  const { targetIndex } = raw;
  if (typeof targetIndex !== 'number' || !Number.isInteger(targetIndex) || targetIndex < 0) {
    throw new ManifestError(`${at}.targetIndex must be a non-negative integer`);
  }
  if (!isNonEmptyString(raw.model)) throw new ManifestError(`${at}.model is required`);

  const scale = raw.scale ?? 1;
  if (typeof scale !== 'number' || !(scale > 0)) throw new ManifestError(`${at}.scale must be a positive number`);

  return {
    targetIndex,
    name: optionalString(raw, 'name', at) ?? `Page ${i + 1}`,
    model: raw.model,
    scale,
    position: vec3(raw, 'position', at),
    rotation: vec3(raw, 'rotation', at),
    animation: optionalString(raw, 'animation', at),
    tap: tapAction(raw, at),
    audio: optionalString(raw, 'audio', at),
  };
}

export function parseManifest(raw: unknown): Manifest {
  if (!isObj(raw)) throw new ManifestError('manifest must be a JSON object');
  if (!isNonEmptyString(raw.targets)) throw new ManifestError('targets (path to the .mind file) is required');
  if (!Array.isArray(raw.pages) || raw.pages.length === 0) {
    throw new ManifestError('pages must be a non-empty array');
  }

  const pages = raw.pages.map(parsePage);
  const seen = new Set<number>();
  for (const p of pages) {
    if (seen.has(p.targetIndex)) throw new ManifestError(`duplicate targetIndex ${p.targetIndex}`);
    seen.add(p.targetIndex);
  }
  return { targets: raw.targets, pages };
}

export async function loadManifest(url = '/pages.json'): Promise<Manifest> {
  const res = await fetch(url, { cache: 'no-store' });
  if (!res.ok) throw new ManifestError(`could not load ${url} (HTTP ${res.status})`);
  let json: unknown;
  try {
    json = await res.json();
  } catch {
    throw new ManifestError(`${url} is not valid JSON`);
  }
  const manifest = parseManifest(json);
  // A missing .mind file would otherwise hang MindAR's start() forever (it never rejects).
  const targets = await fetch(manifest.targets, { method: 'HEAD', cache: 'no-store' });
  if (!targets.ok) throw new ManifestError(`targets file ${manifest.targets} not found (HTTP ${targets.status})`);
  return manifest;
}
