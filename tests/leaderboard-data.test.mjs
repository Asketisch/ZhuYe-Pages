import assert from 'node:assert/strict';
import test from 'node:test';
import { fetchJson, url as apiUrl } from '../src/lib/leaderboard-data.ts';

test('uses same-origin edge cache endpoint first and reads a valid manifest', async () => {
  const calls = [];
  const data = await fetchJson('/api/v1/manifest.json', async (url) => {
    calls.push(url);
    return { ok: true, json: async () => ({ sources: [] }) };
  });
  assert.equal(calls.length, 1);
  assert.equal(calls[0], '/api/leaderboards/api/v1/manifest.json');
  assert.equal(apiUrl('/api/v1/manifest.json'), '/api/leaderboards/api/v1/manifest.json');
  assert.deepEqual(data, { sources: [] });
});

test('falls back to raw GitHub then gh-proxy when edge endpoint fails or returns invalid schema', async () => {
  const calls = [];
  const data = await fetchJson('/api/v1/unified_models.json', async (url) => {
    calls.push(url);
    if (calls.length === 1) return { ok: false, status: 502, json: async () => ({}) };
    if (calls.length === 2) return { ok: true, json: async () => ({ invalid: true }) };
    return { ok: true, json: async () => ({ models: [{ id: 'm1' }] }) };
  });
  assert.equal(calls.length, 3);
  assert.match(calls[1], /^https:\/\/raw\.githubusercontent\.com\//);
  assert.match(calls[2], /^https:\/\/gh-proxy\.com\/https:\/\/raw\.githubusercontent\.com\//);
  assert.equal(data.models.length, 1);
});

test('reports failure if all sources fail', async () => {
  await assert.rejects(fetchJson('/api/v1/manifest.json', async () => ({ ok: false, status: 503, json: async () => ({}) })));
});
