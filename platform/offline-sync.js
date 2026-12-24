(function initLoopwiseOfflineSync(root) {
  'use strict';

  function createOfflineQueue(storageKey = 'loopwise.sync.queue') {
    const read = () => {
      try { return JSON.parse(localStorage.getItem(storageKey) || '[]'); }
      catch { return []; }
    };
    const write = queue => {
      localStorage.setItem(storageKey, JSON.stringify(queue));
    };
    return {
      enqueue(operation) {
        if (!operation || typeof operation !== 'object') throw new Error('Invalid sync operation.');
        const queue = read();
        queue.push({ id: crypto.randomUUID?.() || String(Date.now()), ...operation, queuedAt: new Date().toISOString() });
        write(queue);
        return queue;
      },
      drain(handler) {
        if (typeof handler !== 'function') throw new Error('A sync handler is required.');
        return this.flush(handler);
      },
      async flush(handler) {
        const queue = read();
        const remaining = [];
        for (const operation of queue) {
          try { await handler(operation); }
          catch { remaining.push(operation); }
        }
        write(remaining);
        return remaining;
      },
      count() { return read().length; }
    };
  }

  root.LOOPWISE_OFFLINE = { createOfflineQueue };
})(window);
