const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const code = fs.readFileSync('source/leaderboards/js/data.js', 'utf8');
function load(fetch) {
  const window = {};
  vm.runInNewContext(code, {window, fetch, AbortController, setTimeout, clearTimeout});
  return window.LeaderboardData;
}
test('uses proxy first and reads a valid manifest', async () => {
  const calls = [];
  const api = load(async url => { calls.push(url); return {ok:true, json:async()=>({sources:[]})}; });
  await api.fetchJson('/api/v1/manifest.json');
  assert.match(calls[0], /^https:\/\/gh-proxy\.com\/https:\/\/raw\.githubusercontent\.com\//);
  assert.equal(calls.length, 1);
});
test('falls back to GitHub when proxy fails or returns an invalid schema', async () => {
  const calls = [];
  const api = load(async url => {calls.push(url); return {ok:true,json:async()=>calls.length === 1 ? {error:'unavailable'} : {models:[]}};});
  await api.fetchJson('/api/v1/unified_models.json');
  assert.equal(calls.length, 2);
  assert.match(calls[1], /^https:\/\/raw\.githubusercontent\.com\//);
});
test('reports failure if both sources fail', async () => {
  const api = load(async () => ({ok:false,status:503}));
  await assert.rejects(api.fetchJson('/api/v1/manifest.json'));
});
