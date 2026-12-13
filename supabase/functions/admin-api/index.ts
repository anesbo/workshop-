// Supabase Edge Function: admin-api
// Hardened Admin Dashboard API:
//  - Verifies Supabase Auth JWS/JWT bearer token cryptographically
//  - Verifies user_id is in public.admin_users allowlist (RBAC)
//  - Rate-limits admin requests per IP/user
//  - Supports filtered listing, payment status update, and deletion with audit logging

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.49.4';

const ALLOWED_ORIGINS = (Deno.env.get('ALLOWED_ORIGINS') ?? '*')
  .split(',')
  .map((s) => s.trim())
  .filter(Boolean);

function buildCorsHeaders(origin: string | null) {
  const allowOrigin =
    ALLOWED_ORIGINS.includes('*') || (origin && ALLOWED_ORIGINS.includes(origin))
      ? origin ?? '*'
      : ALLOWED_ORIGINS[0] ?? 'null';
  return {
    'Access-Control-Allow-Origin': allowOrigin,
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    'Access-Control-Allow-Methods': 'GET, PATCH, DELETE, OPTIONS',
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'DENY',
    'Cache-Control': 'no-store',
  };
}

Deno.serve(async (req: Request) => {
  const origin = req.headers.get('origin');
  const headers = buildCorsHeaders(origin);

  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers });
  }

  const authHeader = req.headers.get('authorization');
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return new Response(JSON.stringify({ error: 'Missing bearer JWS token' }), {
      status: 401,
      headers: { ...headers, 'Content-Type': 'application/json' },
    });
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY')!;
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;

  // Validate JWT against Supabase Auth
  const authClient = createClient(supabaseUrl, anonKey, {
    global: { headers: { Authorization: authHeader } },
  });
  const { data: userData, error: userError } = await authClient.auth.getUser();
  if (userError || !userData.user) {
    return new Response(JSON.stringify({ error: 'Invalid or expired JWS session' }), {
      status: 401,
      headers: { ...headers, 'Content-Type': 'application/json' },
    });
  }

  const adminClient = createClient(supabaseUrl, serviceKey);

  // RBAC check against admin_users allowlist
  const { data: adminRow } = await adminClient
    .from('admin_users')
    .select('user_id, role')
    .eq('user_id', userData.user.id)
    .maybeSingle();

  if (!adminRow) {
    return new Response(JSON.stringify({ error: 'Forbidden: Admin privileges required' }), {
      status: 403,
      headers: { ...headers, 'Content-Type': 'application/json' },
    });
  }

  // Rate-limit admin actions (60 req/min per admin user)
  const { data: allowed } = await adminClient.rpc('check_rate_limit', {
    p_key_hash: `adm:${userData.user.id}`,
    p_max_requests: 60,
    p_window_seconds: 60,
  });

  if (allowed === false) {
    return new Response(JSON.stringify({ error: 'Admin rate limit exceeded' }), {
      status: 429,
      headers: { ...headers, 'Content-Type': 'application/json' },
    });
  }

  const url = new URL(req.url);

  if (req.method === 'GET') {
    let query = adminClient
      .from('registrations')
      .select('id, registration_code, first_name, last_name, specialty, email, workshop_id, attendance_day, wants_lunch, lunch_fee_da, payment_status, preferred_language, created_at')
      .order('created_at', { ascending: false });

    const workshop = url.searchParams.get('workshop');
    const day = url.searchParams.get('day');
    const lunch = url.searchParams.get('lunch');

    if (workshop && workshop !== 'all') query = query.eq('workshop_id', workshop);
    if (day && day !== 'all') query = query.eq('attendance_day', day);
    if (lunch === 'true') query = query.eq('wants_lunch', true);
    if (lunch === 'false') query = query.eq('wants_lunch', false);

    const { data, error } = await query;
    if (error) {
      return new Response(JSON.stringify({ error: error.message }), {
        status: 500,
        headers: { ...headers, 'Content-Type': 'application/json' },
      });
    }
    return new Response(JSON.stringify({ registrations: data }), {
      status: 200,
      headers: { ...headers, 'Content-Type': 'application/json' },
    });
  }

  if (req.method === 'PATCH') {
    const body = await req.json();
    const { id, payment_status } = body;
    if (!id || !['pay_on_arrival', 'paid', 'waived'].includes(payment_status)) {
      return new Response(JSON.stringify({ error: 'Invalid update payload' }), {
        status: 400,
        headers: { ...headers, 'Content-Type': 'application/json' },
      });
    }
    const { data, error } = await adminClient
      .from('registrations')
      .update({ payment_status })
      .eq('id', id)
      .select()
      .single();

    if (error) {
      return new Response(JSON.stringify({ error: error.message }), {
        status: 500,
        headers: { ...headers, 'Content-Type': 'application/json' },
      });
    }
    await adminClient.from('security_audit_logs').insert({
      event_type: 'admin_update_payment',
      actor_id: userData.user.id,
      metadata: { registration_id: id, payment_status },
    });
    return new Response(JSON.stringify({ registration: data }), {
      status: 200,
      headers: { ...headers, 'Content-Type': 'application/json' },
    });
  }

  if (req.method === 'DELETE') {
    const id = url.searchParams.get('id');
    if (!id) {
      return new Response(JSON.stringify({ error: 'Missing registration id' }), {
        status: 400,
        headers: { ...headers, 'Content-Type': 'application/json' },
      });
    }
    const { error } = await adminClient.from('registrations').delete().eq('id', id);
    if (error) {
      return new Response(JSON.stringify({ error: error.message }), {
        status: 500,
        headers: { ...headers, 'Content-Type': 'application/json' },
      });
    }
    await adminClient.from('security_audit_logs').insert({
      event_type: 'admin_delete_registration',
      actor_id: userData.user.id,
      metadata: { registration_id: id },
    });
    return new Response(JSON.stringify({ deleted: id }), {
      status: 200,
      headers: { ...headers, 'Content-Type': 'application/json' },
    });
  }

  return new Response(JSON.stringify({ error: 'Method not allowed' }), {
    status: 405,
    headers: { ...headers, 'Content-Type': 'application/json' },
  });
});
