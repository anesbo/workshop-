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
  getAttendanceDayLabel,
  type AttendanceDayId,
  type RegistrationRecord,
  type SingleAttendanceDayId,
  type WorkshopId,
} from '../types/workshop';
import { EsperanzaCanvasBg } from './EsperanzaCanvasBg';
import { FloatingGlassIcons } from './FloatingGlassIcons';
import { useScrollTextFade } from '../hooks/useScrollTextFade';

type FieldName = 'first_name' | 'last_name' | 'specialty' | 'email' | 'attendance_day';

export function ReadyRegisterSection() {
  const { t, lang, isRtl } = useLanguage();

  const [isFormOpen, setIsFormOpen] = useState(false);
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [specialty, setSpecialty] = useState('');
  const [email, setEmail] = useState('');
  const [workshopId, setWorkshopId] = useState<WorkshopId>('video-editing');
  const [selectedDays, setSelectedDays] = useState<SingleAttendanceDayId[]>([]);
  const attendanceDay: AttendanceDayId | null =
    selectedDays.length === 2
      ? 'both-days'
      : selectedDays.length === 1
        ? selectedDays[0]
        : null;
  const [wantsLunch, setWantsLunch] = useState(false);
  const [honeypot, setHoneypot] = useState('');

  const [touched, setTouched] = useState<Partial<Record<FieldName, boolean>>>({});
  const [validationBanner, setValidationBanner] = useState<string[] | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);
  const [confirmed, setConfirmed] = useState<RegistrationRecord | null>(null);

  const sectionRef = useRef<HTMLElement | null>(null);
  const trackRef = useRef<HTMLDivElement | null>(null);
  const formCardRef = useRef<HTMLDivElement | null>(null);
  const errorAlertRef = useRef<HTMLDivElement | null>(null);

  useScrollTextFade(sectionRef, {
    selector: isFormOpen ? '[data-form-fade]' : '[data-ready-fade]',
  });

  const slideToForm = () => {
    setIsFormOpen(true);
    if (!trackRef.current) return;
    gsap.to(trackRef.current, {
      xPercent: -50,
      duration: 0.56,
      ease: 'back.out(1.08)',
    });
    if (formCardRef.current) {
      gsap.fromTo(
        formCardRef.current,
        { opacity: 0.35, scale: 0.97 },
        { opacity: 1, scale: 1, duration: 0.44, delay: 0.1, ease: 'power3.out' },
      );
      const formNodes = formCardRef.current.querySelectorAll<HTMLElement>('[data-form-fade]');
      if (formNodes.length > 0) {
        gsap.fromTo(
          formNodes,
          { opacity: 0, y: 14 },
          {
            opacity: 1,
            y: 0,
            duration: 0.38,
            delay: 0.14,
            stagger: 0.04,
            ease: 'power3.out',
            clearProps: 'transform',
          },
        );
      }
    }
  };

  const slideBackToReady = () => {
    setIsFormOpen(false);
    if (!trackRef.current) return;
    gsap.to(trackRef.current, {
      xPercent: 0,
      duration: 0.46,
      ease: 'back.out(1.06)',
    });
    if (sectionRef.current) {
      const readyNodes = sectionRef.current.querySelectorAll<HTMLElement>('[data-ready-fade]');
      if (readyNodes.length > 0) {
        gsap.fromTo(
          readyNodes,
          { opacity: 0, y: 14 },
          {
            opacity: 1,
            y: 0,
            duration: 0.4,
            delay: 0.1,
            stagger: 0.045,
            ease: 'power3.out',
            clearProps: 'transform',
          },
        );
      }
    }
  };

  const getFieldError = (field: FieldName): string | null => {
    if (!touched[field]) return null;
    if (field === 'first_name' && firstName.trim().length < 2) return t.form.errors.firstName;
    if (field === 'last_name' && lastName.trim().length < 2) return t.form.errors.lastName;
    if (field === 'specialty' && specialty.trim().length < 2) return t.form.errors.specialty;
    if (field === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      return t.form.errors.email;
    }
    if (field === 'attendance_day' && !attendanceDay) {
      return t.form.errors.date;
    }
    return null;
  };

  const handleWorkshopChange = (id: WorkshopId) => {
    setWorkshopId(id);
  };

  const toggleAttendanceDay = (dayId: SingleAttendanceDayId) => {
    setSelectedDays((prev) =>
      prev.includes(dayId) ? prev.filter((d) => d !== dayId) : [...prev, dayId],
    );
    setTouched((p) => ({ ...p, attendance_day: true }));
  };

  useEffect(() => {
    if (!validationBanner) return;
    const stillBad: string[] = [];
    if (firstName.trim().length < 2) stillBad.push(t.form.firstName);
    if (lastName.trim().length < 2) stillBad.push(t.form.lastName);
    if (specialty.trim().length < 2) stillBad.push(t.form.specialty);
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) stillBad.push(t.form.email);
    if (!attendanceDay) stillBad.push(t.form.dateLabel);
    if (stillBad.length === 0) {
      setValidationBanner(null);
    } else if (stillBad.length !== validationBanner.length) {
      setValidationBanner(stillBad);
    }
  }, [firstName, lastName, specialty, email, attendanceDay, validationBanner, t.form]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setServerError(null);
    setTouched({
      first_name: true,
      last_name: true,
      specialty: true,
      email: true,
      attendance_day: true,
    });

    const invalidLabels: string[] = [];
    if (firstName.trim().length < 2) invalidLabels.push(t.form.firstName);
    if (lastName.trim().length < 2) invalidLabels.push(t.form.lastName);
    if (specialty.trim().length < 2) invalidLabels.push(t.form.specialty);
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) invalidLabels.push(t.form.email);
    if (!attendanceDay) invalidLabels.push(t.form.dateLabel);

    const candidate = {
      first_name: firstName,
      last_name: lastName,
      specialty,
      email,
      workshop_id: workshopId,
      attendance_day: attendanceDay ?? '',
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
    setSelectedDays([]);
    setWantsLunch(false);
    setTouched({});
    setValidationBanner(null);
    setServerError(null);
  };

  const ForwardArrow = isRtl ? ArrowLeft : ArrowRight;
  const BackArrow = isRtl ? ArrowRight : ArrowLeft;

  const selectedWorkshopInfo = WORKSHOPS.find((w) => w.id === (confirmed?.workshop_id ?? workshopId));
  const confirmedDayLabel = confirmed?.attendance_day
    ? getAttendanceDayLabel(confirmed.attendance_day, lang)
    : '';

  return (
    <section
      id="register"
      ref={sectionRef}
      className="snap-section relative h-svh min-h-[640px] w-full overflow-hidden bg-[#050507] text-white"
    >
      {/* Interactive Black + Pink/White triangulated canvas background */}
      <EsperanzaCanvasBg interactive />

      {/* Smaller varied-size glitching 3D liquid glass icons on mobile & desktop */}
      <FloatingGlassIcons variant="register" />

      {/* Strict dir="ltr" viewport wrapper so Arabic RTL never breaks the left slide */}
      <div dir="ltr" className="relative z-10 h-full w-full overflow-hidden">
        <div
          ref={trackRef}
          dir="ltr"
          className="flex h-full w-[200%] will-change-transform"
        >
          {/* PANE 1: "ARE YOU READY?" */}
          <div
            dir={isRtl ? 'rtl' : 'ltr'}
            data-testid="ready-screen"
            aria-hidden={isFormOpen}
            className="flex h-full w-1/2 shrink-0 flex-col items-center justify-center px-5 py-8 text-center"
          >
            <img
              data-ready-fade
              src="/assets/logo-emblem.png"
              alt={t.brand.fullName}
              width={260}
              height={130}
              className="w-44 object-contain drop-shadow-[0_20px_38px_rgba(0,0,0,0.9)] sm:w-60"
            />

            <p
              data-ready-fade
              className="font-mono-tabular mt-6 text-xs font-semibold tracking-[0.24em] text-[#D46D77] uppercase"
            >
              03 / 03 · {t.ready.eyebrow}
            </p>

            <h2
              data-ready-fade
              className="font-display mt-3 text-4xl font-black tracking-tight text-white sm:text-6xl lg:text-7xl"
            >
              {t.ready.headline}
            </h2>

            <p
              data-ready-fade
              className="mt-4 max-w-lg text-sm leading-relaxed text-zinc-200 sm:text-base"
            >
              {t.ready.subline}
            </p>

            <button
              type="button"
              data-ready-fade
              data-testid="ready-start-btn"
              onClick={slideToForm}
              className="group mt-8 inline-flex min-h-[54px] items-center gap-3 rounded-xl bg-[#D46D77] px-8 py-3.5 text-base font-semibold text-black shadow-[0_14px_38px_rgba(212,109,119,0.3)] transition-transform duration-150 hover:bg-[#EB8490] active:scale-[0.98]"
            >
              <span>{t.ready.cta}</span>
              <ForwardArrow className="h-5 w-5 stroke-[2] transition-transform duration-150 group-hover:translate-x-1 rtl:group-hover:-translate-x-1" />
            </button>
          </div>

          {/* PANE 2: REGISTRATION FORM — Full, sharp, perfectly aligned one-screen card on mobile & desktop */}
          <div
            dir={isRtl ? 'rtl' : 'ltr'}
            aria-hidden={!isFormOpen}
            className="flex h-full w-1/2 shrink-0 items-center justify-center overflow-hidden px-3 pt-2.5 pb-16 sm:px-8 sm:py-5"
          >
            <div
              ref={formCardRef}
              data-testid="registration-form-panel"
              className="mx-auto flex max-h-full w-full max-w-2xl flex-col overflow-y-auto rounded-2xl border border-[#D46D77]/40 bg-[#0A0A0E]/94 p-2.5 shadow-[0_28px_72px_rgba(0,0,0,0.92)] backdrop-blur-md sm:max-h-none sm:overflow-visible sm:p-6"
            >
              {confirmed ? (
                <div data-testid="registration-success" className="my-auto py-4 text-center">
                  <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full border border-[#D46D77]/60 bg-[#D46D77]/15 text-[#EB8490]">
                    <CheckCircle2 className="h-8 w-8 stroke-[1.75]" />
                  </div>

                  <p className="font-mono-tabular mt-4 text-xs font-semibold tracking-[0.22em] text-[#D46D77] uppercase">
                    {t.form.success.badge}
                  </p>
                  <h3 className="font-display mt-2 text-2xl font-bold text-white sm:text-3xl">
                    {t.form.success.title}
                  </h3>
                  <p className="mx-auto mt-2 max-w-md text-sm text-zinc-300">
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
                        <dd className="text-end font-semibold text-white">
                          {selectedWorkshopInfo?.title[lang]}
                        </dd>
                      </div>
                      <div className="flex justify-between gap-4">
                        <dt className="text-zinc-400">{t.form.success.dayLabel}</dt>
                        <dd className="text-end font-semibold text-white">
                          {confirmedDayLabel} · {EVENT_DATES_LABEL[lang]}
                        </dd>
                      </div>
                      <div className="flex justify-between gap-4">
                        <dt className="text-zinc-400">{t.form.success.lunchLabel}</dt>
                        <dd className="font-mono-tabular text-end font-semibold text-[#EB8490]">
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
                      className="inline-flex min-h-[46px] items-center gap-2 rounded-lg bg-[#D46D77] px-5 py-2.5 text-sm font-semibold text-black hover:bg-[#EB8490]"
                    >
                      <span>{t.form.success.venueBtn}</span>
                      <ExternalLink className="h-4 w-4" />
                    </a>
                    <button
                      type="button"
                      onClick={resetForm}
                      className="min-h-[46px] rounded-lg border border-white/25 px-5 py-2.5 text-sm font-medium text-white hover:bg-white/10"
                    >
                      {t.form.success.registerAnother}
                    </button>
                  </div>
                </div>
              ) : (
                <form
                  onSubmit={handleSubmit}
                  noValidate
                  className="flex flex-col gap-1.5 sm:gap-3"
                >
                  {/* Sharp Header */}
                  <div
                    data-form-fade
                    className="border-b border-white/12 pb-2 sm:pb-3"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <button
                        type="button"
                        data-testid="form-back-btn"
                        onClick={slideBackToReady}
                        className="relative z-20 inline-flex min-h-[28px] items-center gap-1.5 pe-3 text-xs font-semibold text-zinc-300 transition-colors hover:text-white"
                      >
                        <BackArrow className="h-4 w-4" />
                        <span>{t.ready.backToPrompt}</span>
                      </button>
                      <img
                        src="/assets/logo-emblem.png"
                        alt=""
                        aria-hidden="true"
                        className="h-6 w-auto shrink-0 object-contain sm:h-8"
                      />
                    </div>
                    <h3 className="font-display mt-0.5 text-lg leading-tight font-bold text-white sm:text-2xl">
                      {t.form.title}
                    </h3>
                    <p className="mt-0.5 flex items-center gap-1.5 text-[11px] font-medium text-zinc-300 sm:text-xs">
                      <Calendar className="h-3 w-3 shrink-0 text-[#D46D77] sm:h-3.5 sm:w-3.5" />
                      <span className="truncate">{t.form.subtitle}</span>
                    </p>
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

                  {/* Personal Information Grid — First & Last side-by-side, Specialty & Email full form width */}
                  <div
                    data-form-fade
                    className="grid grid-cols-2 gap-x-2.5 gap-y-1.5 sm:gap-x-4 sm:gap-y-2.5"
                  >
                    <div>
                      <label htmlFor="firstName" className="block text-[11px] font-semibold text-white sm:text-xs">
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
                        className={`mt-0.5 h-9 w-full rounded-lg border bg-[#14141C] px-3 text-sm font-medium text-white placeholder:text-zinc-500 focus:outline-none sm:mt-1 sm:h-10.5 ${
                          getFieldError('first_name')
                            ? 'border-[#F0717E] bg-[#1E0D11] focus:border-[#F0717E]'
                            : 'border-white/20 focus:border-[#D46D77]'
                        }`}
                      />
                      {getFieldError('first_name') && (
                        <p id="err-firstName" className="mt-0.5 text-[11px] font-medium text-[#F49AA2]">
                          {getFieldError('first_name')}
                        </p>
                      )}
                    </div>

                    <div>
                      <label htmlFor="lastName" className="block text-[11px] font-semibold text-white sm:text-xs">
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
                        className={`mt-0.5 h-9 w-full rounded-lg border bg-[#14141C] px-3 text-sm font-medium text-white placeholder:text-zinc-500 focus:outline-none sm:mt-1 sm:h-10.5 ${
                          getFieldError('last_name')
                            ? 'border-[#F0717E] bg-[#1E0D11] focus:border-[#F0717E]'
                            : 'border-white/20 focus:border-[#D46D77]'
                        }`}
                      />
                      {getFieldError('last_name') && (
                        <p id="err-lastName" className="mt-0.5 text-[11px] font-medium text-[#F49AA2]">
                          {getFieldError('last_name')}
                        </p>
                      )}
                    </div>

                    <div className="col-span-2">
                      <label htmlFor="specialty" className="block text-[11px] font-semibold text-white sm:text-xs">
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
                        className={`mt-0.5 h-9 w-full rounded-lg border bg-[#14141C] px-3 text-sm font-medium text-white placeholder:text-zinc-500 focus:outline-none sm:mt-1 sm:h-10.5 ${
                          getFieldError('specialty')
                            ? 'border-[#F0717E] bg-[#1E0D11] focus:border-[#F0717E]'
                            : 'border-white/20 focus:border-[#D46D77]'
                        }`}
                      />
                      {getFieldError('specialty') && (
                        <p id="err-specialty" className="mt-0.5 text-[11px] font-medium text-[#F49AA2]">
                          {getFieldError('specialty')}
                        </p>
                      )}
                    </div>

                    <div className="col-span-2">
                      <label htmlFor="email" className="block text-[11px] font-semibold text-white sm:text-xs">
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
                        className={`mt-0.5 h-9 w-full rounded-lg border bg-[#14141C] px-3 text-sm font-medium text-white placeholder:text-zinc-500 focus:outline-none sm:mt-1 sm:h-10.5 ${
                          getFieldError('email')
                            ? 'border-[#F0717E] bg-[#1E0D11] focus:border-[#F0717E]'
                            : 'border-white/20 focus:border-[#D46D77]'
                        }`}
                      />
                      {getFieldError('email') && (
                        <p id="err-email" className="mt-0.5 text-[11px] font-medium text-[#F49AA2]">
                          {getFieldError('email')}
                        </p>
                      )}
                    </div>
                  </div>

                  {/* 3 Workshops Selection: Video Editing, AI Prompting, Linux — Choose ONLY ONE */}
                  <fieldset data-form-fade>
                    <legend className="text-[11px] font-semibold text-white sm:text-xs">
                      {t.form.workshopLabel} *
                    </legend>
                    <div
                      role="radiogroup"
                      aria-label={t.form.workshopLabel}
                      className="mt-1.5 grid grid-cols-3 gap-2 sm:gap-3"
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
                            className={`flex min-h-[44px] items-center justify-between gap-1.5 rounded-xl border px-2.5 py-2 text-start transition-colors duration-150 sm:min-h-[52px] sm:px-3.5 sm:py-2.5 ${
                              active
                                ? 'border-[#D46D77] bg-[#D46D77]/18 text-white ring-1 ring-[#D46D77]/70'
                                : 'border-white/18 bg-[#14141C] text-zinc-300 hover:border-[#D46D77]/55 hover:text-white'
                            }`}
                          >
                            <span className="text-[11px] font-bold leading-tight text-white sm:text-sm">
                              {w.shortTitle[lang]}
                            </span>
                            <span
                              className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full border sm:h-5 sm:w-5 ${
                                active
                                  ? 'border-[#D46D77] bg-[#D46D77] text-black'
                                  : 'border-white/35'
                              }`}
                            >
                              {active && <Check className="h-3 w-3 stroke-[2.6]" />}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </fieldset>

                  {/* 2-Day Workshop Dates: user can toggle 22 Dec, 23 Dec, or BOTH */}
                  <fieldset data-form-fade>
                    <legend className="text-[11px] font-semibold text-white sm:text-xs">
                      {t.form.dateLabel} *
                    </legend>
                    <div className="mt-1.5 grid grid-cols-2 gap-2.5 sm:gap-3">
                      {ATTENDANCE_DAYS.map((day) => {
                        const active = selectedDays.includes(day.id);
                        const hasError = Boolean(getFieldError('attendance_day'));
                        return (
                          <button
                            key={day.id}
                            type="button"
                            aria-pressed={active}
                            data-testid={`day-option-${day.id}`}
                            onClick={() => toggleAttendanceDay(day.id)}
                            className={`flex h-9.5 items-center justify-center gap-2 rounded-xl border px-3 text-xs font-bold transition-colors duration-150 sm:h-11 sm:text-sm ${
                              active
                                ? 'border-[#D46D77] bg-[#D46D77] text-black'
                                : hasError
                                  ? 'border-[#F0717E] bg-[#1E0D11] text-zinc-200 hover:border-[#F0717E]'
                                  : 'border-white/18 bg-[#14141C] text-zinc-200 hover:border-[#D46D77]/65 hover:text-white'
                            }`}
                          >
                            {active ? (
                              <Check className="h-3.5 w-3.5 stroke-[2.6] sm:h-4 sm:w-4" />
                            ) : (
                              <Calendar className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                            )}
                            <span>{day.label[lang]}</span>
                          </button>
                        );
                      })}
                    </div>
                    {getFieldError('attendance_day') && (
                      <p className="mt-1 text-[11px] font-medium text-[#F49AA2]">
                        {getFieldError('attendance_day')}
                      </p>
                    )}
                  </fieldset>

                  {/* Calm, Sharp, Eye-Pleasing Lunch Reservation Card */}
                  <label
                    htmlFor="wantsLunch"
                    data-form-fade
                    className={`group flex cursor-pointer items-center gap-2.5 rounded-xl border p-2.5 transition-all duration-300 ease-out sm:gap-3.5 sm:rounded-2xl sm:p-3.5 ${
                      wantsLunch
                        ? 'border-[#D46D77]/45 bg-[#D46D77]/[0.08] shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]'
                        : 'border-white/12 bg-white/[0.03] hover:border-white/22 hover:bg-white/[0.045]'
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
                      className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border transition-colors duration-300 sm:h-10 sm:w-10 sm:rounded-xl ${
                        wantsLunch
                          ? 'border-[#D46D77]/40 bg-[#D46D77]/18 text-[#F2B1B7]'
                          : 'border-white/12 bg-white/[0.05] text-zinc-300'
                      }`}
                    >
                      <Utensils className="h-4 w-4 stroke-[1.75]" />
                    </span>

                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                        <span className="text-xs font-semibold text-white sm:text-sm">
                          {t.form.lunchTitle}
                        </span>
                        <span
                          className={`font-mono-tabular rounded-full px-2 py-0.5 text-[10px] font-semibold transition-colors duration-300 sm:px-2.5 sm:text-[11px] ${
                            wantsLunch
                              ? 'bg-[#D46D77]/25 text-[#F6C8CC]'
                              : 'bg-white/[0.08] text-zinc-300'
                          }`}
                        >
                          {t.form.lunchPriceBadge}
                        </span>
                      </div>
                      <p className="mt-0.5 text-[11px] leading-snug text-zinc-300 sm:mt-1 sm:text-xs">
                        {t.form.lunchDesc}
                      </p>
                    </div>

                    <span
                      aria-hidden="true"
                      className={`relative flex h-5.5 w-10 shrink-0 items-center rounded-full border p-0.5 transition-colors duration-300 sm:h-6 sm:w-11 ${
                        wantsLunch
                          ? 'border-[#D46D77]/55 bg-[#D46D77]/80'
                          : 'border-white/20 bg-white/12'
                      }`}
                    >
                      <span
                        className={`h-4 w-4 rounded-full bg-white shadow-xs transition-transform duration-300 ease-out sm:h-4.5 sm:w-4.5 ${
                          wantsLunch
                            ? 'translate-x-4.5 sm:translate-x-5 rtl:-translate-x-4.5 sm:rtl:-translate-x-5'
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
                      className="flex items-center gap-2.5 rounded-xl border border-[#F0717E]/55 bg-[#230B10] px-3 py-2 text-xs text-white"
                    >
                      <AlertCircle className="h-4 w-4 shrink-0 text-[#F0717E]" />
                      <div className="min-w-0">
                        <p className="font-semibold text-[#F6B3BA]">
                          {t.form.errors.summaryTitle}
                        </p>
                        <p className="truncate text-zinc-200">{validationBanner.join(' · ')}</p>
                      </div>
                    </div>
                  )}

                  {serverError && (
                    <div
                      role="alert"
                      data-testid="form-server-error"
                      className="rounded-lg border border-[#D46D77]/60 bg-[#3B1119] px-3 py-2 text-xs font-medium text-white sm:text-sm"
                    >
                      {serverError}
                    </div>
                  )}

                  {/* Summary & Submit Bar */}
                  <div
                    data-form-fade
                    className="flex flex-row items-center justify-between gap-3 border-t border-white/12 pt-2.5 sm:pt-3"
                  >
                    <div className="min-w-0">
                      <p className="text-[11px] font-medium text-zinc-300 sm:text-xs">{t.form.dueOnArrival}</p>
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
                      className="inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-xl bg-[#D46D77] px-4 text-xs font-bold text-black transition-all duration-150 hover:bg-[#EB8490] disabled:opacity-65 sm:h-12 sm:min-w-[210px] sm:px-6 sm:text-sm"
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

                  <p className="hidden items-center gap-1.5 text-[11px] text-zinc-400 sm:flex">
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
