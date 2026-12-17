import { access, copyFile, mkdir, readdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { keys as providerKeys } from '../src/lib/provider-icons.ts';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const family = process.env.ZHUYE_FAMILY_DIR || resolve(root, '../ZhuYe-Family');
const cacheDir = resolve(root, 'tools/.cache');
const brandDir = resolve(root, 'src/assets/brand');
const publicDir = resolve(root, 'public');

await mkdir(cacheDir, { recursive: true });
await mkdir(brandDir, { recursive: true });
await mkdir(publicDir, { recursive: true });

// 1. Sync source logo from ZhuYe repo (local sibling or GitHub raw fallback)
const logoLocal = resolve(family, 'ZhuYe', 'res/clear-logo.png');
const logoDest = resolve(cacheDir, 'logo-source.png');
let hasLogoSource = false;

try {
  await access(logoLocal);
  await copyFile(logoLocal, logoDest);
  hasLogoSource = true;
  console.log(`logo-source.png: local ${logoLocal}`);
} catch (error) {
  if (error?.code !== 'ENOENT') throw error;
  try {
    await access(logoDest);
    hasLogoSource = true;
    console.log('logo-source.png: cached locally');
  } catch {
    const url = 'https://raw.githubusercontent.com/Asketisch/ZhuYe/main/res/clear-logo.png';
    const response = await fetch(url);
    if (!response.ok) throw new Error(`Cannot fetch ${url}: ${response.status}`);
    await writeFile(logoDest, Buffer.from(await response.arrayBuffer()));
    hasLogoSource = true;
    console.log(`logo-source.png: ${url}`);
  }
}

if (hasLogoSource) {
  // Derive compact browser icons & WebP mark so the 1.4MB raw PNG is never shipped to visitors.
  await sharp(logoDest).resize(32, 32, { fit: 'contain' }).png({ compressionLevel: 9, palette: true }).toFile(resolve(publicDir, 'favicon-32.png'));
  await sharp(logoDest).resize(180, 180, { fit: 'contain' }).png({ compressionLevel: 9 }).toFile(resolve(publicDir, 'apple-touch-icon.png'));
  await sharp(logoDest).resize(512, 512, { fit: 'contain' }).png({ compressionLevel: 9 }).toFile(resolve(publicDir, 'icon-512.png'));
  await sharp(logoDest).resize(128, 128, { fit: 'contain' }).webp({ quality: 88 }).toFile(resolve(brandDir, 'logo-mark.webp'));
  await sharp(logoDest).resize(660, 660, { fit: 'contain' }).webp({ quality: 82 }).toFile(resolve(brandDir, 'logo-phoenix.webp'));
  console.log('icons: generated favicon-32.png, apple-touch-icon.png, icon-512.png, logo-mark.webp, logo-phoenix.webp');
}

// 2. Verify committed screenshots exist
const heroDir = resolve(root, 'src/assets/hero');
const requiredHero = ['cli.webp', 'desktop.webp', 'desktop-en.webp', 'desktop-chat.webp', 'desktop-chat-en.webp'];
const heroPresent = new Set(await readdir(heroDir));
const missingHero = requiredHero.filter((name) => !heroPresent.has(name));
if (missingHero.length) {
  throw new Error(`src/assets/hero missing screenshots: ${missingHero.join(', ')}`);
}
console.log(`hero: ${requiredHero.length} screenshots ready`);

const featureDir = resolve(root, 'src/assets/features');
const requiredFeatures = ['models.webp', 'prompts.webp', 'usage.webp', 'safety.webp', 'hooks.webp', 'skills.webp', 'plugins.webp', 'import.webp'];
const featurePresent = new Set(await readdir(featureDir));
const missingFeatures = requiredFeatures.filter((name) => !featurePresent.has(name));
if (missingFeatures.length) {
  throw new Error(`src/assets/features missing screenshots: ${missingFeatures.join(', ')}`);
}
console.log(`features: ${requiredFeatures.length} screenshots ready`);

// 3. Sync provider SVG icons from local ZhuYe-Desktop if available, and verify completeness
const iconSource = resolve(family, 'ZhuYe-Desktop/archive/tauri/public/icons/providers');
const iconTarget = resolve(publicDir, 'assets/providers');
await mkdir(iconTarget, { recursive: true });
try {
  const names = (await readdir(iconSource)).filter((name) => name.endsWith('.svg'));
  let updated = 0;
  for (const name of names) {
    const content = await readFile(resolve(iconSource, name));
    const dest = resolve(iconTarget, name);
    const current = await readFile(dest).catch(() => null);
    if (current && current.equals(content)) continue;
    await writeFile(dest, content);
    updated += 1;
  }
  console.log(`providers: ${names.length} SVGs${updated ? `, updated ${updated}` : ', up to date'}`);
} catch (error) {
  if (error?.code !== 'ENOENT') throw error;
}

const iconFiles = new Set(await readdir(iconTarget));
const uniqueKeys = [...new Set(providerKeys())];
const iconMissing = uniqueKeys.filter((key) => !iconFiles.has(`${key}.svg`));
if (iconMissing.length) {
  throw new Error(`public/assets/providers missing icons: ${iconMissing.map((k) => `${k}.svg`).join(', ')}`);
}
console.log(`providers: all ${uniqueKeys.length} mapped icons verified`);
