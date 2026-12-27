// Chrome Web Store artwork. All product pixels come from capture.mjs or real exported frames.
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const store = resolve(import.meta.dirname, '..');
const ext = resolve(store, '../extension');
const build = join(store, 'build');
const require = createRequire(join(ext, 'package.json'));
const { chromium } = require('@playwright/test');
const { Resvg } = require('@resvg/resvg-js');
const { mascotShapes, shapesToMarkup, MASCOT_VIEWBOX } = await import(
  pathToFileURL(join(ext, 'src/components/brand/mascot-shapes.ts')).href
);
const font = pathToFileURL(
  join(ext, 'node_modules/@fontsource-variable/geist/files/geist-latin-wght-normal.woff2'),
);

mkdirSync(build, { recursive: true });
mkdirSync(join(store, 'screenshots'), { recursive: true });
const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="128" height="128" viewBox="${MASCOT_VIEWBOX}">${shapesToMarkup(mascotShapes())}</svg>`;
writeFileSync(join(store, 'icon-128.png'), new Resvg(svg).render().asPng());

const css = `
@font-face{font-family:Geist;font-weight:100 900;src:url("${font}")}
*{box-sizing:border-box}
body{margin:0;background:#f5f5f5;color:#171717;font:500 24px/1.15 Geist;overflow:hidden}
h1{margin:0;font-weight:600;font-size:42px;letter-spacing:-.04em}
header{display:flex;align-items:center;justify-content:space-between;height:102px}
.brand{display:flex;align-items:center;gap:10px;font-weight:600;letter-spacing:-.03em}
.brand img{width:36px}
figure{margin:0;overflow:hidden;border-radius:8px;outline:1px solid #0002;outline-offset:-1px;display:grid;place-items:center}
figure img{display:block;width:100%}
`;
const brand = '<div class="brand"><img src="../icon-128.png">Lensprout</div>';
const view = (name) => `<figure><img src="../raw/${name}.png"></figure>`;
const pages = [
  ['1-auto-zoom', 'Zoom in on clicks automatically', 'click'],
  ['2-editor', 'Edit zooms on the timeline', 'editor-zoom'],
  ['3-typing', 'Follow typing in a form', 'typing'],
  ['4-3d-stage', 'Put a recording in a laptop frame', 'laptop'],
  ['5-export', 'Export an MP4 or GIF locally', 'export'],
].map(([file, title, image]) => ({
  file: 'screenshots/' + file,
  width: 1280,
  height: 800,
  css: `body{padding:0 48px}figure{height:660px}
    figure img{width:100%;height:660px;object-fit:cover}
    ${image === 'editor-zoom' ? 'figure{width:1056px;margin:auto}figure img{object-fit:contain}' : ''}
    ${image === 'export' ? 'figure img{transform:scale(1.52)}' : ''}`,
  html: `<header><h1>${title}</h1>${brand}</header>${view(image)}`,
}));
pages.push(
  {
    file: 'marquee-1400x560',
    width: 1400,
    height: 560,
    css: `body{height:100vh;display:grid;grid-template-columns:1fr 808px;align-items:center;padding:0 40px 0 56px;gap:36px}
    .brand{font-size:32px;gap:12px;margin-bottom:28px}.brand img{width:46px}
    h1{font-size:52px;line-height:1.1;text-wrap:balance}`,
    html: `<main>${brand}<h1>Automatic zoom for screen recordings</h1></main>${view('editor-zoom')}`,
  },
  {
    file: 'promo-tile-440x280',
    width: 440,
    height: 280,
    css: `body{padding:0 32px}header{height:54px}.brand{font-size:22px;gap:6px}.brand img{width:30px}h1{font-size:18px}
    figure{height:210px;background:white}figure img{width:100%;height:210px;object-fit:cover}`,
    html: `<header>${brand}<h1>Automatic zoom</h1></header>${view('click')}`,
  },
);
const browser = await chromium.launch();
try {
  for (const { file, width, height, css: layout, html } of pages) {
    const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 2 });
    const source = join(build, 'page.html'),
      raw = join(build, 'artwork.png');
    writeFileSync(
      source,
      `<!doctype html><meta charset="utf-8"><style>${css}${layout}</style>${html}`,
    );
    await page.goto(pathToFileURL(source).href);
    await page.evaluate(async () => {
      await document.fonts.ready;
      if (!document.fonts.check('600 42px Geist')) throw Error('Geist failed to load');
      await Promise.all([...document.images].map((i) => i.decode()));
    });
    await page.screenshot({ path: raw });
    await page.close();
    execFileSync('ffmpeg', [
      '-y',
      '-loglevel',
      'error',
      '-i',
      raw,
      '-vf',
      `scale=${width}:${height}:flags=lanczos,format=rgb24`,
      join(store, file + '.png'),
    ]);
    console.log(file);
  }
} finally {
  await browser.close();
}
