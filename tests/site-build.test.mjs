import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { JSDOM } from 'jsdom';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const distDir = path.join(root, 'dist');

const BUILT_PAGES = [
  'index.html',
  'desktop/index.html',
  'cli/index.html',
  'engine/index.html',
  'sponsors/index.html',
  'leaderboards/index.html',
  'en/index.html',
  'en/desktop/index.html',
  'en/cli/index.html',
  'en/engine/index.html',
  'en/sponsors/index.html',
  'en/leaderboards/index.html',
];

test('all built pages emit unique canonical, hreflang, OG, Twitter and non-empty descriptions', () => {
  const descriptions = new Set();
  for (const rel of BUILT_PAGES) {
    const html = fs.readFileSync(path.join(distDir, rel), 'utf8');
    const { document } = new JSDOM(html).window;
    const desc = document.querySelector('meta[name="description"]')?.getAttribute('content');
    assert.ok(desc && desc.length > 20, `${rel} missing description`);
    descriptions.add(desc);
    assert.ok(document.querySelector('link[rel="canonical"]')?.getAttribute('href'), `${rel} missing canonical`);
    assert.ok(document.querySelector('link[rel="alternate"][hreflang="zh-CN"]'), `${rel} missing hreflang zh-CN`);
    assert.ok(document.querySelector('link[rel="alternate"][hreflang="en"]'), `${rel} missing hreflang en`);
    assert.ok(document.querySelector('link[rel="alternate"][hreflang="x-default"]'), `${rel} missing hreflang x-default`);
    assert.ok(document.querySelector('meta[property="og:image"]')?.getAttribute('content')?.endsWith('.png'), `${rel} missing og:image`);
    assert.equal(document.querySelector('meta[name="twitter:card"]')?.getAttribute('content'), 'summary_large_image');
  }
  assert.ok(descriptions.size >= 8, 'Pages should have page-specific descriptions');
});

test('static asset size budgets and Cloudflare infrastructure files are present', () => {
  const favicon = fs.statSync(path.join(distDir, 'favicon-32.png'));
  assert.ok(favicon.size < 5 * 1024, `favicon-32.png too large: ${favicon.size}`);
  assert.ok(fs.existsSync(path.join(distDir, '_headers')));
  assert.ok(fs.existsSync(path.join(distDir, 'robots.txt')));
  assert.ok(fs.existsSync(path.join(distDir, 'sitemap-index.xml')));
  assert.ok(fs.existsSync(path.join(distDir, '404.html')));

  const astroAssetsDir = path.join(distDir, '_astro');
  for (const name of fs.readdirSync(astroAssetsDir)) {
    const size = fs.statSync(path.join(astroAssetsDir, name)).size;
    assert.ok(size <= 110 * 1024, `dist/_astro/${name} exceeds 110 KB (${size} bytes)`);
  }
});

test('bug report links point to the repository corresponding to each page', () => {
  const cases = [
    ['index.html', 'ZhuYe'],
    ['engine/index.html', 'ZhuYe'],
    ['sponsors/index.html', 'ZhuYe'],
    ['cli/index.html', 'ZhuYe-CLI'],
    ['desktop/index.html', 'ZhuYe-Desktop'],
    ['en/cli/index.html', 'ZhuYe-CLI'],
    ['en/desktop/index.html', 'ZhuYe-Desktop'],
  ];
  for (const [rel, repo] of cases) {
    const html = fs.readFileSync(path.join(distDir, rel), 'utf8');
    assert.ok(html.includes(`https://github.com/Asketisch/${repo}/issues`), `${rel} should link to ${repo} issues`);
  }
});

test('home pages include Desktop + CLI download snapshots, macOS xattr notice, and Lightbox', () => {
  for (const rel of ['index.html', 'en/index.html']) {
    const html = fs.readFileSync(path.join(distDir, rel), 'utf8');
    const { document } = new JSDOM(html).window;
    assert.ok(document.querySelector('[data-download-snapshot="desktop"]'), `${rel} missing desktop snapshot`);
    assert.ok(document.querySelector('[data-download-snapshot="cli"]'), `${rel} missing cli snapshot`);
    assert.equal(document.querySelectorAll('[data-download-panel="desktop"]').length, 1, `${rel} must have exactly 1 desktop panel`);
    assert.equal(document.querySelectorAll('[data-download-panel="cli"]').length, 1, `${rel} must have exactly 1 cli panel`);
    assert.ok(html.includes('xattr -cr /Applications/ZhuYe.app'), `${rel} missing macOS Gatekeeper notice`);
    assert.ok(document.getElementById('zoom-lightbox'), `${rel} missing zoom lightbox`);
    assert.ok(document.querySelector('.entry-matrix'), `${rel} missing 3-surface comparison`);
  }
});

test('engine pages render Shiki highlighted SDK code and family-map', () => {
  for (const rel of ['engine/index.html', 'en/engine/index.html']) {
    const html = fs.readFileSync(path.join(distDir, rel), 'utf8');
    const { document } = new JSDOM(html).window;
    assert.ok(document.querySelector('.family-map'), `${rel} missing family-map`);
    assert.ok(document.querySelector('.product-runtime-flow'), `${rel} missing runtime flow`);
    assert.ok(document.querySelector('.astro-code'), `${rel} missing Shiki highlighted code block`);
  }
});

test('internal anchor and asset links resolve cleanly with zero broken internal files', () => {
  for (const rel of BUILT_PAGES) {
    const html = fs.readFileSync(path.join(distDir, rel), 'utf8');
    const { document } = new JSDOM(html).window;
    const baseRoute = `/${rel.replace(/index\.html$/, '')}`;
    for (const anchor of document.querySelectorAll('a[href^="/"]')) {
      const href = anchor.getAttribute('href').split('#')[0].split('?')[0];
      if (href.startsWith('/api/')) continue;
      const diskPath = href.endsWith('/') ? path.join(distDir, href, 'index.html') : path.join(distDir, href);
      assert.ok(fs.existsSync(diskPath), `Broken internal link ${href} found in ${baseRoute}`);
    }
  }
});
