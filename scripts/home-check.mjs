#!/usr/bin/env node
/**
 * Home page regression check.
 *
 *   node scripts/home-check.mjs capture --url http://localhost:3000 --out .home-check/after
 *   node scripts/home-check.mjs compare .home-check/before .home-check/after
 *
 * capture: renders the home page in desktop and mobile viewports, light and dark,
 * before and after revealing every intro line, saves PNGs, and runs behavior
 * assertions (reveal order, labels, keyboard reveal, live-region text, which
 * reveal affordance is visible per viewport). Exits non-zero on a failed assertion.
 *
 * compare: pixel-diffs every PNG with the same name in two capture folders and
 * exits non-zero if any differ by more than the threshold.
 *
 * Needs Chrome: set CHROME_PATH, or it tries the usual macOS/Linux locations.
 * Live data routes (/api/*) are stubbed so the output is deterministic.
 */
import fs from 'fs';
import path from 'path';
import puppeteer from 'puppeteer-core';
import { PNG } from 'pngjs';
import pixelmatch from 'pixelmatch';

const CHROME_CANDIDATES = [
  process.env.CHROME_PATH,
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
  '/usr/bin/chromium-browser',
].filter(Boolean);

const VIEWPORTS = {
  desktop: { width: 1440, height: 900 },
  mobile: { width: 390, height: 844, isMobile: true, hasTouch: true },
};
const SCHEMES = ['light', 'dark'];
const LINE_COUNT = 9;
const MORE_LABELS = ['Read more', 'More', 'Keep going', 'Mooore', 'Moooooore', 'Moar!', 'Moar!!', 'Moar!!!'];
const SETTLE_MS = 900;

function arg(name, fallback) {
  const i = process.argv.indexOf(`--${name}`);
  return i > -1 ? process.argv[i + 1] : fallback;
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function assert(failures, cond, message) {
  if (!cond) failures.push(message);
}

async function openPage(browser, url, viewport, scheme, hideSelector) {
  const page = await browser.newPage();
  await page.setViewport({ deviceScaleFactor: 1, ...viewport });
  await page.emulateMediaFeatures([{ name: 'prefers-color-scheme', value: scheme }]);
  await page.setRequestInterception(true);
  page.on('request', (req) => {
    const u = new URL(req.url());
    if (u.pathname.startsWith('/api/')) {
      return req.respond({ status: 200, contentType: 'application/json', body: '{"reason":"not-configured"}' });
    }
    if (!u.hostname.match(/^(localhost|127\.0\.0\.1)$/)) return req.abort();
    return req.continue();
  });
  await page.goto(url, { waitUntil: 'networkidle0' });
  await page.evaluate(() => document.fonts.ready);
  if (hideSelector) {
    await page.addStyleTag({ content: `${hideSelector}{display:none!important}` });
  }
  await sleep(SETTLE_MS);
  return page;
}

const lineCount = (page) => page.$$eval('#intro-lines > li', (els) => els.length);
const buttonLabel = (page) =>
  page.$eval('button[aria-controls="intro-lines"]', (el) => el.getAttribute('aria-label')).catch(() => null);

async function capture() {
  const url = arg('url', 'http://localhost:3000/');
  const out = arg('out', '.home-check/current');
  const hide = arg('hide', '');
  fs.mkdirSync(out, { recursive: true });
  const executablePath = CHROME_CANDIDATES.find((p) => fs.existsSync(p));
  if (!executablePath) throw new Error('Chrome not found; set CHROME_PATH');
  const browser = await puppeteer.launch({
    executablePath,
    headless: 'new',
    args: ['--no-sandbox', '--hide-scrollbars', '--font-render-hinting=none'],
  });
  const failures = [];
  try {
    for (const [vpName, viewport] of Object.entries(VIEWPORTS)) {
      for (const scheme of SCHEMES) {
        const tag = `${vpName}-${scheme}`;
        const page = await openPage(browser, url, viewport, scheme, hide);

        assert(failures, (await lineCount(page)) === 1, `${tag}: expected 1 line on load`);
        assert(failures, (await buttonLabel(page)) === MORE_LABELS[0], `${tag}: first label should be "${MORE_LABELS[0]}"`);

        const visibility = await page.evaluate(() => {
          const shown = (sel) => {
            const el = document.querySelector(sel);
            if (!el) return false;
            const cs = getComputedStyle(el);
            return cs.display !== 'none' && cs.visibility !== 'hidden';
          };
          const btn = document.querySelector('button[aria-controls="intro-lines"]');
          return {
            dot: shown('button[aria-controls="intro-lines"] > span[data-icon]'),
            pill: btn ? getComputedStyle(btn.children[1]).display !== 'none' : false,
          };
        });
        if (vpName === 'desktop') {
          assert(failures, visibility.dot && !visibility.pill, `${tag}: desktop should show the arrow, not the pill`);
        } else {
          assert(failures, !visibility.dot && visibility.pill, `${tag}: mobile should show the pill, not the arrow`);
        }

        await page.screenshot({ path: path.join(out, `${tag}-initial.png`), fullPage: true });

        for (let n = 1; n < LINE_COUNT; n += 1) {
          if (n === 4) {
            await page.focus('body');
            await page.keyboard.press('Enter');
          } else {
            await page.click('button[aria-controls="intro-lines"]');
          }
          await sleep(250);
          const count = await lineCount(page);
          assert(failures, count === n + 1, `${tag}: after reveal ${n} expected ${n + 1} lines, got ${count}`);
          if (n < LINE_COUNT - 1) {
            const expected = MORE_LABELS[Math.min(n, MORE_LABELS.length - 1)];
            assert(failures, (await buttonLabel(page)) === expected, `${tag}: label after reveal ${n} should be "${expected}"`);
          }
        }
        await sleep(SETTLE_MS);
        const status = await page.$eval('[role="status"]', (el) => el.textContent);
        assert(failures, /^Line 8 of 9\./.test(status), `${tag}: live region should announce line 8, got "${status}"`);
        const lastFocused = await page.evaluate(() => document.activeElement === document.querySelector('#intro-lines > li:last-child'));
        assert(failures, lastFocused, `${tag}: focus should move to the last line when the button reveals it`);
        assert(failures, (await buttonLabel(page)) === null, `${tag}: reveal button should be gone after the last line`);
        const emphasis = await page.$$eval('#intro-lines > li', (els) => els.map((el) => el.textContent.trim()));
        assert(failures, emphasis[6] === 'Still wanna do this? Ok.', `${tag}: line 7 should be the emphasis line`);

        await page.screenshot({ path: path.join(out, `${tag}-all.png`), fullPage: true });
        await page.close();
      }
    }
  } finally {
    await browser.close();
  }
  if (failures.length) {
    console.error(`home-check: ${failures.length} assertion(s) failed:\n  ${failures.join('\n  ')}`);
    process.exit(1);
  }
  console.log(`home-check: behavior assertions passed; screenshots in ${out}`);
}

function compare() {
  const [a, b] = process.argv.slice(3).filter((x) => !x.startsWith('--'));
  const threshold = Number(arg('max-diff', '0'));
  const diffDir = path.join(b, 'diff');
  fs.mkdirSync(diffDir, { recursive: true });
  let bad = 0;
  for (const file of fs.readdirSync(a).filter((f) => f.endsWith('.png'))) {
    const bPath = path.join(b, file);
    if (!fs.existsSync(bPath)) {
      console.error(`missing in ${b}: ${file}`);
      bad += 1;
      continue;
    }
    const imgA = PNG.sync.read(fs.readFileSync(path.join(a, file)));
    const imgB = PNG.sync.read(fs.readFileSync(bPath));
    if (imgA.width !== imgB.width || imgA.height !== imgB.height) {
      console.error(`${file}: size differs ${imgA.width}x${imgA.height} vs ${imgB.width}x${imgB.height}`);
      bad += 1;
      continue;
    }
    const diff = new PNG({ width: imgA.width, height: imgA.height });
    const n = pixelmatch(imgA.data, imgB.data, diff.data, imgA.width, imgA.height, { threshold: 0.1 });
    const status = n > threshold ? 'DIFF' : 'same';
    console.log(`${status.padEnd(4)} ${file} (${n} px)`);
    if (n > threshold) {
      bad += 1;
      fs.writeFileSync(path.join(diffDir, file), PNG.sync.write(diff));
    }
  }
  if (bad) process.exit(1);
}

const mode = process.argv[2];
if (mode === 'capture') await capture();
else if (mode === 'compare') compare();
else {
  console.error('usage: home-check.mjs capture|compare ...');
  process.exit(2);
}
