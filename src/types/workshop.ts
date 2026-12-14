export type Language = 'en' | 'ar';

export type WorkshopId = 'video-editing' | 'ai-prompting' | 'linux';

export type SingleAttendanceDayId = '22-dec' | '23-dec';

export type AttendanceDayId = SingleAttendanceDayId | 'both-days';

export type PaymentStatus = 'pay_on_arrival' | 'paid' | 'waived';

export interface RegistrationRecord {
  id: string;
  registration_code: string;
  first_name: string;
  last_name: string;
  specialty: string;
  email: string;
  workshop_id: WorkshopId;
  attendance_day: AttendanceDayId;
  wants_lunch: boolean;
  lunch_fee_da: number;
  payment_status: PaymentStatus;
  preferred_language: Language;
  created_at: string;
}

export interface RegistrationPayload {
  first_name: string;
  last_name: string;
  specialty: string;
  email: string;
  workshop_id: WorkshopId;
  attendance_day: AttendanceDayId;
  wants_lunch: boolean;
  preferred_language: Language;
  website?: string; // honeypot
}

export interface WorkshopInfo {
  id: WorkshopId;
  defaultDay: AttendanceDayId;
  seats: number;
  level: { en: string; ar: string };
  title: { en: string; ar: string };
  shortTitle: { en: string; ar: string };
}

export const LUNCH_PRICE_DA = 200;

export const EVENT_DATES_LABEL = {
  en: '22 & 23 Dec · 2-Day Workshop',
  ar: '22 و 23 ديسمبر · ورشة لمدة يومين',
} as const;

export const VENUE_INFO = {
  googleMapsUrl: 'https://maps.app.goo.gl/euDYakcHi669kM6E6',
  lat: 36.8206,
  lng: 5.7667,
  nameAr: 'مركز الترفيه العلمي جيجل',
  nameEn: 'Scientific Leisure Center, Jijel',
  coordsLabel: '36.8206° N, 5.7667° E',
} as const;

export const ATTENDANCE_DAYS: Array<{
  id: SingleAttendanceDayId;
  label: { en: string; ar: string };
}> = [
  {
    id: '22-dec',
    label: { en: '22 Dec', ar: '22 ديسمبر' },
  },
  {
    id: '23-dec',
    label: { en: '23 Dec', ar: '23 ديسمبر' },
  },
];

export const ALL_ATTENDANCE_DAY_OPTIONS: Array<{
  id: AttendanceDayId;
  label: { en: string; ar: string };
}> = [
  ...ATTENDANCE_DAYS,
  {
    id: 'both-days',
    label: { en: '22 & 23 Dec (Both Days)', ar: '22 و 23 ديسمبر (اليومان معاً)' },
  },
];

export function getAttendanceDayLabel(id: AttendanceDayId | string, lang: Language): string {
  if (id === 'both-days') {
    return lang === 'ar' ? '22 و 23 ديسمبر' : '22 & 23 Dec';
  }
  const found = ATTENDANCE_DAYS.find((d) => d.id === id);
  return found ? found.label[lang] : id;
}

export const WORKSHOPS: WorkshopInfo[] = [
  {
    id: 'video-editing',
    defaultDay: '22-dec',
    seats: 35,
    level: { en: 'Post-Production', ar: 'المونتاج' },
    title: {
      en: 'Video Editing & Post-Production',
      ar: 'المونتاج وتحرير الفيديو السينمائي',
    },
    shortTitle: {
      en: 'Video Editing',
      ar: 'المونتاج والفيديو',
    },
  },
  {
    id: 'ai-prompting',
    defaultDay: '23-dec',
    seats: 35,
    level: { en: 'Applied AI', ar: 'الذكاء الاصطناعي' },
    title: {
      en: 'AI Prompting & Creative Systems',
      ar: 'هندسة الأوامر والذكاء الاصطناعي',
    },
    shortTitle: {
      en: 'AI Prompting',
      ar: 'هندسة الذكاء الاصطناعي',
    },
  },
  {
    id: 'linux',
    defaultDay: '22-dec',
    seats: 35,
    level: { en: 'Systems & CLI', ar: 'الأنظمة والطرفية' },
    title: {
      en: 'Linux Administration & Shell',
      ar: 'نظام لينكس وسطر الأوامر',
    },
    shortTitle: {
      en: 'Linux',
      ar: 'لينكس',
    },
  },
];
