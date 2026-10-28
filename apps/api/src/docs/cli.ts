import { writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildOpenApi } from './openapi.js';

/** Writes docs/openapi.json (run with `npm run docs:openapi`). */
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../..');
const file = path.join(root, 'docs/openapi.json');
await writeFile(file, `${JSON.stringify(buildOpenApi(), null, 2)}\n`);
process.stdout.write(`Wrote ${path.relative(root, file)}\n`);
process.exit(0);
