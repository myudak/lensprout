import { describe, expect, it } from 'vitest';
import { INSET, pixelsPerSecond, rulerTicks } from '../../src/ui/timeline-scale';

describe('timeline scale', () => {
  const view = 1440 - 80;
  const duration = 30 * 60;

  it('fits a half-hour recording including both insets at fractional pixels per second', () => {
    const fit = pixelsPerSecond(view, duration, 0);
    expect(fit).toBeLessThan(1);
    expect(fit * duration + INSET * 2).toBeCloseTo(view);
    expect(pixelsPerSecond(view, duration, 1)).toBeCloseTo(480);
  });

  it('keeps the scale finite during initial layout', () => {
    const scale = pixelsPerSecond(0, 0, 0.5);
    expect(scale).toBeGreaterThan(0);
    expect(Number.isFinite(scale)).toBe(true);
  });

  it('draws only nearby ticks even at the end of a long recording', () => {
    const pps = 480;
    const left = duration * pps + INSET * 2 - view;
    const { major, ticks } = rulerTicks(duration, pps, left, view);
    expect(major).toBe(0.2);
    expect(ticks.length).toBeLessThan(85);
    expect(ticks[0]!.t * pps + INSET).toBeGreaterThanOrEqual(left - major * pps);
    expect(ticks.at(-1)).toEqual({ t: duration, major: true });
    expect(ticks).toContainEqual({ t: 1799.96, major: false });
  });

  it('keeps absolute tick positions and partial labels during scrolling', () => {
    const { ticks } = rulerTicks(duration, 480, 600 * 480 + INSET + 50, 100);
    expect(ticks[0]).toEqual({ t: 600, major: true });
    expect(ticks[5]).toEqual({ t: 600.2, major: true });
    expect(ticks.at(-1)!.t).toBe(600.28);
    expect(rulerTicks(1, 480, 0, view).ticks[0]!.t).toBe(0);
  });
});
