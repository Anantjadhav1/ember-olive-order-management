#!/usr/bin/env node
/**
 * Renders the menu photo of the signature dessert (Ember Black Forest) from the live
 * three.js scene on the home page, and saves it as the -1100 and -600 WebP variants.
 *
 * Start the dev servers first (`npm run dev`), then:
 *   node scripts/media/render-signature-dessert.mjs            # finished, sliced cake
 *   node scripts/media/render-signature-dessert.mjs 0.75       # any point of the sequence
 *
 * Uses Playwright with an installed Chrome (set PLAYWRIGHT_CHANNEL to change it).
 */
/* global document, window, Image -- used inside page.evaluate(), which runs in the browser */
import { writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const outDir = path.join(root, 'apps/web/public/media/dishes');
const baseUrl = process.env.WEB_URL ?? 'http://localhost:5173';
const progress = Number(process.argv[2] ?? 1);
const VIEWPORT = { width: 1440, height: 900 };
/** The pinned section lasts 4.2 viewport heights on desktop (see signature-dessert.tsx). */
const PIN_SCREENS = 4.2;

const browser = await chromium.launch({ channel: process.env.PLAYWRIGHT_CHANNEL ?? 'chrome' });
try {
  const context = await browser.newContext({ viewport: VIEWPORT, deviceScaleFactor: 2 });
  const page = await context.newPage();
  await page.goto(baseUrl, { waitUntil: 'networkidle' });
  await page.locator('html[data-hydrated="true"]').waitFor({ state: 'attached' });
  const top = await page.evaluate(() => {
    const section = document.querySelector('#signature');
    const spacer = section.closest('.pin-spacer') ?? section;
    return spacer.getBoundingClientRect().top + window.scrollY;
  });
  await page.evaluate((y) => window.scrollTo(0, y - window.innerHeight), top);
  await page.waitForFunction(() => document.querySelector('#signature')?.dataset.scene === 'ready');
  await page.evaluate(
    ([y, p, screens, height]) => window.scrollTo(0, y + p * screens * height),
    [top, progress, PIN_SCREENS, VIEWPORT.height],
  );
  await page.waitForTimeout(3000);
  // Only the dish: hide the copy, the header and the scroll hint.
  await page.addStyleTag({
    content:
      '#signature .container-page, header, #signature p[aria-hidden] { visibility: hidden !important; }',
  });
  await page.waitForTimeout(300);
  const png = await page.screenshot({ clip: { x: 470, y: 120, width: 960, height: 720 } });

  // Encode the 4:3 WebP variants in the browser (no image library needed).
  const variants = await page.evaluate(
    async (dataUrl) => {
      const image = new Image();
      image.src = dataUrl;
      await image.decode();
      const result = {};
      for (const [suffix, width, height, quality] of [
        ['1100', 1100, 825, 0.82],
        ['600', 600, 450, 0.78],
      ]) {
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const context = canvas.getContext('2d');
        context.imageSmoothingQuality = 'high';
        context.drawImage(image, 0, 0, width, height);
        result[suffix] = canvas.toDataURL('image/webp', quality).split(',')[1];
      }
      return result;
    },
    `data:image/png;base64,${png.toString('base64')}`,
  );

  for (const [suffix, base64] of Object.entries(variants)) {
    const file = path.join(outDir, `ember-black-forest-cake-${suffix}.webp`);
    await writeFile(file, Buffer.from(base64, 'base64'));
    console.log(`Wrote ${path.relative(root, file)}`);
  }
} finally {
  await browser.close();
}
