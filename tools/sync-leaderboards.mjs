/**
 * 构建期同步排行榜数据快照。
 *
 * 目的：`/leaderboards/` 与模型详情页需要**可被爬虫读取**的真实数据。
 * 客户端脚本只能让浏览器看到内容，搜索引擎抓到的必须是静态 HTML，
 * 因此这里在构建前把上游公开 JSON 拉下来，裁剪成一份精简快照落盘。
 *
 * 设计约束：
 *   - 任何网络/解析失败都**不能**让构建失败：保留仓库内已提交的快照并以 0 退出。
 *   - 只保留"正式排名"或"有完整单价"的模型，避免快照体积无意义膨胀。
 *   - 累计出现过的 slug 写入 leaderboard-known-models.json，用于给退役模型生成跳转页。
 */
import { readFile, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const dataDir = resolve(root, 'src/data');
const snapshotPath = resolve(dataDir, 'leaderboard-snapshot.json');
const knownPath = resolve(dataDir, 'leaderboard-known-models.json');

const RAW_BASE = 'https://raw.githubusercontent.com/Asketisch/LLMLeaderboards/main/data';
const PROXY_BASE = 'https://gh-proxy.com/';
const ENDPOINTS = {
  unified: '/api/v1/unified_models.json',
  manifest: '/api/v1/manifest.json',
};

function slugify(value) {
  return (
    String(value || '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'model'
  );
}

async function fetchJson(path) {
  const urls = [`${RAW_BASE}${path}`, `${PROXY_BASE}${RAW_BASE}${path}`];
  let lastError;
  for (const url of urls) {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 15000);
      const response = await fetch(url, { signal: controller.signal });
      clearTimeout(timer);
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      return await response.json();
    } catch (error) {
      lastError = error;
    }
  }
  throw new Error(`Cannot fetch ${path}: ${lastError?.message || lastError}`);
}

function isFiniteNumber(value) {
  return typeof value === 'number' && Number.isFinite(value);
}

function pickNumberMap(source) {
  const out = {};
  if (!source || typeof source !== 'object') return out;
  for (const [key, value] of Object.entries(source)) {
    if (isFiniteNumber(value)) out[key] = value;
  }
  return out;
}

function pickEconomics(raw) {
  const economics = raw?.economics || {};
  const out = {};
  if (isFiniteNumber(economics.input_usd_1m)) out.input_usd_1m = economics.input_usd_1m;
  if (isFiniteNumber(economics.output_usd_1m)) out.output_usd_1m = economics.output_usd_1m;
  if (isFiniteNumber(economics.best_sub_usd_1m)) out.best_sub_usd_1m = economics.best_sub_usd_1m;
  if (typeof economics.best_sub_plan === 'string' && economics.best_sub_plan) {
    out.best_sub_plan = economics.best_sub_plan;
  }
  if (typeof economics.input_price_source === 'string') out.input_price_source = economics.input_price_source;
  if (typeof economics.output_price_source === 'string') out.output_price_source = economics.output_price_source;
  return out;
}

function pruneModels(models) {
  const usedSlugs = new Map();
  const out = [];
  for (const raw of models || []) {
    if (!raw || typeof raw !== 'object') continue;
    const ranked = isFiniteNumber(raw.composite_rank);
    const economics = pickEconomics(raw);
    const priced = isFiniteNumber(economics.input_usd_1m) && isFiniteNumber(economics.output_usd_1m);
    if (!ranked && !priced) continue;

    let slug = slugify(raw.canonical_id || raw.display_name);
    if (usedSlugs.has(slug)) {
      slug = `${slug}-${usedSlugs.get(slug) + 1}`;
    }
    usedSlugs.set(slug, (usedSlugs.get(slug) || 0) + 1);

    out.push({
      slug,
      canonical_id: String(raw.canonical_id || raw.display_name || slug),
      display_name: String(raw.display_name || raw.canonical_id || slug),
      provider: String(raw.provider || ''),
      composite_rank: ranked ? raw.composite_rank : null,
      composite_score: isFiniteNumber(raw.composite_score) ? raw.composite_score : null,
      pillars_covered: isFiniteNumber(raw.pillars_covered) ? raw.pillars_covered : 0,
      pillar_scores: pickNumberMap(raw.pillar_scores),
      confidence_factor: isFiniteNumber(raw.composite_breakdown?.confidence_factor)
        ? raw.composite_breakdown.confidence_factor
        : undefined,
      sources_used: Array.isArray(raw.composite_breakdown?.sources_used)
        ? raw.composite_breakdown.sources_used.map(String)
        : undefined,
      scores: pickNumberMap(raw.scores),
      ranks: pickNumberMap(raw.ranks),
      economics,
    });
  }
  out.sort((a, b) => {
    if (a.composite_rank != null && b.composite_rank != null) return a.composite_rank - b.composite_rank;
    if (a.composite_rank != null) return -1;
    if (b.composite_rank != null) return 1;
    return a.display_name.localeCompare(b.display_name);
  });
  return out;
}

function pruneSources(manifest) {
  return (manifest?.sources || []).map((source) => ({
    id: String(source.id || ''),
    name: String(source.name || ''),
    name_zh: String(source.name_zh || source.name || ''),
    pillar: String(source.pillar || ''),
    include_in_composite: Boolean(source.include_in_composite),
    metric_name: String(source.metric_name || ''),
    metric_unit: String(source.metric_unit || ''),
    higher_is_better: source.higher_is_better !== false,
    upstream_url: String(source.upstream_url || ''),
    dataset_url: source.dataset_url ? String(source.dataset_url) : undefined,
    license_note: source.license_note ? String(source.license_note) : undefined,
    status: source.status ? String(source.status) : undefined,
    row_count: isFiniteNumber(source.row_count) ? source.row_count : undefined,
    published_at: source.published_at ? String(source.published_at) : undefined,
    fetched_at: source.fetched_at ? String(source.fetched_at) : undefined,
  }));
}

function pruneExternalSources(manifest) {
  const list = manifest?.external_reference_only || manifest?.external_sources || [];
  return list.map((source) => ({
    id: String(source.id || ''),
    name: String(source.name || ''),
    name_zh: String(source.name_zh || source.name || ''),
    upstream_url: String(source.upstream_url || ''),
    policy_url: String(source.policy_url || ''),
    reason: String(source.reason || ''),
    reason_zh: String(source.reason_zh || source.reason || ''),
  }));
}

async function main() {
  let unified;
  let manifest;
  try {
    [unified, manifest] = await Promise.all([
      fetchJson(ENDPOINTS.unified),
      fetchJson(ENDPOINTS.manifest),
    ]);
  } catch (error) {
    console.warn(`[leaderboards] snapshot sync skipped: ${error.message}`);
    console.warn('[leaderboards] keeping the committed snapshot (build continues)');
    return;
  }

  const models = pruneModels(unified?.models);
  if (!models.length) {
    console.warn('[leaderboards] upstream returned no usable models; keeping the committed snapshot');
    return;
  }

  const snapshot = {
    schema_version: String(unified.schema_version || manifest.schema_version || '2.0.0'),
    generated_at: String(unified.generated_at || manifest.generated_at || new Date().toISOString()),
    model_count: isFiniteNumber(unified.model_count) ? unified.model_count : models.length,
    ranked_composite_count: isFiniteNumber(unified.ranked_composite_count)
      ? unified.ranked_composite_count
      : models.filter((m) => m.composite_rank != null).length,
    total_redistributable_sources: isFiniteNumber(manifest.total_redistributable_sources)
      ? manifest.total_redistributable_sources
      : (manifest.sources || []).length,
    primary_composite_sources: isFiniteNumber(manifest.primary_composite_sources)
      ? manifest.primary_composite_sources
      : (manifest.sources || []).filter((s) => s.include_in_composite).length,
    sources: pruneSources(manifest),
    external_sources: pruneExternalSources(manifest),
    models,
  };

  await writeFile(snapshotPath, `${JSON.stringify(snapshot, null, 2)}\n`, 'utf8');

  const previous = await readFile(knownPath, 'utf8').then(
    (raw) => JSON.parse(raw),
    () => [],
  );
  const known = [...new Set([...previous, ...models.map((m) => m.slug)])].sort();
  await writeFile(knownPath, `${JSON.stringify(known, null, 2)}\n`, 'utf8');

  const ranked = models.filter((m) => m.composite_rank != null).length;
  const priced = models.filter(
    (m) => isFiniteNumber(m.economics.input_usd_1m) && isFiniteNumber(m.economics.output_usd_1m),
  ).length;
  console.log(
    `[leaderboards] snapshot: ${models.length} models (${ranked} ranked, ${priced} priced), ` +
      `${snapshot.sources.length} sources, generated ${snapshot.generated_at}`,
  );
}

await main();
