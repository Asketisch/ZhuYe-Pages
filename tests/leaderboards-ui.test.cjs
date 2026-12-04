const test = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { JSDOM } = require('jsdom');

async function loadLeaderboard(models = []) {
  const markup = readFileSync('source/leaderboards/index.html', 'utf8').replace(/^---[\s\S]*?---\n/, '');
  const iconsScript = readFileSync('source/leaderboards/js/provider-icons.js', 'utf8');
  const script = readFileSync('source/leaderboards/js/app.js', 'utf8');
  const { window } = new JSDOM(markup, {
    url: 'https://example.test/leaderboards/',
    runScripts: 'outside-only'
  });
  window.LeaderboardData = {
    fetchJson: async () => ({ sources: [], models }),
    url: (path) => new URL(path, window.location.href).href
  };
  window.eval(iconsScript);
  window.eval(script);
  await new Promise((resolve) => window.document.addEventListener('DOMContentLoaded', resolve, { once: true }));
  await new Promise(setImmediate);
  return window;
}

test('API drawer uses a native dialog, closes from its button or backdrop, and restores focus', async () => {
  const window = await loadLeaderboard();
  const { document } = window;
  const modal = document.getElementById('api-modal');
  const opener = document.getElementById('btn-api-drawer');
  const close = document.getElementById('btn-close-modal');
  assert.ok(modal instanceof window.HTMLDialogElement);
  assert.equal(modal.open, false);
  assert.equal(modal.getAttribute('aria-labelledby'), 'api-modal-title');
  assert.equal(close.autofocus, true);
  // jsdom has no native dialog methods. Exercise the app's wiring while the browser owns modality.
  modal.showModal = () => { modal.open = true; };
  modal.close = () => {
    modal.open = false;
    modal.dispatchEvent(new window.Event('close'));
  };

  opener.click();
  assert.equal(modal.open, true);
  close.focus();
  close.click();
  assert.equal(modal.open, false);
  assert.equal(document.activeElement, opener);

  opener.click();
  modal.querySelector('.modal-card').click();
  assert.equal(modal.open, true);
  modal.click();
  assert.equal(modal.open, false);
  assert.equal(document.activeElement, opener);
  window.close();
});

test('model cells show the brand icon for known providers and plain text otherwise', async () => {
  const window = await loadLeaderboard([
    { canonical_id: 'claude', display_name: 'Claude Opus 5.5', provider: 'Anthropic', composite_rank: 1, composite_score: 90, pillars_covered: 4, scores: {}, ranks: {}, economics: {} },
    { canonical_id: 'muse', display_name: 'Muse Wonder', provider: 'Meta', composite_rank: 2, composite_score: 80, pillars_covered: 3, scores: {}, ranks: {}, economics: {} },
  ]);
  const { document } = window;
  const rows = [...document.querySelectorAll('#lb-tbody tr')];
  assert.equal(rows.length, 2);
  const icon = rows[0].querySelector('.lb-model .provider-chip img');
  assert.ok(icon, 'known provider gets a brand icon');
  assert.equal(icon.getAttribute('src'), '../assets/providers/claude-color.svg');
  assert.equal(icon.getAttribute('alt'), '');
  assert.equal(rows[1].querySelector('.lb-model .provider-chip'), null, 'unknown provider stays text-only');
  assert.ok(rows[1].querySelector('.lb-model').textContent.includes('Muse Wonder'));
  window.close();
});

test('full leaderboard shortcut still targets a visible heading in directory view', async () => {
  const window = await loadLeaderboard();
  const { document } = window;
  const shortcut = document.querySelector('.see-all');
  const heading = document.querySelector(shortcut.hash);

  document.querySelector('[data-view="directory"]').click();
  assert.equal(document.getElementById('leaderboard-panel').classList.contains('hidden'), true);
  assert.ok(heading.querySelector('h2'));
  assert.equal(heading.closest('.hidden'), null);
  window.close();
});
