/**
 * 构建后向 IndexNow 提交全部页面 URL，让 Bing（含 Copilot 搜索）即时进入索引队列。
 *
 * IndexNow 是 Bing / Yandex 支持的开放协议：站点在内容更新后主动通知搜索引擎，
 * 避免等待常规抓取周期。Bing 会把 IndexNow 提交纳入抓取调度。
 *
 * 需要在 Cloudflare Pages 环境变量里配置 `INDEXNOW_KEY`，并在
 * `public/<key>.txt` 放一份同值密钥文件（协议要求密钥可从站点根路径取到）。
 * 未配置密钥时本脚本直接跳过，不会让构建失败。
 */
import { readFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const distDir = resolve(root, 'dist');
const siteHost = process.env.INDEXNOW_HOST || 'https://zhuye.info';
const key = process.env.INDEXNOW_KEY;

async function readSitemapUrls() {
  const indexPath = resolve(distDir, 'sitemap-index.xml');
  const children = [];
  try {
    const index = await readFile(indexPath, 'utf8');
    for (const match of index.matchAll(/<loc>([^<]+)<\/loc>/g)) {
      const loc = match[1].trim();
      if (loc.endsWith('.xml')) children.push(loc);
    }
  } catch {
    children.push('sitemap-0.xml');
  }

  const urls = new Set();
  for (const child of children) {
    const file = child.startsWith('http')
      ? resolve(distDir, child.replace(/^https?:\/\/[^/]+\//, ''))
      : resolve(distDir, child);
    try {
      const xml = await readFile(file, 'utf8');
      for (const match of xml.matchAll(/<loc>([^<]+)<\/loc>/g)) {
        urls.add(match[1].trim());
      }
    } catch {
      // 单个子 sitemap 缺失时跳过，不影响其它批次。
    }
  }
  return [...urls];
}

async function main() {
  if (!key) {
    console.log('[indexnow] INDEXNOW_KEY not set — skipping submission');
    return;
  }
  if (!/^[a-zA-Z0-9-]{8,128}$/.test(key)) {
    console.warn('[indexnow] INDEXNOW_KEY has an unexpected format — skipping submission');
    return;
  }

  const urls = await readSitemapUrls();
  if (!urls.length) {
    console.warn('[indexnow] no URLs found in dist/sitemap — skipping submission');
    return;
  }

  const host = siteHost.replace(/\/+$/, '');
  let submitted = 0;
  let failed = 0;
  const batchSize = 10000;

  for (let index = 0; index < urls.length; index += batchSize) {
    const batch = urls.slice(index, index + batchSize);
    try {
      const response = await fetch('https://api.indexnow.org/indexnow', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json; charset=utf-8' },
        body: JSON.stringify({ host, key, urlList: batch }),
      });
      if (response.ok) {
        submitted += batch.length;
      } else {
        failed += batch.length;
        console.warn(`[indexnow] batch rejected: HTTP ${response.status}`);
      }
    } catch (error) {
      failed += batch.length;
      console.warn(`[indexnow] batch failed: ${error?.message || error}`);
    }
  }

  console.log(`[indexnow] submitted ${submitted} URL(s)${failed ? `, ${failed} failed` : ''}`);
}

await main();
