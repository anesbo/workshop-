import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import {
  LUNCH_PRICE_DA,
  type PaymentStatus,
  type RegistrationPayload,
  type RegistrationRecord,
} from '../types/workshop';
import {
  checkClientThrottle,
  createRegistrationJws,
  registrationSchema,
} from './security';

const SUPABASE_URL = (import.meta.env.SUPABASE_URL || import.meta.env.VITE_SUPABASE_URL) as
  | string
  | undefined;
const SUPABASE_ANON_KEY = (import.meta.env.SUPABASE_ANON_KEY ||
  import.meta.env.VITE_SUPABASE_ANON_KEY) as string | undefined;

export const isSupabaseConfigured = Boolean(
  SUPABASE_URL &&
    SUPABASE_ANON_KEY &&
    !SUPABASE_URL.includes('YOUR_PROJECT_REF') &&
    !SUPABASE_ANON_KEY.includes('YOUR_SUPABASE_ANON_KEY'),
);

export const supabase: SupabaseClient | null = isSupabaseConfigured
  ? createClient(SUPABASE_URL!, SUPABASE_ANON_KEY!, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: false,
      },
    })
  : null;

function generateLocalCode(): string {
  const bytes = new Uint8Array(4);
  crypto.getRandomValues(bytes);
  return (
    'ESP-' +
    Array.from(bytes)
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('')
      .toUpperCase()
  );
}

/**
 * Public workshop registration handler.
 * Uses JWS cryptographic token + rate limiting + Edge Function (fallback to RLS insert).
 */
export async function submitRegistration(
  rawPayload: RegistrationPayload,
): Promise<{ data?: RegistrationRecord; error?: string }> {
  const throttle = checkClientThrottle();
  if (!throttle.allowed) {
    return {
      error: `Too many submission attempts. Please wait ${throttle.retryAfterSec}s.`,
    };
  }

  const parsed = registrationSchema.safeParse(rawPayload);
  if (!parsed.success) {
    return { error: 'Please verify all required fields before submitting.' };
  }

  if (!isSupabaseConfigured || !supabase) {
    return { error: 'Database is not configured. Missing SUPABASE_URL or SUPABASE_ANON_KEY.' };
  }

  const clean = parsed.data;
  const jwsToken = await createRegistrationJws(clean);

  // Prefer hardened Edge Function `register` (rate-limit + JWS verification)
  try {
    const fnResponse = await fetch(`${SUPABASE_URL}/functions/v1/register`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        apikey: SUPABASE_ANON_KEY!,
        'x-esperanza-jws': jwsToken,
      },
      body: JSON.stringify(clean),
    });

    if (fnResponse.ok) {
      const json = (await fnResponse.json()) as { registration: RegistrationRecord };
      return { data: json.registration };
    }

    if (fnResponse.status >= 400 && fnResponse.status < 500 && fnResponse.status !== 404) {
      const errJson = (await fnResponse.json().catch(() => ({}))) as { error?: string };
      return { error: errJson.error ?? 'Registration could not be completed.' };
    }
  } catch {
    // Fallback below if Edge Function is temporarily unreachable
  }

  // Fallback: Direct RLS-protected insert (enforces DB CHECK constraints & unique email)
  const registrationCode = generateLocalCode();
  const { data, error } = await supabase
    .from('registrations')
    .insert({
      registration_code: registrationCode,
      first_name: clean.first_name,
      last_name: clean.last_name,
      specialty: clean.specialty,
      email: clean.email,
      workshop_id: clean.workshop_id,
      attendance_day: clean.attendance_day,
      wants_lunch: clean.wants_lunch,
      lunch_fee_da: clean.wants_lunch ? LUNCH_PRICE_DA : 0,
      payment_status: 'pay_on_arrival',
      preferred_language: clean.preferred_language,
    })
    .select()
    .single();

  if (error) {
    if (error.code === '23505') {
      return { error: 'This email is already registered for a workshop.' };
    }
    return { error: error.message };
  }
  return { data: data as RegistrationRecord };
}

// --- Admin Authentication & Data Access (Live Supabase Only) ---

export async function getAdminSession(): Promise<{ email: string } | null> {
  if (!isSupabaseConfigured || !supabase) return null;

  const { data } = await supabase.auth.getSession();
  const user = data.session?.user;
  if (!user) return null;
  const { data: adminRow } = await supabase
    .from('admin_users')
    .select('email')
    .eq('user_id', user.id)
    .maybeSingle();
  if (!adminRow) return null;
  return { email: user.email ?? adminRow.email };
}

export async function signInAdmin(
  email: string,
  password: string,
): Promise<{ email?: string; error?: string }> {
  const cleanEmail = email.trim().toLowerCase();

  if (!isSupabaseConfigured || !supabase) {
    return { error: 'Database is not configured. Missing SUPABASE_URL or SUPABASE_ANON_KEY.' };
  }

  const { data, error } = await supabase.auth.signInWithPassword({
    email: cleanEmail,
    password,
  });
  if (error || !data.user) {
    return { error: error?.message ?? 'Authentication failed' };
  }

  const { data: adminRow, error: adminErr } = await supabase
    .from('admin_users')
    .select('user_id')
    .eq('user_id', data.user.id)
    .maybeSingle();

  if (adminErr) {
    await supabase.auth.signOut();
    return { error: `Admin check failed: ${adminErr.message}` };
  }

  if (!adminRow) {
    await supabase.auth.signOut();
    return { error: 'Signed in, but this user UUID is not in public.admin_users yet.' };
  }

  return { email: data.user.email ?? cleanEmail };
}

export async function signOutAdmin(): Promise<void> {
  if (isSupabaseConfigured && supabase) {
    await supabase.auth.signOut();
  }
}

export async function fetchAllRegistrations(): Promise<{
  data: RegistrationRecord[];
  error?: string;
}> {
  if (!isSupabaseConfigured || !supabase) {
    return { data: [], error: 'Database is not configured.' };
  }

  const { data: sessionData } = await supabase.auth.getSession();
  const token = sessionData.session?.access_token;
  if (!token) return { data: [], error: 'Not authenticated' };

  try {
    const res = await fetch(`${SUPABASE_URL}/functions/v1/admin-api`, {
      headers: {
        Authorization: `Bearer ${token}`,
        apikey: SUPABASE_ANON_KEY!,
      },
    });
    if (res.ok) {
      const json = (await res.json()) as { registrations: RegistrationRecord[] };
      return { data: json.registrations };
    }
  } catch {
    // Fallback to direct RLS-authorized select
  }

  const { data, error } = await supabase
    .from('registrations')
    .select('*')
    .order('created_at', { ascending: false });

  if (error) return { data: [], error: error.message };
  return { data: (data ?? []) as RegistrationRecord[] };
}

export async function updatePaymentStatus(
  id: string,
  payment_status: PaymentStatus,
): Promise<{ error?: string }> {
  if (!isSupabaseConfigured || !supabase) return { error: 'Database is not configured.' };
  const { error } = await supabase
    .from('registrations')
    .update({ payment_status })
    .eq('id', id);
  if (error) return { error: error.message };
  return {};
}

export async function deleteRegistration(id: string): Promise<{ error?: string }> {
  if (!isSupabaseConfigured || !supabase) return { error: 'Database is not configured.' };
  const { error } = await supabase.from('registrations').delete().eq('id', id);
  if (error) return { error: error.message };
  return {};
}

export async function restoreRegistration(record: RegistrationRecord): Promise<void> {
  if (!isSupabaseConfigured || !supabase) return;
  await supabase.from('registrations').insert({
    id: record.id,
    registration_code: record.registration_code,
    first_name: record.first_name,
    last_name: record.last_name,
    specialty: record.specialty,
    email: record.email,
    workshop_id: record.workshop_id,
    attendance_day: record.attendance_day,
    wants_lunch: record.wants_lunch,
    lunch_fee_da: record.lunch_fee_da,
    payment_status: record.payment_status,
    preferred_language: record.preferred_language,
  });
}

export interface EmailAttachmentPayload {
  filename: string;
  contentBase64: string;
  contentType: 'image/jpeg' | 'image/png';
}

export interface SendAdminEmailInput {
  to: string;
  subject: string;
  html: string;
  text: string;
  senderName: string;
  senderEmail: string;
  appPassword: string;
  attachments?: EmailAttachmentPayload[];
}

export async function sendAdminEmail(
  payload: SendAdminEmailInput,
): Promise<{ ok: boolean; messageId?: string | null; error?: string }> {
  if (!isSupabaseConfigured || !supabase) {
    return { ok: false, error: 'Database is not configured.' };
  }

  const { data: sessionData } = await supabase.auth.getSession();
  const token = sessionData.session?.access_token;
  if (!token) {
    return { ok: false, error: 'Admin session expired. Please sign in again.' };
  }

  try {
    const res = await fetch(`${SUPABASE_URL}/functions/v1/send-email`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
        apikey: SUPABASE_ANON_KEY!,
      },
      body: JSON.stringify(payload),
    });

    const json = (await res.json().catch(() => ({}))) as {
      ok?: boolean;
      messageId?: string | null;
      error?: string;
    };

    if (!res.ok || !json.ok) {
      return {
        ok: false,
        error: json.error ?? `Email send failed (HTTP ${res.status}).`,
      };
    }

    return { ok: true, messageId: json.messageId ?? null };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Network error reaching send-email function.',
    };
  }
}
