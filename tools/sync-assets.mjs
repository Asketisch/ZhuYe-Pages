import { access, copyFile, mkdir, readdir, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

// 只有 logo 在构建时同步：界面截图已经作为 source/assets/hero/ 随仓库提交，
// 其中几张（主对话界面、英文版）还没有发布到对应仓库的 main 分支，拉不下来。
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const family = process.env.ZHUYE_FAMILY_DIR || resolve(root, '../ZhuYe-Family');
const assets = [['ZhuYe', 'res/clear-logo.png', 'logo.png']];
const target = resolve(root, 'source/assets/generated');
await mkdir(target, { recursive: true });
for (const [repo, path, output] of assets) {
  const local = resolve(family, repo, path);
  const dest = resolve(target, output);
  try {
    await access(local);
    await copyFile(local, dest);
    console.log(`${output}: local ${local}`);
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
    const url = `https://raw.githubusercontent.com/Asketisch/${repo}/main/${path}`;
    const response = await fetch(url);
    if (!response.ok) throw new Error(`Cannot fetch ${url}: ${response.status}`);
    await writeFile(dest, Buffer.from(await response.arrayBuffer()));
    console.log(`${output}: ${url}`);
  }
}

// 提交的界面截图必须齐备，否则页面会缺图。缺了就直接报错，不让构建带着残缺的首页通过。
const heroDir = resolve(root, 'source/assets/hero');
// 截图入库为 WebP，不走 Git LFS，方便 Cloudflare Pages 直接拉取。
const required = ['cli.webp', 'desktop.webp', 'desktop-en.webp', 'desktop-chat.webp', 'desktop-chat-en.webp'];
const present = new Set(await readdir(heroDir));
const missing = required.filter((name) => !present.has(name));
if (missing.length) {
  throw new Error(`source/assets/hero 缺少截图：${missing.join('、')}。请从家族仓库的 res/ 转成 WebP 后提交。`);
}
console.log(`hero: ${required.length} 张界面截图齐备`);

// 首页能力章节的截图随仓库提交。缺任何一张，构建直接失败。
const featureDir = resolve(root, 'source/assets/features');
const featureRequired = ['models.webp', 'prompts.webp', 'usage.webp', 'safety.webp', 'hooks.webp', 'skills.webp', 'plugins.webp', 'import.webp'];
let featurePresent;
try {
  featurePresent = new Set(await readdir(featureDir));
} catch (error) {
  if (error.code !== 'ENOENT') throw error;
  featurePresent = new Set();
}
const featureMissing = featureRequired.filter((name) => !featurePresent.has(name));
if (featureMissing.length) {
  throw new Error(`source/assets/features 缺少截图：${featureMissing.join('、')}。请从 ZhuYe-Desktop/res 处理后再提交。`);
}
console.log(`features: ${featureRequired.length} 张功能截图齐备`);
