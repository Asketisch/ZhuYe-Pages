export interface ReleaseAsset {
  name: string;
  url: string;
  proxyUrl: string;
  format: string;
  platform: string;
  size: number;
}

export interface NormalizedRelease {
  tag: string;
  publishedAt: string;
  assets: ReleaseAsset[];
}

export interface ReleaseState {
  release: NormalizedRelease;
  checkedAt: number;
  source: 'snapshot' | 'cache' | 'edge' | 'official' | 'proxy';
}

export interface RawReleaseAsset {
  name?: unknown;
  browser_download_url?: unknown;
  size?: unknown;
  state?: unknown;
}

export interface RawReleasePayload {
  draft?: unknown;
  prerelease?: unknown;
  tag_name?: unknown;
  html_url?: unknown;
  published_at?: unknown;
  checked_at?: unknown;
  assets?: RawReleaseAsset[];
}

export interface StorageLike {
  getItem(key: string): string | null | undefined;
  setItem(key: string, value: string): void;
}

export interface ProductDownloadConfig {
  product: 'desktop' | 'cli';
  repository: string;
  edgeApi: string;
  githubApi: string;
  cacheKey: string;
}

export const PROXY = 'https://gh-proxy.com/';
export const FRESH_FOR = 15 * 60 * 1000;
export const STALE_AFTER = 24 * 60 * 60 * 1000;

export const PRODUCT_CONFIGS: Record<'desktop' | 'cli', ProductDownloadConfig> = {
  desktop: {
    product: 'desktop',
    repository: 'https://github.com/Asketisch/ZhuYe-Desktop',
    edgeApi: '/api/releases/desktop',
    githubApi: 'https://api.github.com/repos/Asketisch/ZhuYe-Desktop/releases/latest',
    cacheKey: 'zhuye-desktop-release-v1',
  },
  cli: {
    product: 'cli',
    repository: 'https://github.com/Asketisch/ZhuYe-CLI',
    edgeApi: '/api/releases/cli',
    githubApi: 'https://api.github.com/repos/Asketisch/ZhuYe-CLI/releases/latest',
    cacheKey: 'zhuye-cli-release-v1',
  },
};

export const API = PRODUCT_CONFIGS.desktop.githubApi;
export const CACHE_KEY = PRODUCT_CONFIGS.desktop.cacheKey;

const ARCH: Record<string, string> = {
  aarch64: 'arm64',
  arm64: 'arm64',
  amd64: 'x64',
  x86_64: 'x64',
  x64: 'x64',
  universal: 'universal',
};

const DESKTOP_FORMATS: Record<string, string> = {
  dmg: 'macos',
  appimage: 'linux',
  deb: 'linux',
  msi: 'windows',
  exe: 'windows',
};

const DESKTOP_ASSET_RE =
  /^(?:ZhuYe|zhuye-desktop)_([\d.]+)_(aarch64|arm64|amd64|x86_64|x64|universal)(?:_[a-z]{2}-[a-z]{2}|-setup)?\.(dmg|appimage|deb|msi|exe)$/i;

const CLI_ASSET_RE =
  /^zhuye-cli-([\d.]+)-(aarch64|arm64|amd64|x86_64|x64)-(apple-darwin|unknown-linux-(?:gnu|musl)|pc-windows-msvc)\.(tar\.gz|zip)$/i;

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '';
  const mib = bytes / (1024 * 1024);
  if (mib >= 100) return `${Math.round(mib)} MB`;
  return `${mib.toFixed(1)} MB`;
}

function parseAssetForProduct(
  name: string,
  version: string,
  product: 'desktop' | 'cli',
): { format: string; platform: string } | null {
  if (product === 'desktop') {
    const match = DESKTOP_ASSET_RE.exec(name);
    if (!match || match[1] !== version) return null;
    const format = match[3].toLowerCase();
    const os = DESKTOP_FORMATS[format];
    const arch = ARCH[match[2].toLowerCase()];
    if (!os || !arch) return null;
    return { format, platform: `${os}-${arch}` };
  }

  const match = CLI_ASSET_RE.exec(name);
  if (!match || match[1] !== version) return null;
  const arch = ARCH[match[2].toLowerCase()];
  const target = match[3].toLowerCase();
  const format = match[4].toLowerCase();
  const os = target.includes('apple-darwin')
    ? 'macos'
    : target.includes('linux')
      ? 'linux'
      : target.includes('windows')
        ? 'windows'
        : null;
  if (!os || !arch) return null;
  return { format, platform: `${os}-${arch}` };
}

export function normalizeRelease(
  data: RawReleasePayload | null | undefined,
  product: 'desktop' | 'cli' = 'desktop',
): NormalizedRelease | null {
  if (!data || data.draft !== false || data.prerelease !== false || !Array.isArray(data.assets)) return null;
  const tag = data.tag_name;
  if (typeof tag !== 'string' || !/^v?\d+\.\d+\.\d+$/.test(tag)) return null;
  const config = PRODUCT_CONFIGS[product];
  if (data.html_url !== `${config.repository}/releases/tag/${tag}`) return null;
  if (typeof data.published_at !== 'string' || !Number.isFinite(Date.parse(data.published_at))) return null;

  const version = tag.replace(/^v/, '');
  const assets: ReleaseAsset[] = [];
  for (const asset of data.assets) {
    const name = asset?.name;
    if (asset?.state !== 'uploaded' || typeof name !== 'string') continue;
    const parsed = parseAssetForProduct(name, version, product);
    if (!parsed) continue;
    const url = `${config.repository}/releases/download/${tag}/${name}`;
    if (asset.browser_download_url !== url || typeof asset.size !== 'number' || !Number.isSafeInteger(asset.size) || asset.size <= 0) {
      continue;
    }
    assets.push({
      name,
      url,
      proxyUrl: PROXY + url,
      format: parsed.format,
      platform: parsed.platform,
      size: asset.size,
    });
  }
  return assets.length ? { tag, publishedAt: data.published_at, assets } : null;
}

export function compareVersions(left: string, right: string): number {
  const parts = (tag: string) => tag.replace(/^v/, '').split('.').map(Number);
  const a = parts(left);
  const b = parts(right);
  return a[0] - b[0] || a[1] - b[1] || a[2] - b[2];
}

function record(
  raw: RawReleasePayload | null | undefined,
  checkedAt: number,
  now: number,
  product: 'desktop' | 'cli',
): { release: NormalizedRelease; checkedAt: number } | null {
  const release = normalizeRelease(raw, product);
  if (!release || !Number.isFinite(checkedAt) || checkedAt <= 0 || checkedAt > now) return null;
  return { release, checkedAt };
}

export function initialRelease(
  snapshot: RawReleasePayload | null | undefined,
  storage: StorageLike | null | undefined,
  now: number,
  product: 'desktop' | 'cli' = 'desktop',
): ReleaseState | null {
  const config = PRODUCT_CONFIGS[product];
  const checkedStr = typeof snapshot?.checked_at === 'string' ? snapshot.checked_at : '';
  const fallback = record(snapshot, Date.parse(checkedStr), now, product);
  try {
    const rawCache = storage?.getItem(config.cacheKey);
    if (rawCache) {
      const cache = JSON.parse(rawCache) as { data?: RawReleasePayload; checkedAt?: number };
      const saved = record(cache?.data, Number(cache?.checkedAt), now, product);
      if (
        saved &&
        (!fallback ||
          compareVersions(saved.release.tag, fallback.release.tag) > 0 ||
          (compareVersions(saved.release.tag, fallback.release.tag) === 0 && saved.checkedAt >= fallback.checkedAt))
      ) {
        return { ...saved, source: 'cache' };
      }
    }
  } catch {
    // Storage may be disabled or contain stale schema from an older build.
  }
  return fallback ? { ...fallback, source: 'snapshot' } : null;
}

export type FetchLike = (
  input: string,
  init?: { credentials?: 'omit'; headers?: Record<string, string>; signal?: AbortSignal },
) => Promise<{ ok: boolean; json(): Promise<unknown> }>;

export async function refreshRelease(
  previous: ReleaseState | null,
  storage: StorageLike | null | undefined,
  fetchAsset: FetchLike,
  now: () => number = Date.now,
  product: 'desktop' | 'cli' = 'desktop',
  useEdgeApi = true,
): Promise<ReleaseState | null> {
  const config = PRODUCT_CONFIGS[product];
  const endpoints: Array<[ReleaseState['source'], string]> = useEdgeApi
    ? [
        ['edge', config.edgeApi],
        ['official', config.githubApi],
        ['proxy', PROXY + config.githubApi],
      ]
    : [
        ['official', config.githubApi],
        ['proxy', PROXY + config.githubApi],
      ];

  for (const [source, url] of endpoints) {
    try {
      const response = await fetchAsset(url, {
        credentials: 'omit',
        headers: { Accept: 'application/vnd.github+json' },
        signal: AbortSignal.timeout(4500),
      });
      if (!response.ok) continue;
      const data = (await response.json()) as RawReleasePayload;
      const checkedAt = now();
      const next = record(data, checkedAt, checkedAt, product);
      if (!next || (previous && compareVersions(next.release.tag, previous.release.tag) < 0)) continue;
      try {
        const latest = initialRelease(null, storage, now(), product);
        if (
          latest &&
          (compareVersions(latest.release.tag, next.release.tag) > 0 ||
            (compareVersions(latest.release.tag, next.release.tag) === 0 && latest.checkedAt > checkedAt))
        ) {
          return latest;
        }
        storage?.setItem(config.cacheKey, JSON.stringify({ data, checkedAt }));
      } catch {
        // Ignore storage write failures (e.g. private browsing quota).
      }
      return { ...next, source };
    } catch {
      // Try next endpoint without clearing previously verified data.
    }
  }
  return previous;
}

export interface NavigatorLike {
  userAgent?: string;
  platform?: string;
  maxTouchPoints?: number;
  userAgentData?: {
    platform?: string;
    mobile?: boolean;
    getHighEntropyValues?(hints: string[]): Promise<{
      architecture?: string;
      bitness?: string;
      wow64?: boolean;
    }>;
  };
}

export async function detectPlatform(nav: NavigatorLike | null | undefined): Promise<string | null> {
  const hints = nav?.userAgentData;
  const userAgent = nav?.userAgent || '';
  const name = hints?.platform?.toLowerCase() || '';
  if (
    hints?.mobile ||
    /android|iphone|ipad|ipod|cros/i.test(userAgent) ||
    ((nav?.maxTouchPoints ?? 0) > 1 && /Mac/i.test(nav?.platform || ''))
  ) {
    return null;
  }
  const os = /^win/.test(name)
    ? 'windows'
    : /^mac/.test(name)
      ? 'macos'
      : name === 'linux'
        ? 'linux'
        : /Windows/i.test(userAgent)
          ? 'windows'
          : /Macintosh/i.test(userAgent)
            ? 'macos'
            : /Linux/i.test(userAgent)
              ? 'linux'
              : null;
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
  if (os === 'linux' && /\b(?:aarch64|arm64)\b/i.test(userAgent)) return 'linux-arm64';
  return null;
}

export function matchingAssets(assets: ReleaseAsset[], platform: string): ReleaseAsset[] {
  return assets.filter(
    (asset) =>
      asset.platform === platform ||
      (platform.startsWith('macos-') && asset.platform === 'macos-universal'),
  );
}

export function platformLabel(platform: string, english: boolean): string {
  const map: Record<string, [string, string]> = {
    'macos-arm64': ['macOS (Apple Silicon)', 'macOS（Apple Silicon）'],
    'macos-x64': ['macOS (Intel x64)', 'macOS（Intel x64）'],
    'linux-arm64': ['Linux (ARM64)', 'Linux（ARM64）'],
    'linux-x64': ['Linux (x64)', 'Linux（x64）'],
    'windows-arm64': ['Windows (ARM64)', 'Windows（ARM64）'],
    'windows-x64': ['Windows (x64)', 'Windows（x64）'],
  };
  const entry = map[platform];
  return entry ? (english ? entry[0] : entry[1]) : platform;
}
