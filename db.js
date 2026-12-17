// Shared Supabase client. If config.js is not filled in, the site runs in guest mode.
window.DB = (function () {
  const cfg = window.SJEC_CONFIG || {};
  const ok = !!(cfg.SUPABASE_URL && cfg.SUPABASE_ANON_KEY &&
    !cfg.SUPABASE_URL.includes('YOUR_') && window.supabase && window.supabase.createClient);
  let client = null;
  try { if (ok) client = window.supabase.createClient(cfg.SUPABASE_URL, cfg.SUPABASE_ANON_KEY); } catch (e) { client = null; }
  return { client, configured: !!client };
})();
