# 烛夜官网

基于 Hexo 的中英文静态官网，介绍 ZhuYe 引擎、CLI 与 GPUI 桌面端。

```sh
npm ci
npm run server  # 本地预览
npm run build   # 生成 public/
```

构建和预览前会同步项目图片。默认查找同级 `../ZhuYe-Family` 下的三个仓库；可通过 `ZHUYE_FAMILY_DIR` 指定其他路径。本地图片缺失时从对应公开仓库的 `main` 分支获取，下载失败会终止构建。图片和生成内容不需要手动复制。

首页和介绍页直接使用 `ZhuYe-CLI/res/main.jpg`（TUI）与 `ZhuYe-Desktop/res/main.jpg`（桌面主图）。替换对应项目的原图后，在官网运行 `npm run build` 即可同步更新。

网站部署在子路径时，修改 `_config.yml` 中的 `url` 和 `root`。内容位于 `themes/zhuye/layout/` 与 `themes/zhuye/_config.yml`，页面入口位于 `source/`。

在 `_config.yml` 的 `contact_email` 中填写联系邮箱并重新构建，即可在中英文页面的页脚显示邮箱链接；留空时不显示。

## Cloudflare Pages 部署

将本仓库推送到 GitHub 后，在 Cloudflare Pages 导入仓库，配置：

- 生产分支：选择实际使用的分支（例如 `main`）
- 构建命令：`npm run build`
- 构建输出目录：`public`
- 根目录：仓库根目录

`.node-version` 固定构建使用的 Node.js 版本，`package-lock.json` 用于固定依赖；请将两者提交到仓库。云端构建没有本地项目时，会从三个公开仓库的 `main` 分支获取图片，因此需要构建环境能够访问 GitHub。图片仓库更新不会自动触发本网站重新构建；需手动重新部署或推送网站仓库的更新。

首次部署后，将 `_config.yml` 中的 `url` 改为实际的 `https://…pages.dev` 或自定义域名，并重新部署。部署在域名根目录时保持 `root: /`。
