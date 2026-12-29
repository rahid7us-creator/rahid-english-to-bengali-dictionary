// Launch the real Electron shell, verify the retro offline dictionary renders, then close it.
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
  await page.waitForSelector('.menu-btn', { timeout: 30000 });
  await page.waitForTimeout(600);
  console.log('title:', await page.title());
  console.log('window title bar:', await page.locator('#windowTitle').innerText());
  console.log('menu buttons:', await page.locator('.menu-btn').count());
  console.log('offline word count:', await page.locator('.status-strip span').first().innerText());
  await page.screenshot({ path: '.cache/shots/electron-menu.png' });

  await page.locator('[data-go="dictionary"][data-mode="e2b"]').click();
  await page.waitForSelector('#dictInput');
  await page.locator('#dictInput').fill('cat');
  await page.waitForTimeout(350);
  console.log('search cat:', await page.locator('.paper-word').innerText(), '|', await page.locator('.paper-bn').innerText());
  console.log('is Electron file URL:', (await page.url()).startsWith('file://'));
  await page.screenshot({ path: '.cache/shots/electron-cat.png' });

  await page.locator('[data-title-action="close"]').click();
  await page.waitForSelector('.menu-btn');
  await page.locator('[data-go="quiz"][data-quiz="ant"]').click();
  await page.waitForSelector('#quizPrimary');
  await page.locator('#quizPrimary').click();
  await page.waitForTimeout(250);
  console.log('quiz word:', await page.locator('#quizWord').innerText());
  await page.screenshot({ path: '.cache/shots/electron-quiz.png' });
} finally {
  await app.close();
}
if (errors.length) {
  console.log('ERRORS:\n' + errors.join('\n'));
  process.exit(1);
}
console.log('Electron window OK; no console errors.');
