export type Language = 'en' | 'ar';

export type WorkshopId = 'video-editing' | 'ai-prompting' | 'visual-storytelling';

export type AttendanceDayId = 'day-1' | 'day-2' | 'day-3';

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
  durationHours: number;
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
  dateLabel: { en: string; ar: string };
}> = [
  {
    id: 'day-1',
    label: { en: 'Day 1', ar: 'اليوم الأول' },
    dateLabel: { en: 'Saturday · 09:00 – 16:00', ar: 'السبت · 09:00 – 16:00' },
  },
  {
    id: 'day-2',
    label: { en: 'Day 2', ar: 'اليوم الثاني' },
    dateLabel: { en: 'Sunday · 09:00 – 16:00', ar: 'الأحد · 09:00 – 16:00' },
  },
  {
    id: 'day-3',
    label: { en: 'Day 3', ar: 'اليوم الثالث' },
    dateLabel: { en: 'Monday · 09:00 – 16:00', ar: 'الاثنين · 09:00 – 16:00' },
  },
];

export const WORKSHOPS: WorkshopInfo[] = [
  {
    id: 'video-editing',
    defaultDay: 'day-1',
    durationHours: 6,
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
      en: 'Master the complete modern post-production pipeline from raw footage ingestion to cinematic exports. Learn rhythmic cutting, multi-track timeline workflows, Lumetri color grading, keyframe motion transitions, and crisp audio mixing.',
      ar: 'أتقن مسار ما بعد الإنتاج الكامل من تنظيم اللقطات الخام حتى التصدير السينمائي. تعلّم القطع الإيقاعي، إدارة المسارات المتعددة، تصحيح الألوان الاحترافي، حركات الإطارات المفتاحية، ومزج الصوت بدقة.',
    },
    outcomes: {
      en: [
        'Multi-track timeline architecture & fast keyboard editing',
        'Color correction scopes, LUT grading & visual continuity',
        'Keyframe speed ramping, masking & sound design layering',
        'Exporting crisp 4K / vertical reels with optimal bitrates',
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
    defaultDay: 'day-2',
    durationHours: 6,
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
      en: 'Move far beyond casual chat prompts. Build deterministic prompt frameworks, chain multi-step reasoning, direct generative imagery and video storyboards with visual consistency, and automate real creative production tasks.',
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
  {
    id: 'visual-storytelling',
    defaultDay: 'day-3',
    durationHours: 6,
    seats: 30,
    level: { en: 'Hybrid Production', ar: 'إنتاج هجين متكامل' },
    title: {
      en: 'AI-Assisted Visual Storytelling',
      ar: 'السرد البصري وصناعة المحتوى بالذكاء الاصطناعي',
    },
    shortTitle: {
      en: 'Visual Storytelling',
      ar: 'السرد البصري الهجين',
    },
    tagline: {
      en: 'Combine AI concept generation with tight editorial finishing.',
      ar: 'ادمج توليد الأفكار بالذكاء الاصطناعي مع اللمسة الإخراجية النهائية.',
    },
    description: {
      en: 'Bridge both worlds into a single end-to-end production sprint. Use AI prompting for concept boards, voice direction, and visual assets, then assemble, pace, and grade a finished short piece ready to publish.',
      ar: 'اجمع العالمين في ورشة إنتاج متكاملة من الفكرة حتى العرض. استخدم الذكاء الاصطناعي في بناء القصة المصورة والأصول البصرية، ثم أعد تركيبها وإخراجها وتلوينها في عمل قصير جاهز للنشر.',
    },
    outcomes: {
      en: [
        'Storyboarding & shot-list generation with AI direction',
        'Blending generative assets seamlessly with real footage',
        'Rhythmic pacing, typography overlays & final sound polish',
        'Shipping a portfolio-ready short piece by the end of the day',
      ],
      ar: [
        'بناء القصة المصورة وقائمة اللقطات بمساعدة الذكاء الاصطناعي',
        'دمج العناصر المولّدة بسلاسة مع اللقطات المصوّرة حقيقياً',
        'ضبط الإيقاع البصري، العناوين، واللمسة الصوتية النهائية',
        'إنجاز مشروع قصير جاهز لمعرض أعمالك في نهاية اليوم',
      ],
    },
    tools: ['Prompt Studio', 'CapCut / Resolve', 'Sound Design'],
  },
];
