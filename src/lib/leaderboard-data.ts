const RAW_BASE = 'https://raw.githubusercontent.com/Asketisch/LLMLeaderboards/main/data';
const PROXY_PREFIX = 'https://gh-proxy.com/';
const EDGE_BASE = '/api/leaderboards';

export function url(path: string): string {
  const normalized = path.startsWith('/') ? path : `/${path}`;
  return `${EDGE_BASE}${normalized}`;
}

export function fallbackProxyUrl(path: string): string {
  const normalized = path.startsWith('/') ? path : `/${path}`;
  return `${PROXY_PREFIX}${RAW_BASE}${normalized}`;
}

export type JsonFetcher = (
  input: string,
  init?: { signal?: AbortSignal; cache?: RequestCache },
) => Promise<{ ok: boolean; status?: number; json(): Promise<unknown> }>;

function validateSchema(path: string, data: unknown): Record<string, unknown> {
  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    throw new Error('Invalid JSON');
  }
  const obj = data as Record<string, unknown>;
  if (path.endsWith('/manifest.json') && !Array.isArray(obj.sources)) {
    throw new Error('Invalid manifest');
  }
  if (path.endsWith('/unified_models.json') && !Array.isArray(obj.models)) {
    throw new Error('Invalid models');
  }
  if (path.includes('/sources/') && !Array.isArray(obj.entries)) {
    throw new Error('Invalid source');
  }
  return obj;
}

export async function fetchJson(
  path: string,
  fetcher: JsonFetcher = fetch,
  useEdge = true,
): Promise<Record<string, unknown>> {
  const normalized = path.startsWith('/') ? path : `/${path}`;
  const urls = useEdge
    ? [url(normalized), `${RAW_BASE}${normalized}`, `${PROXY_PREFIX}${RAW_BASE}${normalized}`]
    : [`${PROXY_PREFIX}${RAW_BASE}${normalized}`, `${RAW_BASE}${normalized}`];

  for (let i = 0; i < urls.length; i += 1) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8000);
    try {
      const response = await fetcher(urls[i], {
        signal: controller.signal,
        cache: urls[i].startsWith(EDGE_BASE) ? 'default' : 'no-cache',
      });
      if (!response.ok) throw new Error(`HTTP ${response.status ?? 'error'}`);
      const data = await response.json();
      return validateSchema(normalized, data);
    } catch (error) {
      if (i === urls.length - 1) throw error;
    } finally {
      clearTimeout(timer);
    }
  }
  throw new Error('Unreachable');
}
