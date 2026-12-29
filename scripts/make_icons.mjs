// Generates the Rahid English to Bengali dictionary app icon for Windows, Android and the in-app UI.
// Run with: node scripts/make_icons.mjs   (after "npm install" and "npx cap add android")
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import pngToIco from 'png-to-ico';

const __filename = fileURLToPath(import.meta.url);
const ROOT = path.resolve(path.dirname(__filename), '..');
const BUILD = path.join(ROOT, 'build');
const ANDROID_RES = path.join(ROOT, 'android', 'app', 'src', 'main', 'res');
const SRC_ASSETS = path.join(ROOT, 'src', 'assets');
fs.mkdirSync(BUILD, { recursive: true });
fs.mkdirSync(SRC_ASSETS, { recursive: true });

const BG = `
  <defs>
    <linearGradient id="bg" x1="0.08" y1="0" x2="0.92" y2="1">
      <stop offset="0" stop-color="#F9B55C"/>
      <stop offset="0.52" stop-color="#EE8447"/>
      <stop offset="1" stop-color="#DF583B"/>
    </linearGradient>
    <radialGradient id="glow" cx="0.18" cy="0.08" r="0.8">
      <stop offset="0" stop-color="#FFFFFF" stop-opacity="0.3"/>
      <stop offset="1" stop-color="#FFFFFF" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="pageL" x1="0" y1="0" x2="0.9" y2="1">
      <stop offset="0" stop-color="#FFFAEE"/>
      <stop offset="1" stop-color="#F5E1C2"/>
    </linearGradient>
    <linearGradient id="pageR" x1="0.1" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#FFF8EA"/>
      <stop offset="1" stop-color="#EFD2A6"/>
    </linearGradient>
  </defs>`;

const ART = `
  <g>
    <circle cx="512" cy="238" r="42" fill="#0F3D33"/>
    <g fill="none" stroke="#0F3D33" stroke-width="17" stroke-linecap="round" opacity="0.9">
      <path d="M512 162v-22M512 334v-22M436 238h-22M610 238h-22"/>
      <path d="M458 184l-16-16M582 300l-16-16M566 184l16-16M442 300l-16-16"/>
    </g>
    <path d="M512 388c-84-64-184-80-286-50v364c102-30 202-14 286 50V388z" fill="url(#pageL)"/>
    <path d="M512 388c84-64 184-80 286-50v364c-102-30-202-14-286 50V388z" fill="url(#pageR)"/>
    <g fill="none" stroke="#0F3D33" stroke-width="25" stroke-linejoin="round" stroke-linecap="round">
      <path d="M512 388c-84-64-184-80-286-50v364c102-30 202-14 286 50V388z"/>
      <path d="M512 388c84-64 184-80 286-50v364c-102-30-202-14-286 50V388z"/>
      <path d="M512 388v364"/>
    </g>
    <g fill="none" stroke="#D85B3B" stroke-width="17" stroke-linecap="round" opacity="0.8">
      <path d="M322 452c48-8 98-2 148 22M322 534c48-8 98-2 148 22M322 616c48-8 98-2 148 22"/>
    </g>
    <g fill="none" stroke="#0F3D33" stroke-width="17" stroke-linecap="round" opacity="0.46">
      <path d="M554 474c50-24 100-30 148-22M554 556c50-24 100-30 148-22M554 638c50-24 100-30 148-22"/>
    </g>
  </g>`;

const fullSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 1024 1024">
  ${BG}
  <rect x="52" y="52" width="920" height="920" rx="250" fill="url(#bg)"/>
  <rect x="52" y="52" width="920" height="920" rx="250" fill="url(#glow)"/>
  <circle cx="806" cy="214" r="128" fill="#FFFFFF" opacity="0.10"/>
  <circle cx="196" cy="836" r="142" fill="#0F3D33" opacity="0.10"/>
  ${ART}
</svg>`;

const roundSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 1024 1024">
  ${BG}
  <circle cx="512" cy="512" r="460" fill="url(#bg)"/>
  <circle cx="512" cy="512" r="460" fill="url(#glow)"/>
  <circle cx="806" cy="214" r="128" fill="#FFFFFF" opacity="0.10"/>
  <circle cx="196" cy="836" r="142" fill="#0F3D33" opacity="0.10"/>
  ${ART}
</svg>`;

const foregroundSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 1024 1024">
  ${BG}
  <g transform="translate(512 512) scale(0.86) translate(-512 -508)">
    ${ART}
  </g>
</svg>`;

fs.writeFileSync(path.join(BUILD, 'icon.svg'), fullSvg);
fs.writeFileSync(path.join(BUILD, 'icon-round.svg'), roundSvg);
fs.writeFileSync(path.join(BUILD, 'icon-foreground.svg'), foregroundSvg);

const fullPng = path.join(BUILD, 'icon.png');
await sharp(Buffer.from(fullSvg)).resize(1024, 1024).png().toFile(fullPng);
await sharp(Buffer.from(fullSvg)).resize(512, 512).png().toFile(path.join(SRC_ASSETS, 'icon.png'));
await sharp(Buffer.from(fullSvg)).resize(192, 192).png().toFile(path.join(SRC_ASSETS, 'icon-192.png'));
await sharp(Buffer.from(roundSvg)).resize(512, 512).png().toFile(path.join(BUILD, 'icon-round.png'));
await sharp(Buffer.from(foregroundSvg)).resize(1024, 1024).png().toFile(path.join(BUILD, 'icon-foreground.png'));

// Windows .ico
const icoSizes = [256, 128, 64, 48, 32, 16];
const pngBuffers = [];
for (const size of icoSizes) {
  pngBuffers.push(await sharp(Buffer.from(fullSvg)).resize(size, size).png().toBuffer());
}
const icoBuffer = await pngToIco(pngBuffers);
fs.writeFileSync(path.join(BUILD, 'icon.ico'), icoBuffer);
console.log('Built build/icon.ico, build/icon.png, build/icon-round.png, build/icon-foreground.png');

// Android launcher icons (only if the Android project exists)
if (fs.existsSync(ANDROID_RES)) {
  const densities = { mdpi: 1, hdpi: 1.5, xhdpi: 2, xxhdpi: 3, xxxhdpi: 4 };
  const fullBuf = Buffer.from(fullSvg);
  const roundBuf = Buffer.from(roundSvg);
  const fgBuf = Buffer.from(foregroundSvg);
  for (const [density, scale] of Object.entries(densities)) {
    const dir = path.join(ANDROID_RES, `mipmap-${density}`);
    if (!fs.existsSync(dir)) continue;
    await sharp(fullBuf).resize(Math.round(48 * scale), Math.round(48 * scale)).png().toFile(path.join(dir, 'ic_launcher.png'));
    await sharp(roundBuf).resize(Math.round(48 * scale), Math.round(48 * scale)).png().toFile(path.join(dir, 'ic_launcher_round.png'));
    await sharp(fgBuf).resize(Math.round(108 * scale), Math.round(108 * scale)).png().toFile(path.join(dir, 'ic_launcher_foreground.png'));
    console.log('Android icons updated for', density);
  }
  const colorsDir = path.join(ANDROID_RES, 'values');
  const colorsFile = path.join(colorsDir, 'ic_launcher_background.xml');
  if (fs.existsSync(colorsDir)) {
    fs.writeFileSync(colorsFile, '<?xml version="1.0" encoding="utf-8"?>\n<resources>\n    <color name="ic_launcher_background">#EE8447</color>\n</resources>\n');
  }
  // Branded native splash screens (deep teal with the app mark).
  const splashSizes = {
    'drawable/splash.png': [480, 320],
    'drawable-port-mdpi/splash.png': [320, 480],
    'drawable-port-hdpi/splash.png': [480, 800],
    'drawable-port-xhdpi/splash.png': [720, 1280],
    'drawable-port-xxhdpi/splash.png': [960, 1600],
    'drawable-port-xxxhdpi/splash.png': [1280, 1920],
    'drawable-land-mdpi/splash.png': [480, 320],
    'drawable-land-hdpi/splash.png': [800, 480],
    'drawable-land-xhdpi/splash.png': [1280, 720],
    'drawable-land-xxhdpi/splash.png': [1600, 960],
    'drawable-land-xxxhdpi/splash.png': [1920, 1280]
  };
  for (const [relative, [width, height]] of Object.entries(splashSizes)) {
    const dest = path.join(ANDROID_RES, relative);
    if (!fs.existsSync(path.dirname(dest))) continue;
    const markSize = Math.round(Math.min(width, height) * 0.3);
    const mark = await sharp(fullBuf).resize(markSize, markSize).png().toBuffer();
    const r = Math.min(width, height) * 0.38;
    const bg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
      <defs>
        <radialGradient id="s1" cx="0.15" cy="0.1" r="0.9"><stop offset="0" stop-color="#1E5A48"/><stop offset="0.55" stop-color="#0F3D33"/><stop offset="1" stop-color="#082A22"/></radialGradient>
        <radialGradient id="s2" cx="0.9" cy="0.9" r="0.7"><stop offset="0" stop-color="#DD5F39" stop-opacity="0.22"/><stop offset="1" stop-color="#DD5F39" stop-opacity="0"/></radialGradient>
      </defs>
      <rect width="${width}" height="${height}" fill="url(#s1)"/>
      <rect width="${width}" height="${height}" fill="url(#s2)"/>
      <circle cx="${width / 2}" cy="${height / 2}" r="${r * 1.55}" fill="none" stroke="#FFF8EA" stroke-opacity="0.09" stroke-width="${Math.max(1.5, width / 480)}"/>
      <circle cx="${width / 2}" cy="${height / 2}" r="${r * 1.95}" fill="none" stroke="#FFF8EA" stroke-opacity="0.055" stroke-width="${Math.max(1.5, width / 480)}"/>
      <circle cx="${width * 0.88}" cy="${height * 0.08}" r="${r * 0.55}" fill="#E9B453" fill-opacity="0.10"/>
      <circle cx="${width * 0.08}" cy="${height * 0.9}" r="${r * 0.7}" fill="#0A2B24" fill-opacity="0.35"/>
    </svg>`;
    await sharp(Buffer.from(bg)).composite([{ input: mark, gravity: 'center' }]).png().toFile(dest);
  }
  console.log('Branded Android splash screens generated.');
} else {
  console.log('Android project not found yet; launcher icons were skipped.');
}
