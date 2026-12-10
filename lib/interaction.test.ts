import { describe, expect, it } from 'vitest';
import { SpinTween, toNDC } from './interaction';

const rect = { left: 0, top: 0, width: 200, height: 100 };

describe('toNDC', () => {
  it('maps the centre to 0,0', () => {
    expect(toNDC(100, 50, rect)).toEqual({ x: 0, y: 0 });
  });
  it('maps the top-left corner to -1,1', () => {
    expect(toNDC(0, 0, rect)).toEqual({ x: -1, y: 1 });
  });
  it('maps the bottom-right corner to 1,-1', () => {
    expect(toNDC(200, 100, rect)).toEqual({ x: 1, y: -1 });
  });
  it('accounts for an offset container', () => {
    expect(toNDC(150, 70, { left: 50, top: 20, width: 200, height: 100 })).toEqual({ x: 0, y: 0 });
  });
});

describe('SpinTween', () => {
  it('returns null when idle', () => {
    const s = new SpinTween(1);
    expect(s.active).toBe(false);
    expect(s.update(0.1)).toBeNull();
  });

  it('is halfway round at half the duration', () => {
    const s = new SpinTween(1);
    s.start(0);
    expect(s.update(0.5)).toBeCloseTo(Math.PI, 2);
  });

  it('ends at a full turn and becomes inactive', () => {
    const s = new SpinTween(1);
    s.start(0);
    expect(s.update(1.0)).toBeCloseTo(2 * Math.PI, 5);
    expect(s.active).toBe(false);
    expect(s.update(0.1)).toBeNull();
  });

  it('ignores start while already spinning', () => {
    const s = new SpinTween(1);
    s.start(0);
    s.update(0.5);
    s.start(5);
    expect(s.update(0.5)).toBeCloseTo(2 * Math.PI, 5);
  });
});
