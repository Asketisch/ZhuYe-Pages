import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import esbuild from 'esbuild';
import { JSDOM } from 'jsdom';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const distDir = path.join(root, 'dist');

const MODELS = [
  {
    canonical_id: 'budget-best',
    display_name: 'Budget Best',
    provider: 'Anthropic',
    composite_rank: 2,
    composite_score: 88,
    pillars_covered: 4,
    scores: {},
    ranks: {},
    economics: { input_usd_1m: 1, output_usd_1m: 2, input_price_source: 'rank_agent', output_price_source: 'rank_agent' },
  },
  {
    canonical_id: 'dominated',
    display_name: 'Dominated Model',
    provider: 'OpenAI',
    composite_rank: 3,
    composite_score: 70,
    pillars_covered: 3,
    scores: {},
    ranks: {},
    economics: { input_usd_1m: 4, output_usd_1m: 6, input_price_source: 'rank_agent', output_price_source: 'rank_agent' },
  },
  {
    canonical_id: 'frontier-top',
    display_name: 'Frontier Top',
    provider: 'Google',
    composite_rank: 1,
    composite_score: 95,
    pillars_covered: 4,
    scores: {},
    ranks: {},
    economics: { input_usd_1m: 10, output_usd_1m: 30, input_price_source: 'rank_agent', output_price_source: 'rank_agent' },
  },
  {
    canonical_id: 'budget-edge',
    display_name: 'Budget Edge',
    provider: 'Acme Labs',
    composite_rank: 4,
    composite_score: 60,
    pillars_covered: 2,
    scores: {},
    ranks: {},
    economics: { input_usd_1m: 0.5, output_usd_1m: 0.5, input_price_source: 'rank_agent', output_price_source: 'rank_agent' },
  },
];

let cachedClientBundle;
function getCompiledClientScript() {
  if (!cachedClientBundle) {
    const out = esbuild.buildSync({
      entryPoints: [path.join(root, 'src/scripts/leaderboards-client.ts')],
      bundle: true,
      write: false,
      format: 'iife',
      platform: 'browser',
    });
    cachedClientBundle = out.outputFiles[0].text;
  }
  return cachedClientBundle;
}

async function loadLeaderboard(lang = 'zh', models = MODELS) {
  const htmlPath = path.join(distDir, lang === 'en' ? 'en/leaderboards/index.html' : 'leaderboards/index.html');
  const markup = fs.readFileSync(htmlPath, 'utf8');
  const { window } = new JSDOM(markup, {
    url: `https://zhuye.info/${lang === 'en' ? 'en/' : ''}leaderboards/`,
    runScripts: 'outside-only',
  });
  window.fetch = async (url) => {
    const s = String(url);
    if (s.includes('manifest.json')) {
      return { ok: true, json: async () => ({ generated_at: '2026-12-08T04:51:49+00:00', primary_composite_sources: 1, total_redistributable_sources: 1, sources: [] }) };
    }
    if (s.includes('unified_models.json')) {
      return { ok: true, json: async () => ({ model_count: models.length, ranked_composite_count: models.length, models }) };
    }
    return { ok: true, json: async () => ({ entries: [] }) };
  };
  window.eval(getCompiledClientScript());
  await new Promise((resolve) => setTimeout(resolve, 25));
  return window;
}

test('built leaderboards renders frontier SVG, provider chips, tooltips, top-10 and table rows', async () => {
  const window = await loadLeaderboard('zh');
  const { document } = window;
  const svg = document.querySelector('#cost-chart svg');
  assert.ok(svg, 'chart svg renders');
  assert.equal(svg.querySelectorAll('polyline.frontier-line').length, 1);

  const icons = [...svg.querySelectorAll('g.chart-icon')];
  assert.equal(icons.length, 3, 'three frontier points get marks');
  const branded = icons.filter((g) => g.querySelector('image'));
  assert.equal(branded.length, 2);
  assert.deepEqual(
    branded.map((g) => g.querySelector('image').getAttribute('href')).sort(),
    ['/assets/providers/anthropic.svg', '/assets/providers/google-color.svg'],
  );

  const tip = document.querySelector('#cost-chart .chart-tip');
  assert.equal(tip.hidden, true);
  const frontierIcon = icons.find((g) => (g.getAttribute('aria-label') || '').includes('Frontier Top'));
  frontierIcon.dispatchEvent(new window.MouseEvent('mouseenter', { bubbles: true }));
  assert.equal(tip.hidden, false);
  assert.ok(tip.textContent.includes('Frontier Top'));
  frontierIcon.dispatchEvent(new window.MouseEvent('mouseleave', { bubbles: true }));
  assert.equal(tip.hidden, true);

  const rows = [...document.querySelectorAll('#lb-tbody tr')];
  assert.equal(rows.length, 4);
  assert.equal(rows[3].querySelector('.lb-model .provider-chip'), null);
  assert.ok(rows[3].querySelector('.lb-model').textContent.includes('Budget Edge'));

  const topRows = [...document.querySelectorAll('#top-models .top-row')];
  assert.equal(topRows.length, 4);
  window.close();
});

test('API drawer modal opens, closes and restores focus, and directory view keeps heading visible', async () => {
  const window = await loadLeaderboard('en', []);
  const { document } = window;
  const modal = document.getElementById('api-modal');
  const opener = document.getElementById('btn-api-drawer');
  const close = document.getElementById('btn-close-modal');
  assert.ok(modal instanceof window.HTMLDialogElement);

  modal.showModal = () => {
    modal.open = true;
  };
  modal.close = () => {
    modal.open = false;
    modal.dispatchEvent(new window.Event('close'));
  };

  opener.click();
  assert.equal(modal.open, true);
  close.click();
  assert.equal(modal.open, false);
  assert.equal(document.activeElement, opener);

  const shortcut = document.querySelector('.see-all');
  const heading = document.querySelector(shortcut.hash);
  document.querySelector('[data-view="directory"]').click();
  assert.equal(document.getElementById('leaderboard-panel').classList.contains('hidden'), true);
  assert.equal(heading.closest('.hidden'), null);
  window.close();
});
