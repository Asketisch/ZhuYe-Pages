import fs from 'node:fs';
import path from 'node:path';
import yaml from 'js-yaml';
import type { ImageMetadata } from 'astro';

export type Lang = 'zh' | 'en';
export type ProductKey = 'engine' | 'cli' | 'desktop';

export const SITE_CONFIG = {
  name: '烛夜 ZhuYe',
  siteUrl: 'https://zhuye.info',
  contactEmail: 'song.jobmail@gmail.com',
  githubOrg: 'https://github.com/Asketisch',
  themeColor: '#0b0908',
  repos: {
    engine: 'https://github.com/Asketisch/ZhuYe',
    cli: 'https://github.com/Asketisch/ZhuYe-CLI',
    desktop: 'https://github.com/Asketisch/ZhuYe-Desktop',
  },
} as const;

export const SITE_REPOS = ['engine', 'cli', 'desktop'] as const;
export type SiteRepo = (typeof SITE_REPOS)[number];

export interface HighlightImage {
  file: string;
  alt: Record<Lang, string>;
}

export interface HighlightLangCopy {
  kicker: string;
  title: string;
  lead: string;
  points?: string[];
  lanes?: Array<[string, string]>;
  caption?: string;
  marquee?: string;
}

export interface HighlightSection {
  id: string;
  layout: 'feature' | 'lanes' | 'rust';
  images?: HighlightImage[];
  zh: HighlightLangCopy;
  en: HighlightLangCopy;
}

export interface ProductLangData {
  name: string;
  label: string;
  title: string;
  intro: string;
  example: string;
  prompt: string;
  result: string;
  steps: Array<[string, string]>;
  features: Array<[string, string]>;
  start: string;
  startText: string;
  link: string;
  url: string;
  imageAlt?: string;
  imageCaption?: string;
  docs?: Array<[string, string]>;
}

export interface TestimonialItem {
  quote: string;
  author: string;
}

export interface FamilyRigData {
  width: number;
  height: number;
  screens: Record<'cli' | 'desktop', {
    x: number;
    y: number;
    width: number;
    height: number;
    matrix: [number, number, number, number];
  }>;
}

const DATA_DIR = path.resolve(process.cwd(), 'src/data');

function readYaml<T>(filename: string): T {
  const raw = fs.readFileSync(path.join(DATA_DIR, filename), 'utf8');
  return yaml.load(raw) as T;
}

function readJson<T>(filename: string): T {
  const raw = fs.readFileSync(path.join(DATA_DIR, filename), 'utf8');
  return JSON.parse(raw) as T;
}

export function getHighlights(): HighlightSection[] {
  const doc = readYaml<{ sections?: HighlightSection[] }>('highlights.yml');
  return Array.isArray(doc?.sections) ? doc.sections : [];
}

export function getProducts(): Record<ProductKey, Record<Lang, ProductLangData>> {
  return readYaml<Record<ProductKey, Record<Lang, ProductLangData>>>('products.yml');
}

export function getProductExamples(): Record<string, string> {
  return readYaml<Record<string, string>>('product_examples.yml');
}

export function getTestimonials(): TestimonialItem[] {
  const items = readYaml<TestimonialItem[] | null>('testimonials.yml');
  if (!Array.isArray(items)) return [];
  return items.filter((item) => item && typeof item.quote === 'string' && typeof item.author === 'string' && item.quote.trim() && item.author.trim());
}

export function getDesktopSnapshot(): Record<string, unknown> {
  return readJson<Record<string, unknown>>('downloads-desktop.json');
}

export function getCliSnapshot(): Record<string, unknown> {
  return readJson<Record<string, unknown>>('downloads-cli.json');
}

export function getFamilyRig(): FamilyRigData {
  return readJson<FamilyRigData>('family_rig.json');
}

/* ------------------------------------------------------------------ *
 * SEO 配置（src/data/seo.yml）— 站点关键词主线的唯一来源
 * ------------------------------------------------------------------ */

export type SeoKey =
  | 'home'
  | 'desktop'
  | 'cli'
  | 'engine'
  | 'sponsors'
  | 'leaderboards'
  | 'pricing'
  | 'alternatives'
  | 'faq';

export interface SeoFaqItem {
  q: string;
  a: string;
}

export interface SeoEntry {
  title: string;
  description: string;
  keywords: string[];
  ogImage?: string;
  faq?: SeoFaqItem[];
}

export type SeoDocument = Record<SeoKey, Record<Lang, SeoEntry>>;

let seoDoc: SeoDocument | null = null;

export function getSeo(key: SeoKey, lang: Lang): SeoEntry {
  if (!seoDoc) {
    seoDoc = readYaml<SeoDocument>('seo.yml');
  }
  const entry = seoDoc[key]?.[lang];
  if (!entry) {
    throw new Error(`Missing SEO entry: ${key}.${lang}`);
  }
  return entry;
}

/** 汇总所有页面的 FAQ，供 /faq/ 聚合页与站点 FAQPage schema 使用。 */
export function getAllFaq(lang: Lang): SeoFaqItem[] {
  if (!seoDoc) {
    seoDoc = readYaml<SeoDocument>('seo.yml');
  }
  const seen = new Set<string>();
  const out: SeoFaqItem[] = [];
  for (const entry of Object.values(seoDoc)) {
    for (const item of entry?.[lang]?.faq || []) {
      if (seen.has(item.q)) continue;
      seen.add(item.q);
      out.push(item);
    }
  }
  return out;
}

/* ------------------------------------------------------------------ *
 * 排行榜构建期快照（tools/sync-leaderboards.mjs 生成）
 * ------------------------------------------------------------------ */

export interface LeaderboardEconomics {
  input_usd_1m?: number;
  output_usd_1m?: number;
  best_sub_usd_1m?: number;
  best_sub_plan?: string;
  input_price_source?: string;
  output_price_source?: string;
}

export interface LeaderboardModelSnapshot {
  slug: string;
  canonical_id: string;
  display_name: string;
  provider: string;
  composite_rank: number | null;
  composite_score: number | null;
  pillars_covered: number;
  pillar_scores: Record<string, number>;
  confidence_factor?: number;
  sources_used?: string[];
  scores: Record<string, number>;
  ranks: Record<string, number>;
  economics: LeaderboardEconomics;
}

export interface LeaderboardSourceSnapshot {
  id: string;
  name: string;
  name_zh: string;
  pillar: string;
  include_in_composite: boolean;
  metric_name: string;
  metric_unit: string;
  higher_is_better: boolean;
  upstream_url: string;
  dataset_url?: string;
  license_note?: string;
  status?: string;
  row_count?: number;
  published_at?: string;
  fetched_at?: string;
}

export interface LeaderboardExternalSourceSnapshot {
  id: string;
  name: string;
  name_zh: string;
  upstream_url: string;
  policy_url: string;
  reason: string;
  reason_zh: string;
}

export interface LeaderboardSnapshot {
  schema_version: string;
  generated_at: string;
  model_count: number;
  ranked_composite_count: number;
  total_redistributable_sources: number;
  primary_composite_sources: number;
  sources: LeaderboardSourceSnapshot[];
  external_sources: LeaderboardExternalSourceSnapshot[];
  models: LeaderboardModelSnapshot[];
}

export function getLeaderboardSnapshot(): LeaderboardSnapshot {
  return readJson<LeaderboardSnapshot>('leaderboard-snapshot.json');
}

export function getKnownModelSlugs(): string[] {
  return readJson<string[]>('leaderboard-known-models.json');
}

const assetModules = import.meta.glob<{ default: ImageMetadata }>('../assets/**/*.{webp,png}', { eager: true });

export function getAssetImage(relativePath: string): ImageMetadata {
  const key = `../assets/${relativePath.replace(/^\/+/, '')}`;
  const mod = assetModules[key];
  if (!mod?.default) {
    throw new Error(`Missing Astro image asset: ${key}`);
  }
  return mod.default;
}
