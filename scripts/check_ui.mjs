// Visual and interaction check with the locally installed Edge browser (no browser download).
import { chromium } from 'playwright-core';
import fs from 'node:fs';
import path from 'node:path';

const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const BASE = process.env.PREVIEW_URL || 'http://127.0.0.1:4173/';
const OUT = path.resolve('.cache/shots');
fs.mkdirSync(OUT, { recursive: true });

const browser = await chromium.launch({ executablePath: EDGE, headless: true });
const errors = [];

function assert(condition, message) {
  if (!condition) throw new Error('Check failed: ' + message);
  console.log('ok - ' + message);
}

function watch(page, label) {
  page.on('pageerror', (e) => errors.push(label + ' pageerror: ' + e.message));
  page.on('console', (msg) => { if (msg.type() === 'error') errors.push(label + ' console: ' + msg.text()); });
}

async function shot(page, name) {
  await page.screenshot({ path: path.join(OUT, name), fullPage: false });
}

async function widths(page) {
  return page.evaluate(() => ({
    innerWidth,
    innerHeight,
    scrollWidth: document.documentElement.scrollWidth,
    bodyWidth: document.body.scrollWidth
  }));
}

async function openMenu(page) {
  await page.waitForSelector('.menu-btn', { timeout: 20000 });
  await page.waitForTimeout(200);
}

async function desktopFlow() {
  const page = await browser.newPage({ viewport: { width: 1440, height: 920 }, deviceScaleFactor: 1 });
  watch(page, 'desktop');
  await page.addInitScript(() => {
    window.RahidTTS = { speak(word) { window.__rahidSpoken = word; } };
  });
  await page.goto(BASE, { waitUntil: 'load' });
  await openMenu(page);
  assert(await page.locator('.menu-btn').count() === 12, 'main menu has 12 buttons in two groups');
  assert(await page.locator('#windowTitle').innerText() === 'Main Menu', 'menu title bar says Main Menu');
  await shot(page, 'desktop-home.png');
  console.log('desktop menu masthead:', await page.locator('.masthead-title').innerText());

  // English to Bengali
  await page.locator('[data-go="dictionary"][data-mode="e2b"]').click();
  await page.waitForSelector('#dictInput');
  await page.waitForTimeout(200);
  assert(await page.locator('#windowTitle').innerText() === 'Dictionary', 'dictionary title bar says Dictionary');
  assert((await page.locator('.paper-hint').innerText()).includes('Type a word above'), 'empty dictionary shows a start hint');
  await shot(page, 'desktop-dictionary-empty.png');
  await page.locator('#dictBrowse').selectOption('b');
  await page.waitForTimeout(150);
  assert((await page.locator('.paper-word').innerText()).toLowerCase().startsWith('b'), 'browse letter opens the first word');
  await page.locator('#dictInput').fill('book');
  await page.waitForTimeout(150);
  await page.locator('#dictInput').press('Enter');
  await page.waitForTimeout(150);
  assert(!(await page.locator('#dictInput').evaluate((el) => el === document.activeElement)), 'Enter closes the keyboard focus');
  await page.locator('#dictInput').fill('cat');
  await page.waitForTimeout(250);
  assert(await page.locator('.paper-word').innerText() === 'cat', 'search finds cat');
  assert((await page.locator('.paper-bn').innerText()).includes('বিড়াল'), 'cat shows Bengali meaning');
  console.log('desktop cat list:', (await page.locator('#wordList .wi-en').allInnerTexts()).slice(0, 5).join(', '));
  await shot(page, 'desktop-dictionary.png');

  await page.locator('#dictSaveBtn').click();
  await page.waitForTimeout(150);
  assert(await page.locator('#dictSaveBtn').innerText() === 'SAVED', 'SAVE marks the word as saved');
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write']).catch(() => {});
  await page.locator('[data-dict-action="copy"]').click();
  await page.waitForTimeout(200);
  assert((await page.locator('#dictStatus').innerText()).includes('Copied'), 'COPY reports success');
  await page.locator('[data-dict-action="sound"]').click();
  await page.waitForTimeout(150);
  assert((await page.locator('#dictStatus').innerText()).includes('Speaking'), 'SOUND reports speaking');
  assert(await page.evaluate(() => window.__rahidSpoken) === 'cat', 'SOUND sends the word to the Android speech bridge');
  await shot(page, 'desktop-dictionary-saved.png');

  // Related word jump
  await page.locator('#dictInput').fill('happy');
  await page.waitForTimeout(200);
  const jump = page.locator('#meaningBox button.rel-chip').first();
  if (await jump.count()) {
    const word = (await jump.innerText()).trim();
    await jump.click();
    await page.waitForTimeout(200);
    assert((await page.locator('.paper-word').innerText()).trim().toLowerCase() === word.toLowerCase(), 'related word opens: ' + word);
  }

  // No-result state
  await page.locator('#dictInput').fill('zzzzzz');
  await page.waitForTimeout(200);
  assert((await page.locator('.paper-word').innerText()).includes('No word found'), 'no-result message is shown');
  await shot(page, 'desktop-no-result.png');

  // Close to menu
  await page.locator('[data-title-action="close"]').click();
  await openMenu(page);

  // Bengali to English
  await page.locator('[data-go="dictionary"][data-mode="b2e"]').click();
  await page.waitForSelector('#dictInput');
  await page.locator('#dictInput').fill('বিড়াল');
  await page.waitForTimeout(250);
  assert((await page.locator('#wordList .wi-en').allInnerTexts()).slice(0, 5).includes('cat'), 'Bengali search finds cat');
  assert(await page.locator('.paper-word').innerText() === 'cat', 'Bengali search opens the English entry');
  await shot(page, 'desktop-bengali.png');
  await page.locator('[data-dict-action="menu"]').click();
  await openMenu(page);

  // English to English
  await page.locator('[data-go="dictionary"][data-mode="e2e"]').click();
  await page.waitForSelector('#dictInput');
  await page.locator('#dictInput').fill('happy');
  await page.waitForTimeout(250);
  assert(await page.locator('.paper-defs li').count() > 0, 'English to English shows definitions');
  await shot(page, 'desktop-english.png');
  await page.locator('[data-dict-action="menu"]').click();
  await openMenu(page);

  // Saved words
  await page.locator('[data-go="dictionary"][data-mode="saved"]').click();
  await page.waitForSelector('#dictInput');
  await page.waitForTimeout(200);
  assert((await page.locator('#wordList .wi-en').allInnerTexts()).includes('cat'), 'Saved Words lists cat');
  await shot(page, 'desktop-saved.png');
  await page.locator('[data-dict-action="menu"]').click();
  await openMenu(page);

  // Vocabulary word cards
  await page.locator('[data-go="vocab"][data-vocab="multimedia"]').click();
  await page.waitForSelector('#vocabPaper');
  await page.waitForTimeout(200);
  const firstVocab = await page.locator('#vocabPaper .paper-word').innerText();
  assert((await page.locator('#vocabPaper .paper-bn').innerText()).length > 0, 'vocabulary card shows a Bengali meaning');
  await shot(page, 'desktop-vocabulary.png');
  await page.locator('[data-vocab-action="next"]').click();
  await page.waitForTimeout(150);
  assert(await page.locator('#vocabPaper .paper-word').innerText() !== firstVocab, 'NEXT WORD changes the card');
  await page.locator('#vocabCategory').selectOption('advanced');
  await page.waitForTimeout(150);
  assert((await page.locator('#vocabStatus').innerText()).includes('Advanced'), 'vocabulary category switches to advanced');
  await page.locator('[data-vocab-action="back"]').click();
  await openMenu(page);

  // Grammar guide
  await page.locator('[data-go="grammar"]').click();
  await page.waitForSelector('.grammar-paper');
  await page.waitForTimeout(200);
  assert((await page.locator('.grammar-paper h3').innerText()) === 'Parts of Speech', 'grammar opens on Parts of Speech');
  await page.locator('[data-grammar-tab="3"]').click();
  await page.waitForTimeout(150);
  assert((await page.locator('.grammar-paper h3').innerText()) === 'Tenses at a Glance', 'grammar tab switches to Tenses');
  await shot(page, 'desktop-grammar.png');
  await page.locator('[data-go="menu"]').last().click();
  await openMenu(page);

  // Antonym quiz, full 15-question run
  await page.locator('[data-go="quiz"][data-quiz="ant"]').click();
  await page.waitForSelector('#quizPrimary');
  await page.waitForTimeout(200);
  assert(await page.locator('#quizPrompt').innerText() === 'Click on the Antonym of this Word', 'quiz start shows the original prompt');
  assert((await page.locator('#quizWord').innerText()).trim() === '', 'quiz start has a blank word box');
  assert(await page.locator('#quizNumbers .quiz-num').count() === 15, 'quiz start lists all 15 numbers');
  await shot(page, 'desktop-quiz-start.png');
  await page.locator('#quizPrimary').click();
  await page.waitForTimeout(200);
  assert(await page.locator('#quizOptions .quiz-option').count() === 4, 'quiz shows 4 options');
  assert((await page.locator('.quiz-word').innerText()).length > 0, 'quiz shows a word');
  console.log('desktop quiz first:', await page.locator('#quizWord').innerText(), '|', (await page.locator('#quizOptions .opt-text').allInnerTexts()).join(', '));
  await shot(page, 'desktop-quiz.png');
  for (let i = 0; i < 15; i += 1) {
    await page.locator('#quizOptions .quiz-option:not([disabled])').first().click();
    await page.waitForTimeout(50);
    assert((await page.locator('#quizFeedback').innerText()).length > 0, 'question ' + (i + 1) + ' gives feedback');
    if (i === 0) {
      await shot(page, 'desktop-quiz-answered.png');
      await page.locator('#quizPrimary').click();
      await page.waitForTimeout(80);
      await page.locator('#quizNumbers [data-quiz-number="0"]').click();
      await page.waitForTimeout(80);
      const reviewText = await page.locator('#quizFeedback').innerText();
      assert(reviewText === 'Correct!' || reviewText.includes('Correct answer:'), 'reviewing an answered question shows the correct answer');
      await page.locator('#quizNumbers [data-quiz-number="1"]').click();
      await page.waitForTimeout(60);
      continue;
    }
    await page.locator('#quizPrimary').click();
    await page.waitForTimeout(60);
  }
  assert(await page.locator('#quizPrimary').innerText() === 'PLAY AGAIN', 'quiz ends with Play Again');
  assert((await page.locator('#quizFeedback').innerText()).includes('Final score'), 'quiz shows final score: ' + (await page.locator('#quizFeedback').innerText()));
  await shot(page, 'desktop-quiz-finished.png');
  await page.locator('#quizPrimary').click();
  await page.waitForTimeout(100);
  assert(await page.locator('#quizRecord').innerText() === '1 / 15', 'Play Again restarts at question 1');
  await page.locator('[data-go="menu"]').last().click();
  await openMenu(page);

  // Synonyms and vocabulary tests: full 15-question runs with 4 filled options
  for (const type of ['syn', 'vocab']) {
    await page.locator('[data-go="quiz"][data-quiz="' + type + '"]').click();
    await page.waitForSelector('#quizPrimary');
    await page.locator('#quizPrimary').click();
    await page.waitForTimeout(200);
    assert(await page.locator('#quizOptions .quiz-option').count() === 4, type + ' quiz shows 4 options');
    assert((await page.locator('.quiz-word').innerText()).length > 0, type + ' quiz shows a question');
    for (let i = 0; i < 15; i += 1) {
      const optionTexts = (await page.locator('#quizOptions .opt-text').allInnerTexts()).map((t) => t.trim());
      assert(optionTexts.length === 4 && optionTexts.every((t) => t.length > 0 && t !== '—'), type + ' question ' + (i + 1) + ' has 4 filled options');
      assert(new Set(optionTexts).size === 4, type + ' question ' + (i + 1) + ' has 4 different options');
      await page.locator('#quizOptions .quiz-option:not([disabled])').first().click();
      await page.waitForTimeout(40);
      assert((await page.locator('#quizFeedback').innerText()).length > 0, type + ' question ' + (i + 1) + ' gives feedback');
      if (i === 0 && type === 'vocab') await shot(page, 'desktop-quiz-vocab.png');
      await page.locator('#quizPrimary').click();
      await page.waitForTimeout(50);
    }
    assert(await page.locator('#quizPrimary').innerText() === 'PLAY AGAIN', type + ' quiz finishes after 15 questions');
    assert((await page.locator('#quizFeedback').innerText()).includes('Final score'), type + ' quiz shows a final score');
    await page.locator('[data-go="menu"]').last().click();
    await openMenu(page);
  }

  // About and Help
  await page.locator('[data-go="about"]').click();
  await page.waitForSelector('.about-paper');
  await page.waitForTimeout(200);
  assert((await page.locator('.about-version').innerText()).includes('2.1.0'), 'About shows version 2.1.0');
  await shot(page, 'desktop-about.png');
  await page.locator('[data-title-action="help"]').click();
  await page.waitForSelector('#dialogBackdrop:not([hidden])');
  await page.waitForTimeout(150);
  await shot(page, 'desktop-help.png');
  await page.locator('#dialogOk').click();
  await page.waitForTimeout(200);
  assert(await page.locator('#dialogBackdrop').isHidden(), 'Help dialog closes with OK');
  await page.close();
}

async function mobileFlow() {
  const context = await browser.newContext({
    viewport: { width: 412, height: 915 },
    deviceScaleFactor: 1,
    isMobile: true,
    hasTouch: true,
    userAgent: 'Mozilla/5.0 (Linux; Android 16; SM-S938B) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Mobile Safari/537.36'
  });
  const page = await context.newPage();
  watch(page, 'mobile');
  await page.goto(BASE, { waitUntil: 'load' });
  await openMenu(page);
  let m = await widths(page);
  console.log('mobile 412x915 menu widths:', JSON.stringify(m));
  assert(m.scrollWidth <= m.innerWidth, 'menu has no horizontal overflow at 412 px');
  await shot(page, 'mobile-home.png');

  // Dictionary
  await page.locator('[data-go="dictionary"][data-mode="e2b"]').click();
  await page.waitForSelector('#dictInput');
  await page.waitForTimeout(200);
  m = await widths(page);
  assert(m.scrollWidth <= m.innerWidth, 'dictionary has no horizontal overflow');
  await shot(page, 'mobile-dictionary-empty.png');
  await page.locator('#dictInput').fill('cat');
  await page.waitForTimeout(250);
  assert(await page.locator('.paper-word').innerText() === 'cat', 'mobile search finds cat');
  assert((await page.locator('.paper-bn').innerText()).includes('বিড়াল'), 'mobile shows Bengali meaning');
  await shot(page, 'mobile-dictionary.png');
  await page.locator('#dictSaveBtn').click();
  await page.waitForTimeout(150);
  await context.grantPermissions(['clipboard-read', 'clipboard-write']).catch(() => {});
  await page.locator('[data-dict-action="copy"]').click();
  await page.waitForTimeout(150);
  assert((await page.locator('#dictStatus').innerText()).includes('Copied'), 'mobile COPY works');
  await page.locator('[data-dict-action="sound"]').click();
  await page.waitForTimeout(150);
  assert((await page.locator('#dictStatus').innerText()).includes('Speaking'), 'mobile SOUND works');
  await page.locator('[data-title-action="close"]').click();
  await openMenu(page);

  // Bengali to English and quick example
  await page.locator('[data-go="dictionary"][data-mode="b2e"]').click();
  await page.waitForSelector('#dictInput');
  await page.locator('#meaningBox [data-suggest="বিড়াল"]').click();
  await page.waitForTimeout(250);
  assert(await page.locator('.paper-word').innerText() === 'cat', 'Bengali example opens cat');
  await shot(page, 'mobile-bengali.png');
  await page.locator('[data-dict-action="menu"]').click();
  await openMenu(page);

  // Saved words
  await page.locator('[data-go="dictionary"][data-mode="saved"]').click();
  await page.waitForSelector('#dictInput');
  await page.waitForTimeout(200);
  assert((await page.locator('#wordList .wi-en').allInnerTexts()).includes('cat'), 'mobile Saved Words keeps cat');
  await shot(page, 'mobile-saved.png');
  await page.locator('[data-dict-action="menu"]').click();
  await openMenu(page);
  await page.reload({ waitUntil: 'load' });
  await openMenu(page);
  await page.locator('[data-go="dictionary"][data-mode="saved"]').click();
  await page.waitForSelector('#dictInput');
  await page.waitForTimeout(150);
  assert((await page.locator('#wordList .wi-en').allInnerTexts()).includes('cat'), 'mobile Saved Words stay after reload');
  await page.locator('[data-dict-action="menu"]').click();
  await openMenu(page);

  // Vocabulary
  await page.locator('[data-go="vocab"][data-vocab="multimedia"]').click();
  await page.waitForSelector('#vocabPaper');
  await page.waitForTimeout(200);
  await shot(page, 'mobile-vocabulary.png');
  await page.locator('[data-vocab-action="next"]').click();
  await page.waitForTimeout(150);
  await page.locator('[data-vocab-action="back"]').click();
  await openMenu(page);

  // Exam vocabulary
  await page.locator('[data-go="vocab"][data-vocab="exam"]').click();
  await page.waitForSelector('#vocabPaper');
  await page.waitForTimeout(200);
  assert((await page.locator('.retro-banner').innerText()).includes('TOEFL'), 'exam vocabulary opens');
  await shot(page, 'mobile-exam-vocabulary.png');
  await page.locator('[data-vocab-action="back"]').click();
  await openMenu(page);

  // Grammar
  await page.locator('[data-go="grammar"]').click();
  await page.waitForSelector('.grammar-paper');
  await page.waitForTimeout(200);
  m = await widths(page);
  assert(m.scrollWidth <= m.innerWidth, 'grammar has no horizontal overflow');
  await shot(page, 'mobile-grammar.png');
  await page.locator('[data-grammar-tab="2"]').click();
  await page.waitForTimeout(150);
  assert((await page.locator('.grammar-paper h3').innerText()).includes('Articles'), 'grammar tab switches');
  await page.locator('[data-go="menu"]').last().click();
  await openMenu(page);

  // Antonym quiz
  await page.locator('[data-go="quiz"][data-quiz="ant"]').click();
  await page.waitForSelector('#quizPrimary');
  await page.waitForTimeout(200);
  await shot(page, 'mobile-quiz-start.png');
  await page.locator('#quizPrimary').click();
  await page.waitForTimeout(200);
  m = await widths(page);
  assert(m.scrollWidth <= m.innerWidth, 'quiz has no horizontal overflow');
  assert(await page.locator('#quizOptions .quiz-option').count() === 4, 'mobile quiz shows 4 options');
  await shot(page, 'mobile-quiz.png');
  await page.locator('#quizOptions .quiz-option').first().click();
  await page.waitForTimeout(150);
  assert((await page.locator('#quizFeedback').innerText()).length > 0, 'mobile quiz gives feedback');
  await shot(page, 'mobile-quiz-answered.png');
  await page.locator('[data-go="menu"]').last().click();
  await openMenu(page);

  // Vocabulary quiz
  await page.locator('[data-go="quiz"][data-quiz="vocab"]').click();
  await page.waitForSelector('#quizPrimary');
  await page.locator('#quizPrimary').click();
  await page.waitForTimeout(200);
  assert(await page.locator('#quizOptions .quiz-option--bn').count() === 4, 'vocabulary quiz uses Bengali options');
  await shot(page, 'mobile-quiz-vocab.png');
  await page.locator('[data-go="menu"]').last().click();
  await openMenu(page);

  // About + Help
  await page.locator('[data-go="about"]').click();
  await page.waitForSelector('.about-paper');
  await page.waitForTimeout(200);
  await shot(page, 'mobile-about.png');
  await page.locator('[data-title-action="help"]').click();
  await page.waitForSelector('#dialogBackdrop:not([hidden])');
  await page.waitForTimeout(150);
  await shot(page, 'mobile-help.png');
  await page.locator('#dialogOk').click();
  await page.waitForTimeout(200);
  assert(await page.locator('#dialogBackdrop').isHidden(), 'mobile Help dialog closes');
  await context.close();
}

async function compactFlow() {
  const context = await browser.newContext({
    viewport: { width: 360, height: 800 },
    deviceScaleFactor: 1,
    isMobile: true,
    hasTouch: true
  });
  const page = await context.newPage();
  watch(page, 'compact');
  await page.goto(BASE, { waitUntil: 'load' });
  await openMenu(page);
  let m = await widths(page);
  assert(m.scrollWidth <= m.innerWidth, 'menu has no horizontal overflow at 360 px');
  await shot(page, 'compact-home.png');
  await page.locator('[data-go="dictionary"][data-mode="e2b"]').click();
  await page.waitForSelector('#dictInput');
  await page.locator('#dictInput').fill('book');
  await page.waitForTimeout(200);
  m = await widths(page);
  assert(m.scrollWidth <= m.innerWidth, 'dictionary has no horizontal overflow at 360 px');
  assert(await page.locator('.paper-word').innerText() === 'book', 'book opens at 360 px');
  await shot(page, 'compact-dictionary.png');
  await page.locator('[data-dict-action="menu"]').click();
  await openMenu(page);
  await page.locator('[data-go="quiz"][data-quiz="ant"]').click();
  await page.waitForSelector('#quizPrimary');
  await page.locator('#quizPrimary').click();
  await page.waitForTimeout(200);
  m = await widths(page);
  assert(m.scrollWidth <= m.innerWidth, 'quiz has no horizontal overflow at 360 px');
  await shot(page, 'compact-quiz.png');
  await context.close();
}

await desktopFlow();
await mobileFlow();
await compactFlow();
await browser.close();
if (errors.length) {
  console.log('ERRORS:\n' + errors.join('\n'));
  process.exit(1);
}
console.log('No console/page errors.');
