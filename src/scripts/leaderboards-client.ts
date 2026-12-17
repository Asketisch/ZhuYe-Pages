import { fetchJson, url as apiDataUrl } from '../lib/leaderboard-data';
import { cost as computeCost, frontier as computeFrontier, tier as computeTier } from '../lib/leaderboard-math';
import { chip as providerChip, keyFor as providerIconKey, url as providerIconUrl } from '../lib/provider-icons';
import { PRIMARY_SUMMARY_COLS } from '../lib/leaderboard-columns';
import { slugifyModel } from '../lib/model-slug';

interface ModelRecord {
  canonical_id: string;
  display_name: string;
  provider?: string;
  composite_rank?: number | null;
  composite_score?: number | null;
  pillars_covered?: number;
  scores?: Record<string, number | undefined>;
  ranks?: Record<string, number | undefined>;
  economics?: {
    input_usd_1m?: number;
    output_usd_1m?: number;
    best_sub_usd_1m?: number;
    best_sub_plan?: string;
    input_price_source?: string;
    output_price_source?: string;
  };
}

interface SourceMeta {
  id: string;
  name: string;
  name_zh: string;
  include_in_composite?: boolean;
  endpoint: string;
  upstream_url: string;
  license_note?: string;
  status?: string;
  fetched_at?: string;
  metric_name?: string;
  higher_is_better?: boolean;
}

interface ExternalSourceMeta {
  name: string;
  name_zh: string;
  reason: string;
  reason_zh: string;
  upstream_url: string;
  policy_url: string;
}

interface PlanRecord {
  canonical_id?: string;
  provider?: string;
  model_name?: string;
  metrics?: {
    best_plan?: string;
    billing?: string;
    plan_monthly_usd?: number;
    original_price?: number;
    original_currency?: string;
    data_date?: string;
    estimated_monthly_tokens?: number;
    price_source?: string;
    price_source_en?: string;
  };
}

interface SourceEntry {
  rank: number;
  model_name: string;
  canonical_id: string;
  provider: string;
  score: number;
  confidence_interval?: string;
  votes?: number | null;
  metrics?: Record<string, unknown>;
}

const COPY = {
  zh: {
    kpiSources: '采集子榜（综合 / 参考）',
    kpiModels: '跨榜对齐模型（正式排位）',
    kpiUpdated: '最近采集尝试 (UTC)',
    kpiCurrentJson: '当前视图直连 JSON',
    copyBtn: '复制',
    copiedBtn: '已复制',
    tabUnified: '自研综合能力榜',
    tabDirectory: '数据源去重说明与协议',
    searchPlaceholder: '搜索模型名称或标准 ID（如 claude, gpt, gemini, qwen, deepseek）...',
    allProviders: '全部厂商',
    colRank: '总排名',
    colModel: '基础模型',
    colProvider: '厂商',
    colComposite: '自研综合分',
    colPillars: '覆盖支柱',
    colApiPrice: 'API 价格 ($/1M)',
    colSubPrice: '最优套餐实测 ($/1M)',
    colScore: '得分',
    colCI: '置信区间',
    colVotes: '对局数',
    emptyPendingTitle: '当前尚未执行首次线上数据拉取',
    emptyPendingHint: '该来源暂时没有可展示的数据，请稍后再来。',
    emptyFilterTitle: '没有匹配当前筛选条件的模型',
    badgePrimary: '计入自研综合分',
    badgeReference: '独立参考 / 价格库（不重复计入总分）',
    badgeExtOnly: '已剔除重复采集（0 请求）',
    upstreamLink: '访问原榜单 ↗',
    datasetLink: '数据来源 / 协议 ↗',
    rawJsonLink: '打开原始 JSON ↗',
    unrankedTag: '单源待定',
    unavailable: '暂无可比较数据',
    limit: '用量及限制：未公开',
    perMonth: '/ 月',
    old: '部分数据源不可用或沿用旧数据',
    source: '来源',
    score: '综合能力',
    cost: '估算美元 / 百万 token',
    noRank: '暂无正式排名',
    original: '原价',
    sample: '样本日期',
    estimatedTokens: '上游估算每月用量',
    sourceDetails: '查看来源说明',
  },
  en: {
    kpiSources: 'Synced Boards (Primary / Ref)',
    kpiModels: 'Aligned Models (Ranked)',
    kpiUpdated: 'Last collection attempt (UTC)',
    kpiCurrentJson: 'Direct JSON Endpoint',
    copyBtn: 'Copy',
    copiedBtn: 'Copied!',
    tabUnified: 'Deduplicated Composite',
    tabDirectory: 'Deduplication & Licenses',
    searchPlaceholder: 'Search model or canonical ID (e.g., claude, gpt, gemini, qwen, deepseek)...',
    allProviders: 'All Providers',
    colRank: 'Rank',
    colModel: 'Base Model',
    colProvider: 'Provider',
    colComposite: 'Composite (0-100)',
    colPillars: 'Pillars',
    colApiPrice: 'API $/1M (In/Out)',
    colSubPrice: 'Best Sub $/1M',
    colScore: 'Score',
    colCI: 'Interval',
    colVotes: 'Votes',
    emptyPendingTitle: 'Awaiting First Live Data Sync',
    emptyPendingHint: 'No data is available for this source yet. Please check back later.',
    emptyFilterTitle: 'No models match your current search or provider filter.',
    badgePrimary: 'Included in composite',
    badgeReference: 'Reference / Pricing Only (No Double-Count)',
    badgeExtOnly: 'Deduplicated / Skipped (0 Requests)',
    upstreamLink: 'Visit Leaderboard ↗',
    datasetLink: 'Dataset / Policy ↗',
    rawJsonLink: 'Open Raw JSON ↗',
    unrankedTag: '1-Pillar',
    unavailable: 'No comparable data available',
    limit: 'Usage and limits: not disclosed',
    perMonth: '/ month',
    old: 'Some sources are unavailable or use an older snapshot',
    source: 'Source',
    score: 'Capability',
    cost: 'Estimated USD / million tokens',
    noRank: 'No ranked models yet',
    original: 'Original price',
    sample: 'Sample date',
    estimatedTokens: 'Source-estimated monthly tokens',
    sourceDetails: 'Source details',
  },
} as const;

const PROVIDER_COLORS: Array<[RegExp, string]> = [
  [/anthropic|claude/i, '#D97757'],
  [/openai|chatgpt|\bgpt\b/i, '#10A37F'],
  [/google|gemini/i, '#4285F4'],
  [/deepseek/i, '#4D6BFE'],
  [/alibaba|qwen/i, '#FF6A00'],
  [/moonshot|kimi/i, '#1E88E5'],
  [/zhipu|glm|chatglm/i, '#3B82F6'],
  [/meta|\bllama\b/i, '#0668E1'],
  [/mistral|mixtral/i, '#FA520F'],
  [/\bxai\b|grok/i, '#9CA3AF'],
  [/baidu|ernie/i, '#2932E1'],
  [/amazon|nova/i, '#FF9900'],
  [/microsoft|\bphi\b/i, '#0067B8'],
];

function providerStyle(provider?: string): { letter: string; color: string } {
  const name = String(provider || '');
  let color = '#66717D';
  for (const [pattern, hex] of PROVIDER_COLORS) {
    if (pattern.test(name)) {
      color = hex;
      break;
    }
  }
  return { letter: (name.charAt(0) || '?').toUpperCase(), color };
}

function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className = '',
  value?: string | null,
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (value != null) node.textContent = value;
  return node;
}

function clear(node: Element | null): void {
  while (node?.firstChild) node.removeChild(node.firstChild);
}

function validNumber(n: unknown): n is number {
  return typeof n === 'number' && Number.isFinite(n);
}

function svgEl<K extends keyof SVGElementTagNameMap>(
  tag: K,
  attrs?: Record<string, string | number>,
  title?: string,
): SVGElementTagNameMap[K] {
  const node = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    node.setAttribute(k, String(v));
  }
  if (title) {
    const tip = document.createElementNS('http://www.w3.org/2000/svg', 'title');
    tip.textContent = title;
    node.appendChild(tip);
  }
  return node;
}

/**
 * 哪些模型有独立的详情页（只有正式排位的模型才会生成页面）。
 * 页面在构建期把这份 slug 列表内联进 HTML，客户端据此决定是否给模型名加链接，
 * 避免指向不存在页面的死链。
 */
let cachedDetailSlugs: Set<string> | null = null;
function detailPageSlugs(): Set<string> {
  if (cachedDetailSlugs) return cachedDetailSlugs;
  cachedDetailSlugs = new Set<string>();
  const payload = document.querySelector('script[data-ranked-slugs]');
  if (payload?.textContent) {
    try {
      const parsed = JSON.parse(payload.textContent);
      if (Array.isArray(parsed)) {
        for (const slug of parsed) cachedDetailSlugs.add(String(slug));
      }
    } catch {
      // 解析失败时不加任何链接，退回纯文本模型名。
    }
  }
  return cachedDetailSlugs;
}

function initLeaderboards(): void {
  const rootEl = document.getElementById('leaderboard-app');
  if (!rootEl) return;

  const lang: 'zh' | 'en' = document.documentElement.lang === 'en' ? 'en' : 'zh';
  const t = (key: keyof typeof COPY.zh): string => COPY[lang][key];

  const state = {
    view: 'unified',
    search: '',
    provider: 'all',
    sortKey: null as string | null,
    sortAsc: false,
    kind: 'chat',
    manifest: null as {
      primary_composite_sources?: number;
      total_redistributable_sources?: number;
      generated_at?: string;
      sources?: SourceMeta[];
      external_reference_only?: ExternalSourceMeta[];
    } | null,
    unified: null as {
      model_count?: number;
      ranked_composite_count?: number;
      models?: ModelRecord[];
    } | null,
    plans: [] as PlanRecord[],
    sourceCache: {} as Record<string, {
      name: string;
      name_zh: string;
      license_note?: string;
      upstream_url: string;
      metric_name?: string;
      higher_is_better?: boolean;
      entries?: SourceEntry[];
    }>,
  };

  function fullUrl(relPath: string): string {
    return new URL(apiDataUrl(relPath), window.location.href).href;
  }

  function setCurrentEndpoint(relPath: string): void {
    const codeEl = document.getElementById('current-json-url');
    if (!codeEl) return;
    codeEl.textContent = apiDataUrl(relPath);
    codeEl.title = fullUrl(relPath);
  }

  function copyWithFeedback(text: string, btn: HTMLElement): void {
    if (!navigator.clipboard) return;
    void navigator.clipboard.writeText(text).then(() => {
      const prev = btn.textContent;
      btn.textContent = t('copiedBtn');
      setTimeout(() => {
        btn.textContent = prev;
      }, 1400);
    });
  }

  function ranked(): ModelRecord[] {
    return (state.unified?.models || [])
      .filter((m) => m.composite_rank != null && validNumber(m.composite_score))
      .sort((a, b) => (a.composite_rank ?? 0) - (b.composite_rank ?? 0));
  }

  function drawTop(): void {
    const mount = document.getElementById('top-models');
    if (!mount) return;
    clear(mount);
    const items = ranked().slice(0, 10);
    if (!items.length) {
      mount.appendChild(el('p', 'dashboard-empty', t('noRank')));
      return;
    }
    items.forEach((m, i) => {
      const row = el('div', 'top-row');
      const rank = el('span', 'top-rank', String(i + 1).padStart(2, '0'));
      const name = el('div', 'top-name');
      const icon = providerChip(document, m.provider, m.display_name);
      const text = el('span', 'top-text');
      text.appendChild(el('strong', '', m.display_name));
      text.appendChild(el('small', '', m.provider || '—'));
      if (icon) name.appendChild(icon);
      name.appendChild(text);
      row.appendChild(rank);
      row.appendChild(name);
      row.appendChild(el('strong', 'top-score', (m.composite_score ?? 0).toFixed(1)));
      mount.appendChild(row);
    });
  }

  function drawChart(): void {
    const mount = document.getElementById('cost-chart');
    const frontierList = document.getElementById('frontier-list');
    const ratioInput = document.getElementById('input-ratio') as HTMLInputElement | null;
    const ratioOutput = document.getElementById('ratio-value');
    if (!mount || !frontierList || !ratioInput || !ratioOutput) return;

    clear(mount);
    clear(frontierList);
    const ratio = Number(ratioInput.value) / 100;
    ratioOutput.textContent = `${Math.round(ratio * 100)}% / ${Math.round((1 - ratio) * 100)}%`;

    interface ChartPoint {
      m: ModelRecord;
      cost: number;
      score: number;
      frontier?: boolean;
    }

    const pts: ChartPoint[] = ranked()
      .filter((m) => {
        const e = m.economics || {};
        return validNumber(e.input_usd_1m) && validNumber(e.output_usd_1m) && e.input_usd_1m >= 0 && e.output_usd_1m >= 0;
      })
      .map((m) => {
        const e = m.economics!;
        return {
          m,
          cost: computeCost(e.input_usd_1m!, e.output_usd_1m!, ratio),
          score: m.composite_score!,
        };
      })
      .sort((a, b) => a.cost - b.cost || b.score - a.score);

    if (!pts.length) {
      mount.appendChild(el('p', 'dashboard-empty', t('unavailable')));
      return;
    }

    const width = 760;
    const height = 370;
    const left = 55;
    const right = 25;
    const top = 20;
    const bottom = 55;
    const maxCost = Math.max(...pts.map((p) => p.cost));
    const scores = pts.map((p) => p.score);
    const minScore = Math.max(0, Math.floor(Math.min(...scores) / 10) * 10 - 10);
    let maxScore = Math.min(100, Math.ceil(Math.max(...scores) / 10) * 10 + 10);
    if (maxScore === minScore) maxScore = minScore + 1;

    const px = (c: number) => left + (Math.log1p(c) / Math.log1p(maxCost || 1)) * (width - left - right);
    const py = (s: number) => top + ((maxScore - s) / (maxScore - minScore)) * (height - top - bottom);

    const svg = svgEl('svg', { viewBox: `0 0 ${width} ${height}`, role: 'img', 'aria-label': `${t('score')} / ${t('cost')}` });
    for (let i = 0; i <= 4; i += 1) {
      const y = top + (i * (height - top - bottom)) / 4;
      svg.appendChild(svgEl('line', { x1: left, y1: y, x2: width - right, y2: y, class: 'chart-grid' }));
      const label = svgEl('text', { x: left - 10, y: y + 4, 'text-anchor': 'end', class: 'chart-tick' });
      label.textContent = (maxScore - (i * (maxScore - minScore)) / 4).toFixed(0);
      svg.appendChild(label);
    }

    [0, 0.25, 0.5, 0.75, 1].forEach((f) => {
      const value = Math.expm1(Math.log1p(maxCost || 1) * f);
      const x = left + f * (width - left - right);
      const txt = svgEl('text', { x, y: height - bottom + 23, 'text-anchor': 'middle', class: 'chart-tick' });
      txt.textContent = `$${value < 1 ? value.toFixed(2) : value.toFixed(1)}`;
      svg.appendChild(txt);
    });

    const line: string[] = [];
    const bestPoints = computeFrontier(pts);
    bestPoints.forEach((p) => {
      p.frontier = true;
      line.push(`${px(p.cost)},${py(p.score)}`);
    });
    if (line.length > 1) {
      svg.appendChild(svgEl('polyline', { points: line.join(' '), class: 'frontier-line' }));
    }

    const tip = el('div', 'chart-tip');
    tip.hidden = true;
    mount.appendChild(tip);

    function showTip(p: ChartPoint, target: Element): void {
      const e = p.m.economics || {};
      clear(tip);
      tip.appendChild(el('strong', '', p.m.display_name));
      tip.appendChild(el('span', '', `${p.score.toFixed(1)} · $${p.cost.toFixed(3)}`));
      tip.appendChild(el('small', '', `${t('source')}: ${e.input_price_source || '—'} / ${e.output_price_source || '—'}`));
      tip.hidden = false;
      const box = mount!.getBoundingClientRect();
      const rect = target.getBoundingClientRect();
      let x = rect.left - box.left + rect.width / 2 + 10;
      let y = rect.top - box.top - 10;
      if (x + tip.offsetWidth > box.width - 4) x = rect.left - box.left - rect.width / 2 - tip.offsetWidth - 10;
      if (x < 4) x = 4;
      if (y + tip.offsetHeight > box.height - 4) y = box.height - 4 - tip.offsetHeight;
      if (y < 4) y = 4;
      tip.style.left = `${x}px`;
      tip.style.top = `${y}px`;
    }

    function hideTip(): void {
      tip.hidden = true;
    }

    function bindTip(node: Element, p: ChartPoint): void {
      node.addEventListener('mouseenter', () => showTip(p, node));
      node.addEventListener('mouseleave', hideTip);
      node.addEventListener('focus', () => showTip(p, node));
      node.addEventListener('blur', hideTip);
    }

    const placedLabels: Array<{ x: number; y: number; side: number }> = [];
    const minLabelY = top + 10;
    const maxLabelY = height - bottom - 8;
    pts.forEach((p) => {
      if (!p.frontier) {
        const c = svgEl('circle', { cx: px(p.cost), cy: py(p.score), r: 3.5, class: 'chart-point', tabindex: '0' });
        bindTip(c, p);
        svg.appendChild(c);
        return;
      }

      const style = providerStyle(p.m.provider);
      const iconKey = providerIconKey(p.m.provider, p.m.display_name);
      const x = px(p.cost);
      const y = py(p.score);
      const e = p.m.economics || {};
      const aria = `${p.m.display_name} · ${p.score.toFixed(1)} · $${p.cost.toFixed(3)} · input: ${e.input_price_source || '—'} · output: ${e.output_price_source || '—'}`;
      const g = svgEl('g', {
        class: 'chart-icon',
        tabindex: '0',
        role: 'img',
        'aria-label': aria,
        transform: `translate(${x} ${y})`,
      });
      if (iconKey) {
        g.appendChild(svgEl('rect', { x: -9, y: -9, width: 18, height: 18, rx: 5, class: 'chart-chip' }));
        g.appendChild(svgEl('image', { href: providerIconUrl(iconKey), x: -6.5, y: -6.5, width: 13, height: 13 }));
      } else {
        g.appendChild(svgEl('rect', { x: -7, y: -7, width: 14, height: 14, rx: 3.5, fill: style.color }));
        const letter = svgEl('text', { x: 0, y: 3, 'text-anchor': 'middle' });
        letter.textContent = style.letter;
        g.appendChild(letter);
      }

      const anchorStart = x <= width - 165;
      const side = anchorStart ? 1 : -1;
      let absY = Math.max(minLabelY, Math.min(maxLabelY, y + 3));
      for (const placed of placedLabels) {
        if (Math.abs(placed.x - x) < 135 && Math.abs(placed.y - absY) < 13 && placed.side === side) {
          absY = placed.y - 13 >= minLabelY ? placed.y - 13 : Math.min(maxLabelY, placed.y + 13);
        }
      }
      placedLabels.push({ x, y: absY, side });
      const label = svgEl('text', {
        class: 'chart-label',
        x: side * 12,
        y: absY - y,
        'text-anchor': anchorStart ? 'start' : 'end',
      });
      label.textContent = p.m.display_name;
      g.appendChild(label);
      bindTip(g, p);
      svg.appendChild(g);
    });

    const xaxis = svgEl('text', { x: (left + width - right) / 2, y: height - 4, 'text-anchor': 'middle', class: 'chart-axis' });
    xaxis.textContent = t('cost');
    svg.appendChild(xaxis);
    mount.appendChild(svg);

    pts
      .filter((p) => p.frontier)
      .forEach((p) => {
        const item = el('div', 'frontier-item');
        const name = el('div', 'frontier-name');
        const style = providerStyle(p.m.provider);
        const e = p.m.economics || {};
        let badge: HTMLElement | null = providerChip(document, p.m.provider, p.m.display_name);
        if (!badge) {
          badge = el('span', 'frontier-badge', style.letter);
          badge.style.background = style.color;
        }
        const text = el('span', 'frontier-text');
        text.appendChild(el('strong', '', p.m.display_name));
        text.appendChild(el('small', '', `${t('source')}: ${e.input_price_source || '—'} / ${e.output_price_source || '—'}`));
        name.appendChild(badge);
        name.appendChild(text);
        item.appendChild(name);
        item.appendChild(el('span', '', `${p.score.toFixed(1)} · $${p.cost.toFixed(3)}`));
        frontierList.appendChild(item);
      });
  }

  function typeOfPlan(name: string): string {
    if (/\bapi\b/i.test(name)) return 'api';
    if (/chatgpt|claude (pro|max)|google ai (pro|ultra)/i.test(name)) return 'chat';
    if (/coding|code\b|cursor|devin|droid/i.test(name)) return 'coding';
    return 'other';
  }

  function drawPlans(): void {
    const mount = document.getElementById('plan-results');
    const tierSelect = document.getElementById('plan-tier') as HTMLSelectElement | null;
    if (!mount || !tierSelect) return;

    clear(mount);
    const selectedTier = tierSelect.value;
    const records = state.plans.filter((p) => {
      const m = p.metrics || {};
      const name = m.best_plan || '';
      return name && m.billing !== 'metered' && typeOfPlan(name) === state.kind && (selectedTier === 'all' || selectedTier === computeTier(m.plan_monthly_usd));
    });

    if (!records.length) {
      mount.appendChild(el('p', 'dashboard-empty', t('unavailable')));
      return;
    }

    records.sort((a, b) => {
      const x = a.metrics?.plan_monthly_usd;
      const y = b.metrics?.plan_monthly_usd;
      return (validNumber(x) ? x : Infinity) - (validNumber(y) ? y : Infinity);
    });

    records.forEach((p) => {
      const m = p.metrics || {};
      const row = el('div', 'plan-row');
      const main = el('div', 'plan-main');
      const text = el('div', 'plan-text');
      const icon = providerChip(document, p.provider, p.model_name);
      if (icon) main.appendChild(icon);
      text.appendChild(el('strong', '', m.best_plan || ''));
      const match = ranked().find((model) => model.canonical_id === p.canonical_id);
      text.appendChild(
        el(
          'span',
          '',
          `${p.model_name || ''}${match ? ` · ${t('score')} ${(match.composite_score ?? 0).toFixed(1)}` : ''}`,
        ),
      );
      main.appendChild(text);

      const info = el('div', 'plan-info');
      info.appendChild(
        el(
          'strong',
          '',
          validNumber(m.plan_monthly_usd) ? `$${m.plan_monthly_usd.toFixed(2)} ${t('perMonth')}` : COPY[lang].colScore === 'Score' ? 'Price not disclosed' : '价格未公开',
        ),
      );
      if (validNumber(m.original_price) && m.original_currency) {
        info.appendChild(el('small', '', `${t('original')}: ${m.original_currency} ${m.original_price}`));
      }
      if (m.data_date) info.appendChild(el('small', '', `${t('sample')}: ${m.data_date}`));
      if (validNumber(m.estimated_monthly_tokens)) {
        info.appendChild(el('small', '', `${t('estimatedTokens')}: ${Math.round(m.estimated_monthly_tokens).toLocaleString()}`));
      }
      info.appendChild(el('small', '', t('limit')));
      if (m.price_source) {
        const details = el('details', 'plan-source');
        details.appendChild(el('summary', '', t('sourceDetails')));
        details.appendChild(el('small', '', (lang === 'en' && m.price_source_en) || m.price_source));
        info.appendChild(details);
      }
      row.appendChild(main);
      row.appendChild(info);
      mount.appendChild(row);
    });
  }

  function showStale(): void {
    const stale = (state.manifest?.sources || []).filter(
      (s) => s.status === 'stale' || s.status === 'error' || s.status === 'empty',
    );
    document.getElementById('source-health')?.remove();
    if (!stale.length) return;
    const notice = el('p', 'source-health');
    notice.id = 'source-health';
    notice.textContent = `${t('old')}: ${stale
      .map((s) => `${lang === 'zh' ? s.name_zh : s.name} (${s.status === 'stale' ? s.fetched_at || '—' : lang === 'zh' ? '无可用数据' : 'no data'})`)
      .join(' · ')}`;
    document.getElementById('status-strip')?.after(notice);
  }

  function updateProviderOptions(providers: string[]): void {
    const select = document.getElementById('provider-select') as HTMLSelectElement | null;
    if (!select) return;
    const prev = state.provider;
    clear(select);
    const allOpt = el('option', '', t('allProviders'));
    allOpt.value = 'all';
    select.appendChild(allOpt);
    providers.sort().forEach((p) => {
      const opt = el('option', '', p);
      opt.value = p;
      select.appendChild(opt);
    });
    select.value = providers.includes(prev) ? prev : 'all';
    state.provider = select.value;
  }

  function renderEmptyState(isPending: boolean): void {
    const emptyEl = document.getElementById('empty-state');
    if (!emptyEl) return;
    clear(emptyEl);
    emptyEl.classList.remove('hidden');
    const title = el('p');
    const strong = el('strong', '', isPending ? t('emptyPendingTitle') : t('emptyFilterTitle'));
    title.appendChild(strong);
    emptyEl.appendChild(title);
    if (isPending) {
      emptyEl.appendChild(el('p', '', t('emptyPendingHint')));
    }
  }

  function modelCell(
    name: string,
    canonicalId: string,
    provider: string,
    withDetailLink = false,
  ): HTMLTableCellElement {
    const td = el('td', 'lb-model');
    const icon = providerChip(document, provider, name);
    if (icon) td.appendChild(icon);
    const text = el('span');
    const slug = slugifyModel(canonicalId);
    if (withDetailLink && detailPageSlugs().has(slug)) {
      // 模型名链接到详情页：这是站点内部权重从榜单流向长尾落地页的主要通道。
      const link = el('a', 'model-link', name);
      link.setAttribute('href', `${lang === 'en' ? '/en' : ''}/leaderboards/models/${slug}/`);
      text.appendChild(link);
    } else {
      text.appendChild(el('strong', '', name));
    }
    text.appendChild(document.createElement('br'));
    const small = el('small', '', canonicalId);
    small.style.color = 'var(--text-muted)';
    text.appendChild(small);
    td.appendChild(text);
    return td;
  }

  function renderUnifiedView(): void {
    setCurrentEndpoint('/api/v1/unified_models.json');
    document.getElementById('source-banner')?.classList.add('hidden');
    document.getElementById('directory-panel')?.classList.add('hidden');
    document.getElementById('leaderboard-panel')?.classList.remove('hidden');
    document.getElementById('table-toolbar')?.classList.remove('hidden');

    const models = (state.unified?.models || []).slice();
    const providers: string[] = [];
    models.forEach((m) => {
      if (m.provider && !providers.includes(m.provider)) providers.push(m.provider);
    });
    updateProviderOptions(providers);

    const thead = document.getElementById('lb-thead');
    const tbody = document.getElementById('lb-tbody');
    if (!thead || !tbody) return;
    clear(thead);
    clear(tbody);

    const headRow = el('tr');
    const cols: Array<{ key: string; label: string }> = [
      { key: 'rank', label: t('colRank') },
      { key: 'model', label: t('colModel') },
      { key: 'provider', label: t('colProvider') },
      { key: 'composite', label: t('colComposite') },
      { key: 'pillars', label: t('colPillars') },
      ...PRIMARY_SUMMARY_COLS.map((c) => ({ key: c.id, label: lang === 'zh' ? c.zh : c.en })),
      { key: 'api_price', label: t('colApiPrice') },
      { key: 'sub_price', label: t('colSubPrice') },
    ];

    cols.forEach((c) => {
      const th = el('th', '', c.label);
      th.addEventListener('click', () => {
        if (state.sortKey === c.key) state.sortAsc = !state.sortAsc;
        else {
          state.sortKey = c.key;
          state.sortAsc = c.key === 'rank' || c.key === 'api_price' || c.key === 'sub_price';
        }
        renderUnifiedView();
      });
      headRow.appendChild(th);
    });
    thead.appendChild(headRow);

    if (!models.length) {
      renderEmptyState(true);
      return;
    }

    const q = state.search.toLowerCase();
    const filtered = models.filter((m) => {
      if (state.provider !== 'all' && m.provider !== state.provider) return false;
      if (!q) return true;
      return (
        (m.display_name || '').toLowerCase().includes(q) ||
        (m.canonical_id || '').toLowerCase().includes(q) ||
        (m.provider || '').toLowerCase().includes(q)
      );
    });

    if (state.sortKey) {
      const sk = state.sortKey;
      const dir = state.sortAsc ? 1 : -1;
      filtered.sort((a, b) => {
        let va: unknown;
        let vb: unknown;
        if (sk === 'rank') {
          va = a.composite_rank != null ? a.composite_rank : 99999;
          vb = b.composite_rank != null ? b.composite_rank : 99999;
        } else if (sk === 'model') {
          va = a.display_name;
          vb = b.display_name;
        } else if (sk === 'provider') {
          va = a.provider;
          vb = b.provider;
        } else if (sk === 'composite') {
          va = a.composite_score;
          vb = b.composite_score;
        } else if (sk === 'pillars') {
          va = a.pillars_covered;
          vb = b.pillars_covered;
        } else if (sk === 'api_price') {
          va = a.economics?.output_usd_1m;
          vb = b.economics?.output_usd_1m;
        } else if (sk === 'sub_price') {
          va = a.economics?.best_sub_usd_1m;
          vb = b.economics?.best_sub_usd_1m;
        } else {
          va = a.scores?.[sk];
          vb = b.scores?.[sk];
        }
        if (va == null && vb == null) return 0;
        if (va == null) return 1;
        if (vb == null) return -1;
        if (typeof va === 'number' && typeof vb === 'number') return (va - vb) * dir;
        return String(va).localeCompare(String(vb)) * dir;
      });
    }

    if (!filtered.length) {
      renderEmptyState(false);
      return;
    }
    document.getElementById('empty-state')?.classList.add('hidden');

    filtered.forEach((m) => {
      const tr = el('tr');
      // 与服务端静态渲染保持同一套行 id，页内锚点在实时数据替换后依然有效。
      tr.id = `model-${slugifyModel(m.canonical_id)}`;
      const tdRank = el('td');
      tdRank.appendChild(el('span', 'rank-pill', m.composite_rank != null ? `#${m.composite_rank}` : t('unrankedTag')));
      tr.appendChild(tdRank);
      tr.appendChild(modelCell(m.display_name, m.canonical_id, m.provider || '', true));

      const tdProv = el('td');
      tdProv.appendChild(el('span', 'provider-tag', m.provider || '—'));
      tr.appendChild(tdProv);

      const tdComp = el('td');
      if (m.composite_score != null) {
        tdComp.className = 'score-strong';
        tdComp.textContent = m.composite_score.toFixed(2);
      } else {
        tdComp.textContent = '—';
      }
      tr.appendChild(tdComp);

      tr.appendChild(el('td', '', `${m.pillars_covered || 0} / 4`));

      PRIMARY_SUMMARY_COLS.forEach((c) => {
        const td = el('td');
        const sc = m.scores?.[c.id];
        const rk = m.ranks?.[c.id];
        if (sc != null) {
          td.appendChild(el('span', '', String(sc)));
          const rankSmall = el('small', '', ` #${rk}`);
          rankSmall.style.color = 'var(--text-muted)';
          td.appendChild(rankSmall);
        } else {
          td.textContent = '—';
          td.style.color = 'var(--text-muted)';
        }
        tr.appendChild(td);
      });

      const econ = m.economics || {};
      const tdApi = el('td');
      if (econ.input_usd_1m != null && econ.output_usd_1m != null) {
        tdApi.textContent = `$${econ.input_usd_1m} / $${econ.output_usd_1m}`;
      } else {
        tdApi.textContent = '—';
        tdApi.style.color = 'var(--text-muted)';
      }
      tr.appendChild(tdApi);

      const tdSub = el('td');
      if (econ.best_sub_usd_1m != null) {
        tdSub.textContent = `$${econ.best_sub_usd_1m}`;
        if (econ.best_sub_plan) {
          tdSub.appendChild(document.createElement('br'));
          const planSmall = el('small', '', econ.best_sub_plan);
          planSmall.style.color = 'var(--text-muted)';
          tdSub.appendChild(planSmall);
        }
      } else {
        tdSub.textContent = '—';
        tdSub.style.color = 'var(--text-muted)';
      }
      tr.appendChild(tdSub);

      tbody.appendChild(tr);
    });
  }

  function loadAndRenderSource(sourceId: string): void {
    const relEndpoint = `/api/v1/sources/${sourceId}.json`;
    setCurrentEndpoint(relEndpoint);
    document.getElementById('directory-panel')?.classList.add('hidden');
    document.getElementById('leaderboard-panel')?.classList.remove('hidden');
    document.getElementById('table-toolbar')?.classList.remove('hidden');

    const promise = state.sourceCache[sourceId]
      ? Promise.resolve(state.sourceCache[sourceId])
      : fetchJson(relEndpoint).then((d) => {
          const snap = d as unknown as typeof state.sourceCache[string];
          state.sourceCache[sourceId] = snap;
          return snap;
        });

    promise
      .then((snap) => {
        const banner = document.getElementById('source-banner');
        if (banner) {
          banner.classList.remove('hidden');
          clear(banner);
          const info = el('div');
          info.appendChild(el('strong', '', lang === 'zh' ? snap.name_zh : snap.name));
          info.append(' · ');
          info.appendChild(el('span', '', snap.license_note || ''));
          const links = el('div');
          links.style.display = 'flex';
          links.style.gap = '14px';

          const aUp = el('a', '', t('upstreamLink'));
          aUp.href = snap.upstream_url;
          aUp.target = '_blank';
          aUp.rel = 'noopener noreferrer';

          const aJson = el('a', '', t('rawJsonLink'));
          aJson.href = apiDataUrl(relEndpoint);
          aJson.target = '_blank';
          aJson.rel = 'noopener noreferrer';

          links.appendChild(aUp);
          links.appendChild(aJson);
          banner.appendChild(info);
          banner.appendChild(links);
        }

        const entries = snap.entries || [];
        const providers: string[] = [];
        entries.forEach((e) => {
          if (e.provider && !providers.includes(e.provider)) providers.push(e.provider);
        });
        updateProviderOptions(providers);

        const metricKeys: string[] = [];
        entries.slice(0, 12).forEach((e) => {
          Object.keys(e.metrics || {}).forEach((k) => {
            if (!metricKeys.includes(k) && metricKeys.length < 6) metricKeys.push(k);
          });
        });

        const hasCI = entries.some((e) => Boolean(e.confidence_interval));
        const hasVotes = entries.some((e) => e.votes != null);

        const thead = document.getElementById('lb-thead');
        const tbody = document.getElementById('lb-tbody');
        if (!thead || !tbody) return;
        clear(thead);
        clear(tbody);

        const trHead = el('tr');
        const cols = [t('colRank'), t('colModel'), t('colProvider'), snap.metric_name || t('colScore')];
        if (hasCI) cols.push(t('colCI'));
        if (hasVotes) cols.push(t('colVotes'));
        metricKeys.forEach((mk) => cols.push(mk));
        cols.forEach((label) => trHead.appendChild(el('th', '', label)));
        thead.appendChild(trHead);

        if (!entries.length) {
          renderEmptyState(true);
          return;
        }

        const q = state.search.toLowerCase();
        const filtered = entries.filter((e) => {
          if (state.provider !== 'all' && e.provider !== state.provider) return false;
          if (!q) return true;
          return (
            (e.model_name || '').toLowerCase().includes(q) ||
            (e.canonical_id || '').toLowerCase().includes(q) ||
            (e.provider || '').toLowerCase().includes(q)
          );
        });

        if (!filtered.length) {
          renderEmptyState(false);
          return;
        }
        document.getElementById('empty-state')?.classList.add('hidden');

        filtered.forEach((e) => {
          const tr = el('tr');
          const tdRank = el('td');
          tdRank.appendChild(el('span', 'rank-pill', `#${e.rank}`));
          tr.appendChild(tdRank);
          tr.appendChild(modelCell(e.model_name, e.canonical_id, e.provider));

          const tdProv = el('td');
          tdProv.appendChild(el('span', 'provider-tag', e.provider));
          tr.appendChild(tdProv);

          tr.appendChild(el('td', 'score-strong', snap.higher_is_better === false ? `$${e.score}` : String(e.score)));
          if (hasCI) tr.appendChild(el('td', '', e.confidence_interval || '—'));
          if (hasVotes) tr.appendChild(el('td', '', e.votes != null ? e.votes.toLocaleString() : '—'));
          metricKeys.forEach((mk) => {
            const val = e.metrics?.[mk];
            tr.appendChild(el('td', '', val != null ? String(val) : '—'));
          });
          tbody.appendChild(tr);
        });
      })
      .catch(() => {
        clear(document.getElementById('lb-thead'));
        clear(document.getElementById('lb-tbody'));
        const notice = document.getElementById('empty-state');
        if (notice) {
          notice.classList.remove('hidden');
          notice.textContent =
            lang === 'zh' ? '该数据源暂时无法加载，请稍后重试。' : 'This source could not be loaded. Please try again later.';
        }
      });
  }

  function renderDirectoryView(): void {
    setCurrentEndpoint('/api/v1/manifest.json');
    document.getElementById('source-banner')?.classList.add('hidden');
    document.getElementById('leaderboard-panel')?.classList.add('hidden');
    document.getElementById('table-toolbar')?.classList.add('hidden');

    const grid = document.getElementById('directory-panel');
    if (!grid) return;
    grid.classList.remove('hidden');
    clear(grid);

    (state.manifest?.sources || []).forEach((s) => {
      const card = el('article', 'dir-card');
      card.appendChild(el('h3', '', lang === 'zh' ? s.name_zh : s.name));
      card.appendChild(
        el(
          'span',
          s.include_in_composite ? 'dir-badge-ok' : 'dir-badge-ext',
          s.include_in_composite ? `★ ${t('badgePrimary')}` : `◇ ${t('badgeReference')}`,
        ),
      );
      card.appendChild(el('p', '', s.license_note || ''));
      const links = el('div', 'dir-links');
      const a1 = el('a', '', t('upstreamLink'));
      a1.href = s.upstream_url;
      a1.target = '_blank';
      a1.rel = 'noopener noreferrer';
      const a2 = el('a', '', t('rawJsonLink'));
      a2.href = apiDataUrl(s.endpoint);
      a2.target = '_blank';
      a2.rel = 'noopener noreferrer';
      links.append(a1, a2);
      card.appendChild(links);
      grid.appendChild(card);
    });

    (state.manifest?.external_reference_only || []).forEach((s) => {
      const card = el('article', 'dir-card');
      card.appendChild(el('h3', '', lang === 'zh' ? s.name_zh : s.name));
      card.appendChild(el('span', 'dir-badge-ext', `✕ ${t('badgeExtOnly')}`));
      card.appendChild(el('p', '', lang === 'zh' ? s.reason_zh : s.reason));
      const links = el('div', 'dir-links');
      const a1 = el('a', '', t('upstreamLink'));
      a1.href = s.upstream_url;
      a1.target = '_blank';
      a1.rel = 'noopener noreferrer';
      const a2 = el('a', '', t('datasetLink'));
      a2.href = s.policy_url;
      a2.target = '_blank';
      a2.rel = 'noopener noreferrer';
      links.append(a1, a2);
      card.appendChild(links);
      grid.appendChild(card);
    });
  }

  function renderActiveView(): void {
    document.querySelectorAll('.tab-btn').forEach((btn) => {
      btn.classList.toggle('active', btn.getAttribute('data-view') === state.view);
    });
    if (state.view === 'unified') renderUnifiedView();
    else if (state.view === 'directory') renderDirectoryView();
    else loadAndRenderSource(state.view);
  }

  function populateApiModal(): void {
    const list = document.getElementById('api-endpoints-list');
    if (!list) return;
    clear(list);
    if (!state.manifest) return;

    const items = [
      { label: 'Manifest', path: '/api/v1/manifest.json' },
      { label: 'Deduplicated Composite', path: '/api/v1/unified_models.json' },
      { label: 'Skipped / External Directory', path: '/api/v1/external_sources.json' },
      ...(state.manifest.sources || []).map((s) => ({
        label: lang === 'zh' ? s.name_zh : s.name,
        path: s.endpoint,
      })),
    ];

    items.forEach((item) => {
      const row = el('div', 'api-row');
      const left = el('div');
      left.appendChild(el('strong', '', item.label));
      left.appendChild(document.createElement('br'));
      const urlStr = fullUrl(item.path);
      left.appendChild(el('code', '', urlStr));
      const copyBtn = el('button', 'btn-mini', t('copyBtn'));
      copyBtn.type = 'button';
      copyBtn.addEventListener('click', () => copyWithFeedback(urlStr, copyBtn));
      row.append(left, copyBtn);
      list.appendChild(row);
    });
  }

  function mountSourceTabs(): void {
    const mount = document.getElementById('source-tabs-mount');
    if (!mount) return;
    clear(mount);
    (state.manifest?.sources || []).forEach((s) => {
      const btn = el('button', 'tab-btn', lang === 'zh' ? s.name_zh : s.name);
      btn.type = 'button';
      btn.setAttribute('data-view', s.id);
      btn.addEventListener('click', () => {
        state.view = s.id;
        renderActiveView();
      });
      mount.appendChild(btn);
    });
  }

  document.querySelectorAll('.view-tabs > .tab-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.view = btn.getAttribute('data-view') || 'unified';
      renderActiveView();
    });
  });

  document.getElementById('search-input')?.addEventListener('input', (e) => {
    state.search = (e.target as HTMLInputElement).value || '';
    renderActiveView();
  });

  document.getElementById('provider-select')?.addEventListener('change', (e) => {
    state.provider = (e.target as HTMLSelectElement).value || 'all';
    renderActiveView();
  });

  document.getElementById('input-ratio')?.addEventListener('input', drawChart);
  document.getElementById('plan-tier')?.addEventListener('change', drawPlans);
  document.getElementById('plan-types')?.addEventListener('click', (e) => {
    const button = (e.target as HTMLElement | null)?.closest<HTMLButtonElement>('button[data-kind]');
    if (!button) return;
    state.kind = button.dataset.kind || 'chat';
    document.querySelectorAll('#plan-types button').forEach((b) => b.classList.toggle('active', b === button));
    drawPlans();
  });

  document.getElementById('btn-copy-current')?.addEventListener('click', (e) => {
    const rel = document.getElementById('current-json-url')?.textContent || '';
    if (rel) copyWithFeedback(fullUrl(rel.replace(/^\/api\/leaderboards/, '')), e.currentTarget as HTMLElement);
  });

  const modal = document.getElementById('api-modal') as HTMLDialogElement | null;
  const apiDrawer = document.getElementById('btn-api-drawer') as HTMLButtonElement | null;
  if (modal && apiDrawer) {
    apiDrawer.addEventListener('click', () => {
      populateApiModal();
      modal.showModal();
    });
    document.getElementById('btn-close-modal')?.addEventListener('click', () => modal.close());
    modal.addEventListener('click', (e) => {
      if (e.target === modal) modal.close();
    });
    modal.addEventListener('close', () => apiDrawer.focus());
  }

  Promise.all([
    fetchJson('/api/v1/manifest.json'),
    fetchJson('/api/v1/unified_models.json'),
    fetchJson('/api/v1/sources/tokenews_plans.json').catch(() => ({ entries: [] })),
  ])
    .then(([manifestRaw, unifiedRaw, plansRaw]) => {
      state.manifest = manifestRaw as typeof state.manifest;
      state.unified = unifiedRaw as typeof state.unified;
      state.plans = ((plansRaw as { entries?: PlanRecord[] }).entries || []);

      const pCount = state.manifest?.primary_composite_sources || 0;
      const totalCount = state.manifest?.total_redistributable_sources || 0;
      const kpiSources = document.getElementById('kpi-sources-count');
      if (kpiSources) kpiSources.textContent = `${pCount} + ${totalCount - pCount}`;

      const mTotal = state.unified?.model_count || 0;
      const mRanked = state.unified?.ranked_composite_count || 0;
      const kpiModels = document.getElementById('kpi-models-count');
      if (kpiModels) kpiModels.textContent = `${mTotal} (${mRanked})`;

      const kpiSync = document.getElementById('kpi-last-sync');
      if (kpiSync) {
        kpiSync.textContent = (state.manifest?.generated_at || '—').replace('T', ' ').replace('+00:00', 'Z');
      }

      mountSourceTabs();
      renderActiveView();
      drawTop();
      drawChart();
      drawPlans();
      showStale();
    })
    .catch(() => {
      const notice = document.getElementById('data-error');
      if (notice) {
        notice.classList.remove('hidden');
        notice.textContent =
          lang === 'zh' ? '数据暂时无法加载，请稍后重试。' : 'Data could not be loaded. Please try again later.';
      }
    });
}

if (typeof document !== 'undefined') {
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initLeaderboards);
  } else {
    initLeaderboards();
  }
}
