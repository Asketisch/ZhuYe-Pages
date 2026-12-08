# 烛夜官网（ZhuYe Pages）

基于 **Astro 5 + Cloudflare Pages Functions** 构建的中英文双语官网，服务于 [ZhuYe](https://github.com/Asketisch/ZhuYe)、[ZhuYe-CLI](https://github.com/Asketisch/ZhuYe-CLI)、[ZhuYe-Desktop](https://github.com/Asketisch/ZhuYe-Desktop) 与多源大模型排行榜。

## 常用命令

```sh
npm ci
npm run dev      # 本地预览（同步素材 + Astro HMR）
npm run check    # TypeScript / Astro 静态诊断
npm run build    # 生成 dist/（Sharp AVIF/WebP 转码、Shiki 语法高亮、Sitemap）
npm test         # 运行单元测试、Pages Functions 契约测试与构建产物验收
```

## 架构概览

- `src/pages/` & `src/components/pages/` — 完整中英双语路由（`/`、`/desktop/`、`/cli/`、`/engine/`、`/sponsors/`、`/leaderboards/` 及对应 `/en/*`、`/404.html`）。
- `src/data/` — 文案、代码示例、Desktop / CLI 经核验的 Release 兜底快照与关系图数据。
- `src/assets/` — 随仓库提交的 WebP 界面截图与设备渲染图；构建前由 `tools/sync-assets.mjs` 从 `../ZhuYe-Family/ZhuYe/res/clear-logo.png`（或 GitHub `main` 分支）同步 Logo 并通过 Sharp 派生 `favicon-32.png`、`apple-touch-icon.png`、`logo-mark.webp` 与 `logo-phoenix.webp`，避免向浏览器传输 1.4 MB 原始 PNG。
- `functions/api/` — Cloudflare Pages Functions 边缘缓存代理：
  - `/api/releases/[repo]`：代理 Desktop / CLI 最新 Release（支持可选环境变量 `GITHUB_TOKEN` 提升限额，边缘缓存 15 分钟 + 24 小时 SWR）。
  - `/api/leaderboards/[[path]]`：代理 `LLMLeaderboards` 公开 JSON（白名单路径校验，边缘缓存 1 小时 + 24 小时 SWR，配置 `Access-Control-Allow-Origin: *`）。
- `public/_headers` — Cloudflare Pages 静态资源不可变缓存（`/_astro/*`）与安全响应头。

## Cloudflare Pages 部署配置

- **生产分支**：`main`
- **构建命令**：`npm run build`
- **构建输出目录**：`dist`
- **Node 版本**：由 `.node-version` 锁定（`24.13.0`）
- **可选环境变量**：在 Cloudflare Pages 设置中添加只读 `GITHUB_TOKEN`，可大幅提高 `/api/releases/*` 回源 GitHub API 的速率上限。
