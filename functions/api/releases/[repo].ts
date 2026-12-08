interface Env {
  GITHUB_TOKEN?: string;
}

interface RawAsset {
  name?: unknown;
  browser_download_url?: unknown;
  size?: unknown;
  state?: unknown;
}

interface RawRelease {
  tag_name?: unknown;
  html_url?: unknown;
  published_at?: unknown;
  draft?: unknown;
  prerelease?: unknown;
  assets?: RawAsset[];
}

const REPO_MAP: Record<string, string> = {
  desktop: 'Asketisch/ZhuYe-Desktop',
  'zhuye-desktop': 'Asketisch/ZhuYe-Desktop',
  cli: 'Asketisch/ZhuYe-CLI',
  'zhuye-cli': 'Asketisch/ZhuYe-CLI',
  engine: 'Asketisch/ZhuYe',
  zhuye: 'Asketisch/ZhuYe',
};

const CORS_HEADERS: Record<string, string> = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, HEAD, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
};

function jsonResponse(body: unknown, status: number, extraHeaders: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      ...CORS_HEADERS,
      ...extraHeaders,
    },
  });
}

export const onRequestOptions: PagesFunction<Env> = async () => {
  return new Response(null, { status: 204, headers: CORS_HEADERS });
};

export const onRequestGet: PagesFunction<Env> = async (context) => {
  const rawRepo = String(context.params.repo || '').toLowerCase();
  const ownerRepo = REPO_MAP[rawRepo];
  if (!ownerRepo) {
    return jsonResponse({ error: 'Unknown repository' }, 404, { 'Cache-Control': 'no-store' });
  }

  const cache = typeof caches !== 'undefined' ? (caches as unknown as { default?: Cache }).default : undefined;
  const cacheKey = new Request(context.request.url, { method: 'GET' });
  if (cache) {
    const cached = await cache.match(cacheKey);
    if (cached) {
      const hit = new Response(cached.body, cached);
      hit.headers.set('X-Cache', 'HIT');
      return hit;
    }
  }

  const headers: Record<string, string> = {
    Accept: 'application/vnd.github+json',
    'User-Agent': 'ZhuYe-Pages/2.0',
  };
  if (context.env?.GITHUB_TOKEN) {
    headers.Authorization = `Bearer ${context.env.GITHUB_TOKEN}`;
  }

  let upstream: Response;
  try {
    upstream = await fetch(`https://api.github.com/repos/${ownerRepo}/releases/latest`, {
      headers,
      signal: AbortSignal.timeout(5500),
    });
  } catch {
    return jsonResponse({ error: 'Failed to reach GitHub Releases API' }, 502, { 'Cache-Control': 'no-store' });
  }

  if (!upstream.ok) {
    return jsonResponse({ error: `GitHub API returned ${upstream.status}` }, 502, { 'Cache-Control': 'no-store' });
  }

  const data = (await upstream.json().catch(() => null)) as RawRelease | null;
  if (!data || data.draft !== false || data.prerelease !== false || typeof data.tag_name !== 'string' || !Array.isArray(data.assets)) {
    return jsonResponse({ error: 'Invalid release payload' }, 502, { 'Cache-Control': 'no-store' });
  }

  const payload = {
    tag_name: data.tag_name,
    html_url: data.html_url,
    published_at: data.published_at,
    draft: false,
    prerelease: false,
    checked_at: new Date().toISOString(),
    assets: data.assets.map((asset) => ({
      name: asset.name,
      browser_download_url: asset.browser_download_url,
      size: asset.size,
      state: asset.state,
    })),
  };

  const response = jsonResponse(payload, 200, {
    'Cache-Control': 'public, max-age=300, s-maxage=900, stale-while-revalidate=86400',
    'X-Cache': 'MISS',
  });

  if (cache) {
    context.waitUntil(cache.put(cacheKey, response.clone()));
  }
  return response;
};
