import {
  LUNCH_PRICE_DA,
  VENUE_INFO,
  WORKSHOPS,
  getAttendanceDayLabel,
  type Language,
  type RegistrationRecord,
} from '../types/workshop';

export type EmailTheme = 'light' | 'dark';
export type EmailDirectionMode = 'auto' | 'ltr' | 'rtl';
export type EmailFontId =
  | 'modern-sans'
  | 'geometric'
  | 'arabic-cairo'
  | 'editorial-serif'
  | 'tech-mono';

export interface EmailFontOption {
  id: EmailFontId;
  label: { en: string; ar: string };
  note: { en: string; ar: string };
  cssStack: string;
  googleFontUrl?: string;
}

export const EMAIL_FONT_OPTIONS: EmailFontOption[] = [
  {
    id: 'modern-sans',
    label: { en: 'Modern Sans (Inter / Arial)', ar: 'خط عصري واضح (Inter / Arial)' },
    note: {
      en: 'Inter on Apple Mail, crisp Arial/Helvetica on Gmail & Outlook',
      ar: 'Inter في Apple Mail و Arial في Gmail و Outlook',
    },
    cssStack: "'Inter', 'Segoe UI', Arial, Helvetica, sans-serif",
    googleFontUrl:
      'https://fonts.googleapis.com/css2?family=Inter:wght@400;600;700&display=swap',
  },
  {
    id: 'geometric',
    label: { en: 'Geometric Clean (Roboto)', ar: 'هندسي نظيف (Roboto)' },
    note: {
      en: 'Natively supported on Gmail Web & Android + clean sans fallback',
      ar: 'مدعوم مباشرة في Gmail و Android',
    },
    cssStack: "'Roboto', 'Helvetica Neue', Arial, sans-serif",
    googleFontUrl:
      'https://fonts.googleapis.com/css2?family=Roboto:wght@400;500;700&display=swap',
  },
  {
    id: 'arabic-cairo',
    label: { en: 'Arabic Cairo / Tahoma', ar: 'خط كايرو العربي (Cairo / Tahoma)' },
    note: {
      en: 'Best choice for Arabic RTL emails (Cairo on Apple Mail, Tahoma on Gmail)',
      ar: 'الأفضل للرسائل العربية (Cairo في Apple Mail و Tahoma في Gmail)',
    },
    cssStack: "'Cairo', Tahoma, Arial, sans-serif",
    googleFontUrl:
      'https://fonts.googleapis.com/css2?family=Cairo:wght@400;600;700&display=swap',
  },
  {
    id: 'editorial-serif',
    label: { en: 'Editorial Serif (Georgia)', ar: 'كلاسيكي رسمي (Georgia)' },
    note: {
      en: 'Universal email-safe serif supported across Gmail, Apple Mail & Outlook',
      ar: 'مدعوم في جميع تطبيقات البريد الإلكتروني',
    },
    cssStack: "Georgia, 'Times New Roman', serif",
  },
  {
    id: 'tech-mono',
    label: { en: 'Tech Mono (JetBrains / Courier)', ar: 'تقني برمجي (Monospace)' },
    note: {
      en: 'Ideal for Linux / technical tracks with universal monospace fallback',
      ar: 'مناسب لورشات لينكس والأنظمة',
    },
    cssStack: "'JetBrains Mono', 'Courier New', Courier, monospace",
    googleFontUrl:
      'https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@400;600;700&display=swap',
  },
];

export const EMAIL_ACCENT_SWATCHES = [
  { id: 'esperanza', label: 'Esperanza Pink', hex: '#D46D77' },
  { id: 'rose', label: 'Rose Glow', hex: '#EB8490' },
  { id: 'obsidian', label: 'Charcoal', hex: '#27272A' },
  { id: 'emerald', label: 'Emerald', hex: '#10B981' },
  { id: 'cobalt', label: 'Cobalt', hex: '#3B82F6' },
] as const;

export interface EmailDesignConfig {
  theme: EmailTheme;
  fontId: EmailFontId;
  accentColor: string;
  direction: EmailDirectionMode;
  showLogo: boolean;
  showDetailsCard: boolean;
  showCtaButton: boolean;
  subject: string;
  preheader: string;
  eyebrow: string;
  heading: string;
  body: string;
  ctaLabel: string;
  ctaUrl: string;
  footerNote: string;
}

export interface EmailPreset {
  id: string;
  label: { en: string; ar: string };
  config: Partial<EmailDesignConfig>;
}

export const EMAIL_PRESETS: EmailPreset[] = [
  {
    id: 'confirmation',
    label: { en: 'Seat Confirmation', ar: 'تأكيد المقعد' },
    config: {
      theme: 'dark',
      fontId: 'modern-sans',
      direction: 'auto',
      showLogo: true,
      showDetailsCard: true,
      showCtaButton: true,
      subject: 'Your Esperanza Club Seat is Confirmed — {{workshop}}',
      preheader: 'Registration code {{code}} · 22 & 23 Dec at Scientific Leisure Center, Jijel',
      eyebrow: 'ESPERANZA CLUB · 22 & 23 DEC',
      heading: 'Welcome aboard, {{first_name}}',
      body:
        'Thank you for registering for the Esperanza Club hands-on workshops.\n\n' +
        'Your seat for {{workshop}} on {{date}} is officially confirmed. Please bring your laptop and present your registration code ({{code}}) at check-in.\n\n' +
        'Lunch status: {{lunch}}.',
      ctaLabel: 'Open Venue in Google Maps',
      ctaUrl: VENUE_INFO.googleMapsUrl,
      footerNote:
        'Scientific Leisure Center, Jijel (مركز الترفيه العلمي جيجل) · Reply to this email if you have any questions.',
    },
  },
  {
    id: 'reminder',
    label: { en: 'Event Reminder', ar: 'تذكير بالورشة' },
    config: {
      theme: 'light',
      fontId: 'geometric',
      direction: 'auto',
      showLogo: true,
      showDetailsCard: true,
      showCtaButton: true,
      subject: 'Reminder: {{workshop}} starts soon — {{date}}',
      preheader: 'See you at مركز الترفيه العلمي جيجل · Bring your laptop & code {{code}}',
      eyebrow: 'WORKSHOP REMINDER',
      heading: 'See you soon, {{first_name}}',
      body:
        'This is a friendly reminder that your Esperanza Club workshop ({{workshop}}) is coming up on {{date}}.\n\n' +
        'Please arrive 15 minutes early for check-in with your code {{code}}. Bring your laptop fully charged along with its charger.\n\n' +
        'We look forward to building together with you.',
      ctaLabel: 'Get Directions to Venue',
      ctaUrl: VENUE_INFO.googleMapsUrl,
      footerNote:
        'Esperanza Club · مركز الترفيه العلمي جيجل · You received this email because you registered for our workshop.',
    },
  },
  {
    id: 'certificate-thanks',
    label: { en: 'Thank You + Certificate', ar: 'شكر مع شهادة' },
    config: {
      theme: 'light',
      fontId: 'modern-sans',
      accentColor: '#2F92D0',
      direction: 'ltr',
      showLogo: true,
      showDetailsCard: true,
      showCtaButton: false,
      subject: 'Thank you for attending {{workshop}} — Your Esperanza Certificate',
      preheader: 'Your official Certificate of Appreciation is attached, {{first_name}}!',
      eyebrow: 'ESPERANZA CLUB · OFFICIAL CERTIFICATE',
      heading: 'Thank you for joining us, {{first_name}}!',
      body:
        'Thank you for attending the {{workshop}} Workshop on {{date}} at Scientific Leisure Center, Jijel.\n\n' +
        'We truly appreciate your energy, curiosity, and active participation. Your personalized Certificate of Appreciation is attached directly to this email — feel free to download and share it on LinkedIn or with your network.\n\n' +
        'We hope to see you at our next Esperanza Club event!',
      ctaLabel: 'Open Venue in Google Maps',
      ctaUrl: VENUE_INFO.googleMapsUrl,
      footerNote:
        'Esperanza Club · University of Mohammed Seddik Ben Yahia, Jijel · Official Workshop Certificate',
    },
  },
  {
    id: 'arabic-welcome',
    label: { en: 'Arabic Confirmation (RTL)', ar: 'تأكيد بالعربية (RTL)' },
    config: {
      theme: 'dark',
      fontId: 'arabic-cairo',
      direction: 'rtl',
      showLogo: true,
      showDetailsCard: true,
      showCtaButton: true,
      subject: 'تم تأكيد مقعدك في ورشة نادي إسبيرانزا — {{workshop}}',
      preheader: 'رمز التسجيل {{code}} · 22 و 23 ديسمبر في مركز الترفيه العلمي جيجل',
      eyebrow: 'نادي إسبيرانزا · 22 و 23 ديسمبر',
      heading: 'مرحباً بك يا {{first_name}}',
      body:
        'شكراً لتسجيلك في ورشات نادي إسبيرانزا التطبيقية.\n\n' +
        'تم تأكيد مقعدك في ورشة {{workshop}} بتاريخ {{date}}. يرجى إحضار حاسوبك المحمول وإظهار رمز التسجيل ({{code}}) عند الاستقبال.\n\n' +
        'حالة وجبة الغداء: {{lunch}}.',
      ctaLabel: 'فتح الموقع في خرائط جوجل',
      ctaUrl: VENUE_INFO.googleMapsUrl,
      footerNote:
        'مركز الترفيه العلمي جيجل · يمكنك الرد مباشرة على هذه الرسالة لأي استفسار.',
    },
  },
];

export const DEFAULT_EMAIL_CONFIG: EmailDesignConfig = {
  theme: 'dark',
  fontId: 'modern-sans',
  accentColor: '#D46D77',
  direction: 'auto',
  showLogo: true,
  showDetailsCard: true,
  showCtaButton: true,
  subject: EMAIL_PRESETS[0].config.subject ?? '',
  preheader: EMAIL_PRESETS[0].config.preheader ?? '',
  eyebrow: EMAIL_PRESETS[0].config.eyebrow ?? '',
  heading: EMAIL_PRESETS[0].config.heading ?? '',
  body: EMAIL_PRESETS[0].config.body ?? '',
  ctaLabel: EMAIL_PRESETS[0].config.ctaLabel ?? '',
  ctaUrl: EMAIL_PRESETS[0].config.ctaUrl ?? VENUE_INFO.googleMapsUrl,
  footerNote: EMAIL_PRESETS[0].config.footerNote ?? '',
};

export const MERGE_VARIABLES = [
  { token: '{{first_name}}', label: 'First Name' },
  { token: '{{last_name}}', label: 'Last Name' },
  { token: '{{full_name}}', label: 'Full Name' },
  { token: '{{workshop}}', label: 'Workshop' },
  { token: '{{date}}', label: 'Date' },
  { token: '{{code}}', label: 'Reg. Code' },
  { token: '{{lunch}}', label: 'Lunch Status' },
  { token: '{{specialty}}', label: 'Specialty' },
] as const;

export const SAMPLE_PREVIEW_RECIPIENT: RegistrationRecord = {
  id: 'preview-sample',
  registration_code: 'ESP-7A4C9E21',
  first_name: 'Amine',
  last_name: 'Benali',
  specialty: 'Computer Science',
  email: 'amine.benali@example.com',
  workshop_id: 'linux',
  attendance_day: 'both-days',
  wants_lunch: true,
  lunch_fee_da: LUNCH_PRICE_DA,
  payment_status: 'pay_on_arrival',
  preferred_language: 'en',
  created_at: new Date().toISOString(),
};

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function sanitizeHexColor(input: string): string {
  return /^#[0-9a-fA-F]{6}$/.test(input.trim()) ? input.trim() : '#D46D77';
}

function sanitizeUrl(input: string): string {
  const trimmed = input.trim();
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return VENUE_INFO.googleMapsUrl;
}

function resolveLang(config: EmailDesignConfig, recipient: RegistrationRecord): Language {
  if (config.direction === 'rtl') return 'ar';
  if (config.direction === 'ltr') return 'en';
  return recipient.preferred_language === 'ar' ? 'ar' : 'en';
}

function buildTokenMap(recipient: RegistrationRecord, lang: Language): Record<string, string> {
  const workshop =
    WORKSHOPS.find((w) => w.id === recipient.workshop_id)?.title[lang] ?? recipient.workshop_id;
  const dateLabel = getAttendanceDayLabel(recipient.attendance_day, lang);
  const lunchText = recipient.wants_lunch
    ? lang === 'ar'
      ? `محجوزة (${LUNCH_PRICE_DA} دج عند الوصول)`
      : `Reserved (${LUNCH_PRICE_DA} DA on arrival)`
    : lang === 'ar'
      ? 'غير مطلوبة (0 دج)'
      : 'Not requested (0 DA)';

  return {
    '{{first_name}}': recipient.first_name,
    '{{last_name}}': recipient.last_name,
    '{{full_name}}': `${recipient.first_name} ${recipient.last_name}`.trim(),
    '{{workshop}}': workshop,
    '{{date}}': dateLabel,
    '{{code}}': recipient.registration_code,
    '{{lunch}}': lunchText,
    '{{specialty}}': recipient.specialty,
  };
}

export function interpolateTokens(
  template: string,
  recipient: RegistrationRecord,
  lang: Language,
): string {
  const map = buildTokenMap(recipient, lang);
  let output = template;
  for (const [token, value] of Object.entries(map)) {
    output = output.split(token).join(value);
  }
  return output;
}

export interface RenderedEmail {
  subject: string;
  html: string;
  text: string;
  dir: 'ltr' | 'rtl';
}

const PUBLIC_LOGO_URL = 'https://workshop-rho-sandy.vercel.app/assets/logo-emblem.png';

/**
 * Generates an email-client-safe multipart HTML + plain-text message
 * tailored to a single participant.
 */
export function renderPersonalizedEmail(
  config: EmailDesignConfig,
  recipient: RegistrationRecord,
): RenderedEmail {
  const lang = resolveLang(config, recipient);
  const dir: 'ltr' | 'rtl' = lang === 'ar' ? 'rtl' : 'ltr';
  const align = dir === 'rtl' ? 'right' : 'left';
  const oppositeAlign = dir === 'rtl' ? 'left' : 'right';

  const font =
    EMAIL_FONT_OPTIONS.find((f) => f.id === config.fontId) ?? EMAIL_FONT_OPTIONS[0];
  const accent = sanitizeHexColor(config.accentColor);
  const ctaUrl = sanitizeUrl(config.ctaUrl);

  const subject = interpolateTokens(config.subject, recipient, lang).trim();
  const preheader = interpolateTokens(config.preheader, recipient, lang).trim();
  const eyebrow = interpolateTokens(config.eyebrow, recipient, lang).trim();
  const heading = interpolateTokens(config.heading, recipient, lang).trim();
  const bodyRaw = interpolateTokens(config.body, recipient, lang).trim();
  const ctaLabel = interpolateTokens(config.ctaLabel, recipient, lang).trim();
  const footerNote = interpolateTokens(config.footerNote, recipient, lang).trim();

  const tokens = buildTokenMap(recipient, lang);

  const isDark = config.theme === 'dark';
  const outerBg = isDark ? '#050507' : '#F4F4F6';
  const cardBg = isDark ? '#0F0F14' : '#FFFFFF';
  const cardBorder = isDark ? '#23232D' : '#E4E4E7';
  const boxBg = isDark ? '#16161F' : '#F9F9FB';
  const titleColor = isDark ? '#FFFFFF' : '#09090B';
  const bodyColor = isDark ? '#D4D4D8' : '#3F3F46';
  const mutedColor = isDark ? '#A1A1AA' : '#71717A';
  const ctaTextColor = accent.toLowerCase() === '#27272a' ? '#FFFFFF' : '#09090B';

  const paragraphsHtml = bodyRaw
    .split(/\n{2,}/)
    .map((block) => block.trim())
    .filter(Boolean)
    .map(
      (block) =>
        `<p style="margin:0 0 14px 0;font-size:15px;line-height:1.68;color:${bodyColor};text-align:${align};">${escapeHtml(
          block,
        ).replace(/\n/g, '<br />')}</p>`,
    )
    .join('');

  const labels =
    lang === 'ar'
      ? {
          workshop: 'الورشة',
          date: 'تاريخ الحضور',
          code: 'رمز التسجيل',
          lunch: 'وجبة الغداء',
          venue: 'المكان',
          venueValue: VENUE_INFO.nameAr,
        }
      : {
          workshop: 'Workshop',
          date: 'Date',
          code: 'Registration Code',
          lunch: 'Lunch',
          venue: 'Venue',
          venueValue: `${VENUE_INFO.nameEn} (${VENUE_INFO.nameAr})`,
        };

  const detailsCardHtml = config.showDetailsCard
    ? `
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:22px 0;background:${boxBg};border:1px solid ${cardBorder};border-radius:12px;">
        <tr>
          <td style="padding:16px 18px;">
            <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="font-size:13px;line-height:1.5;">
              <tr>
                <td style="padding:6px 0;color:${mutedColor};text-align:${align};">${escapeHtml(labels.code)}</td>
                <td style="padding:6px 0;color:${accent};font-weight:700;font-family:'Courier New',monospace;text-align:${oppositeAlign};">${escapeHtml(tokens['{{code}}'])}</td>
              </tr>
              <tr>
                <td style="padding:6px 0;border-top:1px solid ${cardBorder};color:${mutedColor};text-align:${align};">${escapeHtml(labels.workshop)}</td>
                <td style="padding:6px 0;border-top:1px solid ${cardBorder};color:${titleColor};font-weight:600;text-align:${oppositeAlign};">${escapeHtml(tokens['{{workshop}}'])}</td>
              </tr>
              <tr>
                <td style="padding:6px 0;border-top:1px solid ${cardBorder};color:${mutedColor};text-align:${align};">${escapeHtml(labels.date)}</td>
                <td style="padding:6px 0;border-top:1px solid ${cardBorder};color:${titleColor};font-weight:600;text-align:${oppositeAlign};">${escapeHtml(tokens['{{date}}'])}</td>
              </tr>
              <tr>
                <td style="padding:6px 0;border-top:1px solid ${cardBorder};color:${mutedColor};text-align:${align};">${escapeHtml(labels.lunch)}</td>
                <td style="padding:6px 0;border-top:1px solid ${cardBorder};color:${titleColor};font-weight:600;text-align:${oppositeAlign};">${escapeHtml(tokens['{{lunch}}'])}</td>
              </tr>
              <tr>
                <td style="padding:6px 0;border-top:1px solid ${cardBorder};color:${mutedColor};text-align:${align};">${escapeHtml(labels.venue)}</td>
                <td style="padding:6px 0;border-top:1px solid ${cardBorder};color:${titleColor};font-weight:600;text-align:${oppositeAlign};">${escapeHtml(labels.venueValue)}</td>
              </tr>
            </table>
          </td>
        </tr>
      </table>`
    : '';

  const logoHtml = config.showLogo
    ? `
      <tr>
        <td align="center" style="padding:26px 28px 10px 28px;">
          <img src="${PUBLIC_LOGO_URL}" alt="Esperanza Club" width="76" style="display:block;width:76px;height:auto;border:0;margin:0 auto;" />
        </td>
      </tr>`
    : '';

  const ctaHtml =
    config.showCtaButton && ctaLabel
      ? `
      <table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:24px 0 8px 0;">
        <tr>
          <td align="center" bgcolor="${accent}" style="border-radius:10px;">
            <a href="${escapeHtml(ctaUrl)}" target="_blank" rel="noopener noreferrer" style="display:inline-block;padding:12px 24px;font-size:14px;font-weight:700;color:${ctaTextColor};text-decoration:none;border-radius:10px;font-family:${font.cssStack};">
              ${escapeHtml(ctaLabel)}
            </a>
          </td>
        </tr>
      </table>`
      : '';

  const fontLinkTag = font.googleFontUrl
    ? `<link rel="stylesheet" href="${font.googleFontUrl}" />`
    : '';

  const html = `<!DOCTYPE html>
<html lang="${lang}" dir="${dir}">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <meta name="color-scheme" content="${isDark ? 'dark light' : 'light dark'}" />
  <title>${escapeHtml(subject)}</title>
  ${fontLinkTag}
</head>
<body dir="${dir}" style="margin:0;padding:0;background-color:${outerBg};font-family:${font.cssStack};-webkit-font-smoothing:antialiased;">
  <div style="display:none;max-height:0;overflow:hidden;opacity:0;mso-hide:all;">${escapeHtml(preheader)}</div>
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="${outerBg}" style="background-color:${outerBg};padding:28px 14px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:580px;background-color:${cardBg};border:1px solid ${cardBorder};border-radius:16px;overflow:hidden;">
          <tr>
            <td style="height:4px;background-color:${accent};font-size:0;line-height:0;">&nbsp;</td>
          </tr>
          ${logoHtml}
          <tr>
            <td style="padding:${config.showLogo ? '12px' : '28px'} 28px 28px 28px;text-align:${align};font-family:${font.cssStack};">
              ${
                eyebrow
                  ? `<p style="margin:0 0 8px 0;font-size:11px;font-weight:700;letter-spacing:0.16em;text-transform:uppercase;color:${accent};text-align:${align};">${escapeHtml(eyebrow)}</p>`
                  : ''
              }
              <h1 style="margin:0 0 16px 0;font-size:24px;line-height:1.28;font-weight:700;color:${titleColor};text-align:${align};font-family:${font.cssStack};">
                ${escapeHtml(heading)}
              </h1>
              ${paragraphsHtml}
              ${detailsCardHtml}
              ${ctaHtml}
            </td>
          </tr>
          <tr>
            <td style="padding:18px 28px;border-top:1px solid ${cardBorder};background-color:${boxBg};text-align:${align};">
              <p style="margin:0;font-size:12px;line-height:1.55;color:${mutedColor};font-family:${font.cssStack};">
                ${escapeHtml(footerNote)}
              </p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;

  const plainDetails = config.showDetailsCard
    ? `\n\n---\n${labels.code}: ${tokens['{{code}}']}\n${labels.workshop}: ${tokens['{{workshop}}']}\n${labels.date}: ${tokens['{{date}}']}\n${labels.lunch}: ${tokens['{{lunch}}']}\n${labels.venue}: ${labels.venueValue}\n---`
    : '';
  const plainCta =
    config.showCtaButton && ctaLabel ? `\n\n${ctaLabel}: ${ctaUrl}` : '';

  const text = `${eyebrow ? eyebrow + '\n' : ''}${heading}\n\n${bodyRaw}${plainDetails}${plainCta}\n\n${footerNote}`.trim();

  return { subject, html, text, dir };
}
