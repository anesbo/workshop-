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
  createSandboxAdminJws,
  registrationSchema,
  verifySandboxAdminJws,
} from './security';

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const SUPABASE_ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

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

// --- Local Sandbox Storage (Active ONLY until Supabase .env is configured) ---
const SANDBOX_STORAGE_KEY = 'esperanza_sandbox_registrations_v3';
const SANDBOX_SESSION_KEY = 'esperanza_sandbox_admin_jws';

const SEED_REGISTRATIONS: RegistrationRecord[] = [
  {
    id: 'seed-1',
    registration_code: 'ESP-A91C4B20',
    first_name: 'Yasmine',
    last_name: 'Khelifi',
    specialty: 'Computer Science',
    email: 'yasmine.khelifi@univ-jijel.dz',
    workshop_id: 'video-editing',
    attendance_day: '22-dec',
    wants_lunch: true,
    lunch_fee_da: 200,
    payment_status: 'pay_on_arrival',
    preferred_language: 'en',
    created_at: new Date(Date.now() - 86_400_000 * 2).toISOString(),
  },
  {
    id: 'seed-2',
    registration_code: 'ESP-74F0E19D',
    first_name: 'عبد الرحمن',
    last_name: 'بومدين',
    specialty: 'الذكاء الاصطناعي والبيانات',
    email: 'abderrahmane.b@univ-jijel.dz',
    workshop_id: 'ai-prompting',
    attendance_day: '23-dec',
    wants_lunch: true,
    lunch_fee_da: 200,
    payment_status: 'paid',
    preferred_language: 'ar',
    created_at: new Date(Date.now() - 86_400_000 * 1.4).toISOString(),
  },
  {
    id: 'seed-3',
    registration_code: 'ESP-38D2B5A1',
    first_name: 'Mehdi',
    last_name: 'Boudiaf',
    specialty: 'Systems & Networks',
    email: 'mehdi.boudiaf@example.dz',
    workshop_id: 'linux',
    attendance_day: '22-dec',
    wants_lunch: false,
    lunch_fee_da: 0,
    payment_status: 'waived',
    preferred_language: 'en',
    created_at: new Date(Date.now() - 36_000_000).toISOString(),
  },
  {
    id: 'seed-4',
    registration_code: 'ESP-C12E88F4',
    first_name: 'مريم',
    last_name: 'بن ساسي',
    specialty: 'إعلام واتصال',
    email: 'meriem.bensassi@univ-jijel.dz',
    workshop_id: 'video-editing',
    attendance_day: '22-dec',
    wants_lunch: true,
    lunch_fee_da: 200,
    payment_status: 'pay_on_arrival',
    preferred_language: 'ar',
    created_at: new Date(Date.now() - 14_400_000).toISOString(),
  },
];

function readSandboxRecords(): RegistrationRecord[] {
  try {
    const raw = localStorage.getItem(SANDBOX_STORAGE_KEY);
    if (!raw) {
      localStorage.setItem(SANDBOX_STORAGE_KEY, JSON.stringify(SEED_REGISTRATIONS));
      return [...SEED_REGISTRATIONS];
    }
    return JSON.parse(raw) as RegistrationRecord[];
  } catch {
    return [...SEED_REGISTRATIONS];
  }
}

function writeSandboxRecords(records: RegistrationRecord[]) {
  try {
    localStorage.setItem(SANDBOX_STORAGE_KEY, JSON.stringify(records));
  } catch {
    // ignore quota errors
  }
}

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
 * Uses JWS cryptographic token + rate limiting + Edge Function (fallback to RLS insert)
 * when Supabase is configured, or Local Secure Sandbox Mode otherwise.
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
  const clean = parsed.data;
  const jwsToken = await createRegistrationJws(clean);

  if (isSupabaseConfigured && supabase) {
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

      // If Edge Function explicitly returned a domain/security error (400-429), surface it
      if (fnResponse.status >= 400 && fnResponse.status < 500 && fnResponse.status !== 404) {
        const errJson = (await fnResponse.json().catch(() => ({}))) as { error?: string };
        return { error: errJson.error ?? 'Registration could not be completed.' };
      }
    } catch {
      // Fallback below if Edge Functions were not deployed yet
    }

    // Fallback: Direct RLS-protected insert (still enforces DB CHECK constraints & unique email)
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

  // Local Secure Sandbox Mode
  const records = readSandboxRecords();
  if (records.some((r) => r.email.toLowerCase() === clean.email.toLowerCase())) {
    return { error: 'This email is already registered for a workshop.' };
  }
  const newRecord: RegistrationRecord = {
    id: crypto.randomUUID(),
    registration_code: generateLocalCode(),
    first_name: clean.first_name,
    last_name: clean.last_name,
    specialty: clean.specialty,
    email: clean.email,
    workshop_id: clean.workshop_id,
    attendance_day: clean.attendance_day,
    wants_lunch: clean.wants_lunch,
    lunch_fee_da: clean.wants_lunch ? LUNCH_PRICE_DA : 0,
    payment_status: clean.wants_lunch ? 'pay_on_arrival' : 'waived',
    preferred_language: clean.preferred_language,
    created_at: new Date().toISOString(),
  };
  writeSandboxRecords([newRecord, ...records]);
  return { data: newRecord };
}

// --- Admin Authentication & Data Access ---

export async function getAdminSession(): Promise<{ email: string } | null> {
  if (isSupabaseConfigured && supabase) {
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

  const token = sessionStorage.getItem(SANDBOX_SESSION_KEY);
  if (!token) return null;
  const verified = await verifySandboxAdminJws(token);
  return verified ? { email: verified.email } : null;
}

export async function signInAdmin(
  email: string,
  password: string,
): Promise<{ email?: string; error?: string }> {
  const cleanEmail = email.trim().toLowerCase();

  if (isSupabaseConfigured && supabase) {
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

  // Local Sandbox Admin Login (only active when Supabase env vars are absent)
  const expectedPass =
    (import.meta.env.VITE_DEMO_ADMIN_PASSCODE as string | undefined) || 'esperanza-admin-2026';
  if (cleanEmail === 'admin@esperanza.club' && password === expectedPass) {
    const jws = await createSandboxAdminJws(cleanEmail);
    sessionStorage.setItem(SANDBOX_SESSION_KEY, jws);
    return { email: cleanEmail };
  }
  return { error: 'Invalid credentials.' };
}

export async function signOutAdmin(): Promise<void> {
  if (isSupabaseConfigured && supabase) {
    await supabase.auth.signOut();
  }
  sessionStorage.removeItem(SANDBOX_SESSION_KEY);
}

export async function fetchAllRegistrations(): Promise<{
  data: RegistrationRecord[];
  error?: string;
}> {
  if (isSupabaseConfigured && supabase) {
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

  return { data: readSandboxRecords() };
}

export async function updatePaymentStatus(
  id: string,
  payment_status: PaymentStatus,
): Promise<{ error?: string }> {
  if (isSupabaseConfigured && supabase) {
    const { error } = await supabase
      .from('registrations')
      .update({ payment_status })
      .eq('id', id);
    if (error) return { error: error.message };
    return {};
  }

  const records = readSandboxRecords().map((r) =>
    r.id === id ? { ...r, payment_status } : r,
  );
  writeSandboxRecords(records);
  return {};
}

export async function deleteRegistration(id: string): Promise<{ error?: string }> {
  if (isSupabaseConfigured && supabase) {
    const { error } = await supabase.from('registrations').delete().eq('id', id);
    if (error) return { error: error.message };
    return {};
  }

  const records = readSandboxRecords().filter((r) => r.id !== id);
  writeSandboxRecords(records);
  return {};
}

export async function restoreSandboxRegistration(record: RegistrationRecord): Promise<void> {
  if (isSupabaseConfigured && supabase) {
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
    return;
  }
  const records = readSandboxRecords();
  if (!records.some((r) => r.id === record.id)) {
    writeSandboxRecords([record, ...records]);
  }
}
