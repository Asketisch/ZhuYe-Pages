# 烛夜官网（ZhuYe Pages）

基于 **Astro 5 + Cloudflare Pages Functions** 构建的中英文双语官网，服务于 [ZhuYe](https://github.com/Asketisch/ZhuYe)、[ZhuYe-CLI](https://github.com/Asketisch/ZhuYe-CLI)、[ZhuYe-Desktop](https://github.com/Asketisch/ZhuYe-Desktop) 与多源大模型排行榜。

## 常用命令

```sh
npm ci
npm run dev      # 本地预览（同步素材 + Astro HMR）
npm run check    # TypeScript / Astro 静态诊断
npm run build    # 生成 dist/（素材同步 → 排行榜快照 → Astro 构建 → IndexNow 推送）
npm test         # 运行单元测试、Pages Functions 契约测试与构建产物验收
```

## 架构概览

- `src/pages/` & `src/components/pages/` — 完整中英双语路由：`/`、`/desktop/`、`/cli/`、`/engine/`、`/sponsors/`、`/leaderboards/`、`/leaderboards/models/[slug]/`、`/pricing/`、`/faq/`、`/alternatives/claude-code/` 及对应 `/en/*`、`/404.html`。
- `src/data/` — 文案、代码示例、Desktop / CLI Release 兜底快照、关系图数据，以及 SEO 相关的三份数据：
  - `seo.yml` — 站点关键词主线（title / description / keywords / FAQ）的唯一来源，由 `src/lib/site-data.ts` 的 `getSeo()` 读取。改动标题或描述只需改这里，长度预算由测试把关。
  - `leaderboard-snapshot.json` — 构建期拉取的排行榜快照，供服务端渲染榜单行、价格表与模型详情页。
  - `leaderboard-known-models.json` — 历史上出现过的模型 slug；退役模型由 `astro.config.mjs` 自动生成跳转页，避免 404。
- `src/lib/seo.ts` — 结构化数据构造器（`Organization` / `WebSite` / `WebPage` / `SoftwareApplication` / `BreadcrumbList` / `FAQPage` / `Dataset` / `ItemList`），统一合并进单个 `@graph` JSON-LD。
- `src/assets/` — 随仓库提交的 WebP 界面截图与设备渲染图；构建前由 `tools/sync-assets.mjs` 从 `../ZhuYe-Family/ZhuYe/res/clear-logo.png`（或 GitHub `main` 分支）同步 Logo 并通过 Sharp 派生 `favicon-32.png`、`apple-touch-icon.png`、`icon-512.png`、`logo-mark.webp` 与 `logo-phoenix.webp`，避免向浏览器传输 1.4 MB 原始 PNG。
- `functions/api/` — Cloudflare Pages Functions 边缘缓存代理：
  - `/api/releases/[repo]`：代理 Desktop / CLI 最新 Release（支持可选环境变量 `GITHUB_TOKEN` 提升限额，边缘缓存 15 分钟 + 24 小时 SWR）。
  - `/api/leaderboards/[[path]]`：代理 `LLMLeaderboards` 公开 JSON（白名单路径校验，边缘缓存 1 小时 + 24 小时 SWR，配置 `Access-Control-Allow-Origin: *`）。
- `public/_headers` — Cloudflare Pages 静态资源不可变缓存（`/_astro/*`）、安全响应头与 HSTS。
- `public/llms.txt`、`public/manifest.json`、`public/.well-known/security.txt` — AI 爬虫摘要、PWA 清单与安全策略。

## SEO 与搜索引擎收录

1. **服务端渲染排行榜数据**：`tools/sync-leaderboards.mjs`（`npm run build` 内置）在构建前拉取上游公开 JSON，裁剪成快照；`LeaderboardsPage` 与 `PricingPage` 用它服务端渲染真实模型行，模型详情页（约 51 × 2 个）由 `getStaticPaths()` 程序化生成。网络失败时保留仓库内快照，构建绝不因此失败。
2. **客户端无死链**：榜单页内嵌 `data-ranked-slugs` 列表，客户端脚本只给有详情页的模型加链接；实时数据刷新后行内锚点（`#model-<slug>`）保持一致（客户端与服务端共用 `src/lib/model-slug.ts`）。
3. **sitemap**：`@astrojs/sitemap` 输出全部路由并带 `xhtml:link` 多语言互链；数据驱动页面（榜单 / 价格 / 模型详情）的 `lastmod` 取快照生成时间，其余页面取源文件最后提交时间。
4. **IndexNow**：构建完成后 `tools/indexnow.mjs` 把 sitemap 全部 URL 推送到 IndexNow（Bing / Yandex 即时收录）。在 Cloudflare Pages 环境变量配置 `INDEXNOW_KEY`，并在 `public/<key>.txt` 放同值密钥文件；未配置则静默跳过。
5. **站点验证**：在 Cloudflare Pages 配置 `PUBLIC_GOOGLE_SITE_VERIFICATION` / `PUBLIC_BING_SITE_VERIFICATION` 环境变量后，`SeoHead` 会自动输出对应的验证 meta。
6. **上线后需要人工完成**：Google Search Console 与 Bing Webmaster Tools 提交 `https://zhuye.info/sitemap-index.xml`；Bing 可直接从 Search Console 导入。

## Cloudflare Pages 部署配置

- **生产分支**：`main`
- **构建命令**：`npm run build`
- **构建输出目录**：`dist`
- **Node 版本**：由 `.node-version` 锁定（`24.13.0`）
- **可选环境变量**：
  - 只读 `GITHUB_TOKEN`：大幅提高 `/api/releases/*` 回源 GitHub API 的速率上限。
  - `INDEXNOW_KEY`：启用构建后 IndexNow 即时推送（需同时在 `public/<key>.txt` 放同值密钥文件）。
  - `PUBLIC_GOOGLE_SITE_VERIFICATION` / `PUBLIC_BING_SITE_VERIFICATION`：搜索引擎站点验证 meta。
