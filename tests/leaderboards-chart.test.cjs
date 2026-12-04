const test = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { JSDOM } = require('jsdom');

const MODELS = [
  {
    canonical_id: 'budget-best',
    display_name: 'Budget Best',
    provider: 'Anthropic',
    composite_rank: 2,
    composite_score: 88,
    economics: { input_usd_1m: 1, output_usd_1m: 2, input_price_source: 'rank_agent', output_price_source: 'rank_agent' }
  },
  {
    canonical_id: 'dominated',
    display_name: 'Dominated Model',
    provider: 'OpenAI',
    composite_rank: 3,
    composite_score: 70,
    economics: { input_usd_1m: 4, output_usd_1m: 6, input_price_source: 'rank_agent', output_price_source: 'rank_agent' }
  },
  {
    canonical_id: 'frontier-top',
    display_name: 'Frontier Top',
    provider: 'Google',
    composite_rank: 1,
    composite_score: 95,
    economics: { input_usd_1m: 10, output_usd_1m: 30, input_price_source: 'rank_agent', output_price_source: 'rank_agent' }
  },
  {
    canonical_id: 'budget-edge',
    display_name: 'Budget Edge',
    provider: 'Acme Labs',
    composite_rank: 4,
    composite_score: 60,
    economics: { input_usd_1m: 0.5, output_usd_1m: 0.5, input_price_source: 'rank_agent', output_price_source: 'rank_agent' }
  }
];

async function loadDashboard() {
  const markup = readFileSync('source/leaderboards/index.html', 'utf8').replace(/^---[\s\S]*?---\n/, '');
  const math = readFileSync('source/leaderboards/js/dashboard-math.js', 'utf8');
  const iconsScript = readFileSync('source/leaderboards/js/provider-icons.js', 'utf8');
  const script = readFileSync('source/leaderboards/js/dashboard.js', 'utf8');
  const { window } = new JSDOM(markup, {
    url: 'https://example.test/leaderboards/',
    runScripts: 'outside-only'
  });
  window.LeaderboardData = {
    fetchJson: async () => ({ sources: [], models: MODELS }),
    url: (path) => new URL(path, window.location.href).href
  };
  window.eval(math);
  window.eval(iconsScript);
  window.eval(script);
  await new Promise((resolve) => window.document.addEventListener('DOMContentLoaded', resolve, { once: true }));
  await new Promise(setImmediate);
  return window;
}

test('frontier points render provider icons with accessible model names, others stay plain circles', async () => {
  const window = await loadDashboard();
  const { document } = window;
  const svg = document.querySelector('#cost-chart svg');
  assert.ok(svg, 'chart svg renders');

  assert.equal(svg.querySelectorAll('polyline.frontier-line').length, 1);

  const icons = [...svg.querySelectorAll('g.chart-icon')];
  assert.equal(icons.length, 3, 'three frontier points get marks');
  const branded = icons.filter((g) => g.querySelector('image'));
  assert.equal(branded.length, 2, 'known providers use brand icons');
  assert.deepEqual(branded.map((g) => g.querySelector('image').getAttribute('href')).sort(),
    ['../assets/providers/anthropic.svg', '../assets/providers/google-color.svg']);
  assert.ok(branded.every((g) => g.querySelector('rect.chart-chip')), 'brand icons sit on a light chip');
  // 模型名标签也是 <text>，挂在每个图标组里；字母徽标看的是没有 chart-chip 的底片。
  const monograms = icons.filter((g) => g.querySelector('rect:not(.chart-chip)'));
  assert.equal(monograms.length, 1, 'unknown provider keeps the letter monogram');
  assert.equal(monograms[0].querySelector('text:not(.chart-label)').textContent, 'A');
  const iconNames = icons.map((g) => g.getAttribute('aria-label'));
  assert.ok(iconNames.some((label) => label.includes('Budget Best')));
  assert.ok(iconNames.some((label) => label.includes('Frontier Top')));
  assert.ok(iconNames.some((label) => label.includes('Budget Edge')));

  const labels = [...svg.querySelectorAll('text.chart-label')].map((t) => t.textContent);
  assert.deepEqual(labels.sort(), ['Budget Best', 'Budget Edge', 'Frontier Top']);

  const plain = [...svg.querySelectorAll('circle.chart-point')];
  assert.equal(plain.length, 1, 'dominated point stays a plain circle');
  assert.equal(svg.querySelectorAll('circle.chart-point.best').length, 0, 'best circles replaced by icons');
  window.close();
});

test('hovering any point shows a tooltip containing the model name, leaving hides it', async () => {
  const window = await loadDashboard();
  const { document } = window;
  const tip = document.querySelector('#cost-chart .chart-tip');
  assert.ok(tip);
  assert.equal(tip.hidden, true);

  const icon = [...document.querySelectorAll('g.chart-icon')]
    .find((g) => (g.getAttribute('aria-label') || '').includes('Frontier Top'));
  assert.ok(icon, 'frontier top icon exists');
  icon.dispatchEvent(new window.MouseEvent('mouseenter', { bubbles: true }));
  assert.equal(tip.hidden, false);
  assert.ok(tip.textContent.includes('Frontier Top'));
  icon.dispatchEvent(new window.MouseEvent('mouseleave', { bubbles: true }));
  assert.equal(tip.hidden, true);

  const plain = document.querySelector('circle.chart-point');
  plain.dispatchEvent(new window.MouseEvent('mouseenter', { bubbles: true }));
  assert.equal(tip.hidden, false);
  assert.ok(tip.textContent.includes('Dominated Model'), 'plain points also show model name');
  plain.dispatchEvent(new window.MouseEvent('blur'));
  assert.equal(tip.hidden, true);
  window.close();
});

test('frontier list rows carry provider badges and model names', async () => {
  const window = await loadDashboard();
  const { document } = window;
  const rows = [...document.querySelectorAll('#frontier-list .frontier-item')];
  assert.equal(rows.length, 3);
  const chips = rows.map((row) => row.querySelector('.provider-chip')).filter(Boolean);
  assert.equal(chips.length, 2, 'known providers get brand icons');
  assert.deepEqual(chips.map((chip) => chip.querySelector('img').getAttribute('src')).sort(),
    ['../assets/providers/anthropic.svg', '../assets/providers/google-color.svg']);
  const badges = rows.map((row) => row.querySelector('.frontier-badge')).filter(Boolean);
  assert.equal(badges.length, 1, 'unknown provider keeps the letter badge');
  assert.ok(badges.every((badge) => badge.textContent.length === 1));
  assert.ok(rows.every((row) => row.textContent.includes(row.querySelector('strong').textContent)));
  window.close();
});

test('top models list pairs each name with its brand icon', async () => {
  const window = await loadDashboard();
  const rows = [...window.document.querySelectorAll('#top-models .top-row')];
  assert.equal(rows.length, 4);
  const chips = rows.map((row) => row.querySelector('.provider-chip')).filter(Boolean);
  assert.equal(chips.length, 3, 'Anthropic, Google and OpenAI rows get icons');
  assert.ok(rows.every((row) => row.querySelector('.top-text strong')), 'each row keeps its name and provider text');
  window.close();
});
