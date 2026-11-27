import { chromium } from 'playwright-core';
import { mkdir } from 'node:fs/promises';

const out = '/opt/cursor/artifacts';
await mkdir(out, { recursive: true });
const browser = await chromium.launch({
  executablePath: '/opt/google/chrome/chrome',
  headless: true,
  args: ['--no-sandbox', '--disable-dev-shm-usage'],
});
const ipad = {
  userAgent: 'Mozilla/5.0 (iPad; CPU OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1',
  hasTouch: true,
  isMobile: true,
  locale: 'he-IL',
  deviceScaleFactor: 1,
};

async function contextFor(viewport) {
  return browser.newContext({ ...ipad, viewport });
}

async function solve(page) {
  await page.waitForTimeout(900);
  const expr = (await page.locator('.expression').first().textContent().catch(() => '')) ?? '';
  const add = expr.match(/(\d+)\s*\+\s*(\d+)/);
  if (add) {
    await page.getByRole('button', { name: String(Number(add[1]) + Number(add[2])), exact: true }).click();
    return;
  }
  const sub = expr.match(/(\d+)\s*[−-]\s*(\d+)/);
  if (sub) {
    await page.getByRole('button', { name: String(Number(sub[1]) - Number(sub[2])), exact: true }).click();
    return;
  }
  const counted = await page.locator('.count-grid span').count();
  if (counted > 0) {
    await page.getByRole('button', { name: String(counted), exact: true }).click();
    return;
  }
  const clusters = page.locator('.cluster');
  const groups = await clusters.count();
  if (groups >= 2) {
    let best = 0;
    let length = -1;
    for (let index = 0; index < groups; index += 1) {
      const text = await clusters.nth(index).innerText();
      if (text.length > length) {
        length = text.length;
        best = index;
      }
    }
    await clusters.nth(best).click();
    return;
  }
  if (expr.includes('__')) {
    const nums = (expr.match(/\d+/g) ?? []).map(Number);
    if (nums.length >= 2) {
      const step = nums[1] - nums[0];
      await page.getByRole('button', { name: String(nums[nums.length - 1] + step), exact: true }).click();
      return;
    }
  }
  await page.getByTestId('choice').first().click();
}

const portrait = { width: 810, height: 1080 };
const landscape = { width: 1080, height: 810 };

{
  const context = await contextFor(portrait);
  const page = await context.newPage();
  await page.goto('http://127.0.0.1:4317/', { waitUntil: 'networkidle' });
  await page.getByTestId('start-button').click();
  await page.getByTestId('world-words').waitFor();
  await page.screenshot({ path: `${out}/ipad-portrait-map-art.png` });
  let found = false;
  for (let attempt = 0; attempt < 24 && !found; attempt += 1) {
    await page.getByTestId('world-words').click();
    await page.getByTestId('choice').first().waitFor();
    const art = await page.locator('img.word-art').count();
    if (art > 0) {
      await page.screenshot({ path: `${out}/ipad-portrait-words-art.png` });
      found = true;
      break;
    }
    await page.getByTestId('home').click();
    await page.getByTestId('leave').click();
  }
  if (!found) throw new Error('no word art appeared');
  await page.getByTestId('home').click();
  await page.getByTestId('leave').click();
  await page.getByTestId('world-syllables').click();
  await page.getByTestId('choice').first().waitFor();
  await page.screenshot({ path: `${out}/ipad-portrait-syllables-art.png` });
  await page.getByTestId('home').click();
  await page.getByTestId('leave').click();
  await page.getByTestId('world-math').click();
  await page.getByTestId('choice').first().waitFor();
  await page.screenshot({ path: `${out}/ipad-portrait-math-art.png` });
  await context.close();
  console.log('portrait set');
}

{
  const context = await contextFor(landscape);
  const page = await context.newPage();
  await page.goto('http://127.0.0.1:4317/', { waitUntil: 'networkidle' });
  await page.getByTestId('start-button').click();
  for (let attempt = 0; attempt < 24; attempt += 1) {
    await page.getByTestId('world-words').click();
    await page.getByTestId('choice').first().waitFor();
    if ((await page.locator('img.word-art').count()) > 0) {
      await page.screenshot({ path: `${out}/ipad-landscape-words-art.png` });
      break;
    }
    await page.getByTestId('home').click();
    await page.getByTestId('leave').click();
  }
  await context.close();
  console.log('landscape words');
}

{
  const context = await contextFor(portrait);
  const page = await context.newPage();
  await page.goto('http://127.0.0.1:4317/', { waitUntil: 'networkidle' });
  const entry = { score: 1, weight: 1, rtMs: 1500, rtValid: true, fast: true, assisted: false };
  await page.evaluate((windowEntry) => {
    const world = {
      level: 2,
      placed: true,
      placementCount: 5,
      window: [windowEntry, windowEntry, windowEntry, windowEntry, windowEntry],
      wrongStreak: 0,
      sinceChange: 5,
      lastDirection: 'none',
      mistakeQueue: [],
      totalAnswered: 5,
      totalCorrect: 5,
      maxLevelReached: 2,
      lastPlayed: Date.now(),
      returningAfterBreak: false,
    };
    const fresh = () => ({ ...world, window: [...world.window] });
    localStorage.setItem('dini-save-v1', JSON.stringify({
      version: 1,
      settings: { childName: 'מיכאל', sound: false, rate: 'gentle', showLevels: false },
      totalStars: 12,
      stickers: [],
      finishedAny: false,
      worlds: { words: fresh(), syllables: fresh(), math: fresh() },
      sessions: [],
    }));
  }, entry);
  await page.reload({ waitUntil: 'networkidle' });
  await page.getByTestId('start-button').click();
  await page.getByTestId('world-math').click();
  let celebrated = false;
  for (let turn = 0; turn < 8 && !celebrated; turn += 1) {
    await solve(page);
    await page.waitForTimeout(500);
    if ((await page.locator('img[src*="celebrating"]').count()) > 0) {
      await page.screenshot({ path: `${out}/ipad-portrait-level-up.png` });
      celebrated = true;
    }
  }
  if (!celebrated) throw new Error('level up did not show');
  await context.close();
  console.log('level up');
}

await browser.close();
