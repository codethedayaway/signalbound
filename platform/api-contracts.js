(function initLoopwiseContracts(root) {
  'use strict';

  const actions = new Set([
    'tutor-chat', 'generate-content', 'publish-content', 'process-improvement-job',
    'record-feedback', 'record-learning-events', 'delete-learning-data',
    'get-learning-analytics', 'create-analysis-job', 'delete-account'
  ]);

  function validateRequest(body) {
    if (!body || typeof body !== 'object' || Array.isArray(body)) return { valid: false, error: 'Request body must be an object.' };
    if (typeof body.action !== 'string' || !actions.has(body.action)) return { valid: false, error: 'Unsupported action.' };
    return { valid: true, error: '' };
  }

  root.LOOPWISE_API = { actions: [...actions], validateRequest };
})(window);
