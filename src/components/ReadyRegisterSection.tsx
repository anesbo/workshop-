import { useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Calendar,
  Check,
  CheckCircle2,
  ExternalLink,
  Loader2,
  Lock,
  Utensils,
} from 'lucide-react';
import { useLanguage } from '../i18n/LanguageContext';
import { submitRegistration } from '../lib/supabase';
import { registrationSchema } from '../lib/security';
import {
  ATTENDANCE_DAYS,
  EVENT_DATES_LABEL,
  LUNCH_PRICE_DA,
  VENUE_INFO,
  WORKSHOPS,
  type AttendanceDayId,
  type RegistrationRecord,
  type WorkshopId,
} from '../types/workshop';
import { EsperanzaCanvasBg } from './EsperanzaCanvasBg';
import { FloatingGlassIcons } from './FloatingGlassIcons';

interface ReadyRegisterSectionProps {
  preselectedWorkshop: WorkshopId | null;
  forceOpenFormSignal: number;
}

type FieldName = 'first_name' | 'last_name' | 'specialty' | 'email';

export function ReadyRegisterSection({
  preselectedWorkshop,
  forceOpenFormSignal,
}: ReadyRegisterSectionProps) {
  const { t, lang, isRtl } = useLanguage();

  const [isFormOpen, setIsFormOpen] = useState(false);
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [specialty, setSpecialty] = useState('');
  const [email, setEmail] = useState('');
  const [workshopId, setWorkshopId] = useState<WorkshopId>('video-editing');
  const [attendanceDay, setAttendanceDay] = useState<AttendanceDayId>('22-dec');
  const [wantsLunch, setWantsLunch] = useState(false);
  const [honeypot, setHoneypot] = useState('');

  const [touched, setTouched] = useState<Partial<Record<FieldName, boolean>>>({});
  const [validationBanner, setValidationBanner] = useState<string[] | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);
  const [confirmed, setConfirmed] = useState<RegistrationRecord | null>(null);

  const trackRef = useRef<HTMLDivElement | null>(null);
  const formCardRef = useRef<HTMLDivElement | null>(null);
  const errorAlertRef = useRef<HTMLDivElement | null>(null);

  // Sync preselected workshop when triggered from Section 3 card
  useEffect(() => {
    if (preselectedWorkshop) {
      setWorkshopId(preselectedWorkshop);
      const found = WORKSHOPS.find((w) => w.id === preselectedWorkshop);
      if (found) setAttendanceDay(found.defaultDay);
    }
  }, [preselectedWorkshop]);

  useEffect(() => {
    if (forceOpenFormSignal > 0) {
      slideToForm();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [forceOpenFormSignal]);

  // Slide the ENTIRE 200%-wide page smoothly to the LEFT with silky easy-ease + gentle settle bump
  const slideToForm = () => {
    setIsFormOpen(true);
    if (!trackRef.current) return;
    gsap.to(trackRef.current, {
      xPercent: -50,
      duration: 0.6,
      ease: 'back.out(1.1)',
    });
    if (formCardRef.current) {
      gsap.fromTo(
        formCardRef.current,
        { opacity: 0.3, scale: 0.96, y: 12 },
        { opacity: 1, scale: 1, y: 0, duration: 0.5, delay: 0.12, ease: 'back.out(1.22)' },
      );
    }
  };

  const slideBackToReady = () => {
    setIsFormOpen(false);
    if (!trackRef.current) return;
    gsap.to(trackRef.current, {
      xPercent: 0,
      duration: 0.48,
      ease: 'back.out(1.08)',
    });
  };

  const getFieldError = (field: FieldName): string | null => {
    if (!touched[field]) return null;
    if (field === 'first_name' && firstName.trim().length < 2) return t.form.errors.firstName;
    if (field === 'last_name' && lastName.trim().length < 2) return t.form.errors.lastName;
    if (field === 'specialty' && specialty.trim().length < 2) return t.form.errors.specialty;
    if (field === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      return t.form.errors.email;
    }
    return null;
  };

  const handleWorkshopChange = (id: WorkshopId) => {
    setWorkshopId(id);
    const match = WORKSHOPS.find((w) => w.id === id);
    if (match) setAttendanceDay(match.defaultDay);
  };

  // Auto-clear custom validation summary once user fixes all invalid fields
  useEffect(() => {
    if (!validationBanner) return;
    const stillBad: string[] = [];
    if (firstName.trim().length < 2) stillBad.push(t.form.firstName);
    if (lastName.trim().length < 2) stillBad.push(t.form.lastName);
    if (specialty.trim().length < 2) stillBad.push(t.form.specialty);
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) stillBad.push(t.form.email);
    if (stillBad.length === 0) {
      setValidationBanner(null);
    } else if (stillBad.length !== validationBanner.length) {
      setValidationBanner(stillBad);
    }
  }, [firstName, lastName, specialty, email, validationBanner, t.form]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setServerError(null);
    setTouched({ first_name: true, last_name: true, specialty: true, email: true });

    const invalidLabels: string[] = [];
    if (firstName.trim().length < 2) invalidLabels.push(t.form.firstName);
    if (lastName.trim().length < 2) invalidLabels.push(t.form.lastName);
    if (specialty.trim().length < 2) invalidLabels.push(t.form.specialty);
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) invalidLabels.push(t.form.email);

    const candidate = {
      first_name: firstName,
      last_name: lastName,
      specialty,
      email,
      workshop_id: workshopId,
      attendance_day: attendanceDay,
      wants_lunch: wantsLunch,
      preferred_language: lang,
      website: honeypot,
    };

    const parsed = registrationSchema.safeParse(candidate);
    if (!parsed.success || invalidLabels.length > 0) {
      setValidationBanner(invalidLabels.length > 0 ? invalidLabels : [t.form.email]);
      requestAnimationFrame(() => {
        if (errorAlertRef.current) {
          gsap.fromTo(
            errorAlertRef.current,
            { opacity: 0, y: -6 },
            { opacity: 1, y: 0, duration: 0.24, ease: 'power2.out' },
          );
          gsap.fromTo(
            errorAlertRef.current,
            { x: -7 },
            { x: 0, duration: 0.3, ease: 'elastic.out(1.2, 0.3)' },
          );
        }
      });
      return;
    }

    setValidationBanner(null);
    setSubmitting(true);
    const result = await submitRegistration(parsed.data);
    setSubmitting(false);

    if (result.error) {
      setServerError(result.error);
      return;
    }
    if (result.data) {
      setConfirmed(result.data);
    }
  };

  const resetForm = () => {
    setConfirmed(null);
    setFirstName('');
    setLastName('');
    setSpecialty('');
    setEmail('');
    setWantsLunch(false);
    setTouched({});
    setServerError(null);
  };

  const ForwardArrow = isRtl ? ArrowLeft : ArrowRight;
  const BackArrow = isRtl ? ArrowRight : ArrowLeft;

  const selectedWorkshopInfo = WORKSHOPS.find((w) => w.id === (confirmed?.workshop_id ?? workshopId));
  const selectedDayInfo = ATTENDANCE_DAYS.find((d) => d.id === (confirmed?.attendance_day ?? attendanceDay));

  return (
    <section
      id="register"
      className="snap-section relative h-svh min-h-[640px] w-full overflow-hidden bg-[#050507] text-white"
    >
      {/* Exact same interactive Black + Pink/White Hero canvas background */}
      <EsperanzaCanvasBg interactive />

      {/* 3D Liquid Glass Video Editing & AI Prompting icons visible on the registration page too */}
      <FloatingGlassIcons variant="register" />

      {/* 200%-WIDE HORIZONTAL TRACK wrapped in strict dir="ltr" viewport so Arabic RTL never reverses/clips the slide */}
      <div dir="ltr" className="relative z-10 h-full w-full overflow-hidden">
        <div
          ref={trackRef}
          dir="ltr"
          className="flex h-full w-[200%] will-change-transform"
        >
        {/* PANE 1 (50% of 200% = 100vw): "ARE YOU READY?" — Perfectly centered in 100svh */}
        <div
          dir={isRtl ? 'rtl' : 'ltr'}
          data-testid="ready-screen"
          aria-hidden={isFormOpen}
          className="flex h-full w-1/2 shrink-0 flex-col items-center justify-center px-5 py-8 text-center"
        >
          <img
            src="/assets/logo-emblem.png"
            alt={t.brand.fullName}
            width={260}
            height={130}
            className="w-44 object-contain drop-shadow-[0_20px_38px_rgba(0,0,0,0.9)] sm:w-60"
          />

          <p className="font-mono-tabular mt-6 text-xs font-semibold tracking-[0.24em] text-[#D46D77] uppercase">
            04 / 04 · {t.ready.eyebrow}
          </p>

          <h2 className="font-display mt-3 text-4xl font-black tracking-tight text-white sm:text-6xl lg:text-7xl">
            {t.ready.headline}
          </h2>

          <p className="mt-4 max-w-lg text-sm leading-relaxed text-zinc-300 sm:text-base">
            {t.ready.subline}
          </p>

          <button
            type="button"
            data-testid="ready-start-btn"
            onClick={slideToForm}
            className="group mt-8 inline-flex min-h-[54px] items-center gap-3 rounded-xl bg-[#D46D77] px-8 py-3.5 text-base font-semibold text-black shadow-[0_14px_38px_rgba(212,109,119,0.3)] transition-transform duration-150 hover:bg-[#EB8490] active:scale-[0.98]"
          >
            <span>{t.ready.cta}</span>
            <ForwardArrow className="h-5 w-5 stroke-[2] transition-transform duration-150 group-hover:translate-x-1 rtl:group-hover:-translate-x-1" />
          </button>
        </div>

        {/* PANE 2 (50% of 200% = 100vw): REGISTRATION FORM — Fits completely in ONE screen on mobile (zero scroll!) */}
        <div
          dir={isRtl ? 'rtl' : 'ltr'}
          aria-hidden={!isFormOpen}
          className="flex h-full w-1/2 shrink-0 items-center justify-center overflow-hidden px-3 py-3 sm:px-8 sm:py-5"
        >
          <div
            ref={formCardRef}
            data-testid="registration-form-panel"
            className="mx-auto w-full max-w-2xl rounded-2xl border border-[#D46D77]/35 bg-[#0A0A0E]/92 p-3.5 shadow-[0_28px_72px_rgba(0,0,0,0.92)] backdrop-blur-md sm:p-6"
          >
            {confirmed ? (
              /* Confirmation Card */
              <div data-testid="registration-success" className="py-4 text-center">
                <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full border border-[#D46D77]/60 bg-[#D46D77]/15 text-[#EB8490]">
                  <CheckCircle2 className="h-8 w-8 stroke-[1.75]" />
                </div>

                <p className="font-mono-tabular mt-4 text-xs font-semibold tracking-[0.22em] text-[#D46D77] uppercase">
                  {t.form.success.badge}
                </p>
                <h3 className="font-display mt-2 text-3xl font-bold text-white">
                  {t.form.success.title}
                </h3>
                <p className="mx-auto mt-2 max-w-md text-sm text-zinc-400">
                  {t.form.success.subtitle}
                </p>

                <div className="mx-auto mt-6 max-w-lg rounded-xl border border-white/15 bg-[#121218] p-5 text-start">
                  <div className="flex items-center justify-between border-b border-white/10 pb-3">
                    <span className="text-xs text-zinc-400">{t.form.success.codeLabel}</span>
                    <span
                      data-testid="confirmed-code"
                      className="font-mono-tabular rounded-md bg-[#D46D77]/20 px-2.5 py-1 text-sm font-semibold text-white"
                    >
                      {confirmed.registration_code}
                    </span>
                  </div>
                  <dl className="mt-3 space-y-2.5 text-sm">
                    <div className="flex justify-between gap-4">
                      <dt className="text-zinc-400">{t.form.success.workshopLabel}</dt>
                      <dd className="text-end font-medium text-white">
                        {selectedWorkshopInfo?.title[lang]}
                      </dd>
                    </div>
                    <div className="flex justify-between gap-4">
                      <dt className="text-zinc-400">{t.form.success.dayLabel}</dt>
                      <dd className="text-end font-medium text-white">
                        {selectedDayInfo?.label[lang]} · {EVENT_DATES_LABEL[lang]}
                      </dd>
                    </div>
                    <div className="flex justify-between gap-4">
                      <dt className="text-zinc-400">{t.form.success.lunchLabel}</dt>
                      <dd className="font-mono-tabular text-end font-medium text-[#EB8490]">
                        {confirmed.wants_lunch ? t.form.success.lunchYes : t.form.success.lunchNo}
                      </dd>
                    </div>
                  </dl>
                </div>

                <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
                  <a
                    href={VENUE_INFO.googleMapsUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-[#D46D77] px-5 py-2.5 text-sm font-semibold text-black hover:bg-[#EB8490]"
                  >
                    <span>{t.form.success.venueBtn}</span>
                    <ExternalLink className="h-4 w-4" />
                  </a>
                  <button
                    type="button"
                    onClick={resetForm}
                    className="min-h-[44px] rounded-lg border border-white/25 px-5 py-2.5 text-sm font-medium text-white hover:bg-white/10"
                  >
                    {t.form.success.registerAnother}
                  </button>
                </div>
              </div>
            ) : (
              /* Registration Form — Compact one-screen layout on mobile & balanced spacious layout on desktop */
              <form onSubmit={handleSubmit} noValidate>
                <div className="flex items-start justify-between gap-2 border-b border-white/10 pb-2.5 sm:pb-4">
                  <div className="min-w-0">
                    <button
                      type="button"
                      data-testid="form-back-btn"
                      onClick={slideBackToReady}
                      className="relative z-20 mb-1 inline-flex min-h-[34px] items-center gap-1.5 pe-3 py-1 text-xs font-medium text-zinc-300 transition-colors hover:text-white sm:mb-1.5"
                    >
                      <BackArrow className="h-3.5 w-3.5" />
                      <span>{t.ready.backToPrompt}</span>
                    </button>
                    <h3 className="font-display text-lg leading-tight font-bold text-white sm:text-2xl">
                      {t.form.title}
                    </h3>
                    <p className="mt-0.5 flex items-center gap-1.5 text-[11px] text-zinc-400 sm:mt-1 sm:text-xs">
                      <Calendar className="h-3 w-3 shrink-0 text-[#D46D77] sm:h-3.5 sm:w-3.5" />
                      <span>{t.form.subtitle}</span>
                    </p>
                  </div>
                  <img
                    src="/assets/logo-emblem.png"
                    alt=""
                    aria-hidden="true"
                    className="mt-1 h-6 w-auto shrink-0 object-contain sm:h-9"
                  />
                </div>

                {/* Honeypot anti-bot field */}
                <input
                  type="text"
                  name="website"
                  tabIndex={-1}
                  autoComplete="off"
                  value={honeypot}
                  onChange={(e) => setHoneypot(e.target.value)}
                  className="pointer-events-none fixed -left-[9999px] h-0 w-0 opacity-0"
                  aria-hidden="true"
                />

                {/* Personal Information Grid — 2 columns even on mobile so entire form fits in ONE screen! */}
                <div className="mt-2.5 grid grid-cols-2 gap-x-2.5 gap-y-2 sm:mt-4 sm:gap-x-3.5 sm:gap-y-2.5">
                  <div>
                    <label htmlFor="firstName" className="block text-[11px] font-medium text-white sm:text-xs">
                      {t.form.firstName} *
                    </label>
                    <input
                      id="firstName"
                      name="firstName"
                      type="text"
                      required
                      autoComplete="given-name"
                      value={firstName}
                      onChange={(e) => setFirstName(e.target.value)}
                      onBlur={() => setTouched((p) => ({ ...p, first_name: true }))}
                      placeholder={t.form.firstNamePlaceholder}
                      aria-invalid={Boolean(getFieldError('first_name'))}
                      aria-describedby="err-firstName"
                      className={`mt-1 h-9 w-full rounded-lg border bg-[#13131A] px-2.5 text-xs text-white placeholder:text-zinc-500 focus:outline-none sm:h-11 sm:px-3.5 sm:text-sm ${
                        getFieldError('first_name')
                          ? 'border-[#F0717E] bg-[#1E0D11] focus:border-[#F0717E]'
                          : 'border-white/15 focus:border-[#D46D77]'
                      }`}
                    />
                    {getFieldError('first_name') && (
                      <p id="err-firstName" className="mt-0.5 text-[10px] text-[#EB8490] sm:text-xs">
                        {getFieldError('first_name')}
                      </p>
                    )}
                  </div>

                  <div>
                    <label htmlFor="lastName" className="block text-[11px] font-medium text-white sm:text-xs">
                      {t.form.lastName} *
                    </label>
                    <input
                      id="lastName"
                      name="lastName"
                      type="text"
                      required
                      autoComplete="family-name"
                      value={lastName}
                      onChange={(e) => setLastName(e.target.value)}
                      onBlur={() => setTouched((p) => ({ ...p, last_name: true }))}
                      placeholder={t.form.lastNamePlaceholder}
                      aria-invalid={Boolean(getFieldError('last_name'))}
                      aria-describedby="err-lastName"
                      className={`mt-1 h-9 w-full rounded-lg border bg-[#13131A] px-2.5 text-xs text-white placeholder:text-zinc-500 focus:outline-none sm:h-11 sm:px-3.5 sm:text-sm ${
                        getFieldError('last_name')
                          ? 'border-[#F0717E] bg-[#1E0D11] focus:border-[#F0717E]'
                          : 'border-white/15 focus:border-[#D46D77]'
                      }`}
                    />
                    {getFieldError('last_name') && (
                      <p id="err-lastName" className="mt-0.5 text-[10px] text-[#EB8490] sm:text-xs">
                        {getFieldError('last_name')}
                      </p>
                    )}
                  </div>

                  <div>
                    <label htmlFor="specialty" className="block truncate text-[11px] font-medium text-white sm:text-xs">
                      {t.form.specialty} *
                    </label>
                    <input
                      id="specialty"
                      name="specialty"
                      type="text"
                      required
                      value={specialty}
                      onChange={(e) => setSpecialty(e.target.value)}
                      onBlur={() => setTouched((p) => ({ ...p, specialty: true }))}
                      placeholder={t.form.specialtyPlaceholder}
                      aria-invalid={Boolean(getFieldError('specialty'))}
                      aria-describedby="err-specialty"
                      className={`mt-1 h-9 w-full rounded-lg border bg-[#13131A] px-2.5 text-xs text-white placeholder:text-zinc-500 focus:outline-none sm:h-11 sm:px-3.5 sm:text-sm ${
                        getFieldError('specialty')
                          ? 'border-[#F0717E] bg-[#1E0D11] focus:border-[#F0717E]'
                          : 'border-white/15 focus:border-[#D46D77]'
                      }`}
                    />
                    {getFieldError('specialty') && (
                      <p id="err-specialty" className="mt-0.5 text-[10px] text-[#EB8490] sm:text-xs">
                        {getFieldError('specialty')}
                      </p>
                    )}
                  </div>

                  <div>
                    <label htmlFor="email" className="block text-[11px] font-medium text-white sm:text-xs">
                      {t.form.email} *
                    </label>
                    <input
                      id="email"
                      name="email"
                      type="email"
                      required
                      autoComplete="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      onBlur={() => setTouched((p) => ({ ...p, email: true }))}
                      placeholder={t.form.emailPlaceholder}
                      aria-invalid={Boolean(getFieldError('email'))}
                      aria-describedby="err-email"
                      className={`mt-1 h-9 w-full rounded-lg border bg-[#13131A] px-2.5 text-xs text-white placeholder:text-zinc-500 focus:outline-none sm:h-11 sm:px-3.5 sm:text-sm ${
                        getFieldError('email')
                          ? 'border-[#F0717E] bg-[#1E0D11] focus:border-[#F0717E]'
                          : 'border-white/15 focus:border-[#D46D77]'
                      }`}
                    />
                    {getFieldError('email') && (
                      <p id="err-email" className="mt-0.5 text-[10px] text-[#EB8490] sm:text-xs">
                        {getFieldError('email')}
                      </p>
                    )}
                  </div>
                </div>

                {/* Workshop Selection — 2 columns side-by-side on mobile & desktop */}
                <fieldset className="mt-2.5 sm:mt-3.5">
                  <legend className="text-[11px] font-medium text-white sm:text-xs">
                    {t.form.workshopLabel} *
                  </legend>
                  <div
                    role="radiogroup"
                    aria-label={t.form.workshopLabel}
                    className="mt-1.5 grid grid-cols-2 gap-2 sm:mt-2 sm:gap-3"
                  >
                    {WORKSHOPS.map((w) => {
                      const active = workshopId === w.id;
                      return (
                        <button
                          key={w.id}
                          type="button"
                          role="radio"
                          aria-checked={active}
                          data-testid={`workshop-option-${w.id}`}
                          onClick={() => handleWorkshopChange(w.id)}
                          className={`flex flex-col justify-between rounded-xl border p-2.5 text-start transition-colors duration-150 sm:p-3.5 ${
                            active
                              ? 'border-[#D46D77] bg-[#D46D77]/15 text-white ring-1 ring-[#D46D77]/60'
                              : 'border-white/15 bg-[#13131A] text-zinc-400 hover:border-[#D46D77]/50 hover:text-white'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-1.5">
                            <span className="text-xs font-semibold leading-tight text-white sm:text-sm">
                              {w.shortTitle[lang]}
                            </span>
                            <span
                              className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full border sm:mt-0.5 sm:h-5 sm:w-5 ${
                                active
                                  ? 'border-[#D46D77] bg-[#D46D77] text-black'
                                  : 'border-white/30'
                              }`}
                            >
                              {active && <Check className="h-3 w-3 stroke-[2.5] sm:h-3.5 sm:w-3.5" />}
                            </span>
                          </div>
                          <p className="mt-1 text-[10px] text-zinc-400 sm:mt-1.5 sm:text-xs">
                            {w.level[lang]}
                          </p>
                        </button>
                      );
                    })}
                  </div>
                </fieldset>

                {/* 2-Day Workshop Dates: 22 Dec & 23 Dec */}
                <fieldset className="mt-2.5 sm:mt-3.5">
                  <legend className="text-[11px] font-medium text-white sm:text-xs">
                    {t.form.dateLabel} *
                  </legend>
                  <div className="mt-1.5 grid grid-cols-2 gap-2 sm:mt-2 sm:gap-3">
                    {ATTENDANCE_DAYS.map((day) => {
                      const active = attendanceDay === day.id;
                      return (
                        <button
                          key={day.id}
                          type="button"
                          data-testid={`day-option-${day.id}`}
                          onClick={() => setAttendanceDay(day.id)}
                          className={`flex h-9 items-center justify-center gap-1.5 rounded-lg border px-3 text-xs font-semibold transition-colors duration-150 sm:h-11 sm:gap-2 sm:px-4 sm:text-sm ${
                            active
                              ? 'border-[#D46D77] bg-[#D46D77] text-black'
                              : 'border-white/15 bg-[#13131A] text-zinc-300 hover:border-[#D46D77]/60 hover:text-white'
                          }`}
                        >
                          <Calendar className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                          <span>{day.label[lang]}</span>
                        </button>
                      );
                    })}
                  </div>
                </fieldset>

                {/* Calm, Eye-Pleasing Lunch Reservation Card — Compact on mobile */}
                <label
                  htmlFor="wantsLunch"
                  className={`group mt-2.5 flex cursor-pointer items-center gap-3 rounded-xl border p-2.5 transition-all duration-300 ease-out sm:mt-4 sm:gap-4 sm:rounded-2xl sm:p-4 ${
                    wantsLunch
                      ? 'border-[#D46D77]/40 bg-[#D46D77]/[0.07] shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]'
                      : 'border-white/10 bg-white/[0.025] hover:border-white/20 hover:bg-white/[0.04]'
                  }`}
                >
                  <input
                    id="wantsLunch"
                    data-testid="lunch-checkbox"
                    type="checkbox"
                    checked={wantsLunch}
                    onChange={(e) => setWantsLunch(e.target.checked)}
                    className="sr-only"
                  />

                  <span
                    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border transition-colors duration-300 sm:h-11 sm:w-11 sm:rounded-xl ${
                      wantsLunch
                        ? 'border-[#D46D77]/35 bg-[#D46D77]/15 text-[#E8A0A7]'
                        : 'border-white/10 bg-white/[0.04] text-zinc-400 group-hover:text-zinc-200'
                    }`}
                  >
                    <Utensils className="h-4 w-4 stroke-[1.6] sm:h-5 sm:w-5" />
                  </span>

                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                      <span className="text-xs font-medium text-zinc-100 sm:text-sm">
                        {t.form.lunchTitle}
                      </span>
                      <span
                        className={`font-mono-tabular rounded-full px-2 py-0.5 text-[10px] font-medium transition-colors duration-300 sm:px-2.5 sm:text-[11px] ${
                          wantsLunch
                            ? 'bg-[#D46D77]/20 text-[#F1C1C6]'
                            : 'bg-white/[0.06] text-zinc-400'
                        }`}
                      >
                        {t.form.lunchPriceBadge}
                      </span>
                    </div>
                    <p className="mt-0.5 line-clamp-1 text-[10px] leading-snug text-zinc-400 sm:mt-1 sm:line-clamp-none sm:text-xs sm:leading-relaxed">
                      {t.form.lunchDesc}
                    </p>
                  </div>

                  <span
                    aria-hidden="true"
                    className={`relative flex h-5 w-9 shrink-0 items-center rounded-full border p-0.5 transition-colors duration-300 sm:h-6 sm:w-11 ${
                      wantsLunch
                        ? 'border-[#D46D77]/50 bg-[#D46D77]/75'
                        : 'border-white/15 bg-white/10'
                    }`}
                  >
                    <span
                      className={`h-3.5 w-3.5 rounded-full bg-white shadow-xs transition-transform duration-300 ease-out sm:h-4.5 sm:w-4.5 ${
                        wantsLunch
                          ? 'translate-x-4 rtl:-translate-x-4 sm:translate-x-5 sm:rtl:-translate-x-5'
                          : 'translate-x-0'
                      }`}
                    />
                  </span>
                </label>

                {/* Custom Form Validation Error Summary Banner */}
                {validationBanner && validationBanner.length > 0 && (
                  <div
                    ref={errorAlertRef}
                    role="alert"
                    data-testid="form-validation-banner"
                    className="mt-2.5 flex items-center gap-2 rounded-xl border border-[#F0717E]/50 bg-[#230B10] px-3 py-2 text-[11px] text-white sm:mt-3.5 sm:items-start sm:gap-3 sm:px-4 sm:py-3 sm:text-xs"
                  >
                    <AlertCircle className="h-4 w-4 shrink-0 text-[#F0717E]" />
                    <div className="min-w-0">
                      <p className="truncate font-semibold text-[#F6B3BA]">
                        {t.form.errors.summaryTitle}
                      </p>
                      <p className="truncate text-zinc-300">{validationBanner.join(' · ')}</p>
                    </div>
                  </div>
                )}

                {serverError && (
                  <div
                    role="alert"
                    data-testid="form-server-error"
                    className="mt-2.5 rounded-lg border border-[#D46D77]/60 bg-[#3B1119] px-3 py-2 text-xs text-white sm:mt-3.5 sm:px-4 sm:py-2.5 sm:text-sm"
                  >
                    {serverError}
                  </div>
                )}

                {/* Summary & Submit Bar — Single horizontal row even on mobile! */}
                <div className="mt-3 flex flex-row items-center justify-between gap-3 border-t border-white/10 pt-3 sm:mt-5 sm:pt-4">
                  <div className="min-w-0">
                    <p className="text-[10px] text-zinc-400 sm:text-xs">{t.form.dueOnArrival}</p>
                    <p
                      data-testid="arrival-total"
                      className="font-mono-tabular text-base font-bold text-white sm:text-xl"
                    >
                      {wantsLunch ? `${LUNCH_PRICE_DA} DA` : `0 DA`}
                      <span className="ms-1.5 hidden text-xs font-normal text-zinc-400 sm:inline">
                        {wantsLunch ? '' : `(${t.form.freeEntry})`}
                      </span>
                    </p>
                  </div>

                  <button
                    type="submit"
                    data-testid="submit-registration-btn"
                    disabled={submitting}
                    aria-busy={submitting}
                    className="inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-lg bg-[#D46D77] px-4 text-xs font-semibold text-black transition-all duration-150 hover:bg-[#EB8490] disabled:opacity-65 sm:h-12 sm:min-w-[200px] sm:px-6 sm:text-sm"
                  >
                    {submitting ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        <span>{t.form.submitting}</span>
                      </>
                    ) : (
                      <>
                        <span>{t.form.submit}</span>
                        <ForwardArrow className="h-4 w-4" />
                      </>
                    )}
                  </button>
                </div>

                <p className="mt-2 hidden items-center gap-1.5 text-[11px] text-zinc-500 sm:mt-3 sm:flex">
                  <Lock className="h-3.5 w-3.5 shrink-0" />
                  <span>{t.form.securityNote}</span>
                </p>
              </form>
            )}
          </div>
        </div>
      </div>
      </div>
    </section>
  );
}
