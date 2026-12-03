const assert = require('node:assert/strict');
const test = require('node:test');
const snapshot = require('../source/_data/downloads.json');
const {
  API, PROXY, CACHE_KEY, normalizeRelease, detectPlatform, initialRelease, refreshRelease, render,
} = require('../themes/zhuye/source/js/downloads.js');

const checkedAt = Date.parse(snapshot.checked_at);
const response = (data) => ({ ok: true, json: async () => data });
const makeStorage = () => {
  const entries = new Map();
  return { getItem: (key) => entries.get(key), setItem: (key, value) => entries.set(key, value) };
};
function version(tag) {
  return JSON.parse(JSON.stringify(snapshot).replaceAll(snapshot.tag_name, tag)
    .replaceAll(snapshot.tag_name.slice(1), tag.slice(1)));
}

test('snapshot lists only genuine supported installers', () => {
  const release = normalizeRelease(snapshot);
  assert.equal(release.assets.length, 5);
  assert.deepEqual([...new Set(release.assets.map(({ platform }) => platform))].sort(),
    ['linux-x64', 'macos-arm64', 'macos-x64', 'windows-x64']);
  assert.ok(release.assets.every(({ url, proxyUrl }) => proxyUrl === PROXY + url));
});

test('rejects unexpected URLs, tags, installer names and incomplete releases', () => {
  assert.equal(normalizeRelease({ ...snapshot, draft: true }), null);
  assert.equal(normalizeRelease({ ...snapshot, prerelease: true }), null);
  assert.equal(normalizeRelease({ ...snapshot, html_url: 'https://example.org' }), null);
  const first = snapshot.assets[0];
  const assets = [
    { ...first, browser_download_url: 'https://example.org/Fake.dmg' },
    { ...first, browser_download_url: first.browser_download_url + '?other=1' },
    { ...first, name: 'ZhuYe_9.9.9_aarch64.dmg' },
    { ...first, state: 'new' },
    { ...first, size: 0 },
  ];
  assert.equal(normalizeRelease({ ...snapshot, assets }), null);
});

test('cached data cannot roll the snapshot back or carry a future check', () => {
  const storage = makeStorage();
  storage.setItem(CACHE_KEY, JSON.stringify({ data: version('v0.0.7'), checkedAt: checkedAt + 50 }));
  assert.equal(initialRelease(snapshot, storage, checkedAt + 100).source, 'snapshot');
  storage.setItem(CACHE_KEY, JSON.stringify({ data: version('v0.0.9'), checkedAt: checkedAt + 150 }));
  assert.equal(initialRelease(snapshot, storage, checkedAt + 100).source, 'snapshot');
  assert.equal(initialRelease(snapshot, storage, checkedAt + 160).release.tag, 'v0.0.9');
});

test('tries official API first, then proxy, and keeps the previous release on subsequent failure', async () => {
  const storage = makeStorage();
  const previous = initialRelease(snapshot, storage, checkedAt);
  const urls = [];
  const next = await refreshRelease(previous, storage, async (url) => {
    urls.push(url);
    if (url === API) return { ok: false };
    return response(version('v0.0.9'));
  }, () => checkedAt + 10);
  assert.deepEqual(urls, [API, PROXY + API]);
  assert.equal(next.source, 'proxy');
  assert.equal(next.release.tag, 'v0.0.9');
  const offline = await refreshRelease(next, storage, async () => { throw new Error('Offline'); }, () => checkedAt + 50);
  assert.equal(offline, next);
  assert.equal(initialRelease(snapshot, storage, checkedAt + 100).checkedAt, checkedAt + 10);
});

test('rejects an older API result and uses a newer response saved by another tab', async () => {
  const storage = makeStorage();
  const previous = initialRelease(snapshot, storage, checkedAt);
  const older = await refreshRelease(previous, storage, async () => response(version('v0.0.7')), () => checkedAt + 10);
  assert.equal(older, previous);
  storage.setItem(CACHE_KEY, JSON.stringify({ data: version('v0.0.10'), checkedAt: checkedAt + 11 }));
  const concurrent = await refreshRelease(previous, storage, async () => response(version('v0.0.9')), () => checkedAt + 12);
  assert.equal(concurrent.release.tag, 'v0.0.10');
});

test('uses high-entropy architecture and treats ambiguous or mobile devices as manual selection', async () => {
  const hints = (platform, architecture, bitness, wow64 = false) => ({
    userAgentData: { platform, getHighEntropyValues: async () => ({ architecture, bitness, wow64 }) },
  });
  assert.equal(await detectPlatform(hints('Windows', 'arm', '64')), 'windows-arm64');
  assert.equal(await detectPlatform(hints('macOS', 'arm', '64')), 'macos-arm64');
  assert.equal(await detectPlatform(hints('Linux', 'x86', '64')), 'linux-x64');
  assert.equal(await detectPlatform(hints('Windows', 'x86', '32', true)), null);
  assert.equal(await detectPlatform({ userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)' }), null);
  assert.equal(await detectPlatform({ userAgent: 'Mozilla/5.0 (X11; Linux aarch64)' }), 'linux-arm64');
  assert.equal(await detectPlatform({ ...hints('Linux', 'arm', '64'), userAgent: 'Mozilla/5.0 (Linux; Android 14)' }), null);
});

test('labels cached versions with their check date even before they become stale', () => {
  const status = { textContent: '' };
  const container = { querySelectorAll: (selector) => selector === '[data-download-status]' ? [status] : [] };
  const state = initialRelease(snapshot, makeStorage(), checkedAt + 100);
  render(container, state, null, 'zh-CN', checkedAt + 100);
  assert.match(status.textContent, /缓存版本.*检查于/);
  render(container, state, null, 'zh-CN', checkedAt + 25 * 60 * 60 * 1000);
  assert.match(status.textContent, /上次可用版本.*检查于/);
});

test('preserves the release link while data is unavailable and shows a missing installer once verified', () => {
  const fallback = { href: 'https://github.com/Asketisch/ZhuYe-Desktop/releases/latest' };
  const slot = {
    children: [fallback],
    dataset: {},
    textContent: '',
    replaceChildren() { this.children = []; },
  };
  const group = { dataset: { downloadPlatform: 'windows-arm64' }, querySelector: () => slot };
  const container = {
    querySelectorAll: (selector) => selector === '[data-download-platform]' ? [group] : [],
  };

  render(container, null, null, 'en', checkedAt, true);
  render(container, null, null, 'en', checkedAt);
  assert.deepEqual(slot.children, [fallback]);
  assert.equal(slot.textContent, '');

  const state = initialRelease(snapshot, makeStorage(), checkedAt);
  render(container, state, null, 'en', checkedAt);
  assert.deepEqual(slot.children, []);
  assert.equal(slot.textContent, 'No installer for this platform');
});
