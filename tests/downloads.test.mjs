import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import {
  API,
  CACHE_KEY,
  detectPlatform,
  formatBytes,
  initialRelease,
  matchingAssets,
  normalizeRelease,
  PROXY,
  refreshRelease,
} from '../src/lib/downloads-core.ts';

const desktopSnapshot = JSON.parse(fs.readFileSync(new URL('../src/data/downloads-desktop.json', import.meta.url), 'utf8'));
const cliSnapshot = JSON.parse(fs.readFileSync(new URL('../src/data/downloads-cli.json', import.meta.url), 'utf8'));

const checkedAt = Date.parse(desktopSnapshot.checked_at);
const response = (data) => ({ ok: true, json: async () => data });
const makeStorage = () => {
  const entries = new Map();
  return { getItem: (key) => entries.get(key), setItem: (key, value) => entries.set(key, value) };
};

function version(snapshot, tag) {
  return JSON.parse(
    JSON.stringify(snapshot).replaceAll(snapshot.tag_name, tag).replaceAll(snapshot.tag_name.slice(1), tag.slice(1)),
  );
}

test('desktop snapshot v0.0.9 validates all 6 installers including zhuye-desktop deb and exe', () => {
  const release = normalizeRelease(desktopSnapshot, 'desktop');
  assert.ok(release);
  assert.equal(release.tag, 'v0.0.9');
  assert.equal(release.assets.length, 6);
  assert.deepEqual(
    [...new Set(release.assets.map(({ platform }) => platform))].sort(),
    ['linux-x64', 'macos-arm64', 'macos-x64', 'windows-x64'],
  );
  assert.ok(release.assets.some((asset) => asset.name === 'zhuye-desktop_0.0.9_amd64.deb'));
  assert.ok(release.assets.every(({ url, proxyUrl, size }) => proxyUrl === PROXY + url && size > 0));
});

test('cli snapshot v0.1.4 validates macOS, Linux and Windows archives', () => {
  const release = normalizeRelease(cliSnapshot, 'cli');
  assert.ok(release);
  assert.equal(release.tag, 'v0.1.4');
  assert.equal(release.assets.length, 4);
  assert.deepEqual(
    release.assets.map((asset) => asset.platform).sort(),
    ['linux-x64', 'macos-arm64', 'macos-x64', 'windows-x64'],
  );
});

test('universal macOS DMG matches both macos-arm64 and macos-x64', () => {
  const universalRelease = normalizeRelease(
    {
      ...desktopSnapshot,
      assets: [
        {
          name: 'ZhuYe_0.0.9_universal.dmg',
          browser_download_url: 'https://github.com/Asketisch/ZhuYe-Desktop/releases/download/v0.0.9/ZhuYe_0.0.9_universal.dmg',
          size: 50000000,
          state: 'uploaded',
        },
      ],
    },
    'desktop',
  );
  assert.ok(universalRelease);
  assert.equal(matchingAssets(universalRelease.assets, 'macos-arm64').length, 1);
  assert.equal(matchingAssets(universalRelease.assets, 'macos-x64').length, 1);
  assert.equal(matchingAssets(universalRelease.assets, 'linux-x64').length, 0);
});

test('rejects unexpected URLs, tags, installer names and incomplete releases', () => {
  assert.equal(normalizeRelease({ ...desktopSnapshot, draft: true }), null);
  assert.equal(normalizeRelease({ ...desktopSnapshot, prerelease: true }), null);
  assert.equal(normalizeRelease({ ...desktopSnapshot, html_url: 'https://example.org' }), null);
  const first = desktopSnapshot.assets[0];
  const assets = [
    { ...first, browser_download_url: 'https://example.org/Fake.dmg' },
    { ...first, browser_download_url: `${first.browser_download_url}?other=1` },
    { ...first, name: 'ZhuYe_9.9.9_aarch64.dmg' },
    { ...first, state: 'new' },
    { ...first, size: 0 },
  ];
  assert.equal(normalizeRelease({ ...desktopSnapshot, assets }), null);
});

test('cached data cannot roll the snapshot back or carry a future check', () => {
  const storage = makeStorage();
  storage.setItem(CACHE_KEY, JSON.stringify({ data: version(desktopSnapshot, 'v0.0.8'), checkedAt: checkedAt + 50 }));
  assert.equal(initialRelease(desktopSnapshot, storage, checkedAt + 100).source, 'snapshot');
  storage.setItem(CACHE_KEY, JSON.stringify({ data: version(desktopSnapshot, 'v0.1.0'), checkedAt: checkedAt + 150 }));
  assert.equal(initialRelease(desktopSnapshot, storage, checkedAt + 100).source, 'snapshot');
  assert.equal(initialRelease(desktopSnapshot, storage, checkedAt + 160).release.tag, 'v0.1.0');
});

test('tries edge API first, then GitHub API, then proxy, and preserves verified release when offline', async () => {
  const storage = makeStorage();
  const previous = initialRelease(desktopSnapshot, storage, checkedAt);
  const urls = [];
  const next = await refreshRelease(
    previous,
    storage,
    async (url) => {
      urls.push(url);
      if (url === '/api/releases/desktop' || url === API) return { ok: false };
      return response(version(desktopSnapshot, 'v0.1.0'));
    },
    () => checkedAt + 10,
    'desktop',
    true,
  );
  assert.deepEqual(urls, ['/api/releases/desktop', API, PROXY + API]);
  assert.equal(next.source, 'proxy');
  assert.equal(next.release.tag, 'v0.1.0');

  const offline = await refreshRelease(
    next,
    storage,
    async () => {
      throw new Error('Offline');
    },
    () => checkedAt + 50,
    'desktop',
    true,
  );
  assert.equal(offline, next);
  assert.equal(initialRelease(desktopSnapshot, storage, checkedAt + 100).checkedAt, checkedAt + 10);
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

test('formats binary file sizes legibly', () => {
  assert.equal(formatBytes(44702210), '42.6 MB');
  assert.equal(formatBytes(161449984), '154 MB');
  assert.equal(formatBytes(0), '');
});
