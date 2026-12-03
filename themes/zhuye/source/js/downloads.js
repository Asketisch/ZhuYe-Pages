(() => {
  const REPOSITORY = 'https://github.com/Asketisch/ZhuYe-Desktop';
  const API = 'https://api.github.com/repos/Asketisch/ZhuYe-Desktop/releases/latest';
  const PROXY = 'https://gh-proxy.com/';
  const CACHE_KEY = 'zhuye-desktop-release-v1';
  const FRESH_FOR = 15 * 60 * 1000;
  const STALE_AFTER = 24 * 60 * 60 * 1000;
  const ARCH = { aarch64: 'arm64', arm64: 'arm64', amd64: 'x64', x86_64: 'x64', x64: 'x64' };
  const FORMATS = { dmg: 'macos', appimage: 'linux', deb: 'linux', msi: 'windows', exe: 'windows' };

  function normalizeRelease(data) {
    if (data?.draft !== false || data.prerelease !== false || !Array.isArray(data.assets)) return null;
    const tag = data.tag_name;
    if (typeof tag !== 'string' || !/^v?\d+\.\d+\.\d+$/.test(tag)) return null;
    if (data.html_url !== `${REPOSITORY}/releases/tag/${tag}`) return null;
    if (typeof data.published_at !== 'string' || !Number.isFinite(Date.parse(data.published_at))) return null;

    const assets = [];
    for (const asset of data.assets) {
      const name = asset?.name;
      if (asset?.state !== 'uploaded' || typeof name !== 'string') continue;
      const match = /^ZhuYe_([\d.]+)_(aarch64|arm64|amd64|x86_64|x64)(?:_[a-z]{2}-[a-z]{2}|-setup)?\.(dmg|appimage|deb|msi|exe)$/i.exec(name);
      if (!match || match[1] !== tag.replace(/^v/, '')) continue;
      const url = `${REPOSITORY}/releases/download/${tag}/${name}`;
      if (asset.browser_download_url !== url || !Number.isSafeInteger(asset.size) || asset.size <= 0) continue;
      const format = match[3].toLowerCase();
      const platform = `${FORMATS[format]}-${ARCH[match[2].toLowerCase()]}`;
      assets.push({ name, url, proxyUrl: PROXY + url, format, platform });
    }
    return assets.length ? { tag, publishedAt: data.published_at, assets } : null;
  }

  function compareVersions(left, right) {
    const parts = (tag) => tag.replace(/^v/, '').split('.').map(Number);
    const a = parts(left);
    const b = parts(right);
    return a[0] - b[0] || a[1] - b[1] || a[2] - b[2];
  }

  function record(raw, checkedAt, now) {
    const release = normalizeRelease(raw);
    if (!release || !Number.isFinite(checkedAt) || checkedAt <= 0 || checkedAt > now) return null;
    return { release, checkedAt };
  }

  function initialRelease(snapshot, storage, now) {
    const fallback = record(snapshot, Date.parse(snapshot?.checked_at), now);
    try {
      const cache = JSON.parse(storage?.getItem(CACHE_KEY));
      const saved = record(cache?.data, cache?.checkedAt, now);
      if (saved && (!fallback || compareVersions(saved.release.tag, fallback.release.tag) > 0 ||
        (compareVersions(saved.release.tag, fallback.release.tag) === 0 && saved.checkedAt >= fallback.checkedAt))) {
        return { ...saved, source: 'cache' };
      }
    } catch {
      // Storage may be disabled or contain records created by an older build.
    }
    return fallback && { ...fallback, source: 'snapshot' };
  }

  async function refreshRelease(previous, storage, fetchAsset, now = Date.now) {
    for (const [source, url] of [['official', API], ['proxy', PROXY + API]]) {
      try {
        const response = await fetchAsset(url, {
          credentials: 'omit',
          headers: { Accept: 'application/vnd.github+json' },
          signal: AbortSignal.timeout(4500),
        });
        if (!response.ok) continue;
        const data = await response.json();
        const checkedAt = now();
        const next = record(data, checkedAt, checkedAt);
        if (!next || (previous && compareVersions(next.release.tag, previous.release.tag) < 0)) continue;
        try {
          const latest = initialRelease(null, storage, now());
          if (latest && (compareVersions(latest.release.tag, next.release.tag) > 0 ||
            (compareVersions(latest.release.tag, next.release.tag) === 0 && latest.checkedAt > checkedAt))) {
            return latest;
          }
          storage?.setItem(CACHE_KEY, JSON.stringify({ data, checkedAt }));
        } catch {
          // The release is usable even when the browser cannot keep a copy.
        }
        return { ...next, source };
      } catch {
        // Try the next endpoint without dropping verified data already shown.
      }
    }
    return previous;
  }

  async function detectPlatform(navigator) {
    const hints = navigator?.userAgentData;
    const userAgent = navigator?.userAgent || '';
    const name = hints?.platform?.toLowerCase() || '';
    if (hints?.mobile || /android|iphone|ipad|ipod|cros/i.test(userAgent) ||
        (navigator?.maxTouchPoints > 1 && /Mac/i.test(navigator.platform || ''))) return null;
    const os = /^win/.test(name) ? 'windows' : /^mac/.test(name) ? 'macos' :
      name === 'linux' ? 'linux' : /Windows/i.test(userAgent) ? 'windows' :
        /Macintosh/i.test(userAgent) ? 'macos' : /Linux/i.test(userAgent) ? 'linux' : null;
    if (!os) return null;

    try {
      const info = await hints?.getHighEntropyValues?.(['architecture', 'bitness', 'wow64']);
      if (info?.wow64) return null;
      const family = info?.architecture?.toLowerCase();
      if (info?.bitness === '64' && (family === 'x86' || family === 'arm')) {
        return `${os}-${family === 'x86' ? 'x64' : 'arm64'}`;
      }
      if (family || info?.bitness) return null;
    } catch {
      // Browsers can withhold high-entropy hints.
    }
    // A reduced UA can say Intel on Apple Silicon or x64 on Windows ARM.
    if (os === 'linux' && /\b(?:aarch64|arm64)\b/i.test(userAgent)) return 'linux-arm64';
    return null;
  }

  function localStorage() {
    try { return window.localStorage; } catch { return null; }
  }

  function link(document, href, label) {
    const anchor = document.createElement('a');
    anchor.href = href;
    anchor.textContent = label;
    return anchor;
  }

  function render(container, state, detected, language, now, refreshing = false) {
    const release = state?.release;
    const english = language === 'en';
    for (const node of container.querySelectorAll('[data-download-version]')) {
      node.textContent = release?.tag || '';
    }
    for (const node of container.querySelectorAll('[data-download-date]')) {
      node.textContent = release ? new Intl.DateTimeFormat(language, {
        dateStyle: 'medium', timeZone: 'UTC',
      }).format(new Date(release.publishedAt)) : '';
      if (node.tagName === 'TIME') node.dateTime = release?.publishedAt || '';
    }
    for (const node of container.querySelectorAll('[data-download-status]')) {
      if (refreshing) node.textContent = english ? 'Checking for updates…' : '正在检查最新版本…';
      else if (!release) node.textContent = english ? 'Version information unavailable. See GitHub Releases.' : '暂时无法获取版本，请查看 GitHub Releases。';
      else if (now - state.checkedAt >= STALE_AFTER || state.source === 'cache' || state.source === 'snapshot') {
        const checked = new Intl.DateTimeFormat(language, { dateStyle: 'medium', timeZone: 'UTC' }).format(state.checkedAt);
        const stale = now - state.checkedAt >= STALE_AFTER;
        node.textContent = english
          ? `${stale ? 'Last available version' : 'Cached version'} · checked ${checked} (UTC)`
          : `${stale ? '上次可用版本' : '缓存版本'} · 检查于 ${checked}（UTC）`;
      } else node.textContent = '';
    }
    for (const group of container.querySelectorAll('[data-download-platform]')) {
      const slot = group.querySelector('[data-download-assets]');
      // Retain the static GitHub Releases links until there is a verified release.
      if (!slot || !release) continue;
      const assets = release.assets.filter((asset) => asset.platform === group.dataset.downloadPlatform);
      const key = assets.map((asset) => asset.url).join(' ');
      if (slot.dataset.downloadRendered === key) continue;
      slot.dataset.downloadRendered = key;
      slot.replaceChildren();
      if (!assets.length) {
        slot.textContent = english ? 'No installer for this platform' : '暂无此平台的安装包';
      }
      for (const asset of assets) {
        const row = slot.ownerDocument.createElement('span');
        row.append(
          link(slot.ownerDocument, asset.proxyUrl, asset.name),
          ' ',
          link(slot.ownerDocument, asset.url, english ? 'GitHub direct' : 'GitHub 直链'),
        );
        slot.append(row);
      }
    }
    for (const slot of container.querySelectorAll('[data-download-recommended]')) {
      const assets = release?.assets.filter((asset) => asset.platform === detected) || [];
      const asset = assets.find((item) => item.format === 'appimage' || item.format === 'msi') || assets[0];
      slot.hidden = !asset;
      const key = asset?.url || '';
      if (slot.dataset.downloadRendered === key) continue;
      slot.dataset.downloadRendered = key;
      slot.replaceChildren();
      if (asset) slot.append(
        link(slot.ownerDocument, asset.proxyUrl, english ? 'Download for this device' : '下载适用于此设备的版本'),
        ' ',
        link(slot.ownerDocument, asset.url, english ? 'GitHub direct' : 'GitHub 直链'),
      );
    }
  }

  async function init(document, navigator, storage, fetchAsset) {
    const containers = [...document.querySelectorAll('[data-downloads]')];
    if (!containers.length) return;
    const language = document.documentElement.lang === 'en' ? 'en' : 'zh-CN';
    let snapshot = null;
    try { snapshot = JSON.parse(document.querySelector('[data-download-snapshot]')?.textContent); }
    catch { /* A live request can recover when the embedded snapshot is unavailable. */ }
    let state = initialRelease(snapshot, storage, Date.now());
    let detected = null;
    let refreshing = !state || Date.now() - state.checkedAt >= FRESH_FOR;
    const show = () => containers.forEach((node) => render(node, state, detected, language, Date.now(), refreshing));
    show();
    await Promise.all([
      detectPlatform(navigator).then((platform) => { detected = platform; show(); }),
      refreshing
        ? refreshRelease(state, storage, fetchAsset).then((result) => { state = result; refreshing = false; show(); })
        : Promise.resolve(),
    ]);
  }

  if (typeof module === 'object' && module.exports) {
    module.exports = { normalizeRelease, detectPlatform, initialRelease, refreshRelease, render, init, API, PROXY, CACHE_KEY };
  } else {
    void init(document, window.navigator, localStorage(), window.fetch.bind(window));
  }
})();
