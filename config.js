// Browser-safe Supabase project settings. The anon/publishable key is public by design;
// secure every table with RLS. Never place a service-role key or Groq secret here.
window.LOOPWISE_CONFIG = {
  supabaseUrl: 'https://napvkedbmshgbfmozieh.supabase.co',
  supabaseAnonKey: 'sb_publishable__btmT35-BiV3wGdJNS2R6A_h2azcrQV',
  // Add the Turnstile site key here; keep its secret key in Supabase Auth settings.
  turnstileSiteKey: '0x4AAAAAAG8s2wfneC9ZCeTE'
};
