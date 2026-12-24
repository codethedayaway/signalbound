import { cp, mkdir, rm } from 'node:fs/promises';
import { existsSync } from 'node:fs';

const excluded = new Set(['.git', '.github', 'node_modules', 'dist', 'tests', 'supabase', 'scripts']);
const source = process.cwd();
const destination = `${source}/dist`;

await rm(destination, { recursive: true, force: true });
await mkdir(destination, { recursive: true });
const { readdir } = await import('node:fs/promises');
for (const entry of await readdir(source, { withFileTypes: true })) {
  if (excluded.has(entry.name)) continue;
  await cp(`${source}/${entry.name}`, `${destination}/${entry.name}`, { recursive: true });
}
if (!existsSync(`${destination}/index.html`)) throw new Error('Build did not produce index.html');
console.log('Built static application into dist/');
