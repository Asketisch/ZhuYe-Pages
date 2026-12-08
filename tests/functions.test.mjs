import assert from 'node:assert/strict';
import test from 'node:test';
import { onRequestGet as getLeaderboardData, onRequestOptions as optionsLeaderboard } from '../functions/api/leaderboards/[[path]].ts';
import { onRequestGet as getRelease, onRequestOptions as optionsRelease } from '../functions/api/releases/[repo].ts';

function withMockFetch(handler, fn) {
  const original = globalThis.fetch;
  globalThis.fetch = handler;
  return Promise.resolve()
    .then(fn)
    .finally(() => {
      globalThis.fetch = original;
    });
}

test('releases Pages Function validates repository whitelist, strips payload, and sets CORS & SWR headers', async () => {
  const unknown = await getRelease({
    params: { repo: 'unknown-repo' },
    request: new Request('https://zhuye.info/api/releases/unknown-repo'),
    env: {},
    waitUntil: () => {},
  });
  assert.equal(unknown.status, 404);

  const preflight = await optionsRelease({} );
  assert.equal(preflight.status, 204);
  assert.equal(preflight.headers.get('Access-Control-Allow-Origin'), '*');

  await withMockFetch(
    async (url, init) => {
      assert.equal(url, 'https://api.github.com/repos/Asketisch/ZhuYe-Desktop/releases/latest');
      assert.equal(init.headers.Authorization, 'Bearer secret-test-token');
      return new Response(
        JSON.stringify({
          tag_name: 'v0.0.9',
          html_url: 'https://github.com/Asketisch/ZhuYe-Desktop/releases/tag/v0.0.9',
          published_at: '2026-12-04T15:11:34Z',
          draft: false,
          prerelease: false,
          body: 'huge release notes stripped out',
          author: { login: 'bot' },
          assets: [
            {
              name: 'ZhuYe_0.0.9_arm64.dmg',
              browser_download_url: 'https://github.com/Asketisch/ZhuYe-Desktop/releases/download/v0.0.9/ZhuYe_0.0.9_arm64.dmg',
              size: 44702210,
              state: 'uploaded',
              uploader: { login: 'bot' },
            },
          ],
        }),
        { status: 200 },
      );
    },
    async () => {
      const res = await getRelease({
        params: { repo: 'desktop' },
        request: new Request('https://zhuye.info/api/releases/desktop'),
        env: { GITHUB_TOKEN: 'secret-test-token' },
        waitUntil: () => {},
      });
      assert.equal(res.status, 200);
      assert.equal(res.headers.get('Access-Control-Allow-Origin'), '*');
      assert.match(res.headers.get('Cache-Control'), /s-maxage=900/);
      const body = await res.json();
      assert.equal(body.tag_name, 'v0.0.9');
      assert.equal(body.body, undefined);
      assert.equal(body.assets[0].uploader, undefined);
    },
  );
});

test('leaderboards Pages Function enforces path whitelist and schema validation', async () => {
  const blocked = await getLeaderboardData({
    params: { path: ['..', '..', 'secret.json'] },
    request: new Request('https://zhuye.info/api/leaderboards/../../secret.json'),
    env: {},
    waitUntil: () => {},
  });
  assert.equal(blocked.status, 404);

  const preflight = await optionsLeaderboard({});
  assert.equal(preflight.status, 204);
  assert.equal(preflight.headers.get('Access-Control-Allow-Origin'), '*');

  await withMockFetch(
    async (url) => {
      assert.equal(url, 'https://raw.githubusercontent.com/Asketisch/LLMLeaderboards/main/data/api/v1/manifest.json');
      return new Response(JSON.stringify({ sources: [{ id: 'arena_text' }] }), { status: 200 });
    },
    async () => {
      const okRes = await getLeaderboardData({
        params: { path: ['api', 'v1', 'manifest.json'] },
        request: new Request('https://zhuye.info/api/leaderboards/api/v1/manifest.json'),
        env: {},
        waitUntil: () => {},
      });
      assert.equal(okRes.status, 200);
      assert.equal(okRes.headers.get('Access-Control-Allow-Origin'), '*');
      assert.match(okRes.headers.get('Cache-Control'), /s-maxage=3600/);
    },
  );

  await withMockFetch(
    async () => new Response(JSON.stringify({ error: 'corrupted' }), { status: 200 }),
    async () => {
      const badSchema = await getLeaderboardData({
        params: { path: ['api', 'v1', 'manifest.json'] },
        request: new Request('https://zhuye.info/api/leaderboards/api/v1/manifest.json'),
        env: {},
        waitUntil: () => {},
      });
      assert.equal(badSchema.status, 502);
    },
  );
});
