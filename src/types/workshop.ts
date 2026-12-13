export type Language = 'en' | 'ar';

export type WorkshopId = 'video-editing' | 'ai-prompting';

export type AttendanceDayId = '22-dec' | '23-dec';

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
  tagline: { en: string; ar: string };
  description: { en: string; ar: string };
  outcomes: { en: string[]; ar: string[] };
  tools: string[];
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
  id: AttendanceDayId;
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

export const WORKSHOPS: WorkshopInfo[] = [
  {
    id: 'video-editing',
    defaultDay: '22-dec',
    seats: 35,
    level: { en: 'Hands-on Studio', ar: 'تطبيقي مباشر' },
    title: {
      en: 'Video Editing & Post-Production',
      ar: 'المونتاج وتحرير الفيديو السينمائي',
    },
    shortTitle: {
      en: 'Video Editing',
      ar: 'المونتاج والفيديو',
    },
    tagline: {
      en: 'Precision cuts, color grading, pacing & sound design.',
      ar: 'إيقاع بصري، تصحيح ألوان، ومؤثرات صوتية احترافية.',
    },
    description: {
      en: 'Master the complete modern post-production pipeline from raw footage ingestion to cinematic exports. Learn rhythmic cutting, multi-track timeline workflows, Lumetri color grading, keyframe motion transitions, and crisp audio mixing across two intensive days.',
      ar: 'أتقن مسار ما بعد الإنتاج الكامل من تنظيم اللقطات الخام حتى التصدير السينمائي. تعلّم القطع الإيقاعي، إدارة المسارات المتعددة، تصحيح الألوان الاحترافي، حركات الإطارات المفتاحية، ومزج الصوت بدقة خلال يومين تطبيقيين.',
    },
    outcomes: {
      en: [
        'Multi-track timeline architecture & fast keyboard editing',
        'Color correction scopes, LUT grading & visual continuity',
        'Keyframe speed ramping, masking & sound design layering',
        'Exporting crisp 4K & vertical reels with optimal bitrates',
      ],
      ar: [
        'هيكلة المسارات المتعددة والمونتاج السريع بالاختصارات',
        'تصحيح الألوان باستخدام المؤشرات وتطبيق الـ LUTs',
        'تغيير السرعة السلس، الأقنعة، وهندسة المؤثرات الصوتية',
        'تصدير مقاطع عالية الجودة للمنصات والسينما بأفضل إعدادات',
      ],
    },
    tools: ['Premiere Pro', 'DaVinci Resolve', 'After Effects'],
  },
  {
    id: 'ai-prompting',
    defaultDay: '23-dec',
    seats: 35,
    level: { en: 'Applied AI Lab', ar: 'مختبر الذكاء الاصطناعي' },
    title: {
      en: 'AI Prompting & Creative Systems',
      ar: 'هندسة الأوامر والذكاء الاصطناعي الإبداعي',
    },
    shortTitle: {
      en: 'AI Prompting',
      ar: 'هندسة أوامر الذكاء الاصطناعي',
    },
    tagline: {
      en: 'Structured prompting, generative media & repeatable workflows.',
      ar: 'صياغة أوامر دقيقة، توليد بصري، وأتمتة ذكية للعمل الإبداعي.',
    },
    description: {
      en: 'Move far beyond casual chat prompts. Build deterministic prompt frameworks, chain multi-step reasoning, direct generative imagery and video storyboards with visual consistency, and automate real creative production workflows.',
      ar: 'تجاوز الأوامر العشوائية إلى هندسة احترافية متكاملة. ابنِ قوالب أوامر دقيقة، وجّه النماذج لتوليد صور ومشاهد متناسقة، واصنع سلاسل عمل ذكية تختصر ساعات من البحث والتصميم.',
    },
    outcomes: {
      en: [
        'Role, constraint, context & structured output prompt patterns',
        'Visual consistency & art-direction prompting for creative media',
        'Multi-step prompt chaining for scripts, research & code',
        'Evaluating, refining & debugging hallucination-free outputs',
      ],
      ar: [
        'تصميم قوالب أوامر محكمة بالأدوار والقيود والمخرجات المنظمة',
        'الحفاظ على الهوية البصرية وتوجيه الإضاءة في التوليد الفني',
        'ربط الأوامر المتسلسلة لكتابة السيناريوهات والبحث والبرمجة',
        'تقييم النتائج وتقليل الأخطاء للوصول لمخرجات عالية الدقة',
      ],
    },
    tools: ['Gemini', 'Midjourney / Flux', 'Prompt Workflows'],
  },
];
