(() => {
  const returnTo = `${location.pathname}${location.search}${location.hash}`;
  const signIn = () => location.replace(`/signin.html?next=${encodeURIComponent(returnTo)}`);

  if (!window.LOOPWISE_CONFIG?.supabaseUrl || !window.LOOPWISE_CONFIG?.supabaseAnonKey) {
    signIn();
    return;
  }

  window.addEventListener('loopwise:supabase-client', async event => {
    if (typeof event.detail !== 'function') {
      signIn();
      return;
    }

    try {
      const client = event.detail(window.LOOPWISE_CONFIG.supabaseUrl, window.LOOPWISE_CONFIG.supabaseAnonKey, {
        auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true }
      });
      const { data, error } = await client.auth.getSession();
      if (error || !data.session) {
        signIn();
        return;
      }
      document.documentElement.classList.remove('auth-pending');
    } catch {
      signIn();
    }
  }, { once: true });
})();
