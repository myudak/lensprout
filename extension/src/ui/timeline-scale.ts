export const INSET = 16;
const STEPS = [0.1, 0.2, 0.5, 1, 2, 5, 10, 15, 30, 60, 120, 300];

export function pixelsPerSecond(view: number, durationS: number, scale: number) {
  const fit = Math.max(1, view - INSET * 2) / Math.max(durationS, 0.1);
  const max = Math.max(fit * 1.01, 480);
  return fit * Math.pow(max / fit, scale);
}

export function rulerTicks(durationS: number, pps: number, left: number, view: number) {
  const major = STEPS.find((s) => s * pps >= 84) ?? 600;
  const minorMs = major * 200;
  // Include the preceding label when its tick is just off screen. Use integer
  // milliseconds and absolute indices so labels and major ticks stay aligned.
  const first = Math.max(0, Math.floor((left - INSET) / (pps * major)) * 5);
  const last = Math.floor((Math.min(durationS, (left + view - INSET) / pps) * 1000) / minorMs);
  const ticks: { t: number; major: boolean }[] = [];
  for (let i = first; i <= last; i++) ticks.push({ t: (i * minorMs) / 1000, major: i % 5 === 0 });
  return { major, ticks };
}
