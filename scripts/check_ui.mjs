// Visual smoke check with the locally installed Edge browser (no browser download).
import { chromium } from 'playwright-core';
import fs from 'node:fs';
import path from 'node:path';

const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const BASE = process.env.PREVIEW_URL || 'http://127.0.0.1:4173/';
const OUT = path.resolve('.cache/shots');
fs.mkdirSync(OUT, { recursive: true });

const browser = await chromium.launch({ executablePath: EDGE, headless: true });
const errors = [];

async function desktopFlow() {
  const page = await browser.newPage({ viewport: { width: 1440, height: 920 }, deviceScaleFactor: 1 });
  page.on('pageerror', (e) => errors.push('desktop pageerror: ' + e.message));
  page.on('console', (msg) => { if (msg.type() === 'error') errors.push('desktop console: ' + msg.text()); });
  await page.goto(BASE, { waitUntil: 'load' });
  await page.waitForSelector('#detailContent .detail-inner', { timeout: 20000 });
  await page.waitForTimeout(500);
  await page.screenshot({ path: path.join(OUT, 'desktop-home.png') });
  console.log('desktop home:', await page.locator('.headword').innerText(), '|', await page.locator('.meaning-primary').innerText());

  // Search for a word with a rich entry and open it
  await page.locator('#searchInput').fill('cat');
  await page.waitForTimeout(250);
  console.log('search cat ->', (await page.locator('.word-main').allInnerTexts()).slice(0, 5).join(', '));
  console.log('detail after search:', await page.locator('.headword').innerText(), '|', await page.locator('.meaning-primary').innerText());
  await page.screenshot({ path: path.join(OUT, 'desktop-search-cat.png') });

  // Save, verify badge and localStorage
  await page.locator('.detail-actions [data-action="save"]').click();
  console.log('saved count:', await page.locator('#savedCount').innerText());
  console.log('save toast:', await page.locator('#toast').innerText());

  // Click a synonym chip
  await page.locator('#searchInput').fill('happy');
  await page.waitForTimeout(200);
  const chip = page.locator('.relation-card button.chip').first();
  if (await chip.count()) {
    const word = await chip.innerText();
    await chip.click();
    await page.waitForTimeout(200);
    console.log('synonym jump:', word.replace('↗', '').trim(), '->', await page.locator('.headword').innerText());
  }

  // About page
  await page.locator('.nav-btn[data-view="about"]').click();
  await page.waitForTimeout(350);
  await page.screenshot({ path: path.join(OUT, 'desktop-about.png') });
  console.log('about stats:', (await page.locator('.stat-card .stat-value').allInnerTexts()).join(' / '));

  // Saved view
  await page.locator('.nav-btn[data-view="saved"]').click();
  await page.waitForTimeout(250);
  console.log('saved view:', await page.locator('.headword').innerText(), '| list:', (await page.locator('.word-main').allInnerTexts()).slice(0, 4).join(', '));

  // Dark mode
  await page.locator('.sidebar [data-theme-toggle]').click();
  await page.waitForTimeout(250);
  await page.locator('.nav-btn[data-view="discover"]').click();
  await page.waitForTimeout(250);
  await page.screenshot({ path: path.join(OUT, 'desktop-dark.png') });
  console.log('theme:', await page.evaluate(() => document.documentElement.dataset.theme));

  // No-result state
  await page.locator('#searchInput').fill('zzzzzz');
  await page.waitForTimeout(250);
  console.log('no-result heading:', await page.locator('#detailContent h2').innerText());
  await page.screenshot({ path: path.join(OUT, 'desktop-no-result.png') });
  await page.close();
}

async function mobileFlow() {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 1,
    isMobile: true,
    hasTouch: true,
    userAgent: 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Mobile Safari/537.36'
  });
  const page = await context.newPage();
  page.on('pageerror', (e) => errors.push('mobile pageerror: ' + e.message));
  page.on('console', (msg) => { if (msg.type() === 'error') errors.push('mobile console: ' + msg.text()); });
  await page.goto(BASE, { waitUntil: 'load' });
  await page.waitForSelector('.word-item', { timeout: 20000 });
  await page.waitForTimeout(500);
  const metrics = await page.evaluate(() => ({ innerWidth, innerHeight, scrollWidth: document.documentElement.scrollWidth, bodyWidth: document.body.scrollWidth }));
  console.log('mobile metrics:', JSON.stringify(metrics));
  await page.screenshot({ path: path.join(OUT, 'mobile-home.png') });

  // Search and open a result
  await page.locator('#searchInput').fill('dream');
  await page.waitForTimeout(250);
  await page.screenshot({ path: path.join(OUT, 'mobile-search.png') });
  await page.locator('.word-item').first().click();
  await page.waitForTimeout(400);
  const detailOpen = await page.evaluate(() => document.body.classList.contains('detail-open'));
  console.log('mobile detail open:', detailOpen, '| word:', await page.locator('.headword').innerText(), '| meaning:', await page.locator('.meaning-primary').innerText());
  await page.screenshot({ path: path.join(OUT, 'mobile-detail.png') });

  // Back to list
  await page.locator('.mobile-back').click();
  await page.waitForTimeout(350);
  console.log('mobile after back: detail-open =', await page.evaluate(() => document.body.classList.contains('detail-open')), '| results =', (await page.locator('.word-main').allInnerTexts()).slice(0, 3).join(', '));

  // Bottom nav -> About
  await page.locator('.bottom-btn[data-view="about"]').click();
  await page.waitForTimeout(350);
  await page.screenshot({ path: path.join(OUT, 'mobile-about.png'), fullPage: true });
  const aboutWidth = await page.evaluate(() => ({ scrollWidth: document.documentElement.scrollWidth, innerWidth }));
  console.log('mobile about widths:', JSON.stringify(aboutWidth));

  // Bottom nav -> Discover, search no-result state
  await page.locator('.bottom-btn[data-view="discover"]').click();
  await page.waitForTimeout(250);
  await page.locator('#searchInput').fill('zzzzzz');
  await page.waitForTimeout(250);
  console.log('mobile empty list title:', await page.locator('.list-empty h3').innerText());
  await page.screenshot({ path: path.join(OUT, 'mobile-empty.png') });
  await context.close();
}

await desktopFlow();
await mobileFlow();
await browser.close();
if (errors.length) {
  console.log('ERRORS:\n' + errors.join('\n'));
  process.exit(1);
}
console.log('No console/page errors.');
