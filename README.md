# 烛夜官网

基于 Hexo 的中英文静态官网，介绍 ZhuYe 引擎、CLI、GPUI 桌面端和模型排行榜。

```sh
npm ci
npm run server  # 本地预览
npm run build   # 生成 public/
npm run test:leaderboards  # 校验榜单子路径和接口
```

构建和预览前会同步项目图片。默认查找同级 `../ZhuYe-Family` 下的三个仓库；可通过 `ZHUYE_FAMILY_DIR` 指定其他路径。本地图片缺失时从对应公开仓库的 `main` 分支获取，下载失败会终止构建。

## 界面截图

界面截图**随本仓库提交**，放在 `source/assets/hero/`，统一为 WebP（最长边约 1600，不使用 Git LFS，避免 Cloudflare Pages 缺 LFS 过滤器）：

| 文件 | 来源 | 用途 |
| --- | --- | --- |
| `desktop-chat.webp` / `desktop-chat-en.webp` | `ZhuYe-Desktop/res/main-chat*.jpg` | 首页主视觉（含 3D 上下文晶格检视器） |
| `desktop.webp` / `desktop-en.webp` | `ZhuYe-Desktop/res/main*.jpg` | Desktop 欢迎态，双入口与产品页 |
| `cli.webp` | `ZhuYe-CLI/res/main.jpg` | CLI 终端界面 |

首页能力章节的截图在 `source/assets/features/`，同样为 WebP。来源是 `ZhuYe-Desktop/res/`，入库前做过两处处理：`prompts.webp` 去掉了「stub/test」空态文案，`import.webp` 遮住了本地路径。

| 文件 | 来源 | 用途 |
| --- | --- | --- |
| `models.webp` | `模型设置.jpg` | 模型与供应商 |
| `prompts.webp` | `智能提示词.jpg` | 按模型匹配提示词 |
| `usage.webp` | `使用统计.jpg` | 用量与模型占比 |
| `safety.webp` | `安全护栏.jpg` | 沙箱、权限与缓存开关 |
| `hooks.webp` | `Hooks.jpg` | Hooks 列表 |
| `skills.webp` | `SKILL.jpg` | skills.sh 技能 |
| `plugins.webp` | `插件支持.jpg` | 本地插件 |
| `import.webp` | `导入会话.jpg` | 导入 Claude Code / Codex 会话 |

主视觉那几张图没有发布到对应仓库的 `main` 分支（`main-chat*.jpg`、`main-en.jpg` 在远端返回 404），构建时拉取不到，因此改为直接提交到官网仓库。替换某张图时，把家族仓库里的新图转成同名 WebP 放进 `source/assets/hero/` 或 `source/assets/features/` 并提交即可。`tools/sync-assets.mjs` 会检查主视觉五张图和功能截图八张是否齐备，缺图会直接终止构建。

只有 logo 仍在构建时同步（`ZhuYe/res/clear-logo.png` → `source/assets/generated/logo.png`），因为它已发布在 `main` 分支，可以随上游更新。

云端构建不带家族目录，因此 `source/assets/hero/` 与 `source/assets/features/` 下的 WebP **必须提交到仓库**，否则线上会缺图。

## 供应商图标

`source/assets/providers/` 是 [ZhuYe-Desktop](https://github.com/Asketisch/ZhuYe-Desktop) 里供应商图标集的镜像（[lobehub/icons](https://github.com/lobehub/icons) 的 MIT 子集，许可与各商标归属见该目录的 `LICENSE`），随仓库提交，云端构建不依赖家族目录。本地有家族目录时，`npm run build` 会从 `ZhuYe-Desktop/archive/tauri/public/icons/providers/` 顺手更新；榜单映射用到的图标缺任何一个，构建会直接失败。

- 首页跑马灯展示 6 个常见模型家族的图标，列表在 `themes/zhuye/layout/home.ejs`。
- 榜单页在表格、综合能力 TOP 10、能力/成本图、最优选择线和套餐列表里显示品牌标；认不出品牌的模型（Meta、Amazon、IBM 等）沿用原来的字母徽标。
- 映射规则在 `source/leaderboards/js/provider-icons.js`：先看模型名开头是不是产品标识（Claude、Gemini、Kimi、Grok），再按 `provider` 认公司。新增图标时把 SVG 放进 `source/assets/providers/`，并在规则里登记。

## 设计系统

全站共用一层设计变量和共享组件，定义在 `themes/zhuye/source/css/style.css`：深色是烛火照亮的夜（`#0b0908` 底 + 余烬橙 `#ff8a3d`），浅色是被烛光映暖的纸（`#fbf7f1` 底 + `#d65c3c`）。标题用衬线（Iowan Old Style / Songti SC），正文与界面用无衬线；两种主题都由右上角的 ◐ 按钮切换。

- `style.css` — 设计变量、导航、按钮、页脚、题记，产品页与首页共用
- `website.css` — 首页专属样式
- `product.css` — 产品页（Desktop / CLI / 开发框架）
- `source/leaderboards/css/style.css` — 榜单页独立配色，变量与主站保持一致

首页区块按「夜景主视觉 → 证明带 → 模型、成本、记忆、护栏、扩展 → 性能 → 导入会话 → 双入口 → 关系图 → 题记 → 下载 → 社区」推进。能力文案在 `source/_data/highlights.yml`，中英共用一套结构。区块标题一律左对齐贴齐内容栏，只有开发框架一节居中以配合关系图。滚动入场用 `data-reveal` 标记，脚本在 `themes/zhuye/source/js/site.js` 里用 IntersectionObserver 触发；样式只在 `html.js` 下隐藏元素，脚本没跑起来时内容照常显示，开启"减少动态效果"时自动关闭动画。

## Desktop 下载

首页使用 `source/_data/downloads.json` 中经核验的 Desktop Release 快照，并在浏览器中优先查询 GitHub 的最新稳定版，失败时通过 gh-proxy 查询。成功的结果在浏览器缓存 15 分钟；请求失败不会清除上次可用的数据，缓存状态会显示核验日期。安装包链接来自 Release 实际资产，同时提供加速和 GitHub 直链。系统或架构无法可靠识别时，访客可手动选择；没有安装包的平台显示不可用。

快照是首次访问及网络不可用时的后备数据，维护者应在重要版本发布后更新快照并重新构建。开发版截图与已发布安装包可能不同，页面需保留版本说明。

## 用户反馈与赞助

赞助页面位于 `/sponsors/` 和 `/en/sponsors/`。目前没有已公开的赞助名单，因此页面显示空状态。首页反馈由 `source/_data/testimonials.yml` 管理；添加获得展示许可的真实反馈后重新构建，每条包含 `quote` 与 `author`，多条反馈会滚动展示，减少动态效果设置下可手动横向浏览。尚无反馈时显示空状态。

```yaml
- quote: "用户的真实反馈"
  author: "经授权展示的署名"
```

网站部署在子路径时，修改 `_config.yml` 中的 `url` 和 `root`。内容位于 `themes/zhuye/layout/` 与 `themes/zhuye/_config.yml`，页面入口位于 `source/`。

## 模型排行榜

顶部导航进入 `/leaderboards/`，页面代码位于本仓库 `source/leaderboards/`，与主站共享语言和主题。页面优先通过 `https://gh-proxy.com/` 访问公开的 LLMLeaderboards GitHub 原始 JSON；代理失败时回退到 GitHub 原始地址。排行榜仓库须公开并包含 `data/api/v1/` 数据；浏览器需要能够访问其中至少一个地址。数据缺失或两条链路都不可用时页面会显示加载失败。

数据由排行榜仓库的 Actions 每天北京时间 0 点采集并提交；页面加载时直接读取，不需要 Cloudflare Deploy Hook 或重建主站。首次上线请先发布排行榜仓库及数据，再部署本站。数据代理是第三方服务，仅用于公开数据，不应传递密钥。可通过 `npm run test:leaderboards` 验证计算和回退逻辑。

在 `_config.yml` 的 `contact_email` 中填写联系邮箱并重新构建，即可在全站顶栏显示「商业合作」胶囊，并在页脚保留同一邮箱链接。留空时两处都不显示。窄屏时胶囊单独占顶栏第一行。

## Cloudflare Pages 部署

将本仓库推送到 GitHub 后，在 Cloudflare Pages 导入仓库，配置：

- 生产分支：选择实际使用的分支（例如 `main`）
- 构建命令：`npm run build`
- 构建输出目录：`public`
- 根目录：仓库根目录

`.node-version` 固定构建使用的 Node.js 版本，`package-lock.json` 用于固定依赖；请将两者提交到仓库。云端构建没有本地项目时，只有 logo 会从公开仓库的 `main` 分支获取，因此需要构建环境能够访问 GitHub；界面截图已随仓库提交，不依赖网络。上游图片仓库更新不会自动触发本网站重新构建；需手动重新部署或推送网站仓库的更新。

首次部署后，将 `_config.yml` 中的 `url` 改为实际的 `https://…pages.dev` 或自定义域名，并重新部署。部署在域名根目录时保持 `root: /`。
