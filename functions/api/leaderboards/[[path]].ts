const UPSTREAM_BASE = 'https://raw.githubusercontent.com/Asketisch/LLMLeaderboards/main/data';

const STATIC_WHITELIST = new Set([
  'api/v1/manifest.json',
  'api/v1/unified_models.json',
  'api/v1/external_sources.json',
]);

const SOURCE_FILE_RE = /^api\/v1\/sources\/[a-zA-Z0-9_-]+\.json$/;

const CORS_HEADERS: Record<string, string> = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, HEAD, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
};

function isAllowedPath(path: string): boolean {
  return STATIC_WHITELIST.has(path) || SOURCE_FILE_RE.test(path);
}

function isValidPayload(path: string, data: unknown): boolean {
  if (!data || typeof data !== 'object' || Array.isArray(data)) return false;
  const record = data as Record<string, unknown>;
  if (path === 'api/v1/manifest.json') return Array.isArray(record.sources);
  if (path === 'api/v1/unified_models.json') return Array.isArray(record.models);
  if (path.startsWith('api/v1/sources/')) return Array.isArray(record.entries);
  return true;
}

function jsonResponse(body: string, status: number, extraHeaders: Record<string, string> = {}): Response {
  return new Response(body, {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      ...CORS_HEADERS,
      ...extraHeaders,
    },
  });
}

export const onRequestOptions: PagesFunction = async () => {
  return new Response(null, { status: 204, headers: CORS_HEADERS });
};

export const onRequestGet: PagesFunction = async (context) => {
  const rawParam = context.params.path;
  const relPath = Array.isArray(rawParam) ? rawParam.join('/') : String(rawParam || '');
  if (!isAllowedPath(relPath)) {
    return jsonResponse(JSON.stringify({ error: 'Not found' }), 404, { 'Cache-Control': 'no-store' });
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

  let upstream: Response;
  try {
    upstream = await fetch(`${UPSTREAM_BASE}/${relPath}`, {
      headers: { 'User-Agent': 'ZhuYe-Pages/2.0' },
      signal: AbortSignal.timeout(7500),
    });
  } catch {
    return jsonResponse(JSON.stringify({ error: 'Failed to reach LLMLeaderboards data' }), 502, {
      'Cache-Control': 'no-store',
    });
  }

  if (!upstream.ok) {
    return jsonResponse(JSON.stringify({ error: `Upstream returned ${upstream.status}` }), 502, {
      'Cache-Control': 'no-store',
    });
  }

  const text = await upstream.text();
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    return jsonResponse(JSON.stringify({ error: 'Invalid JSON from upstream' }), 502, {
      'Cache-Control': 'no-store',
    });
  }

  if (!isValidPayload(relPath, parsed)) {
    return jsonResponse(JSON.stringify({ error: 'Invalid leaderboard schema' }), 502, {
      'Cache-Control': 'no-store',
    });
  }

  const response = jsonResponse(text, 200, {
    'Cache-Control': 'public, max-age=600, s-maxage=3600, stale-while-revalidate=86400',
    'X-Cache': 'MISS',
  });

  if (cache) {
    context.waitUntil(cache.put(cacheKey, response.clone()));
  }
  return response;
};
