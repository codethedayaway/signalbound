// Keep the optional Supabase module separate from the main app script so a module
// loading issue cannot prevent the learner interface from starting.
(async function loadSupabaseClient() {
  try {
    const {
      createClient
    } = await import('https://esm.sh/@supabase/supabase-js@2');
    window.dispatchEvent(new CustomEvent('loopwise:supabase-client', {
      detail: createClient
    }));
  } catch (error) {
    console.warn('Supabase client could not load; account services are unavailable.', error);
    window.dispatchEvent(new CustomEvent('loopwise:supabase-client', {
      detail: null
    }));
  }
})();
