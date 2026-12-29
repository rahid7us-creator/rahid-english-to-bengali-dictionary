// Launch the real Electron shell, verify the offline dictionary renders, then close it.
import { _electron as electron } from 'playwright-core';
import fs from 'node:fs';
import path from 'node:path';

fs.mkdirSync('.cache/shots', { recursive: true });
const errors = [];
const launchOptions = { args: ['.'], cwd: process.cwd(), timeout: 60000 };
if (process.env.ELECTRON_EXE) {
  launchOptions.executablePath = path.resolve(process.env.ELECTRON_EXE);
  launchOptions.args = [];
}
const app = await electron.launch(launchOptions);
try {
  const page = await app.firstWindow({ timeout: 30000 });
  page.on('pageerror', (error) => errors.push('pageerror: ' + error.message));
  page.on('console', (msg) => { if (msg.type() === 'error') errors.push('console: ' + msg.text()); });
  await page.waitForSelector('#detailContent .detail-inner', { timeout: 30000 });
  await page.waitForTimeout(900);
  console.log('title:', await page.title());
  console.log('words:', await page.locator('#sidebarTotal').innerText());
  console.log('word of the day:', await page.locator('.headword').innerText(), '|', await page.locator('.meaning-primary').innerText());
  await page.locator('#searchInput').fill('cat');
  await page.waitForTimeout(350);
  console.log('search cat:', await page.locator('.headword').innerText(), '|', await page.locator('.meaning-primary').innerText());
  console.log('is Electron file URL:', (await page.url()).startsWith('file://'));
  await page.screenshot({ path: '.cache/shots/electron-cat.png' });
} finally {
  await app.close();
}
if (errors.length) {
  console.log('ERRORS:\n' + errors.join('\n'));
  process.exit(1);
}
console.log('Electron window OK; no console errors.');
