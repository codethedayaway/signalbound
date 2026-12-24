(function initLoopwiseExecution(root) {
  'use strict';

  function createExecutionProvider(provider) {
    if (!provider || typeof provider.execute !== 'function') {
      throw new Error('Execution provider must implement execute(request).');
    }
    return {
      async execute(request) {
        if (!request || typeof request.source !== 'string') throw new Error('Source code is required.');
        if (!['Python', 'JavaScript', 'GDScript'].includes(request.language)) throw new Error('Unsupported language.');
        if (request.source.length > 20000) throw new Error('Source exceeds the execution limit.');
        const result = await provider.execute({
          language: request.language,
          source: request.source,
          stdin: typeof request.stdin === 'string' ? request.stdin.slice(0, 1000) : '',
          timeoutMs: Math.min(Number(request.timeoutMs) || 3000, 10000)
        });
        if (!result || typeof result !== 'object') throw new Error('Execution provider returned an invalid result.');
        return {
          stdout: String(result.stdout || '').slice(0, 10000),
          stderr: String(result.stderr || '').slice(0, 10000),
          timedOut: result.timedOut === true,
          runtime: String(result.runtime || 'unknown').slice(0, 100)
        };
      }
    };
  }

  root.LOOPWISE_EXECUTION = { createExecutionProvider };
})(window);
