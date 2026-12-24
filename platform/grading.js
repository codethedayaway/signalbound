(function initGrading(root) {
  'use strict';

  function normalizeSource(value) {
    return String(value).toLowerCase().replace(/\s+/g, '').replace(/[;"']/g, '');
  }

  function gradeSource(actual, expected) {
    const normalizedActual = normalizeSource(actual);
    const normalizedExpected = normalizeSource(expected);
    if (!normalizedActual || !normalizedExpected) return { passed: false, score: 0, reason: 'Source is empty.' };
    if (normalizedActual === normalizedExpected) return { passed: true, score: 100, reason: 'Exact source match.' };
    if (normalizedActual.includes(normalizedExpected)) return { passed: true, score: 92, reason: 'Expected pattern found.' };
    return { passed: false, score: 0, reason: 'Expected pattern not found.' };
  }

  root.LOOPWISE_GRADING = { normalizeSource, gradeSource };
})(window);
