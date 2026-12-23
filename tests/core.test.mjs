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
  assert.deepEqual(state.completed, ['p1']);
  assert.deepEqual(state.bookmarks, ['short']);
  assert.equal(state.notes.p1, 'A note');
  assert.equal(state.notes.p2.length, 2000);
  assert.equal(state.xp, 12);
  assert.equal(state.theme, 'system');
  assert.equal(state.questionDate, '');
  assert.deepEqual(state.tutorHistory.p1, [{ role: 'user', content: '<img>' }]);
});

test('learning activity dates and tutor ratings are validated during import', () => {
  const state = core.sanitizeState({
    activeDates: ['2025-01-02', '2025-01-02', '2025-02-30', 'not-a-date'],
    lastActiveDate: '2025-01-03',
    tutorRatings: { p1: 'helpful', p2: 'unknown', unknown: 'not_helpful' }
  }, ['p1', 'p2'], ['short']);
  assert.deepEqual(state.activeDates, ['2025-01-02', '2025-01-03']);
  assert.deepEqual(state.tutorRatings, { p1: 'helpful' });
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
