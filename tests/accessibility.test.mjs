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

test('Signalbound loads the game rules before the authenticated game controller', () => {
  const game = readFileSync(new URL('../game.html', import.meta.url), 'utf8');
  assert.ok(game.indexOf('signalbound-gameplay.js') < game.indexOf('game-auth.js'));
  assert.match(game, /id="signalbound-idle-station"[^>]*aria-label="Relay station and research project"/);
});

test('learning features stay gated until account access is established', () => {
  assert.match(html, /id="account-gate"/);
  assert.match(html, /data-auth-required/);
  assert.match(app, /function updateAuthAccess\(\)/);
  assert.match(app, /section\.classList\.toggle\('hidden', !signedIn\)/);
  const projectPage = readFileSync(new URL('../projects-page.js', import.meta.url), 'utf8');
  assert.match(projectPage, /if \(!signedIn\).*Sign in to view this shared project/s);
  assert.doesNotMatch(projectPage, /project-app'\)\.hidden = !signedIn && !shareToken/);
  const sourceGuard = readFileSync(new URL('../auth-required.js', import.meta.url), 'utf8');
  assert.match(sourceGuard, /auth\.getSession\(\)/);
  assert.match(sourceGuard, /if \(error \|\| !data\.session\)/);
  const sourcePage = readFileSync(new URL('../source-export.html', import.meta.url), 'utf8');
  assert.match(sourcePage, /auth-required\.js/);
});

test('catalog choices and route identity match the available learner experience', () => {
  assert.match(html, /data-filter="Python"/);
  assert.doesNotMatch(html, /data-filter="(?:JavaScript|GDScript)"/);
  assert.match(html, /Create your free account/);
  assert.doesNotMatch(html, /href="\/source-export\.html"/);
  const projects = readFileSync(new URL('../projects.html', import.meta.url), 'utf8');
  assert.match(projects, /Projects — Signalbound/);
  assert.match(projects, /aria-label="Signalbound home"/);
});

test('clean page routes do not redirect back to their own .html paths', () => {
  const redirects = readFileSync(new URL('../_redirects', import.meta.url), 'utf8');
  assert.match(redirects, /^\/learn\s+\/#learn/m);
  assert.doesNotMatch(redirects, /^\/(?:game|projects|signin)\s+\/\w+\.html/m);
});
