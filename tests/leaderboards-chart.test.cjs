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
  }
];

async function loadDashboard() {
  const markup = readFileSync('source/leaderboards/index.html', 'utf8').replace(/^---[\s\S]*?---\n/, '');
  const math = readFileSync('source/leaderboards/js/dashboard-math.js', 'utf8');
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
  assert.equal(icons.length, 2, 'two frontier points get icons');
  const iconNames = icons.map((g) => g.getAttribute('aria-label'));
  assert.ok(iconNames.some((label) => label.includes('Budget Best')));
  assert.ok(iconNames.some((label) => label.includes('Frontier Top')));
  assert.ok(icons.every((g) => g.querySelector('rect[fill]') && g.querySelector('text')));

  const labels = [...svg.querySelectorAll('text.chart-label')].map((t) => t.textContent);
  assert.deepEqual(labels.sort(), ['Budget Best', 'Frontier Top']);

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
  assert.equal(rows.length, 2);
  const badges = rows.map((row) => row.querySelector('.frontier-badge'));
  assert.ok(badges.every((badge) => badge && badge.textContent.length === 1));
  assert.ok(rows.every((row) => row.textContent.includes(row.querySelector('strong').textContent)));
  window.close();
});
