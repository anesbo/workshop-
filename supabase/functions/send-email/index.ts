// Supabase Edge Function: send-email
// Hardened manual admin email sender via Gmail SMTP (Google App Password):
//  - Verifies Supabase Auth JWS/JWT bearer token cryptographically
//  - Verifies caller user_id exists in public.admin_users allowlist (RBAC)
//  - Rate-limits sends per admin user via check_rate_limit RPC
//  - Allows admin to customize sender Gmail address, display name, and App Password
//  - Sends multipart HTML + plain-text email over TLS (smtp.gmail.com:465)
//  - Never logs or persists the admin's App Password

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.49.4';
import nodemailer from 'npm:nodemailer@6.9.16';

const ALLOWED_ORIGINS = (Deno.env.get('ALLOWED_ORIGINS') ?? '*')
  .split(',')
  .map((s) => s.trim())
  .filter(Boolean);

const EMAIL_RE = /^[A-Za-z0-9._%+\-]+@[A-Za-z0-9.\-]+\.[A-Za-z]{2,}$/;

function buildCorsHeaders(origin: string | null) {
  const allowOrigin =
    ALLOWED_ORIGINS.includes('*') || (origin && ALLOWED_ORIGINS.includes(origin))
      ? origin ?? '*'
      : ALLOWED_ORIGINS[0] ?? 'null';
  return {
    'Access-Control-Allow-Origin': allowOrigin,
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'DENY',
    'Cache-Control': 'no-store',
  };
}

function jsonRes(body: unknown, status: number, corsHeaders: Record<string, string>) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

function cleanHeaderText(val: unknown, maxLen: number): string {
  if (typeof val !== 'string') return '';
  return val.replace(/[\r\n\u0000-\u001F\u007F]/g, ' ').trim().slice(0, maxLen);
}

Deno.serve(async (req: Request) => {
  const origin = req.headers.get('origin');
  const headers = buildCorsHeaders(origin);

  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers });
  }

  if (req.method !== 'POST') {
    return jsonRes({ error: 'Method not allowed' }, 405, headers);
  }

  const contentLength = Number(req.headers.get('content-length') ?? '0');
  if (contentLength > 4_000_000) {
    return jsonRes({ error: 'Email payload too large (max 4 MB)' }, 413, headers);
  }

  const authHeader = req.headers.get('authorization');
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return jsonRes({ error: 'Missing admin authentication token' }, 401, headers);
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY')!;
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;

  // 1. Validate JWT against Supabase Auth
  const authClient = createClient(supabaseUrl, anonKey, {
    global: { headers: { Authorization: authHeader } },
  });
  const { data: userData, error: userError } = await authClient.auth.getUser();
  if (userError || !userData.user) {
    return jsonRes({ error: 'Invalid or expired admin session' }, 401, headers);
  }

  const adminClient = createClient(supabaseUrl, serviceKey);

  // 2. Verify RBAC admin_users allowlist
  const { data: adminRow } = await adminClient
    .from('admin_users')
    .select('user_id, role')
    .eq('user_id', userData.user.id)
    .maybeSingle();

  if (!adminRow) {
    return jsonRes({ error: 'Forbidden: Admin privileges required' }, 403, headers);
  }

  // 3. Anti-abuse rate limit (max 45 emails per 60s per admin)
  const { data: allowed } = await adminClient.rpc('check_rate_limit', {
    p_key_hash: `mail:${userData.user.id}`,
    p_max_requests: 45,
    p_window_seconds: 60,
  });

  if (allowed === false) {
    return jsonRes(
      { error: 'Sending too fast. Increase the delay between emails and retry in a minute.' },
      429,
      headers,
    );
  }

  let body: Record<string, unknown>;
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    return jsonRes({ error: 'Malformed JSON body' }, 400, headers);
  }

  const to = cleanHeaderText(body.to, 160).toLowerCase();
  const subject = cleanHeaderText(body.subject, 200);
  const html = typeof body.html === 'string' ? body.html.slice(0, 120_000) : '';
  const text = typeof body.text === 'string' ? body.text.slice(0, 40_000) : '';
  const senderName = cleanHeaderText(body.senderName, 80) || 'Esperanza Club';

  // Custom sender email & App Password from Admin Email Studio (with optional server fallback)
  const senderEmail = (
    cleanHeaderText(body.senderEmail, 160) || (Deno.env.get('GMAIL_USER') ?? '')
  ).toLowerCase();
  const rawAppPassword =
    typeof body.appPassword === 'string' && body.appPassword.trim().length > 0
      ? body.appPassword
      : Deno.env.get('GMAIL_APP_PASSWORD') ?? '';
  const appPassword = rawAppPassword.replace(/\s+/g, '');

  if (!EMAIL_RE.test(to)) {
    return jsonRes({ error: 'Invalid recipient email address' }, 400, headers);
  }
  if (!EMAIL_RE.test(senderEmail)) {
    return jsonRes({ error: 'Enter a valid sender Gmail address' }, 400, headers);
  }
  if (appPassword.length < 12) {
    return jsonRes(
      { error: 'Enter a valid 16-character Google App Password (with 2-Step Verification enabled)' },
      400,
      headers,
    );
  }
  if (!subject || !html) {
    return jsonRes({ error: 'Email subject and content are required' }, 400, headers);
  }

  const safeFromName = senderName.replace(/["\\]/g, '');

  // Optional base64 attachments (e.g. personalized workshop certificate JPEG/PNG)
  const rawAttachments = Array.isArray(body.attachments) ? body.attachments : [];
  const safeAttachments: Array<{
    filename: string;
    content: string;
    encoding: 'base64';
    contentType: string;
  }> = [];

  for (const item of rawAttachments.slice(0, 2)) {
    if (!item || typeof item !== 'object') continue;
    const rec = item as Record<string, unknown>;
    const rawName = cleanHeaderText(rec.filename, 120).replace(/[^A-Za-z0-9._-]/g, '_');
    const contentBase64 = typeof rec.contentBase64 === 'string' ? rec.contentBase64 : '';
    const contentType =
      rec.contentType === 'image/png' || rec.contentType === 'image/jpeg'
        ? rec.contentType
        : 'image/jpeg';

    if (rawName && contentBase64.length > 0 && contentBase64.length <= 3_500_000) {
      safeAttachments.push({
        filename: rawName,
        content: contentBase64,
        encoding: 'base64',
        contentType,
      });
    }
  }

  try {
    const transporter = nodemailer.createTransport({
      host: 'smtp.gmail.com',
      port: 465,
      secure: true,
      auth: {
        user: senderEmail,
        pass: appPassword,
      },
      connectionTimeout: 15_000,
      greetingTimeout: 12_000,
      socketTimeout: 20_000,
    });

    const info = await transporter.sendMail({
      from: `"${safeFromName}" <${senderEmail}>`,
      replyTo: senderEmail,
      to,
      subject,
      text: text || subject,
      html,
      attachments: safeAttachments.length > 0 ? safeAttachments : undefined,
    });

    // Audit log (NEVER logs appPassword or full email body)
    await adminClient.from('security_audit_logs').insert({
      event_type: 'admin_email_sent',
      actor_id: userData.user.id,
      metadata: {
        to,
        from: senderEmail,
        subject,
        attachments_count: safeAttachments.length,
        message_id: info.messageId ?? null,
      },
    });

    return jsonRes({ ok: true, messageId: info.messageId ?? null }, 200, headers);
  } catch (err) {
    const rawMsg = err instanceof Error ? err.message : String(err);
    const isAuthErr =
      rawMsg.includes('535') ||
      rawMsg.toLowerCase().includes('username and password not accepted') ||
      rawMsg.toLowerCase().includes('invalid login') ||
      rawMsg.toLowerCase().includes('application-specific password');

    const friendlyError = isAuthErr
      ? 'Gmail rejected login. Make sure 2-Step Verification is ON and use a 16-character Google App Password (not your regular Gmail password).'
      : `SMTP send failed: ${rawMsg.slice(0, 180)}`;

    return jsonRes({ error: friendlyError }, 502, headers);
  }
});
