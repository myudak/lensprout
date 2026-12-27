// Generate the 1200 × 630 social card locally, without a development server.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { chromium } from '@playwright/test';
import { MASCOT_VIEWBOX, mascotShapes, shapesToMarkup } from '../src/brand/mascot-shapes.ts';

const font = readFileSync(
  resolve('node_modules/@fontsource-variable/geist/files/geist-latin-wght-normal.woff2'),
).toString('base64');
const html = `<!doctype html><html lang="en"><meta charset="utf-8"><style>
  @font-face { font-family: Geist; font-weight: 100 900; src: url(data:font/woff2;base64,${font}); }
  body {
    box-sizing: border-box; margin: 0; padding: 64px 80px; height: 630px;
    display: grid; align-content: space-between;
    font-family: Geist; background: oklch(0.985 0 0); color: oklch(0.19 0 0);
  }
  header { display: flex; align-items: center; gap: 16px; font-size: 40px; font-weight: 600; letter-spacing: -1.6px; }
  h1 { margin: 0; font-size: 96px; font-weight: 600; line-height: 1.02; letter-spacing: -5px; }
  footer { display: flex; justify-content: space-between; border-top: 2px solid oklch(0.915 0 0);
    padding-top: 24px; font-size: 30px; color: oklch(0.49 0 0); }
</style>
<header>
  <svg viewBox="${MASCOT_VIEWBOX}" width="56" height="56">${shapesToMarkup(mascotShapes())}</svg>
  Lensprout
</header>
<h1>Screen recording<br>with automatic zoom</h1>
<footer><span>Free Chrome extension</span><span>Local MP4 and GIF export</span></footer></html>`;

const browser = await chromium.launch();
try {
  const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
  await page.setContent(html);
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: resolve('src/assets/og.png') });
} finally {
  await browser.close();
}
