import {
  detectPlatform,
  formatBytes,
  FRESH_FOR,
  initialRelease,
  matchingAssets,
  platformLabel,
  PRODUCT_CONFIGS,
  refreshRelease,
  STALE_AFTER,
  type RawReleasePayload,
  type ReleaseState,
  type StorageLike,
} from '../lib/downloads-core';

function getStorage(): StorageLike | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

function makeLink(doc: Document, href: string, label: string): HTMLAnchorElement {
  const anchor = doc.createElement('a');
  anchor.href = href;
  anchor.textContent = label;
  return anchor;
}

function renderProductPanel(
  panel: Element,
  product: 'desktop' | 'cli',
  state: ReleaseState | null,
  detected: string | null,
  language: string,
  now: number,
  refreshing: boolean,
): void {
  const release = state?.release;
  const english = language === 'en';

  for (const node of document.querySelectorAll(`[data-download-version="${product}"]`)) {
    node.textContent = release?.tag || '';
  }

  for (const node of document.querySelectorAll(`[data-download-date="${product}"]`)) {
    node.textContent = release
      ? new Intl.DateTimeFormat(language, { dateStyle: 'medium', timeZone: 'UTC' }).format(new Date(release.publishedAt))
      : '';
    if (node.tagName === 'TIME') {
      (node as HTMLTimeElement).dateTime = release?.publishedAt || '';
    }
  }

  for (const node of document.querySelectorAll(`[data-download-status="${product}"]`)) {
    if (refreshing) {
      node.textContent = english ? 'Checking for updates…' : '正在检查最新版本…';
    } else if (!release) {
      node.textContent = english
        ? 'Version information unavailable. See GitHub Releases.'
        : '暂时无法获取版本，请查看 GitHub Releases。';
    } else if (state && (now - state.checkedAt >= STALE_AFTER || state.source === 'cache' || state.source === 'snapshot')) {
      const checked = new Intl.DateTimeFormat(language, { dateStyle: 'medium', timeZone: 'UTC' }).format(
        state.checkedAt,
      );
      const stale = now - state.checkedAt >= STALE_AFTER;
      node.textContent = english
        ? `${stale ? 'Last available version' : 'Cached version'} · checked ${checked} (UTC)`
        : `${stale ? '上次可用版本' : '缓存版本'} · 检查于 ${checked}（UTC）`;
    } else {
      node.textContent = '';
    }
  }

  for (const group of panel.querySelectorAll('[data-download-platform]')) {
    const slot = group.querySelector<HTMLElement>('[data-download-assets]');
    if (!slot || !release) continue;
    const targetPlatform = group.getAttribute('data-download-platform') || '';
    const assets = matchingAssets(release.assets, targetPlatform);
    const key = assets.map((asset) => asset.url).join(' ');
    if (slot.dataset.downloadRendered === key) continue;
    slot.dataset.downloadRendered = key;
    slot.replaceChildren();

    if (!assets.length) {
      slot.textContent = english ? 'No prebuilt package for this platform yet' : '暂无此平台的预编译安装包';
      continue;
    }

    for (const asset of assets) {
      const row = slot.ownerDocument.createElement('span');
      const sizeStr = formatBytes(asset.size);
      row.append(makeLink(slot.ownerDocument, asset.proxyUrl, asset.name));
      if (sizeStr) {
        const sizeEl = slot.ownerDocument.createElement('span');
        sizeEl.className = 'platform-asset-size';
        sizeEl.textContent = sizeStr;
        row.append(sizeEl);
      }
      row.append(makeLink(slot.ownerDocument, asset.url, english ? 'GitHub direct' : 'GitHub 直链'));
      slot.append(row);
    }
  }

  if (product === 'desktop') {
    const primaryBtn = document.querySelector<HTMLAnchorElement>('[data-download-primary]');
    const directLink = document.querySelector<HTMLAnchorElement>('[data-download-direct]');
    if (primaryBtn) {
      const candidates = release && detected ? matchingAssets(release.assets, detected) : [];
      const best =
        candidates.find((item) => item.format === 'appimage' || item.format === 'msi' || item.format === 'dmg') ||
        candidates[0];
      if (best && detected) {
        primaryBtn.href = best.proxyUrl;
        primaryBtn.textContent = english
          ? `Download Desktop · ${platformLabel(detected, true)}`
          : `下载 Desktop · ${platformLabel(detected, false)}`;
        if (directLink) {
          directLink.href = best.url;
          directLink.hidden = false;
        }
      }
    }
  }
}

function initTabs(): void {
  const tabs = [...document.querySelectorAll<HTMLButtonElement>('[data-download-tab]')];
  const panels = [...document.querySelectorAll<HTMLElement>('[data-download-panel]')];
  if (!tabs.length || !panels.length) return;

  const activate = (target: string) => {
    for (const tab of tabs) {
      tab.setAttribute('aria-selected', String(tab.dataset.downloadTab === target));
    }
    for (const panel of panels) {
      panel.hidden = panel.dataset.downloadPanel !== target;
    }
  };

  for (const tab of tabs) {
    tab.addEventListener('click', () => {
      if (tab.dataset.downloadTab) activate(tab.dataset.downloadTab);
    });
  }

  const params = new URLSearchParams(window.location.search);
  const requested = params.get('product');
  if (requested === 'cli' || requested === 'desktop') {
    activate(requested);
  }
}

async function initDownloads(): Promise<void> {
  const root = document.querySelector('[data-downloads]');
  if (!root) return;

  initTabs();
  const language = document.documentElement.lang === 'en' ? 'en' : 'zh-CN';
  const storage = getStorage();
  const fetcher = window.fetch.bind(window);
  let detected: string | null = null;

  const products: Array<'desktop' | 'cli'> = ['desktop', 'cli'];
  const stateMap = new Map<'desktop' | 'cli', { state: ReleaseState | null; refreshing: boolean; panel: Element }>();

  for (const product of products) {
    const panel = document.querySelector(`[data-download-panel="${product}"]`);
    if (!panel) continue;
    const snapEl = document.querySelector(`[data-download-snapshot="${product}"]`);
    let snapshot: RawReleasePayload | null = null;
    try {
      snapshot = snapEl?.textContent ? (JSON.parse(snapEl.textContent) as RawReleasePayload) : null;
    } catch {
      snapshot = null;
    }
    const initial = initialRelease(snapshot, storage, Date.now(), product);
    const refreshing = !initial || Date.now() - initial.checkedAt >= FRESH_FOR;
    stateMap.set(product, { state: initial, refreshing, panel });
    renderProductPanel(panel, product, initial, detected, language, Date.now(), refreshing);
  }

  const platformPromise = detectPlatform(window.navigator).then((platform) => {
    detected = platform;
    for (const [product, entry] of stateMap.entries()) {
      renderProductPanel(entry.panel, product, entry.state, detected, language, Date.now(), entry.refreshing);
    }
  });

  const refreshPromises = [...stateMap.entries()].map(async ([product, entry]) => {
    if (!entry.refreshing) return;
    const next = await refreshRelease(entry.state, storage, fetcher, Date.now, product, true);
    entry.state = next;
    entry.refreshing = false;
    renderProductPanel(entry.panel, product, entry.state, detected, language, Date.now(), false);
  });

  await Promise.all([platformPromise, ...refreshPromises]);

  // Keep PRODUCT_CONFIGS referenced so bundler does not warn on unused imports if simplified later.
  void PRODUCT_CONFIGS;
}

if (typeof document !== 'undefined') {
  void initDownloads();
}
