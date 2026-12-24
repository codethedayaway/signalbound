import assert from 'node:assert/strict';
import test from 'node:test';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';

function loadPlatform(file) {
  const source = readFileSync(new URL(file, import.meta.url), 'utf8');
  const context = { window: {} };
  vm.runInNewContext(source, context);
  return context.window;
}

test('spaced repetition produces bounded review schedules', () => {
  const window = loadPlatform('../platform/spaced-repetition.js');
  const review = window.LOOPWISE_REPETITION.scheduleReview({ interval: 2, ease: 2.5, repetitions: 1 }, 'good', 0);
  assert.equal(review.interval, 4);
  assert.equal(review.repetitions, 2);
  assert.equal(review.ease, 2.65);
});

test('source grading distinguishes exact and missing patterns', () => {
  const window = loadPlatform('../platform/grading.js');
  const exact = window.LOOPWISE_GRADING.gradeSource('print("Hello")', 'print("Hello")');
  const missing = window.LOOPWISE_GRADING.gradeSource('print("Bye")', 'print("Hello")');
  assert.equal(exact.passed, true);
  assert.equal(exact.score, 100);
  assert.equal(missing.passed, false);
});

test('API contract validation rejects unknown actions and accepts supported actions', () => {
  const window = loadPlatform('../platform/api-contracts.js');
  assert.equal(window.LOOPWISE_API.validateRequest({ action: 'unknown' }).valid, false);
  assert.equal(window.LOOPWISE_API.validateRequest({ action: 'tutor-chat' }).valid, true);
});

test('execution provider validates source and normalizes provider output', async () => {
  const window = loadPlatform('../platform/execution-provider.js');
  const provider = window.LOOPWISE_EXECUTION.createExecutionProvider({
    async execute() { return { stdout: 'ok', stderr: '', runtime: 'python' }; }
  });
  const result = await provider.execute({ language: 'Python', source: 'print("ok")', timeoutMs: 1000 });
  assert.deepEqual(JSON.parse(JSON.stringify(result)), {
    stdout: 'ok', stderr: '', timedOut: false, runtime: 'python'
  });
});
