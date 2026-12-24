import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const app = readFileSync(new URL('../app.js', import.meta.url), 'utf8');
const css = readFileSync(new URL('../app.css', import.meta.url), 'utf8');

test('learner preferences and account data actions have accessible names and status regions', () => {
  assert.match(html, /id="text-size"[^>]*aria-label="Text size"/);
  assert.match(html, /id="high-contrast"[^>]*aria-pressed="false"/);
  assert.match(html, /id="delete-account"/);
  assert.match(html, /id="delete-account-confirm"/);
  assert.match(html, /id="delete-account-status"[^>]*role="status"/);
  assert.match(html, /id="export-progress"/);
});

test('lesson transcript, tutor ratings, and reduced-motion support are present', () => {
  assert.match(app, /Download lesson transcript/);
  assert.match(app, /tutor-answer-rating/);
  assert.match(css, /prefers-reduced-motion/);
  assert.match(css, /\.high-contrast/);
});

test('shared DOM utilities and dialog focus restoration are present', () => {
  const dom = readFileSync(new URL('../dom-utils.js', import.meta.url), 'utf8');
  assert.match(dom, /escapeHtml/);
  assert.match(dom, /setText/);
  assert.match(app, /dialogOpeners/);
  assert.match(app, /opener instanceof HTMLElement/);
});

test('Signalbound exposes an optional recall review and non-blocking reward', () => {
  assert.match(app, /Signal fading · review/);
  assert.match(app, /Recalibrate signal/);
  assert.match(app, /no progress lost/);
  assert.match(app, /reviewIntelFragments/);
});
