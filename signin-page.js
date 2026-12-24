(() => {
  const $ = selector => document.querySelector(selector);
  const params = new URLSearchParams(location.search);
  let client = null;
  let mode = 'signin';
  let redirecting = false;

  function returnPath() {
    const requested = params.get('next') || '/game.html';
    try {
      const url = new URL(requested, location.origin);
      return url.origin === location.origin ? `${url.pathname}${url.search}${url.hash}` : '/game.html';
    } catch {
      return '/game.html';
    }
  }

  function goToDestination() {
    if (redirecting) return;
    redirecting = true;
    location.replace(returnPath());
  }

  function setMode(nextMode) {
    mode = nextMode;
    const signup = mode === 'signup';
    $('#signin-name-wrap').hidden = !signup;
    $('#signin-password').autocomplete = signup ? 'new-password' : 'current-password';
    $('#signin-title').textContent = signup ? 'Create your account' : 'Welcome back';
    $('#signin-submit').textContent = signup ? 'Create account' : 'Sign in';
    $('#signin-switch').textContent = signup ? 'I already have an account' : 'Create an account';
    $('#signin-message').textContent = '';
  }

  $('#signin-switch').addEventListener('click', () => setMode(mode === 'signin' ? 'signup' : 'signin'));
  if (params.get('mode') === 'signup') setMode('signup');
  window.TurnstileCaptcha?.mount($('#signin-captcha')).catch(error => {
    $('#signin-message').textContent = error.message;
  });
  $('#signin-form').addEventListener('submit', async event => {
    event.preventDefault();
    if (!client) {
      $('#signin-message').textContent = 'Account sign-in is unavailable until Supabase is configured.';
      return;
    }
    const email = $('#signin-email').value.trim();
    const password = $('#signin-password').value;
    const submit = $('#signin-submit');
    submit.disabled = true;
    $('#signin-message').textContent = 'Please wait…';
    const captchaContainer = $('#signin-captcha');
    try {
      const captchaToken = await window.TurnstileCaptcha?.getToken(captchaContainer) ?? null;
      const result = mode === 'signup'
        ? await client.auth.signUp({
            email,
            password,
            options: {
              data: { display_name: $('#signin-name').value.trim().slice(0, 50) },
              emailRedirectTo: `${location.origin}${returnPath()}`,
              ...(captchaToken ? { captchaToken } : {})
            }
          })
        : await client.auth.signInWithPassword({
            email,
            password,
            options: captchaToken ? { captchaToken } : undefined
          });
      if (result.error) throw result.error;
      if (mode === 'signup' && !result.data.session) {
        $('#signin-message').textContent = 'Account created. Verify your email, then sign in to continue.';
        return;
      }
      $('#signin-message').textContent = 'Signed in. Taking you back…';
      goToDestination();
    } catch (error) {
      $('#signin-message').textContent = error.message || 'Could not sign in. Check your details and try again.';
    } finally {
      window.TurnstileCaptcha?.reset(captchaContainer);
      submit.disabled = false;
    }
  });

  if (!window.LOOPWISE_CONFIG?.supabaseUrl || !window.LOOPWISE_CONFIG?.supabaseAnonKey) {
    $('#signin-message').textContent = 'Add the Supabase URL and anon key in config.js to enable account sign-in.';
    return;
  }

  window.addEventListener('loopwise:supabase-client', async event => {
    if (typeof event.detail !== 'function') {
      $('#signin-message').textContent = 'Account services could not load. Please try again later.';
      return;
    }
    try {
      client = event.detail(window.LOOPWISE_CONFIG.supabaseUrl, window.LOOPWISE_CONFIG.supabaseAnonKey, {
        auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true }
      });
      const { data, error } = await client.auth.getSession();
      if (error) throw error;
      if (data.session) goToDestination();
    } catch (error) {
      $('#signin-message').textContent = error.message || 'Could not initialize account services.';
    }
  }, { once: true });
})();
