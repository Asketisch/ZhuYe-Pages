# 烛夜官网

基于 Hexo 的中英文静态官网，介绍 ZhuYe 引擎、CLI、GPUI 桌面端和模型排行榜。

```sh
npm ci
npm run server  # 本地预览
npm run build   # 生成 public/
npm run test:leaderboards  # 校验榜单子路径和接口
```

构建和预览前会同步项目图片。默认查找同级 `../ZhuYe-Family` 下的三个仓库；可通过 `ZHUYE_FAMILY_DIR` 指定其他路径。本地图片缺失时从对应公开仓库的 `main` 分支获取，下载失败会终止构建。图片和生成内容不需要手动复制。

首页和介绍页直接使用 `ZhuYe-CLI/res/main.jpg`（TUI）与 `ZhuYe-Desktop/res/main.jpg`（桌面主图）。替换对应项目的原图后，在官网运行 `npm run build` 即可同步更新。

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

在 `_config.yml` 的 `contact_email` 中填写联系邮箱并重新构建，即可在中英文页面的页脚显示邮箱链接；留空时不显示。

## Cloudflare Pages 部署

将本仓库推送到 GitHub 后，在 Cloudflare Pages 导入仓库，配置：

- 生产分支：选择实际使用的分支（例如 `main`）
- 构建命令：`npm run build`
- 构建输出目录：`public`
- 根目录：仓库根目录

`.node-version` 固定构建使用的 Node.js 版本，`package-lock.json` 用于固定依赖；请将两者提交到仓库。云端构建没有本地项目时，会从三个公开仓库的 `main` 分支获取图片，因此需要构建环境能够访问 GitHub。图片仓库更新不会自动触发本网站重新构建；需手动重新部署或推送网站仓库的更新。

首次部署后，将 `_config.yml` 中的 `url` 改为实际的 `https://…pages.dev` 或自定义域名，并重新部署。部署在域名根目录时保持 `root: /`。
