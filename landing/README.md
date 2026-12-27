# Lensprout landing site

The home page, blog and privacy policy build as a static Astro site. The separate web editor is copied in for production. Use Node 24 or newer.

## Local development

```sh
npm ci
npm run dev                         # http://localhost:5180
npx astro check
npx astro build                     # static site only
npm run check -- --site-only        # check that build without the web editor
npm run build                       # typecheck, static site and web editor
npm run check                       # includes import and MP4 export at /editor/
npm run preview                     # http://localhost:5181
```

The check script starts and stops its own Astro preview. It checks two pages at a time in Playwright Chromium at 1440 and 360 px, in light and dark. Run `npx playwright install chromium` if the browser is missing. Screenshots and `check-results.json` go to `screenshots/` by default. Pass a directory after `npm run check --` to change it. The checks cover axe, console errors, overflow, reduced motion, keyboard navigation, FAQ disclosure, theme persistence, metadata, links and fragments, sitemap and RSS. The explicit `--site-only` mode omits the separately built editor route and its import/export test.

The Astro dev server does not serve the editor. Run `npm run dev:web` from `../extension` for http://localhost:5190/editor/. Production runs `scripts/build-editor.mjs`, which installs the extension’s dependencies if needed, builds the web editor and copies it into `dist/editor/`.

Astro generates `/third-party-notices.txt` from the installed site dependencies. The editor build writes `/editor/third-party-notices.txt` using the extension’s installed dependencies. Both use `scripts/notices.mjs` and the component registries. Pinned upstream license copies in `scripts/licenses/` cover vendored components and packages missing license files. The check script compares the built files with the current dependencies.

## Structure

- `src/layouts/Base.astro` owns metadata, skip navigation, theme initialization, header and footer. The theme uses the `lensprout-landing-theme` storage key and falls back to the system setting.
- `src/pages/index.astro` composes the home page. `src/content.ts` supplies both FAQPage JSON-LD and the FAQ accordion. Only the accordion hydrates on the home page. Native video controls work without scripting.
- `src/components/ui/` contains shadcn/ui Base Nova components for React 19. The source URLs and local edits are in `registry.json`. Resolve registry imports to `src/lib/utils.ts` and icons through `src/components/app/icons.tsx`. Use the same transformations as `../extension/scripts/shadcn-add.mjs`, with landing-relative imports. Do not run the shadcn CLI.
- `src/styles.css` contains the shared Tailwind v4 tokens, locally served Geist and Geist Mono variable fonts (OFL), and article typography. Follow [the design contract](../docs/DESIGN.md). The shared classes are `.site-width`, `.text-link` and `.prose`.
- `src/pages/blog/` renders the posts in `src/content/blog/`. `src/site.ts` holds the site, Chrome Web Store and source URLs. Check feature claims against [the product spec](../docs/PRODUCT_SPEC.md).
- `src/brand/` holds the static mark and wordmark. Keep the mascot geometry in sync with the extension. Regenerate the favicon and 1200 × 630 social image with `npm run favicon` and `npm run og`.

## Home page media

Use original or licensed backgrounds. Keep the filenames, dimensions and subjects when replacing captures. Each silent clip has a matching JPEG poster.

| File | Pixels | Subject |
| --- | --- | --- |
| `public/media/auto-zoom-demo.mp4` and `.jpg` | 1280 × 706 | Exported dashboard walkthrough, zoom into fields and change webcam layouts. |
| `src/assets/screens/editor.png` | 1280 × 800 | Zoom inspector open with visible zoom segments on the timeline. |
| `public/media/editor-demo.mp4` and `.jpg` | 1600 × 884 | Play back the dashboard recording with the Style panel, zoom and camera tracks visible. |
| `src/assets/screens/editor-3d-webcam.png` | 1875 × 1029 | Tilted laptop frame with the dashboard and a webcam in the lower right. |

Other screenshots in `src/assets/screens/` are used by the repository README. See [Rebuilding the product media](../store/LISTING.md#rebuilding-the-product-media) for the shared recording, export and screenshot commands. The illustrated presenter is an original canvas drawing streamed through the extension’s webcam input.

## Deploy

The site is live at https://lensprout.myudak.com (Vercel project `myudaks-projects/lensprout`, connected to the GitHub repository `myudak/lensprout`).

- **Every push to `main` deploys to production.** Other branches and pull requests get preview deployments.
- Vercel builds from the repository with Root Directory `landing` (Astro preset), so `scripts/build-editor.mjs` can reach `../extension` to build the web editor. A CLI deploy from `landing/` alone uploads only that folder and fails at the editor step; push instead.
- `src/site.ts` holds `SITE_URL`; change it if the domain changes.
- `/privacy/` is the Chrome Web Store privacy policy URL; update it whenever the extension's data handling or permissions change.
