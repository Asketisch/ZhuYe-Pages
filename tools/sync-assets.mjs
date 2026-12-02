import { access, copyFile, mkdir, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const family = process.env.ZHUYE_FAMILY_DIR || resolve(root, '../ZhuYe-Family');
const assets = [
  ['ZhuYe', 'res/clear-logo.png', 'logo.png'],
  ['ZhuYe-CLI', 'res/main.jpg', 'cli.jpg'],
  ['ZhuYe-Desktop', 'res/main.jpg', 'desktop.jpg'],
];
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
