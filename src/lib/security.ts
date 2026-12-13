import { SignJWT, jwtVerify } from 'jose';
import { z } from 'zod';
import type { RegistrationPayload } from '../types/workshop';

// Strict input validation schema (Postel's law: trims whitespace & normalizes email)
export const registrationSchema = z.object({
  first_name: z
    .string()
    .trim()
    .min(2, 'firstName')
    .max(80, 'firstName')
    .transform((s) => s.replace(/[\u0000-\u001F\u007F<>]/g, '')),
  last_name: z
    .string()
    .trim()
    .min(2, 'lastName')
    .max(80, 'lastName')
    .transform((s) => s.replace(/[\u0000-\u001F\u007F<>]/g, '')),
  specialty: z
    .string()
    .trim()
    .min(2, 'specialty')
    .max(120, 'specialty')
    .transform((s) => s.replace(/[\u0000-\u001F\u007F<>]/g, '')),
  email: z
    .string()
    .trim()
    .toLowerCase()
    .max(160, 'email')
    .email('email'),
  workshop_id: z.enum(['video-editing', 'ai-prompting', 'visual-storytelling']),
  attendance_day: z.enum(['day-1', 'day-2', 'day-3']),
  wants_lunch: z.boolean(),
  preferred_language: z.enum(['en', 'ar']),
  website: z.string().max(0).optional(),
});

// Client-side burst throttle (secondary shield behind server-side Postgres sliding-window rate limit)
const submitTimestamps: number[] = [];
const CLIENT_MAX_PER_MIN = 6;

export function checkClientThrottle(): { allowed: boolean; retryAfterSec: number } {
  const now = Date.now();
  while (submitTimestamps.length > 0 && now - submitTimestamps[0] > 60_000) {
    submitTimestamps.shift();
  }
  if (submitTimestamps.length >= CLIENT_MAX_PER_MIN) {
    const oldest = submitTimestamps[0];
    const retryAfterSec = Math.max(1, Math.ceil((60_000 - (now - oldest)) / 1000));
    return { allowed: false, retryAfterSec };
  }
  submitTimestamps.push(now);
  return { allowed: true, retryAfterSec: 0 };
}

function getJwsSecretBytes(): Uint8Array {
  const envSecret = import.meta.env.VITE_JWS_CLIENT_KEY;
  const key =
    typeof envSecret === 'string' && envSecret.trim().length >= 16
      ? envSecret.trim()
      : 'esperanza-club-jijel-local-jws-key-2026';
  return new TextEncoder().encode(key);
}

function randomJti(): string {
  const bytes = new Uint8Array(12);
  crypto.getRandomValues(bytes);
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

/**
 * Generates a short-lived HS256 JWS (JSON Web Signature) attestation token
 * bound to a unique jti (replay protection) and payload fingerprint.
 */
export async function createRegistrationJws(payload: RegistrationPayload): Promise<string> {
  const fingerprintSource = `${payload.email.toLowerCase()}|${payload.workshop_id}|${payload.attendance_day}`;
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(fingerprintSource));
  const fp = Array.from(new Uint8Array(digest))
    .slice(0, 8)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');

  return new SignJWT({ fp, scope: 'workshop:register' })
    .setProtectedHeader({ alg: 'HS256', typ: 'JWT' })
    .setIssuer('esperanza-web')
    .setAudience('esperanza-registration')
    .setJti(randomJti())
    .setIssuedAt()
    .setExpirationTime('2m')
    .sign(getJwsSecretBytes());
}

/**
 * Issues and verifies local sandbox admin JWS session tokens (used only when
 * Supabase env vars are not yet configured).
 */
export async function createSandboxAdminJws(email: string): Promise<string> {
  return new SignJWT({ email, role: 'super_admin', mode: 'sandbox' })
    .setProtectedHeader({ alg: 'HS256', typ: 'JWT' })
    .setIssuer('esperanza-web')
    .setAudience('esperanza-admin')
    .setJti(randomJti())
    .setIssuedAt()
    .setExpirationTime('4h')
    .sign(getJwsSecretBytes());
}

export async function verifySandboxAdminJws(token: string): Promise<{ email: string; role: string } | null> {
  try {
    const { payload } = await jwtVerify(token, getJwsSecretBytes(), {
      algorithms: ['HS256'],
      issuer: 'esperanza-web',
      audience: 'esperanza-admin',
    });
    if (typeof payload.email === 'string' && typeof payload.role === 'string') {
      return { email: payload.email, role: payload.role };
    }
    return null;
  } catch {
    return null;
  }
}

/**
 * Neutralizes CSV / Excel formula injection (DDE / spreadsheet macro attacks)
 * by prefixing cells beginning with =, +, -, @, \t, or \r with a single quote.
 */
export function sanitizeSpreadsheetCell(value: string | number | boolean): string {
  const str = String(value ?? '').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '');
  if (/^[=+\-@\t\r]/.test(str)) {
    return `'${str}`;
  }
  return str;
}
