import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.49.1';

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS'
};
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), {
  status,
  headers: { ...cors, 'Content-Type': 'application/json' }
});
const error = (message: string, status: number) => json({ error: message }, status);

function adminClient() {
  const url = Deno.env.get('SUPABASE_URL');
  const key = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (!url || !key) throw new Error('Server database credentials are not configured.');
  return createClient(url, key, { auth: { persistSession: false } });
}

function safePath(value: unknown): value is string {
  if (typeof value !== 'string' || value.length < 1 || value.length > 240) return false;
  const path = value.replaceAll('\\', '/');
  if (path.startsWith('/') || path.split('/').some((part) => !part || part === '.' || part === '..')) return false;
  if (/(^|\/)(\.env(?:\..*)?|id_(?:rsa|ed25519)|.*\.(?:pem|key|p12|pfx))$/i.test(path)) return false;
  if (/(^|\/)(secrets?|credentials?)(\/|\.|$)/i.test(path) || /service[-_]?role/i.test(path)) return false;
  return path === value;
}

async function isAdmin(req: Request) {
  const authorization = req.headers.get('Authorization');
  const url = Deno.env.get('SUPABASE_URL');
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY');
  if (!authorization || !url || !anonKey) return false;

  const userClient = createClient(url, anonKey, {
    global: { headers: { Authorization: authorization } },
    auth: { persistSession: false }
  });
  const { data: { user }, error: authError } = await userClient.auth.getUser();
  if (authError || !user) return false;

  const { data, error: roleError } = await adminClient()
    .from('profiles').select('role').eq('user_id', user.id).maybeSingle();
  return !roleError && data?.role === 'admin';
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  const url = new URL(req.url);
  const route = url.pathname.replace(/\/+$/, '').split('/').pop() || '';

  try {
    const db = adminClient();
    if (req.method === 'GET') {
      if (route === 'all') {
        const { data, error: queryError } = await db
          .from('project_source_files').select('path,content,updated_at').order('path');
        if (queryError) return error('Could not load source files.', 503);
        return json({ files: data ?? [] });
      }

      const path = url.searchParams.get('path');
      if (path !== null) {
        if (!safePath(path)) return error('Invalid or restricted file path.', 400);
        const { data, error: queryError } = await db
          .from('project_source_files').select('path,content,updated_at').eq('path', path).maybeSingle();
        if (queryError) return error('Could not load the source file.', 503);
        if (!data) return error('File not found.', 404);
        return json(data);
      }

      const { data, error: queryError } = await db
        .from('project_source_files').select('path,updated_at').order('path');
      if (queryError) return error('Could not list source files.', 503);
      return json({ files: data ?? [] });
    }

    if (req.method === 'POST') {
      if (!await isAdmin(req)) return error('Admin access required.', 403);
      const raw = await req.text();
      if (raw.length > 5_000_000) return error('Import payload is too large.', 413);
      let body: unknown;
      try { body = JSON.parse(raw); } catch { return error('Invalid JSON body.', 400); }
      const files = (body as { files?: unknown })?.files;
      if (!Array.isArray(files) || files.length < 1 || files.length > 100) {
        return error('Provide between 1 and 100 files.', 400);
      }
      const rows: { path: string; content: string }[] = [];
      for (const file of files) {
        if (!file || typeof file !== 'object' || !safePath(file.path) ||
            typeof file.content !== 'string' || file.content.length > 200_000) {
          return error('Each file must have a safe path and content of at most 200,000 characters.', 400);
        }
        rows.push({ path: file.path, content: file.content });
      }
      const unique = new Set(rows.map((file) => file.path));
      if (unique.size !== rows.length) return error('Duplicate file paths are not allowed.', 400);

      const { error: upsertError } = await db.from('project_source_files').upsert(rows, { onConflict: 'path' });
      if (upsertError) return error('Could not import source files.', 503);
      return json({ imported: rows.length });
    }

    return error('Use GET or POST.', 405);
  } catch (err) {
    console.error('source-api error:', err instanceof Error ? err.message : 'unknown error');
    return error('Source API is not configured or temporarily unavailable.', 503);
  }
});
