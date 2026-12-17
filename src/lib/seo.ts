import { SITE_CONFIG, type Lang, type LeaderboardModelSnapshot } from './site-data';

/**
 * 结构化数据与元信息构造器。
 *
 * 所有 schema.org 节点都带 `@id`，通过 `@graph` 合并后互相引用，
 * 搜索引擎才能把它们识别成同一个实体的不同侧面。
 */

export const SITE_URL = SITE_CONFIG.siteUrl;

/** Google / Bing 站点所有权验证（留空则不输出对应 meta）。 */
export const GOOGLE_VERIFICATION = import.meta.env.PUBLIC_GOOGLE_SITE_VERIFICATION as string | undefined;
export const BING_VERIFICATION = import.meta.env.PUBLIC_BING_SITE_VERIFICATION as string | undefined;

export function absoluteUrl(path: string): string {
  return new URL(path, `${SITE_URL}/`).href;
}

export function localeCode(lang: Lang): string {
  return lang === 'en' ? 'en' : 'zh-CN';
}

export function ogLocale(lang: Lang): string {
  return lang === 'en' ? 'en_US' : 'zh_CN';
}

/* ------------------------------------------------------------------ *
 * 实体节点
 * ------------------------------------------------------------------ */

export function organizationSchema(lang: Lang): Record<string, unknown> {
  return {
    '@type': 'Organization',
    '@id': `${SITE_URL}/#organization`,
    name: SITE_CONFIG.name,
    alternateName: ['ZhuYe', '烛夜', 'ZhuYe Harness'],
    url: `${SITE_URL}/`,
    description:
      lang === 'en'
        ? 'Open-source Rust AI agent runtime behind the ZhuYe desktop app, terminal client and embeddable SDK.'
        : '烛夜 ZhuYe 是开源 Rust AI Agent 运行时，驱动桌面端、终端客户端与可嵌入 SDK。',
    logo: {
      '@type': 'ImageObject',
      url: absoluteUrl('/apple-touch-icon.png'),
      width: 180,
      height: 180,
    },
    image: absoluteUrl(lang === 'en' ? '/og/en.png' : '/og/zh.png'),
    email: SITE_CONFIG.contactEmail,
    sameAs: [SITE_CONFIG.repos.engine, SITE_CONFIG.repos.cli, SITE_CONFIG.repos.desktop],
  };
}

export function websiteSchema(lang: Lang): Record<string, unknown> {
  return {
    '@type': 'WebSite',
    '@id': `${SITE_URL}/#website`,
    url: `${SITE_URL}/`,
    name: SITE_CONFIG.name,
    alternateName: 'ZhuYe',
    inLanguage: localeCode(lang),
    publisher: { '@id': `${SITE_URL}/#organization` },
  };
}

export function webPageSchema(opts: {
  name: string;
  description: string;
  path: string;
  lang: Lang;
}): Record<string, unknown> {
  return {
    '@type': 'WebPage',
    '@id': `${absoluteUrl(opts.path)}#webpage`,
    url: absoluteUrl(opts.path),
    name: opts.name,
    description: opts.description,
    inLanguage: localeCode(opts.lang),
    isPartOf: { '@id': `${SITE_URL}/#website` },
    about: { '@id': `${SITE_URL}/#organization` },
  };
}

export interface SoftwareAppOptions {
  name: string;
  alternateName?: string;
  description: string;
  path: string;
  softwareVersion?: string;
  releaseDate?: string;
  downloadUrl?: string;
  softwareHelp?: string;
  codeRepository?: string;
  programmingLanguage?: string;
  operatingSystem?: string;
  featureList?: string[];
  screenshot?: string;
}

export function softwareApplicationSchema(opts: SoftwareAppOptions): Record<string, unknown> {
  const node: Record<string, unknown> = {
    '@type': 'SoftwareApplication',
    '@id': `${absoluteUrl(opts.path)}#software`,
    name: opts.name,
    url: absoluteUrl(opts.path),
    description: opts.description,
    applicationCategory: 'DeveloperApplication',
    applicationSubCategory: 'AI Agent Runtime',
    operatingSystem: opts.operatingSystem || 'macOS, Linux, Windows',
    license: 'https://opensource.org/licenses/Apache-2.0',
    author: { '@id': `${SITE_URL}/#organization` },
    publisher: { '@id': `${SITE_URL}/#organization` },
    offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD', availability: 'https://schema.org/InStock' },
    isAccessibleForFree: true,
  };
  if (opts.alternateName) node.alternateName = opts.alternateName;
  if (opts.softwareVersion) node.softwareVersion = opts.softwareVersion;
  if (opts.releaseDate) node.releaseDate = opts.releaseDate;
  if (opts.downloadUrl) node.downloadUrl = opts.downloadUrl;
  if (opts.softwareHelp) node.softwareHelp = opts.softwareHelp;
  if (opts.codeRepository) node.codeRepository = opts.codeRepository;
  if (opts.programmingLanguage) node.programmingLanguage = opts.programmingLanguage;
  if (opts.featureList?.length) node.featureList = opts.featureList;
  if (opts.screenshot) {
    node.screenshot = opts.screenshot;
    node.image = opts.screenshot;
  }
  return node;
}

export function softwareSourceCodeSchema(opts: {
  name: string;
  description: string;
  repository: string;
  programmingLanguage: string;
}): Record<string, unknown> {
  return {
    '@type': 'SoftwareSourceCode',
    '@id': `${opts.repository}#source`,
    name: opts.name,
    description: opts.description,
    codeRepository: opts.repository,
    url: opts.repository,
    programmingLanguage: opts.programmingLanguage,
    license: 'https://opensource.org/licenses/Apache-2.0',
    author: { '@id': `${SITE_URL}/#organization` },
  };
}

export function breadcrumbSchema(trail: Array<{ name: string; path: string }>): Record<string, unknown> {
  return {
    '@type': 'BreadcrumbList',
    '@id': `${absoluteUrl(trail[trail.length - 1]?.path || '/')}#breadcrumb`,
    itemListElement: trail.map((item, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name: item.name,
      item: absoluteUrl(item.path),
    })),
  };
}

export interface FaqItem {
  q: string;
  a: string;
}

export function faqSchema(items: FaqItem[]): Record<string, unknown> {
  return {
    '@type': 'FAQPage',
    mainEntity: items.map((item) => ({
      '@type': 'Question',
      name: item.q,
      acceptedAnswer: { '@type': 'Answer', text: item.a },
    })),
  };
}

export function itemListSchema(
  models: LeaderboardModelSnapshot[],
  basePath: string,
): Record<string, unknown> {
  return {
    '@type': 'ItemList',
    itemListElement: models.map((model, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name: model.display_name,
      url: absoluteUrl(`${basePath}leaderboards/models/${model.slug}/`),
    })),
  };
}

export function datasetSchema(opts: {
  name: string;
  description: string;
  generatedAt: string;
  contentUrl: string;
  license?: string;
  keywords: string[];
}): Record<string, unknown> {
  return {
    '@type': 'Dataset',
    '@id': `${SITE_URL}/leaderboards/#dataset`,
    name: opts.name,
    description: opts.description,
    url: absoluteUrl('/leaderboards/'),
    creator: { '@id': `${SITE_URL}/#organization` },
    isAccessibleForFree: true,
    temporalCoverage: opts.generatedAt.slice(0, 10),
    license: opts.license || 'https://creativecommons.org/licenses/by/4.0/',
    keywords: opts.keywords,
    distribution: [
      {
        '@type': 'DataDownload',
        encodingFormat: 'application/json',
        contentUrl: opts.contentUrl,
      },
    ],
    variableMeasured: [
      'composite capability score',
      'benchmark pillar score',
      'input price per 1M tokens',
      'output price per 1M tokens',
      'subscription-equivalent price per 1M tokens',
    ],
  };
}

/* ------------------------------------------------------------------ *
 * 合并与工具
 * ------------------------------------------------------------------ */

export function buildJsonLdGraph(
  nodes: Array<Record<string, unknown> | null | undefined>,
): Record<string, unknown> {
  const graph = nodes.filter(Boolean) as Array<Record<string, unknown>>;
  return { '@context': 'https://schema.org', '@graph': graph };
}

/** 合并多个 JSON-LD 节点时保持原有数组形态兼容（首页历史上传的是数组）。 */
export function normalizeJsonLd(
  jsonLd: Record<string, unknown> | Array<Record<string, unknown>> | undefined,
): Record<string, unknown> | undefined {
  if (!jsonLd) return undefined;
  if (Array.isArray(jsonLd)) {
    const graph = jsonLd.filter(Boolean);
    if (!graph.length) return undefined;
    return buildJsonLdGraph(graph);
  }
  if (jsonLd['@graph']) return jsonLd;
  return buildJsonLdGraph([jsonLd]);
}
