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

async function clickAnswer(page, value) {
  const button = page.locator('.choice-hit:not([disabled])', { hasText: new RegExp(`^\\s*${value}\\s*$`) }).first();
  if (await button.count()) {
    await button.click({ timeout: 3000 });
    return true;
  }
  return false;
}

async function solve(page) {
  await page.waitForTimeout(800);
  const expr = (await page.locator('.expression').first().textContent().catch(() => '')) ?? '';
  const missing = expr.match(/(\d+)\s*\+\s*__\s*=\s*(\d+)/);
  if (missing) {
    await clickAnswer(page, Number(missing[2]) - Number(missing[1]));
    return;
  }
  const add = expr.match(/(\d+)\s*\+\s*(\d+)/);
  if (add && !expr.includes('__')) {
    await clickAnswer(page, Number(add[1]) + Number(add[2]));
    return;
  }
  const sub = expr.match(/(\d+)\s*[−-]\s*(\d+)/);
  if (sub) {
    await clickAnswer(page, Number(sub[1]) - Number(sub[2]));
    return;
  }
  const counted = await page.locator('.count-grid > span').count();
  if (counted > 0) {
    await clickAnswer(page, counted);
    return;
  }
  const clusters = page.locator('.choice-hit:not([disabled]) .cluster');
  const groups = await clusters.count();
  if (groups >= 2) {
    let best = 0;
    let amount = -1;
    for (let index = 0; index < groups; index += 1) {
      const value = Number(await clusters.nth(index).getAttribute('data-count'));
      if (value > amount) {
        amount = value;
        best = index;
      }
    }
    await clusters.nth(best).click({ timeout: 3000 });
    return;
  }
  if (expr.includes('__')) {
    const nums = (expr.match(/\d+/g) ?? []).map(Number);
    if (nums.length >= 2) {
      const step = nums[1] - nums[0];
      await clickAnswer(page, nums[nums.length - 1] + step);
      return;
    }
  }
  const hits = page.locator('.choice-hit:not([disabled])');
  const labels = (await hits.allInnerTexts()).map((text) => Number(text.trim())).filter((value) => Number.isFinite(value));
  if (labels.length > 0) {
    await clickAnswer(page, Math.max(...labels));
    return;
  }
  if (await hits.count()) await hits.first().click({ timeout: 3000 });
}

async function shoot(viewport, mapName, celebrationName, wordsName) {
  const context = await browser.newContext({ ...ipad, viewport });
  const page = await context.newPage();
  await page.goto('http://127.0.0.1:4317/', { waitUntil: 'domcontentloaded' });
  await page.evaluate(() => localStorage.clear());
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.getByTestId('start-button').click();
  await page.getByTestId('world-words').waitFor();
  await page.screenshot({ path: `${out}/${mapName}` });
  if (wordsName) {
    await page.getByTestId('world-words').click();
    await page.getByTestId('choice').first().waitFor();
    await page.waitForTimeout(700);
    await page.screenshot({ path: `${out}/${wordsName}` });
    await page.getByTestId('home').click();
    await page.getByTestId('leave').click();
    await page.getByTestId('world-math').waitFor();
  }
  await page.getByTestId('world-math').click();
  let counted = false;
  for (let step = 0; step < 16; step += 1) {
    if (await page.getByTestId('progress').count()) break;
    await page.locator('.choice-hit').first().waitFor({ timeout: 8000 });
    if (!counted && (await page.locator('.count-grid .count-token').count()) > 0) {
      await page.screenshot({ path: `${out}/${String(mapName).replace('map', 'count')}` });
      counted = true;
    }
    const before = await page.locator('.play').evaluate((root) =>
      [...root.querySelectorAll('.stimulus img, .stimulus-word, .expression, .cluster')].map((node) => node.getAttribute('src') || node.getAttribute('data-count') || node.textContent || '').join('|'),
    ).catch(() => String(step));
    process.stdout.write(`q ${step} ${before.replaceAll('\n', ' ').slice(0, 60)}\n`);
    await solve(page);
    await page.waitForTimeout(1500);
    if (await page.getByTestId('progress').count()) break;
    const now = await page.locator('.play').evaluate((root) =>
      [...root.querySelectorAll('.stimulus img, .stimulus-word, .expression, .cluster')].map((node) => node.getAttribute('src') || node.getAttribute('data-count') || node.textContent || '').join('|'),
    ).catch(() => '');
    const same = now === before;
    if (same) {
      const again = page.locator('.choice-hit:not([disabled])').first();
      if (await again.count()) await again.click({ timeout: 2000 }).catch(() => undefined);
      await page.getByRole('button', { name: 'הַמְשֵׁךְ' }).click({ timeout: 2000 }).catch(() => undefined);
      await page.waitForTimeout(400);
    }
  }
  await page.getByTestId('goal').waitFor({ timeout: 8000 });
  await page.waitForTimeout(700);
  await page.screenshot({ path: `${out}/${celebrationName}` });
  await context.close();
}

const mode = process.argv[2] ?? 'all';
if (mode !== 'landscape') {
  await shoot({ width: 810, height: 1080 }, 'ipad-portrait-map-art1.png', 'ipad-portrait-celebration-art1.png', 'ipad-portrait-words-art1.png');
}
if (mode !== 'portrait') {
  await shoot({ width: 1080, height: 810 }, 'ipad-landscape-map-art1.png', 'ipad-landscape-celebration-art1.png');
}

await browser.close();
