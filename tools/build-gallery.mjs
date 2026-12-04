// 根据 source/_data/desktop_gallery.yml 生成 Desktop 多项目截图预览用的 WebP。
// 全图与缩略图都写入 source/assets/gallery/，生成结果随仓库提交，云端构建不依赖本地家族目录。
//
// 用法：
//   node tools/build-gallery.mjs            # 只补齐缺失或过期的图
//   node tools/build-gallery.mjs --force    # 全部重新生成
//   ZHUYE_FAMILY_DIR=/path/to/ZhuYe-Family node tools/build-gallery.mjs
import { execFile } from 'node:child_process';
import { mkdir, readFile, stat, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import yaml from 'js-yaml';

const run = promisify(execFile);
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const family = process.env.ZHUYE_FAMILY_DIR || resolve(root, '../ZhuYe-Family');
const force = process.argv.includes('--force');
const dataFile = resolve(root, 'source/_data/desktop_gallery.yml');
const outputDir = resolve(root, 'source/assets/gallery');
const manifestFile = resolve(root, 'source/_data/gallery_manifest.json');

// 优先用 cwebp；没有时退回 ffmpeg。两者都缺失时直接报错，避免生成一半的图集。
async function encoder() {
  for (const [command, args] of [
    ['cwebp', (source, target, width, quality) => ['-quiet', '-q', String(quality), '-resize', String(width), '0', '-m', '6', '-sharp_yuv', source, '-o', target]],
    ['ffmpeg', (source, target, width, quality) => ['-y', '-loglevel', 'error', '-i', source, '-vf', `scale=${width}:-2:flags=lanczos`, '-c:v', 'libwebp', '-quality', String(quality), target]],
  ]) {
    try {
      await run(command, ['-version']);
      return { command, args };
    } catch {
      // 继续尝试下一个编码器。
    }
  }
  throw new Error('需要 cwebp 或 ffmpeg 才能生成截图预览，请先安装其中一个。');
}

async function dimensions(file) {
  const { stdout } = await run('sips', ['-g', 'pixelWidth', '-g', 'pixelHeight', file]);
  const width = Number(/pixelWidth:\s*(\d+)/.exec(stdout)?.[1]);
  const height = Number(/pixelHeight:\s*(\d+)/.exec(stdout)?.[1]);
  if (!width || !height) throw new Error(`无法读取图片尺寸：${file}`);
  return { width, height };
}

const stamp = (file) => stat(file).then((info) => info.mtimeMs, () => 0);
const scale = (size, width) => {
  const target = Math.min(size.width, width);
  // 与 cwebp -resize 一致：按比例缩放并取整。
  return { width: target, height: Math.max(1, Math.round(size.height * target / size.width)) };
};

const gallery = yaml.load(await readFile(dataFile, 'utf8'));
const defaults = gallery?.defaults || {};
const projects = Array.isArray(gallery?.projects) ? gallery.projects : [];
if (!projects.length) throw new Error('desktop_gallery.yml 里没有任何项目。');

await mkdir(outputDir, { recursive: true });
const { command, args } = await encoder();
const manifest = {};
let written = 0;
let kept = 0;

for (const project of projects) {
  for (const shot of project.shots || []) {
    const key = `${project.id}--${shot.id}`;
    const source = shot.sourceRepo
      ? resolve(family, shot.sourceRepo, shot.sourcePath)
      : resolve(family, defaults.sourceDir || 'preview', shot.source);
    if (!(await stamp(source))) throw new Error(`找不到原图：${source}`);

    const size = await dimensions(source);
    const entry = { project: project.id, shot: shot.id, source: source.replace(`${family}/`, '') };
    for (const [variant, setting] of [['full', defaults.full], ['thumb', defaults.thumb]]) {
      const target = resolve(outputDir, `${key}${variant === 'thumb' ? '@thumb' : ''}.webp`);
      const output = scale(size, setting.width);
      const fresh = (await stamp(target)) > (await stamp(source));
      if (force || !fresh) {
        await run(command, args(source, target, output.width, setting.quality));
        written += 1;
      } else {
        kept += 1;
      }
      entry[variant] = { ...output, bytes: (await stat(target)).size };
    }
    manifest[key] = entry;
  }
}

await writeFile(manifestFile, `${JSON.stringify(manifest, null, 2)}\n`);
const total = Object.values(manifest).reduce((sum, entry) => sum + entry.full.bytes + entry.thumb.bytes, 0);
console.log(`gallery: ${Object.keys(manifest).length} 张截图（${written} 个文件重新生成，${kept} 个保持不变），合计 ${(total / 1024 / 1024).toFixed(2)} MB`);
