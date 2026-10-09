#!/usr/bin/env node
/**
 * Downloads the Unsplash-licensed photography listed in media-sources.json into
 * apps/web/public/media as responsive WebP files. The files are committed, so this is
 * only needed to regenerate or extend the media library.
 *
 *   node scripts/media/fetch-media.mjs            # skip files that already exist
 *   node scripts/media/fetch-media.mjs --force    # re-download everything
 */
import { mkdir, readFile, stat, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '../..');
const outDir = path.join(root, 'apps/web/public/media');
const force = process.argv.includes('--force');
const sources = JSON.parse(await readFile(path.join(here, 'media-sources.json'), 'utf8'));

async function exists(file) {
  try {
    await stat(file);
    return true;
  } catch {
    return false;
  }
}

async function download(url, attempts = 4) {
  for (let attempt = 1; ; attempt += 1) {
    try {
      const response = await fetch(url, { signal: AbortSignal.timeout(30_000) });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const type = response.headers.get('content-type') ?? '';
      if (!type.startsWith('image/')) throw new Error(`Unexpected content type ${type}`);
      return Buffer.from(await response.arrayBuffer());
    } catch (error) {
      if (attempt >= attempts) throw error;
      await new Promise((resolve) => setTimeout(resolve, 500 * 2 ** attempt));
    }
  }
}

function buildUrl(id, size) {
  const params = new URLSearchParams({ fm: 'webp', q: String(size.q ?? 65), w: String(size.w) });
  if (size.h) {
    params.set('h', String(size.h));
    params.set('fit', 'crop');
  } else {
    params.set('fit', 'max');
  }
  return `${sources.source}/photo-${id}?${params}`;
}

const jobs = [];
for (const [slug, id] of Object.entries(sources.dishes)) {
  for (const size of sources.dishSizes) {
    jobs.push({
      file: path.join(outDir, 'dishes', `${slug}-${size.suffix}.webp`),
      url: buildUrl(id, size),
    });
  }
}
for (const [name, id] of Object.entries(sources.editorial)) {
  for (const size of sources.editorialSizes) {
    jobs.push({
      file: path.join(outDir, 'editorial', `${name}-${size.suffix}.webp`),
      url: buildUrl(id, size),
    });
  }
}

let downloaded = 0;
let skipped = 0;
const failures = [];
const queue = [...jobs];
async function worker() {
  while (queue.length) {
    const job = queue.shift();
    if (!force && (await exists(job.file))) {
      skipped += 1;
      continue;
    }
    try {
      const body = await download(job.url);
      await mkdir(path.dirname(job.file), { recursive: true });
      await writeFile(job.file, body);
      downloaded += 1;
    } catch (error) {
      failures.push(`${path.relative(root, job.file)}: ${error.message}`);
    }
  }
}
await Promise.all(Array.from({ length: 8 }, worker));

console.log(
  `Media: ${downloaded} downloaded, ${skipped} already present, ${failures.length} failed.`,
);
if (failures.length) {
  console.error(failures.join('\n'));
  process.exitCode = 1;
}
