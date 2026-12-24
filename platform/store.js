(function initLoopwiseStore(root) {
  'use strict';

  function createStore(initialState, persist = null) {
    let state = structuredClone(initialState);
    const listeners = new Set();
    return {
      getState() { return state; },
      setState(updater) {
        const next = typeof updater === 'function' ? updater(state) : updater;
        if (!next || typeof next !== 'object') throw new Error('State must be an object.');
        state = next;
        persist?.(state);
        listeners.forEach(listener => listener(state));
        return state;
      },
      subscribe(listener) {
        listeners.add(listener);
        return () => listeners.delete(listener);
      }
    };
  }

  root.LOOPWISE_STORE = { createStore };
})(window);
