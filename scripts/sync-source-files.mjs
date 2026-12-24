import { readFile } from 'node:fs/promises';

const files = [
  'index.html', 'app.js', 'config.js', 'styles.css', 'script.js', 'admin.html', 'app.css',
  'courses.js', 'FEATURES_STATUS.md', 'privacy.html', 'README.md', 'setup.html',
  'supabase-client.js', 'supabase-copy.html', 'terms.html', 'theme.css', 'projects.js',
  'projects.html', 'projects.css', 'projects-page.js', 'signin.html', 'signin-page.js',
  'app-core.js', 'learning-features.css', 'signalbound.css', 'game.html', 'game-auth.js',
  'signalbound-gameplay.js',
  'landing.css', 'lesson-flow.css', 'python-runtime.js', 'turnstile.js',
  'supabase/config.toml', 'supabase/functions/loopwise/index.ts',
  'supabase/functions/loopwise/review-validation.js',
  'supabase/functions/source-api/index.ts',
  'supabase/migrations/0001_initial.sql', 'supabase/migrations/0002_atomic_ai_quota.sql',
  'supabase/migrations/0003_learning_analytics.sql', 'supabase/migrations/0004_learning.sql',
  'supabase/migrations/0005_projects.sql', 'supabase/migrations/0006_project_workspace.sql',
  'supabase/migrations/0007_signalbound_progress.sql', 'supabase/migrations/0008_source_api.sql',
  '.env.example', 'tests/core.test.mjs', 'tests/accessibility.test.mjs', 'tests/signalbound-gameplay.test.mjs',
  'tests/browser.html', 'tests/browser-tests.js', 'source-export.html', 'source-export.js'
];

const supabaseUrl = process.env.SUPABASE_URL?.replace(/\/+$/, '');
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!supabaseUrl || !serviceRoleKey) {
  throw new Error('Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in the workflow environment.');
}

const endpoint = `${supabaseUrl}/rest/v1/project_source_files`;
const headers = {
  apikey: serviceRoleKey,
  Authorization: `Bearer ${serviceRoleKey}`,
  'Content-Type': 'application/json'
};

async function request(url, options = {}) {
  const response = await fetch(url, { ...options, headers: { ...headers, ...options.headers } });
  if (!response.ok) {
    throw new Error(`Supabase source-file request failed with HTTP ${response.status}.`);
  }
  return response;
}

const rows = await Promise.all(files.map(async (path) => {
  const content = await readFile(new URL(`../${path}`, import.meta.url), 'utf8');
  if (content.length > 200_000) throw new Error(`${path} exceeds the database content limit.`);
  return { path, content };
}));

// Keep requests comfortably below common API payload limits.
let batch = [];
let batchBytes = 0;
async function uploadBatch() {
  if (!batch.length) return;
  const response = await request(`${endpoint}?on_conflict=path`, {
    method: 'POST',
    headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
    body: JSON.stringify(batch)
  });
  await response.arrayBuffer();
  batch = [];
  batchBytes = 0;
}

for (const row of rows) {
  const rowBytes = Buffer.byteLength(JSON.stringify(row));
  if (batch.length && batchBytes + rowBytes > 750_000) await uploadBatch();
  batch.push(row);
  batchBytes += rowBytes;
}
await uploadBatch();

// Remove files that were in an earlier curated export but are no longer in the manifest.
const currentUrl = new URL(endpoint);
currentUrl.searchParams.set('select', 'path');
currentUrl.searchParams.set('limit', '1000');
const existingResponse = await request(currentUrl);
const existing = await existingResponse.json();
const included = new Set(files);
for (const row of existing) {
  if (typeof row.path !== 'string' || included.has(row.path)) continue;
  const deleteUrl = new URL(endpoint);
  deleteUrl.searchParams.set('path', `eq.${row.path}`);
  await request(deleteUrl, { method: 'DELETE', headers: { Prefer: 'return=minimal' } });
}

console.log(`Synced ${rows.length} curated source files to Supabase.`);
