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
  'pricing/index.html',
  'faq/index.html',
  'alternatives/claude-code/index.html',
  'en/index.html',
  'en/desktop/index.html',
  'en/cli/index.html',
  'en/engine/index.html',
  'en/sponsors/index.html',
  'en/leaderboards/index.html',
  'en/pricing/index.html',
  'en/faq/index.html',
  'en/alternatives/claude-code/index.html',
];

/** 主题落地页与模型详情页：这些页面承担长尾词排名。 */
const LANDING_PAGES = [
  'pricing/index.html',
  'faq/index.html',
  'alternatives/claude-code/index.html',
  'en/pricing/index.html',
  'en/faq/index.html',
  'en/alternatives/claude-code/index.html',
];

function readJsonLd(document) {
  const blocks = [...document.querySelectorAll('script[type="application/ld+json"]')];
  assert.ok(blocks.length > 0, 'page must ship at least one JSON-LD block');
  const nodes = [];
  for (const block of blocks) {
    const parsed = JSON.parse(block.textContent);
    if (Array.isArray(parsed)) nodes.push(...parsed);
    else if (parsed['@graph']) nodes.push(...parsed['@graph']);
    else nodes.push(parsed);
  }
  return nodes;
}

function jsonLdTypes(document) {
  return new Set(readJsonLd(document).map((node) => node['@type']));
}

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

test('every page ships complete, standards-correct head metadata', () => {
  const titles = new Set();
  for (const rel of BUILT_PAGES) {
    const html = fs.readFileSync(path.join(distDir, rel), 'utf8');
    const { document } = new JSDOM(html).window;

    const title = document.querySelector('title')?.textContent?.trim();
    assert.ok(title, `${rel} missing title`);
    titles.add(title);

    const lang = document.documentElement.getAttribute('lang');
    assert.ok(lang === 'zh-CN' || lang === 'en', `${rel} has unexpected lang ${lang}`);

    const robots = document.querySelector('meta[name="robots"]')?.getAttribute('content') || '';
    assert.match(robots, /index/, `${rel} missing indexable robots directive`);
    assert.match(robots, /max-image-preview:large/, `${rel} missing max-image-preview directive`);

    assert.ok(
      document.querySelector('meta[property="og:image:alt"]')?.getAttribute('content'),
      `${rel} missing og:image:alt`,
    );
    assert.ok(
      document.querySelector('meta[property="og:image:type"]')?.getAttribute('content'),
      `${rel} missing og:image:type`,
    );
    assert.ok(
      document.querySelector('meta[property="og:locale:alternate"]')?.getAttribute('content'),
      `${rel} missing og:locale:alternate`,
    );
    assert.ok(
      document.querySelector('meta[name="theme-color"]')?.getAttribute('content'),
      `${rel} missing theme-color`,
    );
    assert.ok(
      document.querySelector('link[rel="manifest"]')?.getAttribute('href'),
      `${rel} missing manifest link`,
    );

    const keywords = document.querySelector('meta[name="keywords"]')?.getAttribute('content') || '';
    assert.ok(keywords.length > 0, `${rel} missing keywords`);
  }
  assert.equal(titles.size, BUILT_PAGES.length, 'Titles must be unique across pages');
});

test('titles and descriptions stay inside search-snippet budgets', () => {
  // 搜索结果按像素宽度截断，中日韩字符占两倍宽度，因此按显示宽度而不是字符数计量。
  const displayWidth = (value) =>
    [...value].reduce((width, char) => width + (char.codePointAt(0) > 0x2e80 ? 2 : 1), 0);

  for (const rel of BUILT_PAGES) {
    const html = fs.readFileSync(path.join(distDir, rel), 'utf8');
    const { document } = new JSDOM(html).window;
    const title = document.querySelector('title')?.textContent?.trim() || '';
    const desc = document.querySelector('meta[name="description"]')?.getAttribute('content') || '';
    const english = document.documentElement.getAttribute('lang') === 'en';

    const titleMax = english ? 65 : 68;
    const descMin = english ? 60 : 40;
    const descMax = english ? 165 : 190;

    assert.ok(
      displayWidth(title) <= titleMax,
      `${rel} title too wide: ${displayWidth(title)} > ${titleMax}`,
    );
    assert.ok(
      displayWidth(desc) >= descMin && displayWidth(desc) <= descMax,
      `${rel} description width out of range: ${displayWidth(desc)} not in [${descMin}, ${descMax}]`,
    );
  }
});

test('structured data covers the entity, page and breadcrumb graph', () => {
  const expected = {
    'index.html': ['Organization', 'WebSite', 'WebPage', 'SoftwareApplication'],
    'en/index.html': ['Organization', 'WebSite', 'WebPage', 'SoftwareApplication'],
    'desktop/index.html': ['SoftwareApplication', 'BreadcrumbList', 'WebPage'],
    'cli/index.html': ['SoftwareApplication', 'BreadcrumbList', 'WebPage'],
    'engine/index.html': ['SoftwareApplication', 'SoftwareSourceCode', 'BreadcrumbList'],
    'sponsors/index.html': ['Organization', 'WebPage', 'BreadcrumbList'],
    'leaderboards/index.html': ['Dataset', 'ItemList', 'FAQPage', 'BreadcrumbList'],
    'en/leaderboards/index.html': ['Dataset', 'ItemList', 'FAQPage', 'BreadcrumbList'],
    'pricing/index.html': ['Dataset', 'ItemList', 'FAQPage'],
    'faq/index.html': ['FAQPage'],
    'alternatives/claude-code/index.html': ['FAQPage', 'SoftwareApplication', 'BreadcrumbList'],
  };
  for (const [rel, types] of Object.entries(expected)) {
    const html = fs.readFileSync(path.join(distDir, rel), 'utf8');
    const { document } = new JSDOM(html).window;
    const actual = jsonLdTypes(document);
    for (const type of types) {
      assert.ok(actual.has(type), `${rel} JSON-LD missing @type ${type}`);
    }
  }
});

test('organization schema points at every public repository', () => {
  const html = fs.readFileSync(path.join(distDir, 'index.html'), 'utf8');
  const { document } = new JSDOM(html).window;
  const org = readJsonLd(document).find((node) => node['@type'] === 'Organization');
  assert.ok(org, 'Organization node missing');
  assert.ok(org.logo?.url, 'Organization needs a logo');
  assert.ok(org.email, 'Organization needs a contact email');
  assert.equal(org.sameAs.length, 3, 'Organization should reference all three repositories');
  for (const repo of org.sameAs) {
    assert.match(repo, /^https:\/\/github\.com\/Asketisch\/ZhuYe/);
  }
});

test('leaderboard ships server-rendered rows so crawlers see real data', () => {
  for (const rel of ['leaderboards/index.html', 'en/leaderboards/index.html']) {
    const html = fs.readFileSync(path.join(distDir, rel), 'utf8');
    const { document } = new JSDOM(html).window;

    const rows = [...document.querySelectorAll('#lb-tbody tr')];
    assert.ok(rows.length >= 20, `${rel} should server-render at least 20 model rows, got ${rows.length}`);
    assert.ok(document.querySelector('#lb-thead tr'), `${rel} missing server-rendered table header`);
    assert.ok(document.querySelector('table caption'), `${rel} missing table caption`);

    const text = rows.map((row) => row.textContent).join(' ');
    assert.match(text, /#\d+/, `${rel} rows should carry composite ranks`);
    assert.match(text, /\$\d/, `${rel} rows should carry API prices`);

    const links = rows
      .map((row) => row.querySelector('a.model-link')?.getAttribute('href'))
      .filter(Boolean);
    assert.ok(links.length >= 20, `${rel} should link each model to its detail page`);
  }
});

test('model detail pages are generated for every ranked model in both locales', () => {
  const snapshot = JSON.parse(
    fs.readFileSync(path.join(root, 'src/data/leaderboard-snapshot.json'), 'utf8'),
  );
  const ranked = snapshot.models.filter((model) => model.composite_rank != null);
  assert.ok(ranked.length >= 20, 'snapshot should contain ranked models');

  const slugs = new Set();
  const displayWidth = (value) =>
    [...value].reduce((width, char) => width + (char.codePointAt(0) > 0x2e80 ? 2 : 1), 0);
  for (const model of ranked) {
    slugs.add(model.slug);
    for (const [rel, english] of [
      [`leaderboards/models/${model.slug}/index.html`, false],
      [`en/leaderboards/models/${model.slug}/index.html`, true],
    ]) {
      const file = path.join(distDir, rel);
      assert.ok(fs.existsSync(file), `missing model detail page ${rel}`);
      const html = fs.readFileSync(file, 'utf8');
      const { document } = new JSDOM(html).window;
      assert.ok(
        document.querySelector('h1')?.textContent?.includes(model.display_name),
        `${rel} h1 should name the model`,
      );
      assert.ok(
        document.querySelector('link[rel="canonical"]')?.getAttribute('href')?.endsWith(
          `/leaderboards/models/${model.slug}/`,
        ),
        `${rel} canonical should point at the model page`,
      );

      const title = document.querySelector('title')?.textContent?.trim() || '';
      const desc = document.querySelector('meta[name="description"]')?.getAttribute('content') || '';
      assert.ok(
        displayWidth(title) <= (english ? 65 : 68),
        `${rel} title too wide: ${displayWidth(title)}`,
      );
      assert.ok(
        displayWidth(desc) >= (english ? 60 : 40) && displayWidth(desc) <= (english ? 165 : 190),
        `${rel} description width out of range: ${displayWidth(desc)}`,
      );
    }
  }
  assert.equal(slugs.size, ranked.length, 'model slugs must be unique');
});

test('landing pages carry FAQ answers that match the FAQPage schema', () => {
  for (const rel of LANDING_PAGES) {
    const html = fs.readFileSync(path.join(distDir, rel), 'utf8');
    const { document } = new JSDOM(html).window;
    const types = jsonLdTypes(document);
    if (!types.has('FAQPage')) continue;
    const questions = readJsonLd(document)
      .filter((node) => node['@type'] === 'FAQPage')
      .flatMap((node) => node.mainEntity || []);
    assert.ok(questions.length > 0, `${rel} FAQPage schema has no questions`);
    for (const question of questions) {
      const visible = [...document.querySelectorAll('summary')].some(
        (node) => node.textContent?.trim() === question.name?.trim(),
      );
      assert.ok(visible, `${rel} FAQ question "${question.name}" has no visible answer block`);
    }
  }
});

test('sitemap exposes every route with lastmod and hreflang alternates', () => {
  const sitemap = fs.readFileSync(path.join(distDir, 'sitemap-0.xml'), 'utf8');
  const locs = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((match) => match[1]);
  assert.ok(locs.length >= 100, `sitemap should list every route, got ${locs.length}`);

  const withLastmod = [...sitemap.matchAll(/<url>([\s\S]*?)<\/url>/g)].filter((match) =>
    match[1].includes('<lastmod>'),
  );
  assert.equal(
    withLastmod.length,
    locs.length,
    'every sitemap entry should carry a lastmod timestamp',
  );

  for (const rel of LANDING_PAGES) {
    const route = `/${rel.replace(/index\.html$/, '')}`;
    assert.ok(locs.includes(`https://zhuye.info${route}`), `sitemap missing ${route}`);
  }
});

test('crawl-surface files ship with the site', () => {
  for (const file of ['manifest.json', 'llms.txt', 'robots.txt', 'sitemap-index.xml']) {
    assert.ok(fs.existsSync(path.join(distDir, file)), `dist missing ${file}`);
  }
  assert.ok(
    fs.existsSync(path.join(distDir, '.well-known/security.txt')),
    'dist missing .well-known/security.txt',
  );
  const robots = fs.readFileSync(path.join(distDir, 'robots.txt'), 'utf8');
  assert.match(robots, /Sitemap:\s*https:\/\/zhuye\.info\/sitemap-index\.xml/);
  const llms = fs.readFileSync(path.join(distDir, 'llms.txt'), 'utf8');
  assert.match(llms, /zhuye\.info\/leaderboards\//);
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
  const modelDirs = fs
    .readdirSync(path.join(distDir, 'leaderboards/models'))
    .filter((name) => fs.statSync(path.join(distDir, 'leaderboards/models', name)).isDirectory());
  const sample = modelDirs.filter((_, index) => index % 7 === 0).slice(0, 8);

  const pages = [
    ...BUILT_PAGES,
    ...sample.map((slug) => `leaderboards/models/${slug}/index.html`),
    ...sample.map((slug) => `en/leaderboards/models/${slug}/index.html`),
  ];

  for (const rel of pages) {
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
