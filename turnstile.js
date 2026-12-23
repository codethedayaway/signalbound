(() => {
  let scriptPromise;
  const instances = new WeakMap();

  function loadTurnstile() {
    if (window.turnstile) return Promise.resolve(window.turnstile);
    if (!scriptPromise) {
      scriptPromise = new Promise((resolve, reject) => {
        const script = document.createElement('script');
        script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
        script.async = true;
        script.defer = true;
        script.onload = () => window.turnstile
          ? resolve(window.turnstile)
          : reject(new Error('The security check could not load. Please refresh and try again.'));
        script.onerror = () => reject(new Error('The security check could not load. Please check your connection and try again.'));
        document.head.append(script);
      });
    }
    return scriptPromise;
  }

  async function mount(container, siteKey) {
    if (!siteKey) return null;
    const current = instances.get(container);
    if (current?.widgetId !== undefined) return current;
    if (current?.mounting) return current.mounting;

    const state = current || { token: null };
    state.mounting = (async () => {
      const turnstile = await loadTurnstile();
      state.widgetId = turnstile.render(container, {
        sitekey: siteKey,
        callback: token => { state.token = token; },
        'expired-callback': () => { state.token = null; },
        'error-callback': () => { state.token = null; }
      });
      return state;
    })();
    instances.set(container, state);
    try {
      return await state.mounting;
    } finally {
      state.mounting = null;
    }
  }

  window.TurnstileCaptcha = {
    async getToken(container) {
      const siteKey = window.LOOPWISE_CONFIG?.turnstileSiteKey;
      if (!siteKey) return null;
      const state = await mount(container, siteKey);
      if (!state.token) throw new Error('Complete the security check before continuing.');
      return state.token;
    },
    async mount(container) {
      return mount(container, window.LOOPWISE_CONFIG?.turnstileSiteKey);
    },
    reset(container) {
      const state = instances.get(container);
      if (!state) return;
      state.token = null;
      if (state.widgetId !== undefined && window.turnstile) window.turnstile.reset(state.widgetId);
    }
  };
})();
