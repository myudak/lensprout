import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { SITE_URL } from '../src/site.ts';

const read = (file) => readFileSync(file, 'utf8').replaceAll('\r\n', '\n').trim();
const json = (file) => JSON.parse(read(file));

// Resolve the installed runtime tree, including nested versions. Astro's renderer and
// island runtime ship, but the static generator's build pipeline and feed plugins don't.
function packages(root, editor) {
  const packages = new Map();
  function visit(name, parent = root) {
    const lookup = createRequire(join(parent, 'package.json')).resolve.paths(name);
    const dir = lookup
      ?.map((base) => join(base, name))
      .find((path) => existsSync(join(path, 'package.json')));
    if (!dir) throw new Error(`Missing installed dependency: ${name}`);
    const pkg = json(join(dir, 'package.json'));
    const id = `${pkg.name}@${pkg.version}`;
    if (packages.has(id)) return;
    packages.set(id, { dir, pkg });
    if (name === 'astro' || name === '@astrojs/react') return;
    for (const child of Object.keys(pkg.dependencies ?? {})) visit(child, dir);
  }
  for (const name of Object.keys(json(join(root, 'package.json')).dependencies)) {
    if (name !== '@astrojs/rss' && name !== '@astrojs/sitemap') visit(name);
  }
  visit('tailwindcss');
  if (editor) visit('tw-animate-css');
  return [...packages].sort(([a], [b]) => a.localeCompare(b, 'en'));
}

export function notices(root, editor = false) {
  const license = (name) => read(join(process.cwd(), 'scripts/licenses', name + '.txt'));
  const registry = json(join(root, 'src/components/ui/registry.json'));
  const sections = ['Lensprout · ' + (editor ? 'web editor' : 'website') + ' third-party notices'];
  if (!editor) sections.push(`Web editor notices: ${SITE_URL}/editor/third-party-notices.txt`);
  const sources = Object.values(registry.items).map((item) => item.source);
  sections.push(`===== shadcn/ui (MIT) · locally adapted components =====
${sources.filter((url) => url.startsWith('https://ui.shadcn.com/')).join('\n')}
${license('shadcn')}`);
  const magic = registry.items['@magicui/animated-theme-toggler'];
  if (magic)
    sections.push(`===== Magic UI (MIT) · locally adapted theme toggle =====
${magic.source}
${license('magicui')}`);

  for (const [id, { dir, pkg }] of packages(root, editor)) {
    const file = readdirSync(dir).find((f) => /^licen[cs]e(\.(md|txt))?$/i.test(f));
    // The 2.3.8 npm archive declares MIT but omits the upstream license file.
    const body = file
      ? read(join(dir, file))
      : id === 'react-remove-scroll-bar@2.3.8'
        ? license(pkg.name)
        : null;
    if (!body || !pkg.license) throw new Error(`Missing license for ${id}`);
    const archive = `${pkg.name.split('/').at(-1)}-${pkg.version}.tgz`;
    sections.push(`===== ${id} (${pkg.license}) =====
Source package: https://registry.npmjs.org/${pkg.name}/-/${archive}

${body}`);
  }
  return sections.join('\n\n') + '\n';
}
