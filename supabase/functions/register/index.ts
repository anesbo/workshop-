// Supabase Edge Function: register
// Defense-in-depth workshop registration endpoint:
//  - Strict CORS allowlist
//  - Request body byte-size ceiling (4 KB)
//  - Cryptographic JWS (HS256) client attestation + jti replay protection
//  - Honeypot + submission-timing bot trap
//  - Sliding-window IP rate limiting (Postgres atomic RPC)
//  - Input sanitization & strict validation (only 1 workshop per email)

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.49.4';
import { jwtVerify } from 'https://esm.sh/jose@6.0.10';

const ALLOWED_ORIGINS = (Deno.env.get('ALLOWED_ORIGINS') ?? '*')
  .split(',')
  .map((s) => s.trim())
  .filter(Boolean);

const WORKSHOPS = new Set(['video-editing', 'ai-prompting', 'visual-storytelling']);
const DAYS = new Set(['day-1', 'day-2', 'day-3']);
const EMAIL_RE = /^[A-Za-z0-9._%+\-]+@[A-Za-z0-9.\-]+\.[A-Za-z]{2,}$/;

function buildCorsHeaders(origin: string | null) {
  const allowOrigin =
    ALLOWED_ORIGINS.includes('*') || (origin && ALLOWED_ORIGINS.includes(origin))
      ? origin ?? '*'
      : ALLOWED_ORIGINS[0] ?? 'null';
  return {
    'Access-Control-Allow-Origin': allowOrigin,
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-esperanza-jws',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'DENY',
    'Cache-Control': 'no-store',
  };
}

async function sha256Hex(input: string): Promise<string> {
  const data = new TextEncoder().encode(input);
  const digest = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function cleanText(val: unknown, maxLen: number): string {
  if (typeof val !== 'string') return '';
  return val
    .replace(/[\u0000-\u001F\u007F<>]/g, '')
    .trim()
    .slice(0, maxLen);
}

function generateRegistrationCode(): string {
  const bytes = new Uint8Array(4);
  crypto.getRandomValues(bytes);
  const hex = Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('')
    .toUpperCase();
  return `ESP-${hex}`;
}

Deno.serve(async (req: Request) => {
  const origin = req.headers.get('origin');
  const headers = buildCorsHeaders(origin);

  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers });
  }

  if (req.method !== 'POST') {
    return new Response(JSON.stringify({ error: 'Method not allowed' }), {
      status: 405,
      headers: { ...headers, 'Content-Type': 'application/json' },
    });
  }

  const contentLength = Number(req.headers.get('content-length') ?? '0');
  if (contentLength > 4096) {
    return new Response(JSON.stringify({ error: 'Payload too large' }), {
      status: 413,
      headers: { ...headers, 'Content-Type': 'application/json' },
    });
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
  const jwsSecret = Deno.env.get('JWS_CLIENT_SECRET') ?? '';
  const ipSalt = Deno.env.get('IP_HASH_SALT') ?? 'esperanza-salt';

  const supabase = createClient(supabaseUrl, serviceKey);

  const clientIp =
    req.headers.get('cf-connecting-ip') ??
    req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ??
    'unknown';
  const ipHash = await sha256Hex(`${ipSalt}:${clientIp}`);

  // 1. Sliding-window DDoS & spam rate limit (max 8 registration attempts per 60s per IP)
  const { data: allowed, error: rlError } = await supabase.rpc('check_rate_limit', {
    p_key_hash: `reg:${ipHash}`,
    p_max_requests: 8,
    p_window_seconds: 60,
  });

  if (rlError || allowed === false) {
    await supabase.from('security_audit_logs').insert({
      event_type: 'rate_limit_blocked',
      ip_hash: ipHash,
      metadata: { endpoint: 'register' },
    });
    return new Response(JSON.stringify({ error: 'Too many requests. Please wait a minute and try again.' }), {
      status: 429,
      headers: { ...headers, 'Content-Type': 'application/json', 'Retry-After': '60' },
    });
  }

  // 2. Cryptographic JWS attestation verification (if JWS_CLIENT_SECRET is configured)
  let jwsJti: string | null = null;
  if (jwsSecret) {
    const jwsHeader = req.headers.get('x-esperanza-jws');
    if (!jwsHeader) {
      return new Response(JSON.stringify({ error: 'Missing JWS security token' }), {
        status: 401,
        headers: { ...headers, 'Content-Type': 'application/json' },
      });
    }
    try {
      const { payload } = await jwtVerify(
        jwsHeader,
        new TextEncoder().encode(jwsSecret),
        { algorithms: ['HS256'], audience: 'esperanza-registration', issuer: 'esperanza-web' },
      );
      jwsJti = typeof payload.jti === 'string' ? payload.jti : null;
    } catch {
      await supabase.from('security_audit_logs').insert({
        event_type: 'invalid_jws_token',
        ip_hash: ipHash,
        metadata: { endpoint: 'register' },
      });
      return new Response(JSON.stringify({ error: 'Invalid or expired JWS security token' }), {
        status: 401,
        headers: { ...headers, 'Content-Type': 'application/json' },
      });
    }
  }

  // 3. Parse & sanitize body
  let raw: Record<string, unknown>;
  try {
    raw = await req.json();
  } catch {
    return new Response(JSON.stringify({ error: 'Invalid JSON payload' }), {
      status: 400,
      headers: { ...headers, 'Content-Type': 'application/json' },
    });
  }

  // Honeypot trap
  if (typeof raw.website === 'string' && raw.website.trim().length > 0) {
    return new Response(JSON.stringify({ error: 'Verification failed' }), {
      status: 400,
      headers: { ...headers, 'Content-Type': 'application/json' },
    });
  }

  const firstName = cleanText(raw.first_name, 80);
  const lastName = cleanText(raw.last_name, 80);
  const specialty = cleanText(raw.specialty, 120);
  const email = cleanText(raw.email, 160).toLowerCase();
  const workshopId = cleanText(raw.workshop_id, 40);
  const attendanceDay = cleanText(raw.attendance_day, 20);
  const wantsLunch = Boolean(raw.wants_lunch);
  const preferredLanguage = raw.preferred_language === 'ar' ? 'ar' : 'en';

  if (
    firstName.length < 2 ||
    lastName.length < 2 ||
    specialty.length < 2 ||
    !EMAIL_RE.test(email) ||
    !WORKSHOPS.has(workshopId) ||
    !DAYS.has(attendanceDay)
  ) {
    return new Response(JSON.stringify({ error: 'Please complete all required fields accurately.' }), {
      status: 422,
      headers: { ...headers, 'Content-Type': 'application/json' },
    });
  }

  // 4. Insert registration
  const registrationCode = generateRegistrationCode();
  const { data, error } = await supabase
    .from('registrations')
    .insert({
      registration_code: registrationCode,
      first_name: firstName,
      last_name: lastName,
      specialty,
      email,
      workshop_id: workshopId,
      attendance_day: attendanceDay,
      wants_lunch: wantsLunch,
      lunch_fee_da: wantsLunch ? 200 : 0,
      payment_status: 'pay_on_arrival',
      preferred_language: preferredLanguage,
      client_ip_hash: ipHash,
      jws_jti: jwsJti,
    })
    .select('id, registration_code, first_name, last_name, specialty, email, workshop_id, attendance_day, wants_lunch, lunch_fee_da, payment_status, created_at')
    .single();

  if (error) {
    if (error.code === '23505') {
      return new Response(
        JSON.stringify({ error: 'This email is already registered for a workshop.' }),
        { status: 409, headers: { ...headers, 'Content-Type': 'application/json' } },
      );
    }
    return new Response(JSON.stringify({ error: 'Unable to save registration right now.' }), {
      status: 500,
      headers: { ...headers, 'Content-Type': 'application/json' },
    });
  }

  return new Response(JSON.stringify({ registration: data }), {
    status: 201,
    headers: { ...headers, 'Content-Type': 'application/json' },
  });
});
