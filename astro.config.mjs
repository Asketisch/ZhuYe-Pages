import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';

/**
 * sitemap 的 lastmod：
 *   1. 由排行榜数据生成的页面（榜单 / 价格 / 模型详情）用数据快照的生成时间——
 *      这才是这些页面真正变化的时间点；
 *   2. 其余页面用源文件最后一次提交时间；
 *   3. 都取不到时退回仓库 HEAD 提交时间，保证每条 URL 都带 lastmod。
 */
function gitLastmod(paths) {
  for (const path of paths) {
    if (!existsSync(path)) continue;
    const stamp = gitDate(['log', '-1', '--format=%cI', '--', path]);
    if (stamp) return stamp;
  }
  return gitDate(['log', '-1', '--format=%cI']);
}

function gitDate(args) {
  try {
    const out = execFileSync('git', args, {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    }).trim();
    if (out) return new Date(out).toISOString();
  } catch {
    // git 不可用或该文件未被跟踪：退回下一种口径。
  }
  return undefined;
}

/** 数据驱动页面的 lastmod 口径：快照生成时间。 */
function snapshotGeneratedAt() {
  try {
    const snapshot = JSON.parse(readFileSync('src/data/leaderboard-snapshot.json', 'utf8'));
    if (snapshot.generated_at) return new Date(snapshot.generated_at).toISOString();
  } catch {
    // 快照缺失时不使用该口径。
  }
  return undefined;
}

const DATA_DRIVEN = /^\/(en\/)?(leaderboards|pricing)(\/|$)/;

function sourceCandidates(pathname) {
  const clean = pathname.replace(/\/+$/, '');
  if (clean === '') return ['src/pages/index.astro'];
  const english = clean.startsWith('/en');
  const rest = english ? clean.slice(3) : clean;
  const segments = rest.split('/').filter(Boolean);
  const dir = english ? 'src/pages/en' : 'src/pages';
  if (segments.length === 0) return [`${dir}/index.astro`];
  const last = segments[segments.length - 1];
  const parent = segments.slice(0, -1).join('/');
  const base = parent ? `${dir}/${parent}` : dir;
  return [`${base}/${last}.astro`, `${base}/[${last}].astro`];
}

/** 曾经出现过、但已不在当前快照里的模型：生成跳转页，避免留下 404。 */
function retiredModelRedirects() {
  const redirects = {};
  let known = [];
  let current = [];
  try {
    known = JSON.parse(readFileSync('src/data/leaderboard-known-models.json', 'utf8'));
    current = JSON.parse(readFileSync('src/data/leaderboard-snapshot.json', 'utf8')).models.map(
      (model) => model.slug,
    );
  } catch {
    return redirects;
  }
  const live = new Set(current);
  for (const slug of known) {
    if (live.has(slug)) continue;
    redirects[`/leaderboards/models/${slug}/`] = '/leaderboards/';
    redirects[`/en/leaderboards/models/${slug}/`] = '/en/leaderboards/';
  }
  return redirects;
}

export default defineConfig({
  site: 'https://zhuye.info',
  output: 'static',
  trailingSlash: 'always',
  build: {
    format: 'directory',
  },
  redirects: retiredModelRedirects(),
  i18n: {
    locales: ['zh-CN', 'en'],
    defaultLocale: 'zh-CN',
    routing: {
      prefixDefaultLocale: false,
    },
  },
  integrations: [
    sitemap({
      i18n: {
        defaultLocale: 'zh-CN',
        locales: {
          'zh-CN': 'zh-CN',
          en: 'en',
        },
      },
      filter: (page) => !page.includes('/404'),
      serialize: (item) => {
        const pathname = new URL(item.url).pathname;
        const lastmod = DATA_DRIVEN.test(pathname)
          ? snapshotGeneratedAt() || gitLastmod(sourceCandidates(pathname))
          : gitLastmod(sourceCandidates(pathname));
        return lastmod ? { ...item, lastmod } : item;
      },
    }),
  ],
  image: {
    layout: 'constrained',
  },
});
