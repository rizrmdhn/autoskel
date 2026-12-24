// Opens the web export of the demo in Chrome and presses every button, like a visitor would.
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import path from 'node:path';
import { after, before, beforeEach, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

const DIST = fileURLToPath(new URL('../dist/', import.meta.url));
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png' };
/** React Native for Web has no native animations. */
const EXPECTED_WARNING = /useNativeDriver/;

let server;
let browser;
let page;
let problems;

const button = (name) => page.getByRole('button', { name, exact: true });
const isSelected = async (name) => (await button(name).getAttribute('aria-selected')) === 'true';
/** Fails when the page no longer responds, because then the button never changes. */
async function toggle(name) {
  const selected = String(!(await isSelected(name)));
  await button(name).click();
  await page.locator(`[role=button][aria-selected=${selected}]`, { hasText: name }).waitFor();
}
const boneCount = () =>
  page.locator('[data-skeleton-role]:not([data-skeleton-role=card], [data-skeleton-role$=wrapper])').count();
const isShown = (text) =>
  page.getByText(text, { exact: true }).first().evaluate((node) => node.checkVisibility({ opacityProperty: true }));
/** Where every section starts. */
const titlePositions = () =>
  Promise.all(
    ['StyleSheet', 'Plain components', 'Other packages', 'Uniwind and Skel components'].map(
      async (title) => (await page.getByText(title, { exact: true }).boundingBox()).y,
    ),
  );

before(async () => {
  assert.ok(existsSync(path.join(DIST, 'index.html')), 'Run `pnpm build:native-web` first.');
  server = createServer((request, response) => {
    if (request.url === '/favicon.ico') return response.writeHead(204).end();
    const file = path.join(DIST, decodeURIComponent(new URL(request.url, 'http://localhost').pathname));
    const target = path.extname(file) ? file : path.join(DIST, 'index.html');
    if (!target.startsWith(DIST) || !existsSync(target)) return response.writeHead(404).end();
    response.setHeader('content-type', TYPES[path.extname(target)] ?? 'application/octet-stream');
    response.end(readFileSync(target));
  });
  await new Promise((resolve) => server.listen(0, resolve));
  browser = await chromium.launch({ channel: 'chrome' });
});

after(async () => {
  await browser?.close();
  server?.close();
});

beforeEach(async () => {
  await page?.close();
  problems = [];
  page = await browser.newPage({ viewport: { width: 420, height: 2400 } });
  page.setDefaultTimeout(8000);
  page.on('pageerror', (error) => problems.push(error.message));
  page.on('console', (message) => {
    if (!['error', 'warning'].includes(message.type()) || EXPECTED_WARNING.test(message.text())) return;
    problems.push(message.text());
  });
  await page.goto(`http://localhost:${server.address().port}/`);
  await button('Loading').waitFor();
});

test('draws bones in the place of the content, and only then', async () => {
  assert.ok((await boneCount()) > 20);
  assert.equal(await isShown('Your order'), true, 'kept text');
  assert.equal(await page.getByText('Alex Rivera').count().then((count) => count > 0 && isShown('Alex Rivera')), false);
  const loadingPositions = await titlePositions();

  await toggle('Loading');
  for (const text of ['Alex Rivera', 'Your order', 'View details']) assert.equal(await isShown(text), true, text);
  assert.deepEqual(await titlePositions(), loadingPositions, 'the page jumps');
  // The bones fade out first.
  await page.waitForFunction(() => !document.querySelector('[data-skeleton-role=text]'));
  assert.equal(await boneCount(), 0);

  await toggle('Loading');
  assert.ok((await boneCount()) > 20);
  assert.deepEqual(problems, []);
});

test('covers components from other packages', async () => {
  const card = page.getByTestId('packages');
  assert.equal(await card.locator('img').count(), 0, 'the image is not loaded yet');
  const roles = await card
    .locator('[data-skeleton-role]')
    .evaluateAll((nodes) => nodes.map((node) => node.dataset.skeletonRole));
  assert.deepEqual(roles.toSorted(), ['block', 'block-wrapper', 'circle', 'text', 'text', 'text-wrapper', 'text-wrapper']);
  const icon = await card.locator('[data-skeleton-role=block]').boundingBox();
  assert.deepEqual([icon.width, icon.height], [24, 24]);

  await toggle('Loading');
  await card.locator('img').first().waitFor();
  assert.deepEqual(problems, []);
});

test('keeps responding with every option', async () => {
  for (const option of ['Custom bones', 'Dark', 'Static']) {
    await toggle(option);
    assert.ok((await boneCount()) > 20, `${option}: bones`);
    await toggle('Loading');
    assert.equal(await isShown('Alex Rivera'), true, `${option}: content`);
    await toggle('Loading');
  }
  assert.deepEqual(problems, []);
});
