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
} as const;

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

const assetModules = import.meta.glob<{ default: ImageMetadata }>('../assets/**/*.{webp,png}', { eager: true });

export function getAssetImage(relativePath: string): ImageMetadata {
  const key = `../assets/${relativePath.replace(/^\/+/, '')}`;
  const mod = assetModules[key];
  if (!mod?.default) {
    throw new Error(`Missing Astro image asset: ${key}`);
  }
  return mod.default;
}
