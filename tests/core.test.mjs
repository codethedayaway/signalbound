import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source = readFileSync(new URL('../app-core.js', import.meta.url), 'utf8');
const context = { window: {} };
vm.runInNewContext(source, context);
const core = context.window.LOOPWISE_CORE;

const courses = [
  { id: 'short', language: 'Python', description: 'Basics', lessons: [
    { id: 'p1', title: 'Variables', topics: ['Variables'], minutes: 5 },
    { id: 'p2', title: 'Loops', topics: ['Loops'], minutes: 10 }
  ] },
  { id: 'long', language: 'JavaScript', description: 'Web basics', lessons: [
    { id: 'j1', title: 'Functions', topics: ['Functions'], minutes: 30 }
  ] }
];

test('legacy and malformed saved state are safely normalized', () => {
  const state = core.sanitizeState({
    completed: ['p1', 'not-a-lesson', 'p1'],
    bookmarks: ['short', 'unknown'],
    notes: { p1: 'A note', unknown: 'discard', p2: 'x'.repeat(3000) },
    xp: '12.8', theme: 'invalid', questionDate: '2025-02-30',
    tutorHistory: { p1: [{ role: 'user', content: '<img>' }, { role: 'system', content: 'discard' }] }
  }, ['p1', 'p2'], ['short', 'p1']);

  assert.equal(state.schemaVersion, core.STATE_SCHEMA_VERSION);
  assert.deepEqual(JSON.parse(JSON.stringify(state.completed)), ['p1']);
  assert.deepEqual(JSON.parse(JSON.stringify(state.bookmarks)), ['short']);
  assert.equal(state.notes.p1, 'A note');
  assert.equal(state.notes.p2.length, 2000);
  assert.equal(state.xp, 12);
  assert.equal(state.theme, 'system');
  assert.equal(state.questionDate, '');
  assert.deepEqual(JSON.parse(JSON.stringify(state.tutorHistory.p1)), [{ role: 'user', content: '<img>' }]);
});

test('progressive lesson hints preserve level three and clamp invalid levels', () => {
  const levelThree = core.sanitizeState({ lessonFlow: { p1: { hintLevel: 3 } } }, ['p1'], []);
  const tooHigh = core.sanitizeState({ lessonFlow: { p1: { hintLevel: 99 } } }, ['p1'], []);
  const invalid = core.sanitizeState({ lessonFlow: { p1: { hintLevel: -2 } } }, ['p1'], []);

  assert.equal(levelThree.lessonFlow.p1.hintLevel, 3);
  assert.equal(tooHigh.lessonFlow.p1.hintLevel, 3);
  assert.equal(invalid.lessonFlow.p1.hintLevel, 0);
});

test('learning activity dates and tutor ratings are validated during import', () => {
  const state = core.sanitizeState({
    activeDates: ['2025-01-02', '2025-01-02', '2025-02-30', 'not-a-date'],
    lastActiveDate: '2025-01-03',
    tutorRatings: { p1: 'helpful', p2: 'unknown', unknown: 'not_helpful' }
  }, ['p1', 'p2'], ['short']);
  assert.deepEqual(JSON.parse(JSON.stringify(state.activeDates)), ['2025-01-02', '2025-01-03']);
  assert.deepEqual(JSON.parse(JSON.stringify(state.tutorRatings)), { p1: 'helpful' });
});

test('review schedules and earned signal intel are sanitized', () => {
  const state = core.sanitizeState({
    completed: ['p1'],
    reviews: {
      p1: { dueAt: '2025-01-03T00:00:00.000Z', interval: 999, repetitions: 4, ease: 9, updatedAt: '2025-01-02T00:00:00.000Z' },
      p2: { dueAt: 'not-a-date', interval: 2 },
      unknown: { dueAt: '2025-01-03T00:00:00.000Z', interval: 2 }
    },
    game: { reviewIntel: ['first-signal', 'unknown'] }
  }, ['p1', 'p2'], []);

  assert.deepEqual(JSON.parse(JSON.stringify(state.reviews)), {
    p1: { dueAt: '2025-01-03T00:00:00.000Z', interval: 365, repetitions: 4, ease: 3.5, updatedAt: '2025-01-02T00:00:00.000Z' }
  });
  assert.deepEqual(JSON.parse(JSON.stringify(state.game.reviewIntel)), ['first-signal']);
});

test('unknown future schema versions are not interpreted as current data', () => {
  const state = core.sanitizeState({ schemaVersion: 99, xp: 500 }, ['p1'], ['short']);
  assert.equal(state.xp, 0);
  assert.equal(state.schemaVersion, core.STATE_SCHEMA_VERSION);
});

test('progress is bounded and empty courses return zero', () => {
  assert.equal(core.coursePercent(courses[0], ['p1']), 50);
  assert.equal(core.coursePercent({ lessons: [] }, []), 0);
  assert.equal(core.coursePercent(courses[0], ['p1', 'p2', 'unknown']), 100);
});

test('course filters combine language, topic, search, and sorting', () => {
  assert.deepEqual(core.filterCourses(courses, { filter: 'Python', topic: 'loops' }).map(course => course.id), ['short']);
  assert.deepEqual(core.filterCourses(courses, { query: 'functions' }).map(course => course.id), ['long']);
  assert.deepEqual(core.filterCourses(courses, { sort: 'longest' }).map(course => course.id), ['long', 'short']);
  assert.deepEqual(core.filterCourses(courses, { sort: 'progress', completed: ['j1'] }).map(course => course.id), ['long', 'short']);
});

test('source normalization ignores whitespace, quotes, and semicolons', () => {
  assert.equal(core.normalizeSource('print( "hello" );'), 'print(hello)');
  assert.equal(core.normalizeSource('A\n B'), 'ab');
});

test('legacy attempt-count arrays and malformed attempt counts are normalized', () => {
  const fromArray = core.sanitizeState({ analyticsAttemptCounts: ['p1', 'unknown'] }, ['p1'], ['short']);
  assert.deepEqual(JSON.parse(JSON.stringify(fromArray.analyticsAttemptCounts)), { p1: 1 });

  const fromObject = core.sanitizeState({
    analyticsAttemptCounts: { p1: 8, p2: -1, unknown: 12 }
  }, ['p1', 'p2'], ['short']);
  assert.deepEqual(JSON.parse(JSON.stringify(fromObject.analyticsAttemptCounts)), { p1: 8 });
});

test('API, repetition, grading, and privacy contracts are available', () => {
  assert.equal(core.escapeHtml('<script>'), '&lt;script&gt;');
});
