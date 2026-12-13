import { useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import {
  ArrowLeft,
  ArrowRight,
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
  LUNCH_PRICE_DA,
  VENUE_INFO,
  WORKSHOPS,
  type AttendanceDayId,
  type RegistrationRecord,
  type WorkshopId,
} from '../types/workshop';
import { EsperanzaCanvasBg } from './EsperanzaCanvasBg';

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

  const [step, setStep] = useState<'ready' | 'form'>('ready');
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [specialty, setSpecialty] = useState('');
  const [email, setEmail] = useState('');
  const [workshopId, setWorkshopId] = useState<WorkshopId>('video-editing');
  const [attendanceDay, setAttendanceDay] = useState<AttendanceDayId>('day-1');
  const [wantsLunch, setWantsLunch] = useState(false);
  const [honeypot, setHoneypot] = useState('');

  const [touched, setTouched] = useState<Partial<Record<FieldName, boolean>>>({});
  const [submitting, setSubmitting] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);
  const [confirmed, setConfirmed] = useState<RegistrationRecord | null>(null);

  const readyPanelRef = useRef<HTMLDivElement | null>(null);
  const formPanelRef = useRef<HTMLDivElement | null>(null);

  // Sync preselected workshop when triggered from Section 3 Video Showcase modal
  useEffect(() => {
    if (preselectedWorkshop) {
      setWorkshopId(preselectedWorkshop);
      const found = WORKSHOPS.find((w) => w.id === preselectedWorkshop);
      if (found) setAttendanceDay(found.defaultDay);
    }
  }, [preselectedWorkshop]);

  useEffect(() => {
    if (forceOpenFormSignal > 0 && step === 'ready') {
      animateToForm();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [forceOpenFormSignal]);

  // GSAP Slide-Left (mirrored for RTL) transition from "Are You Ready?" to Registration Form
  const animateToForm = () => {
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const outDir = isRtl ? 100 : -100;
    const inDir = isRtl ? -60 : 60;

    if (reduced || !readyPanelRef.current) {
      setStep('form');
      return;
    }

    gsap.to(readyPanelRef.current, {
      xPercent: outDir,
      opacity: 0,
      duration: 0.42,
      ease: 'power3.in',
      onComplete: () => {
        setStep('form');
        requestAnimationFrame(() => {
          if (!formPanelRef.current) return;
          gsap.fromTo(
            formPanelRef.current,
            { xPercent: inDir, opacity: 0 },
            { xPercent: 0, opacity: 1, duration: 0.48, ease: 'power3.out' },
          );
        });
      },
    });
  };

  const animateBackToReady = () => {
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const outDir = isRtl ? -80 : 80;
    const inDir = isRtl ? 60 : -60;

    if (reduced || !formPanelRef.current) {
      setStep('ready');
      return;
    }

    gsap.to(formPanelRef.current, {
      xPercent: outDir,
      opacity: 0,
      duration: 0.28,
      ease: 'power2.in',
      onComplete: () => {
        setStep('ready');
        requestAnimationFrame(() => {
          if (!readyPanelRef.current) return;
          gsap.fromTo(
            readyPanelRef.current,
            { xPercent: inDir, opacity: 0 },
            { xPercent: 0, opacity: 1, duration: 0.38, ease: 'power3.out' },
          );
        });
      },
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

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setServerError(null);
    setTouched({ first_name: true, last_name: true, specialty: true, email: true });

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
    if (!parsed.success) {
      return;
    }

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
      className="snap-section relative flex min-h-screen w-full items-center justify-center overflow-hidden px-4 py-24 sm:px-8"
    >
      {/* Exact same interactive looping Esperanza gradient background as Section 1 Hero */}
      <EsperanzaCanvasBg interactive />

      <div className="relative z-10 mx-auto w-full max-w-4xl">
        {/* STATE A: "ARE YOU READY?" WITH ESPERANZA LOGO */}
        {step === 'ready' && (
          <div
            ref={readyPanelRef}
            data-testid="ready-screen"
            className="flex flex-col items-center text-center will-change-transform"
          >
            <img
              src="/assets/logo-emblem.png"
              alt={t.brand.fullName}
              width={260}
              height={130}
              className="w-44 object-contain drop-shadow-[0_18px_32px_rgba(12,3,6,0.75)] sm:w-60"
            />

            <p className="font-mono-tabular mt-6 text-xs font-medium tracking-[0.24em] text-[#D46D77] uppercase">
              04 / 04 · {t.ready.eyebrow}
            </p>

            <h2 className="font-display mt-3 text-4xl font-black tracking-tight text-[#F5EEE8] sm:text-6xl lg:text-7xl">
              {t.ready.headline}
            </h2>

            <p className="mt-4 max-w-lg text-sm leading-relaxed text-[#D8C9C2] sm:text-base">
              {t.ready.subline}
            </p>

            <button
              type="button"
              data-testid="ready-start-btn"
              onClick={animateToForm}
              className="group mt-8 inline-flex min-h-[54px] items-center gap-3 rounded-xl bg-[#D46D77] px-8 py-3.5 text-base font-semibold text-[#1C060A] shadow-[0_14px_34px_rgba(14,3,6,0.55)] transition-transform duration-150 hover:bg-[#E4848E] active:scale-[0.98]"
            >
              <span>{t.ready.cta}</span>
              <ForwardArrow className="h-5 w-5 stroke-[2] transition-transform duration-150 group-hover:translate-x-1 rtl:group-hover:-translate-x-1" />
            </button>
          </div>
        )}

        {/* STATE B: SLID-IN REGISTRATION FORM OR PEAK-END CONFIRMATION */}
        {step === 'form' && (
          <div
            ref={formPanelRef}
            data-testid="registration-form-panel"
            className="mx-auto w-full max-w-3xl rounded-2xl border border-[#D46D77]/32 bg-[#23090E]/92 p-6 shadow-[0_24px_60px_rgba(10,2,4,0.72)] backdrop-blur-md will-change-transform sm:p-8"
          >
            {confirmed ? (
              /* Peak-End Success Confirmation Card */
              <div data-testid="registration-success" className="py-4 text-center">
                <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full border border-[#D46D77]/50 bg-[#D46D77]/15 text-[#E4848E]">
                  <CheckCircle2 className="h-8 w-8 stroke-[1.75]" />
                </div>

                <p className="font-mono-tabular mt-4 text-xs font-medium tracking-[0.22em] text-[#D46D77] uppercase">
                  {t.form.success.badge}
                </p>
                <h3 className="font-display mt-2 text-3xl font-bold text-[#F5EEE8]">
                  {t.form.success.title}
                </h3>
                <p className="mx-auto mt-2 max-w-md text-sm text-[#C9B9B2]">
                  {t.form.success.subtitle}
                </p>

                <div className="mx-auto mt-6 max-w-lg rounded-xl border border-[#D46D77]/25 bg-[#310E16]/80 p-5 text-start">
                  <div className="flex items-center justify-between border-b border-[#F5EEE8]/10 pb-3">
                    <span className="text-xs text-[#C9B9B2]">{t.form.success.codeLabel}</span>
                    <span
                      data-testid="confirmed-code"
                      className="font-mono-tabular rounded-md bg-[#D46D77]/20 px-2.5 py-1 text-sm font-semibold text-[#F5EEE8]"
                    >
                      {confirmed.registration_code}
                    </span>
                  </div>
                  <dl className="mt-3 space-y-2.5 text-sm">
                    <div className="flex justify-between gap-4">
                      <dt className="text-[#C9B9B2]">{t.form.success.workshopLabel}</dt>
                      <dd className="text-end font-medium text-[#F5EEE8]">
                        {selectedWorkshopInfo?.title[lang]}
                      </dd>
                    </div>
                    <div className="flex justify-between gap-4">
                      <dt className="text-[#C9B9B2]">{t.form.success.dayLabel}</dt>
                      <dd className="text-end font-medium text-[#F5EEE8]">
                        {selectedDayInfo?.label[lang]} · {selectedDayInfo?.dateLabel[lang]}
                      </dd>
                    </div>
                    <div className="flex justify-between gap-4">
                      <dt className="text-[#C9B9B2]">{t.form.success.lunchLabel}</dt>
                      <dd className="font-mono-tabular text-end font-medium text-[#E4848E]">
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
                    className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-[#D46D77] px-5 py-2.5 text-sm font-semibold text-[#1B060A] hover:bg-[#E4848E]"
                  >
                    <span>{t.form.success.venueBtn}</span>
                    <ExternalLink className="h-4 w-4" />
                  </a>
                  <button
                    type="button"
                    onClick={resetForm}
                    className="min-h-[44px] rounded-lg border border-[#F5EEE8]/25 px-5 py-2.5 text-sm font-medium text-[#F5EEE8] hover:bg-white/5"
                  >
                    {t.form.success.registerAnother}
                  </button>
                </div>
              </div>
            ) : (
              /* Registration Form */
              <form onSubmit={handleSubmit} noValidate>
                <div className="flex items-start justify-between gap-4 border-b border-[#F5EEE8]/10 pb-5">
                  <div>
                    <button
                      type="button"
                      onClick={animateBackToReady}
                      className="mb-2 inline-flex items-center gap-1.5 text-xs font-medium text-[#C9B9B2] transition-colors hover:text-[#F5EEE8]"
                    >
                      <BackArrow className="h-3.5 w-3.5" />
                      <span>{t.ready.backToPrompt}</span>
                    </button>
                    <h3 className="font-display text-2xl font-bold text-[#F5EEE8] sm:text-3xl">
                      {t.form.title}
                    </h3>
                    <p className="mt-1 text-sm text-[#C9B9B2]">{t.form.subtitle}</p>
                  </div>
                  <img
                    src="/assets/logo-emblem.png"
                    alt=""
                    aria-hidden="true"
                    className="hidden h-10 w-auto object-contain sm:block"
                  />
                </div>

                {/* Honeypot anti-bot field (hidden from real users) */}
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

                {/* Personal Information Grid */}
                <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2">
                  {/* First Name */}
                  <div>
                    <label htmlFor="firstName" className="block text-xs font-medium text-[#F5EEE8]">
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
                      className="mt-1.5 h-11 w-full rounded-lg border border-[#D46D77]/30 bg-[#310E16]/85 px-3.5 text-sm text-[#F5EEE8] placeholder:text-[#9F8882] focus:border-[#D46D77] focus:outline-none"
                    />
                    <p id="err-firstName" className="mt-1 min-h-[16px] text-xs text-[#F49AA2]">
                      {getFieldError('first_name') ?? ''}
                    </p>
                  </div>

                  {/* Last Name */}
                  <div>
                    <label htmlFor="lastName" className="block text-xs font-medium text-[#F5EEE8]">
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
                      className="mt-1.5 h-11 w-full rounded-lg border border-[#D46D77]/30 bg-[#310E16]/85 px-3.5 text-sm text-[#F5EEE8] placeholder:text-[#9F8882] focus:border-[#D46D77] focus:outline-none"
                    />
                    <p id="err-lastName" className="mt-1 min-h-[16px] text-xs text-[#F49AA2]">
                      {getFieldError('last_name') ?? ''}
                    </p>
                  </div>

                  {/* Specialty */}
                  <div>
                    <label htmlFor="specialty" className="block text-xs font-medium text-[#F5EEE8]">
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
                      className="mt-1.5 h-11 w-full rounded-lg border border-[#D46D77]/30 bg-[#310E16]/85 px-3.5 text-sm text-[#F5EEE8] placeholder:text-[#9F8882] focus:border-[#D46D77] focus:outline-none"
                    />
                    <p id="err-specialty" className="mt-1 min-h-[16px] text-xs text-[#F49AA2]">
                      {getFieldError('specialty') ?? ''}
                    </p>
                  </div>

                  {/* Email */}
                  <div>
                    <label htmlFor="email" className="block text-xs font-medium text-[#F5EEE8]">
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
                      className="mt-1.5 h-11 w-full rounded-lg border border-[#D46D77]/30 bg-[#310E16]/85 px-3.5 text-sm text-[#F5EEE8] placeholder:text-[#9F8882] focus:border-[#D46D77] focus:outline-none"
                    />
                    <p id="err-email" className="mt-1 min-h-[16px] text-xs text-[#F49AA2]">
                      {getFieldError('email') ?? ''}
                    </p>
                  </div>
                </div>

                {/* Workshop Selection (Strictly ONLY ONE of 3 workshops) */}
                <fieldset className="mt-4">
                  <legend className="text-xs font-medium text-[#F5EEE8]">
                    {t.form.workshopLabel} *
                  </legend>
                  <div
                    role="radiogroup"
                    aria-label={t.form.workshopLabel}
                    className="mt-2 grid grid-cols-1 gap-3 sm:grid-cols-3"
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
                          className={`flex flex-col justify-between rounded-xl border p-3.5 text-start transition-colors duration-150 ${
                            active
                              ? 'border-[#D46D77] bg-[#4A1923] text-[#F5EEE8] ring-1 ring-[#D46D77]/60'
                              : 'border-[#F5EEE8]/15 bg-[#310E16]/65 text-[#C9B9B2] hover:border-[#D46D77]/50 hover:text-[#F5EEE8]'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <span className="text-sm font-semibold leading-snug text-[#F5EEE8]">
                              {w.shortTitle[lang]}
                            </span>
                            <span
                              className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border ${
                                active
                                  ? 'border-[#D46D77] bg-[#D46D77] text-[#1C060A]'
                                  : 'border-[#F5EEE8]/30'
                              }`}
                            >
                              {active && <Check className="h-3.5 w-3.5 stroke-[2.5]" />}
                            </span>
                          </div>
                          <p className="mt-2 text-xs leading-relaxed text-[#C9B9B2]">
                            {w.level[lang]}
                          </p>
                        </button>
                      );
                    })}
                  </div>
                </fieldset>

                {/* Attendance Day Selector */}
                <fieldset className="mt-5">
                  <legend className="text-xs font-medium text-[#F5EEE8]">
                    {t.form.dayLabel} *
                  </legend>
                  <div className="mt-2 grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                    {ATTENDANCE_DAYS.map((day) => {
                      const active = attendanceDay === day.id;
                      return (
                        <button
                          key={day.id}
                          type="button"
                          data-testid={`day-option-${day.id}`}
                          onClick={() => setAttendanceDay(day.id)}
                          className={`min-h-[44px] rounded-lg border px-3.5 py-2 text-start transition-colors duration-150 ${
                            active
                              ? 'border-[#D46D77] bg-[#4A1923] text-[#F5EEE8]'
                              : 'border-[#F5EEE8]/15 bg-[#310E16]/60 text-[#C9B9B2] hover:border-[#D46D77]/45'
                          }`}
                        >
                          <p className="text-xs font-semibold text-[#F5EEE8]">{day.label[lang]}</p>
                          <p className="font-mono-tabular mt-0.5 text-[11px] text-[#C9B9B2]">
                            {day.dateLabel[lang]}
                          </p>
                        </button>
                      );
                    })}
                  </div>
                </fieldset>

                {/* Lunch Reservation Checkbox (Optional 200 DA — Paid upon arrival) */}
                <label
                  htmlFor="wantsLunch"
                  className={`mt-5 flex cursor-pointer items-start gap-3.5 rounded-xl border p-4 transition-colors duration-150 ${
                    wantsLunch
                      ? 'border-[#D46D77] bg-[#4A1923]/90'
                      : 'border-[#F5EEE8]/15 bg-[#310E16]/70 hover:border-[#D46D77]/45'
                  }`}
                >
                  <input
                    id="wantsLunch"
                    data-testid="lunch-checkbox"
                    type="checkbox"
                    checked={wantsLunch}
                    onChange={(e) => setWantsLunch(e.target.checked)}
                    className="mt-1 h-5 w-5 shrink-0 cursor-pointer accent-[#D46D77]"
                  />
                  <div className="flex-1">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="flex items-center gap-2 text-sm font-semibold text-[#F5EEE8]">
                        <Utensils className="h-4 w-4 text-[#D46D77] stroke-[1.75]" />
                        <span>{t.form.lunchTitle}</span>
                      </span>
                      <span className="font-mono-tabular rounded-md border border-[#D46D77]/40 bg-[#D46D77]/15 px-2.5 py-0.5 text-xs font-semibold text-[#F5EEE8]">
                        {t.form.lunchPriceBadge}
                      </span>
                    </div>
                    <p className="mt-1 text-xs leading-relaxed text-[#C9B9B2]">
                      {t.form.lunchDesc}
                    </p>
                  </div>
                </label>

                {/* Server / Security Error Banner */}
                {serverError && (
                  <div
                    role="alert"
                    data-testid="form-server-error"
                    className="mt-4 rounded-lg border border-[#F49AA2]/50 bg-[#5C1722] px-4 py-3 text-sm text-[#F5EEE8]"
                  >
                    {serverError}
                  </div>
                )}

                {/* Summary & Submit Bar */}
                <div className="mt-6 flex flex-col items-stretch justify-between gap-4 border-t border-[#F5EEE8]/10 pt-5 sm:flex-row sm:items-center">
                  <div>
                    <p className="text-xs text-[#C9B9B2]">{t.form.dueOnArrival}</p>
                    <p
                      data-testid="arrival-total"
                      className="font-mono-tabular text-xl font-bold text-[#F5EEE8]"
                    >
                      {wantsLunch ? `${LUNCH_PRICE_DA} DA` : `0 DA`}
                      <span className="ms-2 text-xs font-normal text-[#C9B9B2]">
                        {wantsLunch ? '' : `(${t.form.freeEntry})`}
                      </span>
                    </p>
                  </div>

                  <button
                    type="submit"
                    data-testid="submit-registration-btn"
                    disabled={submitting}
                    aria-busy={submitting}
                    className="inline-flex min-h-[48px] min-w-[200px] items-center justify-center gap-2 rounded-lg bg-[#D46D77] px-6 py-3 text-sm font-semibold text-[#1B060A] transition-all duration-150 hover:bg-[#E4848E] disabled:opacity-65"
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

                <p className="mt-4 flex items-center gap-1.5 text-[11px] text-[#9F8882]">
                  <Lock className="h-3.5 w-3.5 shrink-0" />
                  <span>{t.form.securityNote}</span>
                </p>
              </form>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
