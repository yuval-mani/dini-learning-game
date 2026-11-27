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

async function shoot(name, viewport, run) {
  const context = await browser.newContext({ ...ipad, viewport });
  const page = await context.newPage();
  page.setDefaultTimeout(8000);
  await run(page, async (label) => {
    await page.screenshot({ path: `${out}/${name}-${label}.png` });
    console.log('saved', `${name}-${label}.png`);
  });
  await context.close();
}

async function openMap(page) {
  await page.goto('http://127.0.0.1:4317/', { waitUntil: 'networkidle' });
  await page.getByTestId('start-button').click();
  await page.getByTestId('world-words').waitFor();
}

async function answerOne(page) {
  await page.waitForTimeout(900);
  await page.getByTestId('choice').first().click();
  await page.locator('.feedback').waitFor();
}

const portrait = { width: 810, height: 1080 };
const landscape = { width: 1080, height: 810 };

await shoot('ipad-portrait', portrait, async (page, snap) => {
  await page.goto('http://127.0.0.1:4317/', { waitUntil: 'networkidle' });
  await snap('start');
  await page.getByTestId('start-button').click();
  await page.getByTestId('world-words').waitFor();
  await snap('map');
  await page.getByTestId('world-words').click();
  await page.getByTestId('choice').first().waitFor();
  await snap('words');
  await answerOne(page);
  await snap('feedback');
  await page.getByTestId('home').click();
  await page.getByTestId('leave').click();
  await page.getByTestId('world-syllables').click();
  await page.getByTestId('choice').first().waitFor();
  await snap('syllables');
  await page.getByTestId('home').click();
  await page.getByTestId('leave').click();
  await page.getByTestId('world-math').click();
  await page.getByTestId('choice').first().waitFor();
  await snap('math');
  await page.getByTestId('home').click();
  await page.getByTestId('leave').click();
  await page.getByRole('button', { name: 'הַהִתְקַדְּמוּת' }).click();
  await page.getByTestId('progress').waitFor();
  await snap('progress');
  await page.getByRole('button', { name: 'לַמַּפָּה' }).click();
  await page.getByTestId('stickers').click();
  await snap('album');
  await page.getByRole('button', { name: 'חֲזָרָה' }).click();
  await page.getByTestId('parent').click();
  await page.locator('.gate-sum').waitFor();
  await snap('gate');
  const sum = await page.locator('.gate-sum').innerText();
  const [a, b] = sum.split('×').map((part) => Number(part.trim()));
  const answer = String(a * b);
  for (const digit of answer) await page.getByRole('button', { name: digit, exact: true }).click();
  await page.getByRole('button', { name: '✓' }).click();
  await page.getByRole('heading', { name: 'הַגְּדֵרוֹת' }).waitFor();
  await snap('settings');
});

await shoot('ipad-landscape', landscape, async (page, snap) => {
  await page.goto('http://127.0.0.1:4317/', { waitUntil: 'networkidle' });
  await snap('start');
  await openMap(page);
  await snap('map');
  await page.getByTestId('world-words').click();
  await page.getByTestId('choice').first().waitFor();
  await snap('words');
  await page.getByTestId('home').click();
  await page.getByTestId('leave').click();
  await page.getByTestId('world-math').click();
  await page.getByTestId('choice').first().waitFor();
  await snap('math');
});

await browser.close();
console.log('done');
