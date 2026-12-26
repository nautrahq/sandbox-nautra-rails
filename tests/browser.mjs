// Boots the built site in Chrome and uses the application as a person would: tests/scenario.mjs.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { chromium } from 'playwright';
import * as asked from './scenario.mjs';

const { default: scenario, harmless = /^$/, speaks } = asked;

const { name } = JSON.parse(await readFile('package.json', 'utf8'));
const base = process.env.DEMO_URL || `http://localhost:4173/${name}/`;
const shots = process.env.SHOTS;
const browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL || undefined });
const page = await browser.newPage({ viewport: { width: 1360, height: 800 }, locale: 'en-US' });
const errors = [];
const missing = [];
page.on('pageerror', error => harmless.test(error.message) || errors.push(error.message));
page.on('response', r => {
  if (r.status() >= 400) missing.push(`${r.status()} ${r.url()}`);
  // Everything of the application comes from the server in the page, and nothing from the site.
  else if (r.url().startsWith(`${base}app`) && !r.fromServiceWorker()) missing.push(`past the service worker: ${r.url()}`);
});
page.on('console', message => /^(answered|[a-z]+): \d+$/.test(message.text()) && console.log(`  ${message.text()}`));
const shot = async label => shots && (await page.screenshot({ path: `${shots}/${label}.png` }));

try {
  const began = Date.now();
  await page.goto(base);
  const middle = shots && setTimeout(() => shot('starting').catch(() => {}), 4000);
  await page.waitForFunction(() => window.nautra?.ready || window.nautra?.error, null, { timeout: 300000 });
  clearTimeout(middle);
  assert.equal(await page.evaluate(() => window.nautra.error), null);
  console.log(`ready in ${((Date.now() - began) / 1000).toFixed(1)} s`);
  await shot('ready');
  const app = page.frameLocator('#app');
  let last = Date.now();
  const step = async (what, run) => {
    await run();
    console.log(`ok ${what} (${((Date.now() - last) / 1000).toFixed(1)} s)`);
    last = Date.now();
  };
  await scenario({ app, page, step, assert });
  await shot('used');
  await page.locator('#path').fill(speaks.path);
  await page.locator('#path').press('Enter');
  const button = { en: 'How it works', ja: '仕組み', zh: '工作原理' };
  for (const language of ['ja', 'zh', 'en'])
    await step(`it speaks ${language}`, async () => {
      await page.locator('#language').selectOption(language);
      await page.locator('#works', { hasText: button[language] }).waitFor();
      await app.getByText(speaks[language]).first().waitFor();
      await shot(`language-${language}`);
    });
  await page.locator('#language').selectOption('zh');
  await page.locator('#works').click();
  await shot('explained-zh');
  assert.deepEqual(errors, []);
  assert.deepEqual(missing, []);
} catch (error) {
  await shot('failed');
  console.log(await page.evaluate(() => document.getElementById('error').textContent).catch(() => ''), missing.slice(0, 10), errors);
  throw error;
} finally {
  await browser.close();
}
