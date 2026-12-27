// Real tab capture and export in an isolated Chromium profile. See ../LISTING.md.
import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { basename, extname, join, resolve, sep } from 'node:path';
import { once } from 'node:events';

const root = resolve(import.meta.dirname, '../..');
const { chromium } = createRequire(join(root, 'extension/package.json'))('@playwright/test');
const build = resolve(process.env.LENSPROUT_BUILD || join(root, 'extension/.output/chrome-mv3'));
const dist = resolve(process.env.LENSPROUT_SITE || join(root, 'landing/dist'));
const out = join(root, 'store/raw');
mkdirSync(out, { recursive: true });
if (existsSync(join(build, 'wallpapers'))) throw Error('Rebuild with LENSPROUT_WALLPAPERS=0');
const manifest = JSON.parse(readFileSync(join(build, 'manifest.json'), 'utf8'));
const extensionId = createHash('sha256')
  .update(Buffer.from(manifest.key, 'base64'))
  .digest('hex')
  .slice(0, 32)
  .replace(/[0-9a-f]/g, (c) => String.fromCharCode(97 + parseInt(c, 16)));
const editor = `chrome-extension://${extensionId}/editor.html`;

// Original illustrated host. Keep all camera pixels inside the real webcam pipeline.
function presenter() {
  if (location.pathname !== '/recorder.html') return;
  const media = navigator.mediaDevices,
    capture = media.getUserMedia.bind(media);
  const device = {
    deviceId: 'presenter',
    kind: 'videoinput',
    label: 'Illustrated presenter',
    groupId: 'demo',
  };
  media.enumerateDevices = async () => [{ ...device, toJSON: () => device }];
  media.getUserMedia = async (constraints) => {
    if (constraints.video?.mandatory || constraints.audio?.mandatory) return capture(constraints);
    if (!constraints.video) throw new DOMException('No microphone', 'NotFoundError');
    const canvas = document.createElement('canvas');
    canvas.width = 960;
    canvas.height = 720;
    const c = canvas.getContext('2d');
    const ink = '#292728',
      skin = '#cb8966',
      light = '#e9a780',
      shirt = '#385659';
    function path(d, color, line = 0) {
      const p = new Path2D(d);
      if (line) {
        c.strokeStyle = color;
        c.lineWidth = line;
        c.lineCap = 'round';
        c.stroke(p);
      } else {
        c.fillStyle = color;
        c.fill(p);
      }
    }
    function oval(x, y, rx, ry, color) {
      c.fillStyle = color;
      c.beginPath();
      c.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
      c.fill();
    }
    function paint() {
      const t = performance.now() / 1000;
      c.setTransform(3, 0, 0, 3, 0, 0);
      c.fillStyle = '#dddad3';
      c.fillRect(0, 0, 320, 240);
      if (location.hash === '#setup') c.translate(0, 24);
      // Crew neck and ribbed collar
      path('M48 250 Q52 205 82 195 L138 173 H182 L238 195 Q268 205 272 250Z', shirt);
      path('M112 183 Q161 255 208 183 L188 175 H132Z', '#203e40');
      path('M137 143 L133 178 Q161 221 187 178 L182 143Z', skin);
      path('M137 151 L135 168 Q151 185 185 177 L182 149Z', '#a6644b');
      c.save();
      c.translate(160 + 1.1 * Math.sin(t * 1.4), 121 + 1.4 * Math.sin(t * 2.3));
      c.rotate(0.032 * Math.sin(t * 1.7));
      c.translate(-160, -121);
      path('M108 110 Q84 67 115 46 C124 23 184 14 197 36 Q231 45 211 111Z', ink);
      for (const [x, y, r] of [
        [119, 55, 20],
        [141, 39, 20],
        [164, 40, 24],
        [186, 45, 19],
        [202, 59, 17],
      ])
        oval(x, y, r, r, ink);
      for (const x of [111, 209]) {
        oval(x, 114, 12, 16, skin);
        oval(x, 114, 6, 8, '#a6644b');
      }
      path(
        'M111 93 Q111 54 157 53 Q207 46 209 95 L205 132 C203 151 177 172 160 172 C143 172 117 151 115 132Z',
        light,
      );
      path(
        'M106 102 L105 56 L136 31 L190 34 L214 58 L213 104 Q205 98 198 70 Q189 69 180 56 Q164 77 125 70 Q121 90 106 102Z',
        ink,
      );
      path('M122 89 Q135 82 147 88 M174 88 Q187 82 199 89', ink, 3.7);
      const blink = t % 3.8 < 0.13;
      for (const x of [136, 184]) {
        oval(x + 1.8 * Math.sin(t * 0.9), 106, 3.5, blink ? 0.8 : 5, ink);
        oval(x, 124, 8, 3.5, '#dc896b');
        c.beginPath();
        c.arc(x, 106, 19, 0, Math.PI * 2);
        c.lineWidth = 3;
        c.strokeStyle = ink;
        c.stroke();
      }
      path('M155 104 Q160 100 165 104 M117 102 L109 98 M203 102 L211 98', ink, 3);
      path('M159 110 L155 122 L161 124', '#ad6044', 2.4);
      path(
        'M146 136 Q160 142 174 136 Q160 ' + (150 + 3 * Math.sin(7 * t)) + ' 146 136Z',
        '#753c32',
      );
      path('M147 136 Q160 142 173 136', '#753c32', 2);
      c.restore();
    }
    paint();
    const stream = canvas.captureStream(24);
    const timer = setInterval(() => (stream.active ? paint() : clearInterval(timer)), 1000 / 24);
    return stream;
  };
}

const step = process.argv[2];
const stateFile = join(out, 'session.json');
const session =
  step === 'record'
    ? { profile: basename(mkdtempSync(join(out, 'profile-'))) }
    : JSON.parse(readFileSync(stateFile, 'utf8'));
const context = await chromium.launchPersistentContext(join(out, session.profile), {
  channel: 'chromium',
  headless: true,
  acceptDownloads: true,
  viewport: { width: 1280, height: 800 },
  deviceScaleFactor: 2,
  colorScheme: 'light',
  args: [
    `--disable-extensions-except=${build}`,
    `--load-extension=${build}`,
    `--allowlisted-extension-id=${extensionId}`,
    '--autoplay-policy=no-user-gesture-required',
    '--disable-background-timer-throttling',
  ],
});
context.setDefaultTimeout(60000);
const page = context.pages()[0];
const wait = (ms) => page.waitForTimeout(ms);
const button = (name, p = page) => p.getByRole('button', { name, exact: true });
const click = (name) => button(name).click();
const shot = async (name, loc = page) => {
  await page.mouse.move(0, 0);
  await wait(700);
  await loc.screenshot({ path: join(out, name + '.png') });
  console.log('Captured', name);
};
const saveSession = () => writeFileSync(stateFile, JSON.stringify(session, null, 2));
const types = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2',
};
async function record() {
  // An ephemeral loopback origin gives the browser its normal page permissions.
  const server = createServer((req, res) => {
    let path = join(dist, decodeURIComponent(new URL(req.url, 'http://localhost').pathname));
    if (!path.startsWith(dist + sep)) return res.writeHead(403).end();
    if (existsSync(path) && statSync(path).isDirectory()) path = join(path, 'index.html');
    if (!existsSync(path)) return res.writeHead(404).end();
    res
      .writeHead(200, { 'content-type': types[extname(path)] || 'application/octet-stream' })
      .end(readFileSync(path));
  }).listen(0, '127.0.0.1');
  try {
    await once(server, 'listening');
    const url = `http://127.0.0.1:${server.address().port}/demo/dashboard/`;
    await context.addInitScript(presenter);
    const background = context.serviceWorkers()[0] ?? (await context.waitForEvent('serviceworker'));
    const source = page;
    await source.setViewportSize({ width: 1280, height: 706 });
    await source.goto(url, { waitUntil: 'networkidle' });
    await source.waitForSelector('astro-island:not([ssr])', { state: 'attached' });
    const opened = context.waitForEvent('page');
    session.id = await background.evaluate(
      async ({ url, extensionId }) => {
        await chrome.storage.local.set({
          recorderPrefs: {
            audio: false,
            camera: 'presenter',
            mic: '',
            gain: 1,
            noiseSuppression: true,
            countdown: 0,
          },
          devCaptureMode: 'tab',
          theme: 'light',
        });
        const [tab] = await chrome.tabs.query({ url });
        const id = crypto.randomUUID();
        const r = await chrome.tabs.create({
          url: `chrome-extension://${extensionId}/recorder.html?session=${id}`,
          pinned: true,
        });
        await chrome.storage.session.set({
          session: {
            id,
            sourceTabId: tab.id,
            recorderTabId: r.id,
            sourceTitle: 'Acme dashboard',
            status: 'ready',
          },
        });
        return id;
      },
      { url, extensionId },
    );
    const recorder = await opened;
    await recorder.setViewportSize({ width: 1280, height: 800 });
    await recorder.getByLabel('Camera preview').waitFor();
    await recorder.waitForFunction(() => document.querySelector('video')?.videoWidth > 0);

    await button('Start recording', recorder).click();
    await button('Pause recording', recorder).waitFor({ timeout: 25000 });
    await source.bringToFront();
    const start = Date.now();
    const until = (ms) => wait(Math.max(0, start + ms - Date.now()));
    async function glide(loc, steps = 25, click = true) {
      const b = await loc.boundingBox();
      await source.mouse.move(b.x + b.width / 2, b.y + b.height / 2, { steps });
      await wait(180);
      if (click) await loc.click();
    }
    await source.mouse.move(482, 316);
    await until(1200);
    await glide(source.getByRole('tab', { name: '7 days' }));
    await until(3200);
    await glide(source.getByRole('tab', { name: '3 months' }), 16);
    await until(4500);
    await source.mouse.move(690, 490, { steps: 19 });
    await until(6000);
    await source.mouse.move(904, 300, { steps: 21 });
    await until(9300);
    await glide(button('New invoice'), 29);
    await until(10900);
    await glide(source.getByLabel('Customer name'), 25, false);
    await source.keyboard.type('Atlas Studio', { delay: 125 });
    await until(13500);
    await glide(source.getByLabel('Email'), 12);
    await source.keyboard.type('hello@example.com', { delay: 106 });
    await until(16400);
    await glide(source.getByLabel('Amount (USD)'), 12);
    await source.keyboard.type('1250', { delay: 158 });
    await until(19300);
    await glide(button('Create invoice'), 19);
    await until(20900);
    await source.mouse.move(890, 303, { steps: 20 });
    await until(24200);
    await recorder.bringToFront();
    await button('Stop & open editor', recorder).click();
    await recorder.waitForURL('**/editor.html?project=*', { timeout: 60000 });
    await recorder.getByLabel('Project name').waitFor();
    saveSession();
    console.log('Recorded', session);
  } finally {
    server.close();
  }
}
try {
  if (step === 'record') await record();
  else await openProject();
} catch (e) {
  for (const [i, p] of context.pages().entries()) {
    await p.screenshot({ path: join(out, 'error-' + i + '.png'), scale: 'css' }).catch(() => {});
  }
  throw e;
} finally {
  await context.close();
}

async function openProject() {
  if (step === 'library' || step === 'recorder') {
    await page.goto(editor);
    return step === 'library' ? library() : recorderShot();
  }
  await page.goto(editor + '?project=' + session.id);
  await page.bringToFront();
  await page.evaluate(() => chrome.storage.local.set({ theme: 'light' }));
  const ready = async () => {
    await page.getByLabel('Project name').waitFor();
    await page.waitForFunction(
      () =>
        document.querySelectorAll('video').length === 2 &&
        Array.from(document.querySelectorAll('video')).every((v) => v.readyState >= 2),
    );
  };
  await ready();
  await filmstrip();
  const ruler = page.getByLabel('Timeline ruler');
  const seek = async (t) => {
    // The ruler begins after the sticky track gutter. Fit mode has a 16px inset on each side.
    const bounds = await ruler.boundingBox();
    const seconds = Number(await ruler.getAttribute('aria-valuemax')) / 1e6;
    await page.mouse.click(bounds.x + 16 + ((bounds.width - 32) * t) / seconds, bounds.y + 9);
    await wait(450);
    if (Math.abs(Number(await ruler.getAttribute('aria-valuenow')) / 1e6 - t) > 0.06)
      throw Error('Seek missed at ' + t);
  };
  const zooms = page.getByRole('button', { name: /^Zoom at/ });
  console.log('Automatic zooms', await zooms.evaluateAll((nodes) => nodes.map((n) => n.ariaLabel)));
  if ((await zooms.count()) < 2) throw Error('Expected separate chart and typing zooms');
  const saved = () => page.locator('.save-status').filter({ hasText: 'Saved' }).waitFor();
  if (step === 'style') {
    // Chromium can spend a few seconds starting the recorder before Playwright gets control.
    session.lead = Math.max(
      0,
      Number((await zooms.first().getAttribute('aria-label')).split(' ')[2]) - 1.3,
    );
    saveSession();
    const old = page.getByRole('button', { name: /^Camera segment at/ });
    while (await old.count()) {
      const n = await old.count();
      await old.first().focus();
      await page.keyboard.press('Enter');
      await page.keyboard.press('Delete');
      await old.nth(n - 1).waitFor({ state: 'detached' });
    }
    await click('Clip');
    const trim = page.getByLabel('Trim start (s)');
    await trim.fill(session.lead.toFixed(2));
    await trim.press('Enter');
    await click('Zoom');
    await page.getByRole('tab', { name: 'Global' }).click();
    await page.getByRole('combobox', { name: 'Default zoom depth preset' }).click();
    await page.getByRole('option', { name: 'Shallow' }).click();
    const offset = page.getByLabel('Offset X (%)');
    await offset.fill('8');
    await offset.press('Enter');
    await button('Regenerate auto zoom').first().click();
    // Keep the generated timing and cursor following, with a tighter, centered crop on the form.
    await zooms.last().click();
    await page.getByRole('tab', { name: 'Segment' }).click();
    for (const [field, value] of [
      ['Offset X (%)', '0'],
      ['Magnification', '1.75'],
    ]) {
      const input = page.getByLabel(field, { exact: true });
      await input.fill(value);
      await input.press('Enter');
    }
    const name = page.getByLabel('Project name');
    await name.fill('Acme dashboard');
    await name.press('Enter');
    await click('Style');
    await click('Flat');
    await click('No frame');
    await click('Color');
    const cursor = page.getByRole('switch', { name: 'Overlay cursor' });
    if ((await cursor.getAttribute('aria-checked')) !== 'true') await cursor.click();
    for (const [time, layout] of [
      [6.25, 'Side by side'],
      [19.2, 'Hidden'],
    ]) {
      await seek(session.lead + time);
      await click('Camera');
      await click('Add camera segment');
      await page.getByRole('combobox', { name: 'Camera layout', exact: true }).click();
      await page.getByRole('option', { name: layout, exact: true }).click();
    }
    await wait(800);
    await saved();
    await page.reload();
    await ready();
    await filmstrip();
    await click('Style');
    await seek(session.lead + 3.8);
    await shot('style');
    return;
  }
  if (step === 'export') {
    await click('Style');
    await seek(session.lead + 3.8);
    await click('Export video');
    await click('1080p');
    await click('30 fps');
    await shot('export');
    console.log(await page.locator('.export-summary').innerText());
    await click('Start export');
    const link = page.getByRole('link', { name: 'Download MP4' });
    await link.waitFor({ timeout: 420000 });
    const downloaded = page.waitForEvent('download');
    await link.click();
    await (await downloaded).saveAs(join(out, 'lensprout.mp4'));
    console.log('Saved MP4');
    return;
  }
  if (step === 'screens') return screens(seek, zooms, saved);
  if (step === 'play') return play();
  throw Error('Unknown stage ' + step);
}

async function filmstrip() {
  await page.waitForFunction(() =>
    document.querySelector('.filmstrip')?.style.backgroundImage.includes('data:image'),
  );
}

async function recorderShot() {
  // Use the release screen/window controls here. Only the automated recording needs tab capture.
  await context.addInitScript(presenter);
  const url = await page.evaluate(async () => {
    const id = crypto.randomUUID(),
      tab = await chrome.tabs.getCurrent();
    await chrome.storage.local.remove('devCaptureMode');
    await chrome.storage.local.set({
      recorderPrefs: {
        audio: true,
        camera: 'presenter',
        mic: '',
        countdown: 3,
        gain: 1,
        noiseSuppression: true,
      },
    });
    await chrome.storage.session.set({ session: { id, recorderTabId: tab.id, status: 'ready' } });
    return chrome.runtime.getURL('recorder.html?session=' + id);
  });
  await page.goto(url + '#setup');
  await page.waitForFunction(() => document.querySelector('video')?.videoWidth > 0);
  await page.getByText('Include system audio when Chrome offers it').waitFor();
  await shot('recorder');
  await page.evaluate(() => chrome.storage.session.remove('session'));
}
async function screens(seek, zooms, saved) {
  const moment = (t) => seek(session.lead + t);
  const flat = async () => {
    await click('Style');
    await click('Flat');
    await click('No frame');
    await page.getByRole('combobox', { name: 'Aspect ratio' }).scrollIntoViewIfNeeded();
    await wait(700);
    await saved();
  };
  await flat();
  await page.reload();
  await filmstrip();
  await click('Zoom');
  await moment(3.75);
  await zooms.first().click();
  await page.getByRole('tab', { name: 'Segment' }).waitFor();
  await shot('editor-zoom');
  await page.keyboard.press('Escape');
  await click('Style');
  await moment(17.85);
  await click('Switch to dark theme');
  await wait(650);
  await shot('editor-dark');
  await click('Switch to light theme');
  await wait(650);
  await moment(3.75);
  await click('3D');
  await click('Laptop');
  await click('Right');
  await wait(1300);
  await shot('editor-3d');
  await moment(0.8);
  await click('Left');
  await page.setViewportSize({ width: 1875, height: 1029 });
  await wait(900);
  await filmstrip();
  await shot('editor-3d-webcam');
  // Store artwork uses a front-facing laptop, with no tilt applied to the screenshot.
  await click('Straight');
  await wait(950);
  const frame = await page
    .getByLabel('Composition preview')
    .evaluate((c) => c.toDataURL().split(',')[1]);
  writeFileSync(join(out, 'laptop.png'), Buffer.from(frame, 'base64'));
  await flat();
}

async function play() {
  await page.setViewportSize({ width: 1600, height: 884 });
  await click('Style');

  // Leave decoding headroom for the separate webcam track while recording the editor.
  const speed = 0.5;
  await page.getByRole('combobox', { name: 'Playback speed' }).click();
  await page.getByRole('option', { name: speed + '×' }).click();
  await wait(1100);
  await filmstrip();
  await click('Jump to start');
  await page.mouse.move(0, 0);
  await page.waitForFunction(() =>
    [...document.querySelectorAll('video')].every((v) => !v.seeking && v.readyState >= 2),
  );
  await wait(1200);
  const cdp = await context.newCDPSession(page);
  const frames = [],
    dir = mkdtempSync(join(out, 'playback-'));
  cdp.on('Page.screencastFrame', ({ data, metadata, sessionId }) => {
    void cdp.send('Page.screencastFrameAck', { sessionId }).catch(() => {});
    const file = frames.length + '.jpg';
    writeFileSync(join(dir, file), Buffer.from(data, 'base64'));
    frames.push({ file, t: metadata.timestamp });
  });
  // CDP can deliver frames out of order. Use their presentation timestamps, not arrival order.
  await page.evaluate(() => {
    const video = document.querySelector('video');
    for (const name of ['playing', 'pause'])
      video.addEventListener(
        name,
        () => {
          window[name] = Date.now() / 1000;
        },
        { once: true },
      );
  });
  await cdp.send('Page.startScreencast', {
    format: 'jpeg',
    quality: 96,
    maxWidth: 1600,
    maxHeight: 884,
  });
  await wait(500);
  await button('Play preview').evaluate((b) => b.click());
  await page.waitForFunction(() => window.playing, {}, { timeout: 5000 });
  await page.waitForFunction(() => window.pause, {}, { timeout: 120000 });
  await cdp.send('Page.stopScreencast');
  const [start, end] = await page.evaluate(() => [window.playing, window.pause]);
  const kept = frames.filter((f) => f.t >= start && f.t < end).sort((a, b) => a.t - b.t);
  const seconds = (end - start) * speed;
  if (kept.length < 300 || seconds < 20 || seconds > 30)
    throw Error('Incomplete playback, retry the play stage');
  // Resample to real time at 30 fps. Reuse the nearest real editor frame for each output sample.
  let i = 0;
  const list = Array.from({ length: Math.round(seconds * 30) }, (_, index) => {
    const t = start + index / (30 * speed);
    while (i + 1 < kept.length && Math.abs(kept[i + 1].t - t) < Math.abs(kept[i].t - t)) i++;
    return `file ${kept[i].file}\noption framerate 30\nduration 0.033333`;
  }).join('\n');
  writeFileSync(join(dir, 'frames.txt'), list + '\n');
  session.playback = basename(dir);
  saveSession();
  console.log('Playback', kept.length, 'frames in', seconds, 'seconds');
}

async function library() {
  await page.setViewportSize({ width: 1024, height: 550 });
  await page.getByRole('heading', { name: 'Acme dashboard' }).waitFor();
  await click('Grid view');
  for (const title of ['Camera layout', 'New invoice', 'Revenue ranges']) {
    // Replace only our own sample imports when regenerating the library in this profile.
    const item = page.getByRole('heading', { name: title, exact: true });
    if (await item.count()) {
      await click('Actions for ' + title);
      await page.getByRole('menuitem', { name: 'Delete ' + title }).click();
      await click('Delete recording');
      await item.waitFor({ state: 'detached' });
    }
    await page.locator('input[type=file]').setInputFiles(join(out, title + '.mp4'));
    await page.waitForURL('**/editor.html?project=*');
    await page.getByLabel('Project name').waitFor();
    await page.goto(editor);
    await page.getByRole('heading', { name: title }).waitFor();
  }
  await page.waitForFunction(() => document.querySelectorAll('main img').length >= 4);
  await shot('library');
}
