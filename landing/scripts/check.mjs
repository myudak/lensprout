// Run after a production build. Pass --site-only for an Astro-only build without /editor/.
import { mkdirSync, readFileSync, readdirSync, existsSync, writeFileSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { preview } from 'astro';
import { chromium } from '@playwright/test';
import { AxeBuilder } from '@axe-core/playwright';
import { SITE_URL, CHROME_STORE_URL } from '../src/site.ts';
import { FAQ } from '../src/content.ts';
import { notices } from './notices.mjs';

const args = process.argv.slice(2);
const siteOnly = args.includes('--site-only');
const outDir = resolve(args.find((arg) => arg !== '--site-only') ?? 'screenshots');
mkdirSync(join(outDir, 'sections'), { recursive: true });
const DIST = resolve('dist');
const PAGES = [
  { name: 'home', path: '/' },
  { name: 'blog', path: '/blog/' },
  { name: 'post-comparison', path: '/blog/lensprout-vs-cursorful/' },
  { name: 'post-guide', path: '/blog/record-screen-chrome-automatic-zoom/' },
  { name: 'privacy', path: '/privacy/' },
  { name: '404', path: '/does-not-exist/', expect404: true },
];
const VIEWPORTS = { desktop: { width: 1440, height: 900 }, mobile: { width: 360, height: 780 } };
const results = {
  pages: [],
  sections: [],
  seo: [],
  links: {},
  feeds: {},
  motion: {},
  interaction: {},
};
const failures = [];
const fail = (msg) => failures.push(msg);
let server;
let browser;

async function ready(page, url) {
  const response = await page.goto(url);
  await page.evaluate(async () => {
    await document.fonts.ready;
    await Promise.all(
      Array.from(document.images, (image) => {
        image.loading = 'eager';
        return image.decode();
      }),
    );
  });
  return response;
}

async function checkPage(origin, pg, scheme, vp, viewport) {
  const context = await browser.newContext({ viewport, colorScheme: scheme });
  const tag = `${pg.path} ${scheme} ${vp}`;
  try {
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    page.on('console', (m) => {
      if (m.type() !== 'error') return;
      if (pg.expect404 && /404/.test(m.text())) return;
      errors.push(m.text());
    });
    const response = await ready(page, origin + pg.path);
    if (response.status() !== (pg.expect404 ? 404 : 200)) fail(`${tag}: HTTP ${response.status()}`);
    if (pg.name === 'home') {
      for (const id of ['features', 'how', 'pricing', 'privacy', 'faq', 'get', 'top']) {
        const file = `sections/${id}-${scheme}-${vp}.png`;
        await page.locator(`#${id}`).screenshot({ path: join(outDir, file) });
        results.sections.push(file);
      }
      await page.locator('#faq astro-island:not([ssr])').waitFor({ state: 'attached' });
      const triggers = page.locator('#faq [data-slot="accordion-trigger"]');
      if ((await triggers.count()) !== FAQ.length) fail(`${tag}: missing FAQ questions`);
      for (const trigger of await triggers.all()) await trigger.click();
      const answers = page.locator('#faq [data-slot="accordion-content"]:visible');
      if ((await answers.count()) !== FAQ.length) fail(`${tag}: FAQ answers did not open`);
      if ((await page.locator(`#top a[href="${CHROME_STORE_URL}"]`).count()) !== 1)
        fail(`${tag}: install link missing`);
      await page.evaluate(() => window.scrollTo(0, 0));
    }
    await page.locator('details').evaluateAll((ds) => ds.forEach((d) => (d.open = true)));
    const isDark = await page.evaluate(() => document.documentElement.classList.contains('dark'));
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    const axe = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'])
      .analyze();
    const file = `${pg.name}-${scheme}-${vp}.png`;
    await page.screenshot({ path: join(outDir, file), fullPage: true, animations: 'disabled' });
    const violations = axe.violations.map((v) => ({
      id: v.id,
      impact: v.impact,
      nodes: v.nodes.map((n) => n.target.join(' ')),
    }));
    results.pages.push({
      page: pg.path,
      scheme,
      viewport: `${viewport.width}x${viewport.height}`,
      darkClass: isDark,
      horizontalOverflowPx: overflow,
      axeViolations: violations,
      consoleErrors: errors,
      screenshot: file,
    });
    if (isDark !== (scheme === 'dark')) fail(`${tag}: theme class wrong`);
    if (overflow > 0) fail(`${tag}: horizontal overflow ${overflow}px`);
    if (violations.length) fail(`${tag}: ${violations.length} axe violation(s)`);
    if (errors.length) fail(`${tag}: console errors ${errors.join(' | ')}`);
    console.log(
      `${tag.padEnd(52)} overflow=${overflow}px axe=${violations.length} errors=${errors.length}`,
    );
    for (const v of violations) console.log(`   axe ${v.id} (${v.impact}): ${v.nodes.join(', ')}`);
  } catch (error) {
    fail(`${tag}: ${error.stack ?? error}`);
  } finally {
    await context.close();
  }
}

try {
  for (const editor of siteOnly ? [false] : [false, true]) {
    const file = join(DIST, editor ? 'editor' : '', 'third-party-notices.txt');
    const text = readFileSync(file, 'utf8');
    if (text !== notices(resolve(editor ? '../extension' : '.'), editor))
      fail(`${file}: incomplete or outdated notices`);
    const required = [
      'shadcn/ui (MIT)',
      'react@',
      'react-dom@',
      'scheduler@',
      '@base-ui/react@',
      '@base-ui/utils@',
      '@hugeicons/react@',
      '@hugeicons/core-free-icons@',
      '@fontsource-variable/geist@',
      '@fontsource-variable/geist-mono@',
      ...(editor
        ? ['Magic UI (MIT)', 'mediabunny@', 'Mozilla Public License Version 2.0']
        : ['/editor/third-party-notices.txt']),
    ];
    for (const marker of required) if (!text.includes(marker)) fail(`${file}: missing ${marker}`);
  }
  server = await preview({ server: { host: '127.0.0.1', port: 5181 } });
  const ORIGIN = `http://127.0.0.1:${server.port}`;
  browser = await chromium.launch();
  // Keep at most two isolated contexts active, including screenshots and axe.
  const jobs = PAGES.flatMap((pg) =>
    ['light', 'dark'].flatMap((scheme) =>
      Object.entries(VIEWPORTS).map(
        ([vp, viewport]) =>
          () =>
            checkPage(ORIGIN, pg, scheme, vp, viewport),
      ),
    ),
  );
  async function worker() {
    for (let job; (job = jobs.shift());) await job();
  }
  await Promise.all([worker(), worker()]);

  // Static SEO checks, links, feeds.
  const htmlFiles = [];
  const walk = (dir) => {
    for (const f of readdirSync(dir)) {
      const p = join(dir, f);
      if (statSync(p).isDirectory()) walk(p);
      else if (f.endsWith('.html')) htmlFiles.push(p);
    }
  };
  walk(DIST);
  const broken = new Set();
  for (const file of htmlFiles) {
    const html = readFileSync(file, 'utf8');
    const rel = file.slice(DIST.length).replace(/\\/g, '/');
    // The demo dashboard is unlisted recording material, not a site page.
    if (rel.startsWith('/demo/') || rel.startsWith('/editor/')) continue;
    const h1 = (html.match(/<h1[\s>]/g) ?? []).length;
    const title = /<title>([^<]*)<\/title>/.exec(html)?.[1] ?? '';
    const desc = /<meta name="description" content="([^"]*)"/.exec(html)?.[1] ?? '';
    const canonical = /<link rel="canonical" href="([^"]*)"/.exec(html)?.[1] ?? '';
    let jsonLdOk = true;
    for (const m of html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)) {
      try {
        JSON.parse(m[1]);
      } catch {
        jsonLdOk = false;
      }
    }
    const descLen = desc.replace(/&#39;|&amp;|&quot;/g, 'x').length;
    const row = {
      file: rel,
      h1,
      titleLength: title.length,
      descriptionLength: descLen,
      canonical,
      jsonLdOk,
    };
    results.seo.push(row);
    if (h1 !== 1) fail(`${rel}: ${h1} h1 elements`);
    if (!title) fail(`${rel}: no title`);
    if (descLen < 50 || descLen > 160) fail(`${rel}: description length ${descLen}`);
    if (!canonical.startsWith(SITE_URL)) fail(`${rel}: canonical ${canonical}`);
    if (!jsonLdOk) fail(`${rel}: invalid JSON-LD`);
    for (const m of html.matchAll(/(?:href|poster|src)="([/#][^"]*)"/g)) {
      const href = m[1];
      if (href.startsWith('//') || href.startsWith('/_astro/')) continue;
      const { pathname, hash } = new URL(href, SITE_URL + rel);
      if (siteOnly && pathname === '/editor/' && !hash) continue;
      const target = pathname.endsWith('/')
        ? join(DIST, pathname, 'index.html')
        : join(DIST, pathname);
      if (
        !existsSync(target) ||
        (hash &&
          !readFileSync(target, 'utf8').includes(`id="${decodeURIComponent(hash.slice(1))}"`))
      )
        broken.add(`${rel} -> ${href}`);
    }
  }
  results.links = { htmlFiles: htmlFiles.length, broken: [...broken] };
  if (broken.size) fail(`broken internal links: ${[...broken].join(', ')}`);
  const posts = readdirSync('src/content/blog').filter((f) => f.endsWith('.md'));
  const sitemap = readdirSync(DIST)
    .filter((f) => /^sitemap-\d+\.xml$/.test(f))
    .map((f) => readFileSync(join(DIST, f), 'utf8'))
    .join('');
  const missingInSitemap = posts
    .map((f) => `${SITE_URL}/blog/${f.replace(/\.md$/, '')}/`)
    .filter((u) => !sitemap.includes(`<loc>${u}</loc>`));
  const rss = readFileSync(join(DIST, 'rss.xml'), 'utf8');
  const rssItems = (rss.match(/<item>/g) ?? []).length;
  results.feeds = { posts: posts.length, missingInSitemap, rssItems };
  if (missingInSitemap.length) fail(`sitemap misses ${missingInSitemap.join(', ')}`);
  if (rssItems !== posts.length) fail(`rss has ${rssItems} items for ${posts.length} posts`);
  console.log('seo', `${htmlFiles.length} html files, broken links ${broken.size}`, results.feeds);

  // Check motion, skip navigation, theme persistence and keyboard disclosure.
  {
    const context = await browser.newContext({
      viewport: VIEWPORTS.desktop,
      colorScheme: 'light',
      reducedMotion: 'reduce',
    });
    const page = await context.newPage();
    await ready(page, ORIGIN + '/');
    results.motion = await page.evaluate(() => ({
      reducedRunning: document.getAnimations().filter((a) => a.playState === 'running').length,
      reducedPlaying: [...document.querySelectorAll('video')].filter((v) => !v.paused).length,
    }));
    if (results.motion.reducedRunning || results.motion.reducedPlaying)
      fail('Unexpected motion under reduced motion');
    await page.keyboard.press('Tab');
    await page.keyboard.press('Enter');
    const skipToContent = await page.evaluate(() => document.activeElement?.id === 'main');
    await page.getByRole('button', { name: 'Switch to dark theme' }).click();
    const afterClick = await page.evaluate(() =>
      document.documentElement.classList.contains('dark'),
    );
    await ready(page, ORIGIN + '/blog/');
    const persistsAcrossPages = await page.evaluate(() =>
      document.documentElement.classList.contains('dark'),
    );
    const relabelled =
      (await page.getByRole('button', { name: 'Switch to light theme' }).count()) === 1;
    await ready(page, ORIGIN + '/#faq');
    const first = page.locator('#faq button').first();
    await first.focus();
    await page.locator('#faq astro-island:not([ssr])').waitFor({ state: 'attached' });
    await page.keyboard.press('Enter');
    const faqOpen = (await first.getAttribute('aria-expanded')) === 'true';
    await page.keyboard.press('Space');
    const faqClosed = (await first.getAttribute('aria-expanded')) === 'false';
    results.interaction = {
      skipToContent,
      afterClick,
      persistsAcrossPages,
      relabelled,
      faqOpen,
      faqClosed,
    };
    console.log('motion', results.motion, 'interaction', results.interaction);
    for (const [k, v] of Object.entries(results.interaction))
      if (!v) fail(`interaction ${k} failed`);
    await context.close();
  }

  // Web editor: import a video, open it in the editor, export an MP4 and check the file.
  if (siteOnly) {
    results.webEditor = 'Not built (--site-only)';
  } else {
    const context = await browser.newContext({
      viewport: VIEWPORTS.desktop,
      acceptDownloads: true,
    });
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    await page.goto(ORIGIN + '/editor/', { waitUntil: 'networkidle' });
    const libraryAxe = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze();
    await page.locator('input[type=file]').setInputFiles(resolve('scripts/fixtures/sample.mp4'));
    await page.waitForURL(/\?project=/, { timeout: 30000 });
    await page.getByRole('button', { name: 'Export video' }).first().waitFor({ timeout: 30000 });
    await page.waitForTimeout(4000);
    await page.screenshot({ path: join(outDir, 'editor-web.png') });
    await page.getByRole('button', { name: 'Export video' }).first().click();
    await page.getByRole('button', { name: 'Start export' }).click();
    const link = page.getByRole('link', { name: 'Download MP4' });
    await link.waitFor({ timeout: 120000 });
    const [download] = await Promise.all([page.waitForEvent('download'), link.click()]);
    const saved = join(outDir, 'editor-web-export.mp4');
    await download.saveAs(saved);
    const size = statSync(saved).size;
    results.webEditor = {
      libraryAxeViolations: libraryAxe.violations.map((v) => v.id),
      exportedBytes: size,
      pageErrors: errors,
    };
    console.log('web editor', results.webEditor);
    if (libraryAxe.violations.length)
      fail(`web editor library: axe ${libraryAxe.violations.map((v) => v.id)}`);
    if (size < 10_000) fail(`web editor export too small (${size} bytes)`);
    if (errors.length) fail(`web editor page errors: ${errors.join(' | ')}`);
    await context.close();
  }
} catch (e) {
  fail(String(e?.stack ?? e));
} finally {
  await browser?.close();
  await server?.stop();
}
results.failures = failures;
writeFileSync(join(outDir, 'check-results.json'), JSON.stringify(results, null, 2) + '\n');
for (const f of failures) console.log('FAIL', f);
console.log(failures.length ? `FAILED (${failures.length})` : 'OK', `â†’ ${outDir}`);
process.exit(failures.length ? 1 : 0);
