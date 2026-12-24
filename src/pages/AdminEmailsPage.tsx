import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  Award,
  Check,
  CheckCircle2,
  Clock,
  Eye,
  EyeOff,
  Globe,
  Loader2,
  LogOut,
  Mail,
  Monitor,
  Palette,
  Pause,
  Play,
  RefreshCw,
  Search,
  Send,
  ShieldCheck,
  Smartphone,
  Square,
  Type,
  Users,
  XCircle,
} from 'lucide-react';
import { useLanguage } from '../i18n/LanguageContext';
import {
  fetchAllRegistrations,
  getAdminSession,
  sendAdminEmail,
  signInAdmin,
  signOutAdmin,
} from '../lib/supabase';
import {
  DEFAULT_EMAIL_CONFIG,
  EMAIL_ACCENT_SWATCHES,
  EMAIL_FONT_OPTIONS,
  EMAIL_PRESETS,
  MERGE_VARIABLES,
  SAMPLE_PREVIEW_RECIPIENT,
  renderPersonalizedEmail,
  type EmailDesignConfig,
  type EmailDirectionMode,
  type EmailFontId,
  type EmailTheme,
} from '../lib/emailTemplate';
import {
  DEFAULT_CERTIFICATE_CONFIG,
  renderCertificateAttachment,
  type CertificateConfig,
} from '../lib/certificateRenderer';
import { CertificateStudio } from '../components/CertificateStudio';
import {
  ALL_ATTENDANCE_DAY_OPTIONS,
  WORKSHOPS,
  getAttendanceDayLabel,
  type AttendanceDayId,
  type RegistrationRecord,
  type WorkshopId,
} from '../types/workshop';

type RecipientStatus = 'idle' | 'sending' | 'sent' | 'failed';

interface DeliveryEntry {
  status: RecipientStatus;
  error?: string;
}

const SESSION_SENDER_KEY = 'esperanza_admin_smtp_session_v1';
const DELAY_OPTIONS_SEC = [2, 3, 5, 8, 10] as const;

export function AdminEmailsPage() {
  const { t, lang, toggleLang } = useLanguage();
  const isAr = lang === 'ar';

  // --- Auth state ---
  const [checkingAuth, setCheckingAuth] = useState(true);
  const [adminEmail, setAdminEmail] = useState<string | null>(null);
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [loginError, setLoginError] = useState<string | null>(null);
  const [loggingIn, setLoggingIn] = useState(false);

  // --- Registrations & Audience Selection ---
  const [records, setRecords] = useState<RegistrationRecord[]>([]);
  const [loadingData, setLoadingData] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [workshopFilter, setWorkshopFilter] = useState<'all' | WorkshopId>('all');
  const [dayFilter, setDayFilter] = useState<'all' | AttendanceDayId>('all');
  const [lunchFilter, setLunchFilter] = useState<'all' | 'yes' | 'no'>('all');
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

  // --- Custom Gmail SMTP Sender (Admin Editable) ---
  const [senderName, setSenderName] = useState('Esperanza Club');
  const [senderEmail, setSenderEmail] = useState('');
  const [appPassword, setAppPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberInTab, setRememberInTab] = useState(true);

  // --- Email Design & Content ---
  const [config, setConfig] = useState<EmailDesignConfig>(DEFAULT_EMAIL_CONFIG);
  const [previewDevice, setPreviewDevice] = useState<'desktop' | 'mobile'>('desktop');
  const [previewRecipientId, setPreviewRecipientId] = useState<string>('sample');

  // --- Personalized Certificate Studio ---
  const [attachCertificate, setAttachCertificate] = useState(false);
  const [certificateOnly, setCertificateOnly] = useState(false);
  const [certConfig, setCertConfig] = useState<CertificateConfig>(DEFAULT_CERTIFICATE_CONFIG);

  // --- Test Email ---
  const [testEmailTo, setTestEmailTo] = useState('');
  const [sendingTest, setSendingTest] = useState(false);
  const [testFeedback, setTestFeedback] = useState<{ ok: boolean; message: string } | null>(null);

  // --- Manual Paced Broadcast ---
  const [delaySeconds, setDelaySeconds] = useState<number>(3);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [countdownSec, setCountdownSec] = useState<number>(0);
  const [broadcastIndex, setBroadcastIndex] = useState(0);
  const [broadcastTotal, setBroadcastTotal] = useState(0);
  const [deliveryMap, setDeliveryMap] = useState<Record<string, DeliveryEntry>>({});
  const [broadcastNotice, setBroadcastNotice] = useState<string | null>(null);

  const stopRequestedRef = useRef(false);
  const pauseRequestedRef = useRef(false);
  const bodyTextareaRef = useRef<HTMLTextAreaElement | null>(null);

  // Restore sender details for current browser tab only (never localStorage)
  useEffect(() => {
    try {
      const raw = sessionStorage.getItem(SESSION_SENDER_KEY);
      if (raw) {
        const saved = JSON.parse(raw) as {
          senderName?: string;
          senderEmail?: string;
          appPassword?: string;
        };
        if (saved.senderName) setSenderName(saved.senderName);
        if (saved.senderEmail) setSenderEmail(saved.senderEmail);
        if (saved.appPassword) setAppPassword(saved.appPassword);
      }
    } catch {
      // ignore malformed storage
    }
  }, []);

  useEffect(() => {
    try {
      if (rememberInTab) {
        sessionStorage.setItem(
          SESSION_SENDER_KEY,
          JSON.stringify({ senderName, senderEmail, appPassword }),
        );
      } else {
        sessionStorage.removeItem(SESSION_SENDER_KEY);
      }
    } catch {
      // ignore storage quota
    }
  }, [rememberInTab, senderName, senderEmail, appPassword]);

  const loadData = useCallback(async () => {
    setLoadingData(true);
    const { data } = await fetchAllRegistrations();
    setRecords(data);
    if (data.length > 0) {
      setPreviewRecipientId((prev) => (prev === 'sample' ? data[0].id : prev));
    }
    setLoadingData(false);
  }, []);

  useEffect(() => {
    (async () => {
      const session = await getAdminSession();
      if (session) {
        setAdminEmail(session.email);
        setTestEmailTo((prev) => prev || session.email);
        setSenderEmail((prev) => prev || session.email);
        await loadData();
      }
      setCheckingAuth(false);
    })();
  }, [loadData]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError(null);
    setLoggingIn(true);
    const res = await signInAdmin(loginEmail, loginPassword);
    setLoggingIn(false);
    if (res.error || !res.email) {
      setLoginError(res.error ?? t.admin.login.error);
      return;
    }
    setAdminEmail(res.email);
    setTestEmailTo((prev) => prev || res.email!);
    setSenderEmail((prev) => prev || res.email!);
    setLoginPassword('');
    await loadData();
  };

  const handleSignOut = async () => {
    stopRequestedRef.current = true;
    sessionStorage.removeItem(SESSION_SENDER_KEY);
    await signOutAdmin();
    setAdminEmail(null);
    setRecords([]);
    setSelectedIds(new Set());
  };

  // --- Filtering ---
  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return records.filter((r) => {
      if (workshopFilter !== 'all' && r.workshop_id !== workshopFilter) return false;
      if (dayFilter === 'both-days' && r.attendance_day !== 'both-days') return false;
      if (
        (dayFilter === '22-dec' || dayFilter === '23-dec') &&
        r.attendance_day !== dayFilter &&
        r.attendance_day !== 'both-days'
      ) {
        return false;
      }
      if (lunchFilter === 'yes' && !r.wants_lunch) return false;
      if (lunchFilter === 'no' && r.wants_lunch) return false;
      if (q) {
        const hay = `${r.registration_code} ${r.first_name} ${r.last_name} ${r.email} ${r.specialty}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [records, workshopFilter, dayFilter, lunchFilter, searchQuery]);

  const selectedRecords = useMemo(
    () => records.filter((r) => selectedIds.has(r.id)),
    [records, selectedIds],
  );

  const toggleRecipient = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const selectAllFiltered = () => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      filtered.forEach((r) => next.add(r.id));
      return next;
    });
  };

  const clearSelection = () => {
    setSelectedIds(new Set());
  };

  const selectFailedOnly = () => {
    const failed = records.filter((r) => deliveryMap[r.id]?.status === 'failed').map((r) => r.id);
    setSelectedIds(new Set(failed));
  };

  // --- Preview ---
  const previewRecipient = useMemo(() => {
    return records.find((r) => r.id === previewRecipientId) ?? SAMPLE_PREVIEW_RECIPIENT;
  }, [records, previewRecipientId]);

  const previewEmail = useMemo(
    () => renderPersonalizedEmail(config, previewRecipient),
    [config, previewRecipient],
  );

  const selectedFont = useMemo(
    () => EMAIL_FONT_OPTIONS.find((f) => f.id === config.fontId) ?? EMAIL_FONT_OPTIONS[0],
    [config.fontId],
  );

  const updateConfig = <K extends keyof EmailDesignConfig>(
    key: K,
    value: EmailDesignConfig[K],
  ) => {
    setConfig((prev) => ({ ...prev, [key]: value }));
  };

  const applyPreset = (presetId: string) => {
    const found = EMAIL_PRESETS.find((p) => p.id === presetId);
    if (!found) return;
    setConfig((prev) => ({ ...prev, ...found.config }));
  };

  const insertMergeVariable = (token: string) => {
    const el = bodyTextareaRef.current;
    if (!el) {
      updateConfig('body', `${config.body}${token}`);
      return;
    }
    const start = el.selectionStart ?? config.body.length;
    const end = el.selectionEnd ?? config.body.length;
    const next = `${config.body.slice(0, start)}${token}${config.body.slice(end)}`;
    updateConfig('body', next);
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(start + token.length, start + token.length);
    });
  };

  const validateSenderReady = (): string | null => {
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(senderEmail.trim())) {
      return isAr
        ? 'يرجى إدخال بريد Gmail المرسل بشكل صحيح.'
        : 'Enter a valid sender Gmail address.';
    }
    if (appPassword.replace(/\s+/g, '').length < 12) {
      return isAr
        ? 'يرجى إدخال كلمة مرور تطبيق Google (16 حرفاً).'
        : 'Enter your 16-character Google App Password.';
    }
    if (!certificateOnly && (!config.subject.trim() || !config.body.trim())) {
      return isAr
        ? 'يرجى كتابة عنوان الرسالة والمحتوى قبل الإرسال.'
        : 'Subject and message body are required.';
    }
    return null;
  };

  const buildOutboundEmail = (recipient: RegistrationRecord) => {
    if (certificateOnly) {
      const workshopName = getWorkshopShort(recipient.workshop_id);
      const subject = config.subject.trim()
        ? renderPersonalizedEmail(config, recipient).subject
        : isAr
          ? `شهادتك من نادي إسبيرانزا — ${workshopName}`
          : `Your Esperanza Club Certificate — ${workshopName}`;
      return {
        subject,
        text: isAr
          ? `مرفق شهادة التقدير الخاصة بك (${recipient.registration_code}).`
          : `Your Certificate of Appreciation is attached (${recipient.registration_code}).`,
        html: `<!DOCTYPE html><html lang="${isAr ? 'ar' : 'en'}" dir="${isAr ? 'rtl' : 'ltr'}"><body style="margin:0;padding:16px;font-family:Arial,sans-serif;color:#18181b;font-size:14px;">${
          isAr
            ? `مرفق شهادة التقدير الخاصة بك من نادي إسبيرانزا.`
            : `Please find your Esperanza Club Certificate of Appreciation attached.`
        }</body></html>`,
      };
    }
    return renderPersonalizedEmail(config, recipient);
  };

  // --- Send Single Test Email ---
  const handleSendTest = async () => {
    setTestFeedback(null);
    const senderErr = validateSenderReady();
    if (senderErr) {
      setTestFeedback({ ok: false, message: senderErr });
      return;
    }
    const target = testEmailTo.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(target)) {
      setTestFeedback({
        ok: false,
        message: isAr ? 'أدخل بريداً إلكترونياً صالحاً للاختبار.' : 'Enter a valid test recipient email.',
      });
      return;
    }

    setSendingTest(true);
    const rendered = buildOutboundEmail(previewRecipient);
    let attachments: Array<{
      filename: string;
      contentBase64: string;
      contentType: 'image/jpeg' | 'image/png';
    }> = [];
    if (attachCertificate) {
      const certAtt = await renderCertificateAttachment(certConfig, previewRecipient);
      attachments = [
        {
          filename: certAtt.filename,
          contentBase64: certAtt.contentBase64,
          contentType: certAtt.contentType === 'image/png' ? 'image/png' : 'image/jpeg',
        },
      ];
    }
    const res = await sendAdminEmail({
      to: target,
      subject: `[TEST] ${rendered.subject}`,
      html: rendered.html,
      text: rendered.text,
      senderName: senderName.trim() || 'Esperanza Club',
      senderEmail: senderEmail.trim(),
      appPassword: appPassword.replace(/\s+/g, ''),
      attachments: attachments.length > 0 ? attachments : undefined,
    });
    setSendingTest(false);

    if (res.ok) {
      setTestFeedback({
        ok: true,
        message: isAr
          ? `تم إرسال رسالة الاختبار بنجاح إلى ${target}`
          : `Test email sent successfully to ${target}`,
      });
    } else {
      setTestFeedback({ ok: false, message: res.error ?? 'Failed to send test email.' });
    }
  };

  // --- Anti-Spam Paced Manual Broadcast ---
  const waitWithPauseAndStop = async (totalSec: number) => {
    for (let rem = totalSec; rem > 0; rem--) {
      if (stopRequestedRef.current) return;
      setCountdownSec(rem);
      await new Promise((resolve) => window.setTimeout(resolve, 1000));
      while (pauseRequestedRef.current && !stopRequestedRef.current) {
        await new Promise((resolve) => window.setTimeout(resolve, 250));
      }
    }
    setCountdownSec(0);
  };

  const startBroadcast = async () => {
    const senderErr = validateSenderReady();
    if (senderErr) {
      setBroadcastNotice(senderErr);
      setConfirmOpen(false);
      return;
    }
    const queue = [...selectedRecords];
    if (queue.length === 0) return;

    setConfirmOpen(false);
    setBroadcastNotice(null);
    stopRequestedRef.current = false;
    pauseRequestedRef.current = false;
    setIsPaused(false);
    setIsSending(true);
    setBroadcastTotal(queue.length);
    setBroadcastIndex(0);

    // Initialize queued rows to idle
    setDeliveryMap((prev) => {
      const next = { ...prev };
      queue.forEach((r) => {
        next[r.id] = { status: 'idle' };
      });
      return next;
    });

    let sentOk = 0;
    let failedCount = 0;

    for (let i = 0; i < queue.length; i++) {
      while (pauseRequestedRef.current && !stopRequestedRef.current) {
        await new Promise((resolve) => window.setTimeout(resolve, 250));
      }
      if (stopRequestedRef.current) break;

      const recipient = queue[i];
      setBroadcastIndex(i + 1);
      setDeliveryMap((prev) => ({
        ...prev,
        [recipient.id]: { status: 'sending' },
      }));

      const rendered = buildOutboundEmail(recipient);
      let attachments: Array<{
        filename: string;
        contentBase64: string;
        contentType: 'image/jpeg' | 'image/png';
      }> = [];
      if (attachCertificate) {
        const certAtt = await renderCertificateAttachment(certConfig, recipient);
        attachments = [
          {
            filename: certAtt.filename,
            contentBase64: certAtt.contentBase64,
            contentType: certAtt.contentType === 'image/png' ? 'image/png' : 'image/jpeg',
          },
        ];
      }
      const res = await sendAdminEmail({
        to: recipient.email,
        subject: rendered.subject,
        html: rendered.html,
        text: rendered.text,
        senderName: senderName.trim() || 'Esperanza Club',
        senderEmail: senderEmail.trim(),
        appPassword: appPassword.replace(/\s+/g, ''),
        attachments: attachments.length > 0 ? attachments : undefined,
      });

      if (res.ok) {
        sentOk++;
        setDeliveryMap((prev) => ({
          ...prev,
          [recipient.id]: { status: 'sent' },
        }));
      } else {
        failedCount++;
        setDeliveryMap((prev) => ({
          ...prev,
          [recipient.id]: { status: 'failed', error: res.error },
        }));
      }

      // Anti-spam pacing delay between emails (skip after the final email)
      if (i < queue.length - 1 && !stopRequestedRef.current) {
        await waitWithPauseAndStop(delaySeconds);
      }
    }

    setIsSending(false);
    setIsPaused(false);
    setCountdownSec(0);
    setBroadcastNotice(
      stopRequestedRef.current
        ? isAr
          ? `تم إيقاف الإرسال. تم إرسال ${sentOk}، فشل ${failedCount}.`
          : `Broadcast stopped. Sent ${sentOk}, failed ${failedCount}.`
        : isAr
          ? `اكتمل الإرسال: تم بنجاح ${sentOk} من ${queue.length}${failedCount ? ` · فشل ${failedCount}` : ''}.`
          : `Completed: ${sentOk} of ${queue.length} sent${failedCount ? ` · ${failedCount} failed` : ''}.`,
    );
  };

  const togglePause = () => {
    pauseRequestedRef.current = !pauseRequestedRef.current;
    setIsPaused(pauseRequestedRef.current);
  };

  const stopBroadcast = () => {
    stopRequestedRef.current = true;
    pauseRequestedRef.current = false;
    setIsPaused(false);
  };

  const deliveryStats = useMemo(() => {
    let sent = 0;
    let failed = 0;
    Object.values(deliveryMap).forEach((entry) => {
      if (entry.status === 'sent') sent++;
      if (entry.status === 'failed') failed++;
    });
    return { sent, failed };
  }, [deliveryMap]);

  const getWorkshopShort = (id: WorkshopId) =>
    WORKSHOPS.find((w) => w.id === id)?.shortTitle[lang] ?? id;

  if (checkingAuth) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#050507] text-white">
        <Loader2 className="h-6 w-6 animate-spin text-[#D46D77]" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#050507] text-white">
      {/* Top Navigation Bar */}
      <header className="sticky top-0 z-30 border-b border-white/10 bg-[#050507]/90 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <Link
              to="/admin"
              data-testid="back-to-admin-link"
              className="inline-flex min-h-[40px] items-center gap-2 rounded-md border border-white/15 px-3 py-1.5 text-xs font-medium text-zinc-300 transition-colors hover:border-[#D46D77] hover:text-white"
            >
              <ArrowLeft className="h-4 w-4 rtl:rotate-180" />
              <span>{isAr ? 'لوحة الإدارة' : 'Admin Dashboard'}</span>
            </Link>
            <div className="hidden items-center gap-2 sm:flex">
              <Mail className="h-4 w-4 text-[#D46D77]" />
              <span className="font-accent text-sm font-semibold">
                {isAr ? 'استوديو البريد الإلكتروني' : 'Admin Email Studio'}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={toggleLang}
              className="flex min-h-[40px] items-center gap-1.5 rounded-md border border-[#D46D77]/40 bg-white/5 px-3 py-1.5 text-xs font-medium text-white hover:border-[#D46D77]"
            >
              <Globe className="h-3.5 w-3.5 text-[#D46D77]" />
              <span>{t.nav.langSwitch}</span>
            </button>

            {adminEmail && (
              <button
                type="button"
                onClick={handleSignOut}
                className="flex min-h-[40px] items-center gap-1.5 rounded-md border border-white/15 px-3 py-1.5 text-xs font-medium text-zinc-300 hover:bg-white/10 hover:text-white"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">{t.admin.signOut}</span>
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Security Strip */}
      <div className="border-b border-emerald-500/20 bg-emerald-950/35 px-4 py-2 text-center text-xs font-medium text-emerald-200">
        <span className="inline-flex items-center gap-1.5">
          <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-[#D46D77]" />
          <span>
            {isAr
              ? 'إرسال يدوي محمي بصلاحية الإدارة فقط · Gmail SMTP عبر TLS مع فاصل زمني ضد السبام'
              : 'Manual Admin-Only Broadcast · Gmail App Password SMTP (TLS) with Anti-Spam Pacing'}
          </span>
        </span>
      </div>

      {!adminEmail ? (
        <main className="mx-auto flex min-h-[calc(100vh-110px)] max-w-md items-center px-4 py-12">
          <form
            onSubmit={handleLogin}
            data-testid="email-studio-login-form"
            className="w-full rounded-2xl border border-white/15 bg-[#0C0C10] p-6 sm:p-8"
          >
            <div className="flex items-center gap-3">
              <img src="/assets/logo-emblem.png" alt="" className="h-8 w-auto object-contain" />
              <div>
                <h1 className="font-display text-xl font-bold text-white">
                  {isAr ? 'دخول استوديو البريد' : 'Email Studio Sign In'}
                </h1>
                <p className="text-xs text-zinc-400">{t.brand.fullName}</p>
              </div>
            </div>

            <p className="mt-4 text-sm text-zinc-400">{t.admin.login.subtitle}</p>

            <div className="mt-6 space-y-4">
              <div>
                <label htmlFor="emailStudioAdminEmail" className="block text-xs font-medium text-white">
                  {t.admin.login.email}
                </label>
                <input
                  id="emailStudioAdminEmail"
                  type="email"
                  required
                  value={loginEmail}
                  onChange={(e) => setLoginEmail(e.target.value)}
                  className="mt-1.5 h-11 w-full rounded-lg border border-white/15 bg-[#14141B] px-3.5 text-sm text-white focus:border-[#D46D77] focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor="emailStudioAdminPass" className="block text-xs font-medium text-white">
                  {t.admin.login.password}
                </label>
                <input
                  id="emailStudioAdminPass"
                  type="password"
                  required
                  value={loginPassword}
                  onChange={(e) => setLoginPassword(e.target.value)}
                  className="mt-1.5 h-11 w-full rounded-lg border border-white/15 bg-[#14141B] px-3.5 text-sm text-white focus:border-[#D46D77] focus:outline-none"
                />
              </div>
            </div>

            {loginError && (
              <p role="alert" className="mt-4 rounded-lg bg-[#3B1119] px-3.5 py-2.5 text-xs text-white">
                {loginError}
              </p>
            )}

            <button
              type="submit"
              disabled={loggingIn}
              className="mt-6 flex min-h-[46px] w-full items-center justify-center gap-2 rounded-lg bg-[#D46D77] px-4 py-2.5 text-sm font-semibold text-black transition-colors hover:bg-[#EB8490] disabled:opacity-60"
            >
              {loggingIn && <Loader2 className="h-4 w-4 animate-spin" />}
              <span>{t.admin.login.submit}</span>
            </button>
          </form>
        </main>
      ) : (
        <main className="mx-auto max-w-7xl space-y-6 px-4 py-7 sm:px-6 lg:px-8">
          {/* Page Header */}
          <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <h1 className="font-display text-2xl font-bold text-white sm:text-3xl">
                {isAr ? 'استوديو إرسال البريد الإلكتروني' : 'Participant Email Studio'}
              </h1>
              <p className="mt-1 text-sm text-zinc-400">
                {isAr
                  ? 'خصّص البريد المرسل والتصميم والخطوط، ثم أرسل يدوياً للمسجلين بفاصل زمني آمن ضد السبام.'
                  : 'Customize your sender Gmail, email design, and font, then send manually with anti-spam delays.'}
              </p>
            </div>
            <button
              type="button"
              onClick={loadData}
              disabled={isSending}
              className="inline-flex min-h-[40px] items-center gap-2 self-start rounded-lg border border-white/15 bg-[#0D0D12] px-3.5 py-2 text-xs font-medium text-white hover:border-[#D46D77] disabled:opacity-50"
            >
              <RefreshCw className={`h-4 w-4 ${loadingData ? 'animate-spin' : ''}`} />
              <span>{t.admin.filters.refresh}</span>
            </button>
          </div>

          {/* SECTION 1: CUSTOM SENDER GMAIL SMTP CREDENTIALS */}
          <section
            aria-label="Sender Gmail configuration"
            className="rounded-xl border border-white/10 bg-[#0C0C10] p-4 sm:p-5"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Mail className="h-4 w-4 text-[#D46D77]" />
                <h2 className="text-sm font-semibold text-white">
                  {isAr ? '1. حساب الإرسال (Gmail App Password)' : '1. Sender Gmail Account (Editable)'}
                </h2>
              </div>
              <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-zinc-400">
                <input
                  type="checkbox"
                  checked={rememberInTab}
                  onChange={(e) => setRememberInTab(e.target.checked)}
                  className="h-3.5 w-3.5 accent-[#D46D77]"
                />
                <span>
                  {isAr ? 'حفظ لهذه الجلسة فقط (يُمسح عند إغلاق الصفحة)' : 'Keep for this tab session only'}
                </span>
              </label>
            </div>

            <div className="mt-3.5 grid grid-cols-1 gap-3 md:grid-cols-3">
              <div>
                <label htmlFor="senderName" className="block text-xs font-medium text-zinc-300">
                  {isAr ? 'اسم المرسل' : 'Sender Display Name'}
                </label>
                <input
                  id="senderName"
                  data-testid="sender-name-input"
                  type="text"
                  value={senderName}
                  onChange={(e) => setSenderName(e.target.value)}
                  placeholder="Esperanza Club"
                  className="mt-1 h-10 w-full rounded-lg border border-white/15 bg-[#14141B] px-3 text-sm text-white placeholder:text-zinc-500 focus:border-[#D46D77] focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor="senderEmail" className="block text-xs font-medium text-zinc-300">
                  {isAr ? 'بريد Gmail المرسل (يمكنك تغييره بأي وقت)' : 'From Gmail Address'}
                </label>
                <input
                  id="senderEmail"
                  data-testid="sender-email-input"
                  type="email"
                  value={senderEmail}
                  onChange={(e) => setSenderEmail(e.target.value)}
                  placeholder="yourclub@gmail.com"
                  className="mt-1 h-10 w-full rounded-lg border border-white/15 bg-[#14141B] px-3 text-sm text-white placeholder:text-zinc-500 focus:border-[#D46D77] focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor="gmailAppPassword" className="block text-xs font-medium text-zinc-300">
                  {isAr ? 'كلمة مرور تطبيق Google (16 حرفاً)' : 'Google App Password (16 chars)'}
                </label>
                <div className="relative mt-1">
                  <input
                    id="gmailAppPassword"
                    data-testid="sender-app-password-input"
                    type={showPassword ? 'text' : 'password'}
                    value={appPassword}
                    onChange={(e) => setAppPassword(e.target.value)}
                    placeholder="xxxx xxxx xxxx xxxx"
                    autoComplete="off"
                    className="h-10 w-full rounded-lg border border-white/15 bg-[#14141B] ps-3 pe-10 font-mono-tabular text-sm text-white placeholder:text-zinc-500 focus:border-[#D46D77] focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute end-2 top-1/2 -translate-y-1/2 rounded p-1 text-zinc-400 hover:text-white"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>
            </div>

            <p className="mt-2.5 text-[11px] text-zinc-400">
              {isAr
                ? 'لإنشاء كلمة مرور تطبيق: حساب Google ← الأمان ← التحقق بخطوتين ← كلمات مرور التطبيقات. لا تُحفظ كلمة المرور في قاعدة البيانات أبداً.'
                : 'To generate an App Password: Google Account -> Security -> 2-Step Verification -> App passwords. Your App Password is never stored in the database.'}
            </p>
          </section>

          {/* SECTION 2: MAIN 2-COLUMN WORKSPACE (CONTROLS LEFT, LIVE PREVIEW & SEND RIGHT) */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* LEFT COLUMN: RECIPIENTS + DESIGNER + CONTENT */}
            <div className="space-y-6 lg:col-span-6">
              {/* 2A. RECIPIENT SELECTOR */}
              <section className="rounded-xl border border-white/10 bg-[#0C0C10] p-4 sm:p-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Users className="h-4 w-4 text-[#D46D77]" />
                    <h2 className="text-sm font-semibold text-white">
                      {isAr ? '2. اختيار المستلمين' : '2. Choose Recipients'}
                    </h2>
                    <span
                      data-testid="selected-recipients-count"
                      className="font-mono-tabular rounded-full bg-[#D46D77]/20 px-2.5 py-0.5 text-xs font-semibold text-[#F4B4BB]"
                    >
                      {selectedIds.size} / {records.length}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      data-testid="select-filtered-btn"
                      onClick={selectAllFiltered}
                      disabled={isSending || filtered.length === 0}
                      className="rounded-md border border-white/15 bg-[#14141B] px-2.5 py-1 text-xs font-medium text-white hover:border-[#D46D77] disabled:opacity-45"
                    >
                      {isAr ? `تحديد المعروض (${filtered.length})` : `Select Filtered (${filtered.length})`}
                    </button>
                    <button
                      type="button"
                      onClick={clearSelection}
                      disabled={isSending || selectedIds.size === 0}
                      className="rounded-md border border-white/15 px-2.5 py-1 text-xs font-medium text-zinc-300 hover:bg-white/10 hover:text-white disabled:opacity-45"
                    >
                      {isAr ? 'إلغاء الكل' : 'Clear'}
                    </button>
                    {deliveryStats.failed > 0 && (
                      <button
                        type="button"
                        onClick={selectFailedOnly}
                        disabled={isSending}
                        className="rounded-md border border-amber-500/40 bg-amber-500/15 px-2.5 py-1 text-xs font-medium text-amber-200 hover:bg-amber-500/25"
                      >
                        {isAr ? `تحديد الفاشلة (${deliveryStats.failed})` : `Retry Failed (${deliveryStats.failed})`}
                      </button>
                    )}
                  </div>
                </div>

                {/* Filters */}
                <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <div className="relative sm:col-span-2">
                    <Search className="pointer-events-none absolute start-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-500" />
                    <input
                      type="search"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder={t.admin.filters.searchPlaceholder}
                      className="h-9 w-full rounded-lg border border-white/15 bg-[#14141B] ps-8 pe-3 text-xs text-white placeholder:text-zinc-500 focus:border-[#D46D77] focus:outline-none"
                    />
                  </div>
                  <select
                    value={workshopFilter}
                    onChange={(e) => setWorkshopFilter(e.target.value as 'all' | WorkshopId)}
                    className="h-9 rounded-lg border border-white/15 bg-[#14141B] px-2.5 text-xs text-white focus:border-[#D46D77] focus:outline-none"
                  >
                    <option value="all">{t.admin.filters.allWorkshops}</option>
                    {WORKSHOPS.map((w) => (
                      <option key={w.id} value={w.id}>
                        {w.shortTitle[lang]}
                      </option>
                    ))}
                  </select>
                  <div className="grid grid-cols-2 gap-2">
                    <select
                      value={dayFilter}
                      onChange={(e) => setDayFilter(e.target.value as 'all' | AttendanceDayId)}
                      className="h-9 rounded-lg border border-white/15 bg-[#14141B] px-2 text-xs text-white focus:border-[#D46D77] focus:outline-none"
                    >
                      <option value="all">{t.admin.filters.allDays}</option>
                      {ALL_ATTENDANCE_DAY_OPTIONS.map((d) => (
                        <option key={d.id} value={d.id}>
                          {d.label[lang]}
                        </option>
                      ))}
                    </select>
                    <select
                      value={lunchFilter}
                      onChange={(e) => setLunchFilter(e.target.value as 'all' | 'yes' | 'no')}
                      className="h-9 rounded-lg border border-white/15 bg-[#14141B] px-2 text-xs text-white focus:border-[#D46D77] focus:outline-none"
                    >
                      <option value="all">{t.admin.filters.allLunch}</option>
                      <option value="yes">{t.admin.filters.lunchYes}</option>
                      <option value="no">{t.admin.filters.lunchNo}</option>
                    </select>
                  </div>
                </div>

                {/* Participant Checklist */}
                <div className="mt-3 max-h-56 divide-y divide-white/8 overflow-y-auto rounded-lg border border-white/10 bg-[#09090D]">
                  {filtered.length === 0 ? (
                    <p className="px-4 py-6 text-center text-xs text-zinc-500">
                      {t.admin.table.empty}
                    </p>
                  ) : (
                    filtered.map((rec) => {
                      const checked = selectedIds.has(rec.id);
                      const statusEntry = deliveryMap[rec.id];
                      return (
                        <label
                          key={rec.id}
                          className={`flex cursor-pointer items-center justify-between gap-3 px-3 py-2.5 text-xs transition-colors hover:bg-white/[0.03] ${
                            checked ? 'bg-[#D46D77]/[0.06]' : ''
                          }`}
                        >
                          <div className="flex min-w-0 items-center gap-2.5">
                            <input
                              type="checkbox"
                              checked={checked}
                              disabled={isSending}
                              onChange={() => toggleRecipient(rec.id)}
                              className="h-4 w-4 shrink-0 accent-[#D46D77]"
                            />
                            <div className="min-w-0">
                              <p className="truncate font-medium text-white">
                                {rec.first_name} {rec.last_name}{' '}
                                <span className="font-mono-tabular text-[11px] text-zinc-400">
                                  ({rec.email})
                                </span>
                              </p>
                              <p className="mt-0.5 text-[11px] text-zinc-400">
                                {getWorkshopShort(rec.workshop_id)} ·{' '}
                                {getAttendanceDayLabel(rec.attendance_day, lang)} ·{' '}
                                <span className="font-mono-tabular text-[#EB8490]">
                                  {rec.registration_code}
                                </span>
                              </p>
                            </div>
                          </div>

                          <div className="shrink-0">
                            {statusEntry?.status === 'sending' && (
                              <Loader2 className="h-4 w-4 animate-spin text-[#D46D77]" />
                            )}
                            {statusEntry?.status === 'sent' && (
                              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-semibold text-emerald-300">
                                <CheckCircle2 className="h-3 w-3" />
                                {isAr ? 'أُرسل' : 'Sent'}
                              </span>
                            )}
                            {statusEntry?.status === 'failed' && (
                              <span
                                title={statusEntry.error}
                                className="inline-flex items-center gap-1 rounded-full bg-rose-500/15 px-2 py-0.5 text-[10px] font-semibold text-rose-300"
                              >
                                <XCircle className="h-3 w-3" />
                                {isAr ? 'فشل' : 'Failed'}
                              </span>
                            )}
                          </div>
                        </label>
                      );
                    })
                  )}
                </div>
              </section>

              {/* 2B. DESIGN & FONT CUSTOMIZER */}
              <section className="rounded-xl border border-white/10 bg-[#0C0C10] p-4 sm:p-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Palette className="h-4 w-4 text-[#D46D77]" />
                    <h2 className="text-sm font-semibold text-white">
                      {isAr ? '3. التصميم والخطوط' : '3. Email Design & Typography'}
                    </h2>
                  </div>

                  {/* Quick Starter Presets */}
                  <div className="flex flex-wrap gap-1.5">
                    {EMAIL_PRESETS.map((preset) => (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => applyPreset(preset.id)}
                        className="rounded-md border border-white/15 bg-[#14141B] px-2.5 py-1 text-[11px] font-medium text-zinc-200 transition-colors hover:border-[#D46D77] hover:text-white"
                      >
                        {preset.label[lang]}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
                  {/* Theme */}
                  <div>
                    <span className="block text-xs font-medium text-zinc-300">
                      {isAr ? 'المظهر' : 'Email Theme'}
                    </span>
                    <div className="mt-1.5 grid grid-cols-2 gap-2">
                      {(['dark', 'light'] as EmailTheme[]).map((mode) => (
                        <button
                          key={mode}
                          type="button"
                          data-testid={`theme-${mode}-btn`}
                          onClick={() => updateConfig('theme', mode)}
                          className={`h-9 rounded-lg border text-xs font-semibold transition-colors ${
                            config.theme === mode
                              ? 'border-[#D46D77] bg-[#D46D77]/20 text-white'
                              : 'border-white/15 bg-[#14141B] text-zinc-400 hover:text-white'
                          }`}
                        >
                          {mode === 'dark'
                            ? isAr
                              ? 'داكن (إسبيرانزا)'
                              : 'Esperanza Dark'
                            : isAr
                              ? 'فاتح (آمن لكل البريد)'
                              : 'Clean Light'}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Direction */}
                  <div>
                    <span className="block text-xs font-medium text-zinc-300">
                      {isAr ? 'اتجاه النص' : 'Language / Direction'}
                    </span>
                    <div className="mt-1.5 grid grid-cols-3 gap-1.5">
                      {(
                        [
                          { id: 'auto', label: isAr ? 'تلقائي' : 'Auto' },
                          { id: 'ltr', label: 'LTR' },
                          { id: 'rtl', label: 'RTL' },
                        ] as Array<{ id: EmailDirectionMode; label: string }>
                      ).map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => updateConfig('direction', opt.id)}
                          className={`h-9 rounded-lg border text-xs font-semibold transition-colors ${
                            config.direction === opt.id
                              ? 'border-[#D46D77] bg-[#D46D77]/20 text-white'
                              : 'border-white/15 bg-[#14141B] text-zinc-400 hover:text-white'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Font Family Picker */}
                  <div className="sm:col-span-2">
                    <label
                      htmlFor="emailFontSelect"
                      className="flex items-center gap-1.5 text-xs font-medium text-zinc-300"
                    >
                      <Type className="h-3.5 w-3.5 text-[#D46D77]" />
                      <span>{isAr ? 'خط الرسالة' : 'Email Font Family'}</span>
                    </label>
                    <select
                      id="emailFontSelect"
                      data-testid="email-font-select"
                      value={config.fontId}
                      onChange={(e) => updateConfig('fontId', e.target.value as EmailFontId)}
                      className="mt-1.5 h-10 w-full rounded-lg border border-white/15 bg-[#14141B] px-3 text-sm text-white focus:border-[#D46D77] focus:outline-none"
                    >
                      {EMAIL_FONT_OPTIONS.map((font) => (
                        <option key={font.id} value={font.id}>
                          {font.label[lang]}
                        </option>
                      ))}
                    </select>
                    <p className="mt-1 text-[11px] text-zinc-400">{selectedFont.note[lang]}</p>
                  </div>

                  {/* Accent Color */}
                  <div className="sm:col-span-2">
                    <span className="block text-xs font-medium text-zinc-300">
                      {isAr ? 'اللون الأساسي' : 'Accent Color'}
                    </span>
                    <div className="mt-1.5 flex flex-wrap items-center gap-2">
                      {EMAIL_ACCENT_SWATCHES.map((sw) => {
                        const active = config.accentColor.toLowerCase() === sw.hex.toLowerCase();
                        return (
                          <button
                            key={sw.id}
                            type="button"
                            onClick={() => updateConfig('accentColor', sw.hex)}
                            title={sw.label}
                            className={`flex h-8 items-center gap-1.5 rounded-lg border px-2.5 text-xs transition-colors ${
                              active
                                ? 'border-white bg-white/10 text-white'
                                : 'border-white/15 bg-[#14141B] text-zinc-300 hover:border-white/35'
                            }`}
                          >
                            <span
                              className="h-3.5 w-3.5 rounded-full border border-white/25"
                              style={{ backgroundColor: sw.hex }}
                            />
                            <span>{sw.label}</span>
                          </button>
                        );
                      })}
                      <input
                        type="color"
                        aria-label="Custom accent color"
                        value={config.accentColor}
                        onChange={(e) => updateConfig('accentColor', e.target.value)}
                        className="h-8 w-10 cursor-pointer rounded-lg border border-white/15 bg-[#14141B] p-1"
                      />
                    </div>
                  </div>

                  {/* Layout Toggles */}
                  <div className="flex flex-wrap gap-4 sm:col-span-2">
                    <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-zinc-200">
                      <input
                        type="checkbox"
                        checked={config.showLogo}
                        onChange={(e) => updateConfig('showLogo', e.target.checked)}
                        className="h-4 w-4 accent-[#D46D77]"
                      />
                      <span>{isAr ? 'إظهار شعار النادي' : 'Show Club Logo'}</span>
                    </label>
                    <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-zinc-200">
                      <input
                        type="checkbox"
                        checked={config.showDetailsCard}
                        onChange={(e) => updateConfig('showDetailsCard', e.target.checked)}
                        className="h-4 w-4 accent-[#D46D77]"
                      />
                      <span>{isAr ? 'بطاقة تفاصيل التسجيل' : 'Show Registration Details Card'}</span>
                    </label>
                    <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-zinc-200">
                      <input
                        type="checkbox"
                        checked={config.showCtaButton}
                        onChange={(e) => updateConfig('showCtaButton', e.target.checked)}
                        className="h-4 w-4 accent-[#D46D77]"
                      />
                      <span>{isAr ? 'زر الإجراء (الرابط)' : 'Show Action Button'}</span>
                    </label>
                  </div>
                </div>
              </section>

              {/* 2C. MESSAGE CONTENT & MERGE VARIABLES */}
              <section className="rounded-xl border border-white/10 bg-[#0C0C10] p-4 sm:p-5">
                <h2 className="text-sm font-semibold text-white">
                  {isAr ? '4. محتوى الرسالة' : '4. Message Content'}
                </h2>

                <div className="mt-3.5 space-y-3">
                  <div>
                    <label htmlFor="emailSubject" className="block text-xs font-medium text-zinc-300">
                      {isAr ? 'عنوان الرسالة (Subject)' : 'Subject Line'}
                    </label>
                    <input
                      id="emailSubject"
                      data-testid="email-subject-input"
                      type="text"
                      value={config.subject}
                      onChange={(e) => updateConfig('subject', e.target.value)}
                      className="mt-1 h-10 w-full rounded-lg border border-white/15 bg-[#14141B] px-3 text-sm text-white focus:border-[#D46D77] focus:outline-none"
                    />
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <label htmlFor="emailEyebrow" className="block text-xs font-medium text-zinc-300">
                        {isAr ? 'النص العلوي الصغير' : 'Eyebrow Tag'}
                      </label>
                      <input
                        id="emailEyebrow"
                        type="text"
                        value={config.eyebrow}
                        onChange={(e) => updateConfig('eyebrow', e.target.value)}
                        className="mt-1 h-9 w-full rounded-lg border border-white/15 bg-[#14141B] px-3 text-xs text-white focus:border-[#D46D77] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label htmlFor="emailPreheader" className="block text-xs font-medium text-zinc-300">
                        {isAr ? 'معاينة الصندوق الوارد (Preheader)' : 'Inbox Preheader'}
                      </label>
                      <input
                        id="emailPreheader"
                        type="text"
                        value={config.preheader}
                        onChange={(e) => updateConfig('preheader', e.target.value)}
                        className="mt-1 h-9 w-full rounded-lg border border-white/15 bg-[#14141B] px-3 text-xs text-white focus:border-[#D46D77] focus:outline-none"
                      />
                    </div>
                  </div>

                  <div>
                    <label htmlFor="emailHeading" className="block text-xs font-medium text-zinc-300">
                      {isAr ? 'العنوان الرئيسي داخل الرسالة' : 'Email Heading'}
                    </label>
                    <input
                      id="emailHeading"
                      type="text"
                      value={config.heading}
                      onChange={(e) => updateConfig('heading', e.target.value)}
                      className="mt-1 h-10 w-full rounded-lg border border-white/15 bg-[#14141B] px-3 text-sm text-white focus:border-[#D46D77] focus:outline-none"
                    />
                  </div>

                  <div>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <label htmlFor="emailBody" className="block text-xs font-medium text-zinc-300">
                        {isAr ? 'نص الرسالة' : 'Body Message'}
                      </label>
                      <span className="text-[11px] text-zinc-500">
                        {isAr ? 'اضغط لإدراج متغير مخصص لكل مشارك:' : 'Click to insert personalized tag:'}
                      </span>
                    </div>
                    <div className="mt-1.5 flex flex-wrap gap-1.5">
                      {MERGE_VARIABLES.map((v) => (
                        <button
                          key={v.token}
                          type="button"
                          onClick={() => insertMergeVariable(v.token)}
                          className="font-mono-tabular rounded-md border border-[#D46D77]/35 bg-[#D46D77]/10 px-2 py-0.5 text-[11px] font-medium text-[#F4B4BB] transition-colors hover:border-[#D46D77] hover:bg-[#D46D77]/20"
                        >
                          {v.token}
                        </button>
                      ))}
                    </div>
                    <textarea
                      ref={bodyTextareaRef}
                      id="emailBody"
                      rows={6}
                      value={config.body}
                      onChange={(e) => updateConfig('body', e.target.value)}
                      className="mt-2 w-full rounded-lg border border-white/15 bg-[#14141B] p-3 text-sm leading-relaxed text-white focus:border-[#D46D77] focus:outline-none"
                    />
                  </div>

                  {config.showCtaButton && (
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <div>
                        <label htmlFor="ctaLabel" className="block text-xs font-medium text-zinc-300">
                          {isAr ? 'نص الزر' : 'Button Label'}
                        </label>
                        <input
                          id="ctaLabel"
                          type="text"
                          value={config.ctaLabel}
                          onChange={(e) => updateConfig('ctaLabel', e.target.value)}
                          className="mt-1 h-9 w-full rounded-lg border border-white/15 bg-[#14141B] px-3 text-xs text-white focus:border-[#D46D77] focus:outline-none"
                        />
                      </div>
                      <div>
                        <label htmlFor="ctaUrl" className="block text-xs font-medium text-zinc-300">
                          {isAr ? 'رابط الزر' : 'Button URL'}
                        </label>
                        <input
                          id="ctaUrl"
                          type="url"
                          value={config.ctaUrl}
                          onChange={(e) => updateConfig('ctaUrl', e.target.value)}
                          className="mt-1 h-9 w-full rounded-lg border border-white/15 bg-[#14141B] px-3 text-xs text-white focus:border-[#D46D77] focus:outline-none"
                        />
                      </div>
                    </div>
                  )}

                  <div>
                    <label htmlFor="footerNote" className="block text-xs font-medium text-zinc-300">
                      {isAr ? 'تذييل الرسالة (Footer)' : 'Footer Note'}
                    </label>
                    <input
                      id="footerNote"
                      type="text"
                      value={config.footerNote}
                      onChange={(e) => updateConfig('footerNote', e.target.value)}
                      className="mt-1 h-9 w-full rounded-lg border border-white/15 bg-[#14141B] px-3 text-xs text-white focus:border-[#D46D77] focus:outline-none"
                    />
                  </div>
                </div>
              </section>

              {/* 2D. PERSONALIZED CERTIFICATE BUILDER (SAME WINDOW) */}
              <CertificateStudio
                enabled={attachCertificate}
                onToggleEnabled={(next) => {
                  setAttachCertificate(next);
                  if (!next) setCertificateOnly(false);
                }}
                certificateOnly={certificateOnly}
                onToggleCertificateOnly={(next) => {
                  setCertificateOnly(next);
                  if (next) setAttachCertificate(true);
                }}
                config={certConfig}
                onChange={setCertConfig}
                previewRecipient={previewRecipient}
                lang={lang}
                onApplyThankYouPreset={() => {
                  setCertificateOnly(false);
                  applyPreset('certificate-thanks');
                }}
              />
            </div>

            {/* RIGHT COLUMN (STICKY): LIVE PREVIEW + TEST EMAIL + ANTI-SPAM BROADCAST */}
            <div className="space-y-6 lg:sticky lg:top-20 lg:col-span-6 lg:self-start">
              {/* LIVE PREVIEW PANEL */}
              <section className="overflow-hidden rounded-xl border border-white/10 bg-[#0C0C10]">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 bg-[#121218] px-4 py-3">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-semibold text-white">
                      {isAr ? 'معاينة حية للرسالة' : 'Live Email Preview'}
                    </span>
                    <select
                      aria-label="Preview participant"
                      value={previewRecipientId}
                      onChange={(e) => setPreviewRecipientId(e.target.value)}
                      className="h-8 max-w-[190px] rounded-md border border-white/15 bg-[#181822] px-2 text-xs text-zinc-200 focus:border-[#D46D77] focus:outline-none"
                    >
                      <option value="sample">
                        {isAr ? 'عينة افتراضية (Amine)' : 'Sample (Amine Benali)'}
                      </option>
                      {records.slice(0, 40).map((r) => (
                        <option key={r.id} value={r.id}>
                          {r.first_name} {r.last_name} ({r.registration_code})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="flex items-center rounded-lg border border-white/15 bg-[#0A0A0E] p-0.5">
                    <button
                      type="button"
                      onClick={() => setPreviewDevice('desktop')}
                      aria-label="Desktop preview"
                      className={`flex h-7 items-center gap-1 rounded-md px-2 text-xs font-medium ${
                        previewDevice === 'desktop'
                          ? 'bg-[#D46D77] text-black'
                          : 'text-zinc-400 hover:text-white'
                      }`}
                    >
                      <Monitor className="h-3.5 w-3.5" />
                      <span>Desktop</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setPreviewDevice('mobile')}
                      aria-label="Mobile preview"
                      className={`flex h-7 items-center gap-1 rounded-md px-2 text-xs font-medium ${
                        previewDevice === 'mobile'
                          ? 'bg-[#D46D77] text-black'
                          : 'text-zinc-400 hover:text-white'
                      }`}
                    >
                      <Smartphone className="h-3.5 w-3.5" />
                      <span>Mobile</span>
                    </button>
                  </div>
                </div>

                {/* Envelope Metadata Preview */}
                <div className="border-b border-white/8 bg-[#09090D] px-4 py-2.5 text-xs">
                  <p className="truncate text-zinc-400">
                    <span className="text-zinc-500">{isAr ? 'من:' : 'From:'}</span>{' '}
                    <span className="text-zinc-200">
                      {senderName || 'Esperanza Club'} &lt;{senderEmail || 'your-gmail@gmail.com'}&gt;
                    </span>
                  </p>
                  <p className="mt-0.5 truncate text-zinc-400">
                    <span className="text-zinc-500">{isAr ? 'الموضوع:' : 'Subject:'}</span>{' '}
                    <span data-testid="preview-subject" className="font-semibold text-white">
                      {previewEmail.subject}
                    </span>
                  </p>
                </div>

                {/* Sandboxed Email HTML Iframe */}
                <div className="flex justify-center bg-[#060608] p-3">
                  <iframe
                    title="Email Live Preview"
                    data-testid="email-preview-iframe"
                    sandbox=""
                    srcDoc={previewEmail.html}
                    className={`h-[440px] rounded-lg border border-white/10 bg-black transition-all duration-200 ${
                      previewDevice === 'mobile' ? 'w-[360px]' : 'w-full'
                    }`}
                  />
                </div>
              </section>

              {/* SEND TEST EMAIL + ANTI-SPAM MANUAL BROADCAST */}
              <section className="rounded-xl border border-[#D46D77]/35 bg-[#0C0C10] p-4 sm:p-5">
                {/* Send Test Email */}
                <div className="border-b border-white/10 pb-4">
                  <label htmlFor="testEmailInput" className="block text-xs font-semibold text-white">
                    {isAr ? 'إرسال رسالة اختبار إلى بريدك أولاً' : 'Send Test Email First'}
                  </label>
                  <div className="mt-2 flex flex-col gap-2 sm:flex-row">
                    <input
                      id="testEmailInput"
                      data-testid="test-email-input"
                      type="email"
                      value={testEmailTo}
                      onChange={(e) => setTestEmailTo(e.target.value)}
                      placeholder="your-inbox@gmail.com"
                      className="h-10 flex-1 rounded-lg border border-white/15 bg-[#14141B] px-3 text-sm text-white placeholder:text-zinc-500 focus:border-[#D46D77] focus:outline-none"
                    />
                    <button
                      type="button"
                      data-testid="send-test-email-btn"
                      onClick={handleSendTest}
                      disabled={sendingTest || isSending}
                      className="inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-lg border border-[#D46D77]/55 bg-[#14141B] px-4 text-xs font-semibold text-white transition-colors hover:border-[#D46D77] hover:bg-[#D46D77]/15 disabled:opacity-50"
                    >
                      {sendingTest ? (
                        <Loader2 className="h-4 w-4 animate-spin text-[#D46D77]" />
                      ) : (
                        <Send className="h-3.5 w-3.5 text-[#D46D77]" />
                      )}
                      <span>{isAr ? 'إرسال اختبار' : 'Send Test'}</span>
                    </button>
                  </div>

                  {testFeedback && (
                    <p
                      data-testid="test-email-feedback"
                      role="status"
                      className={`mt-2 flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-medium ${
                        testFeedback.ok
                          ? 'bg-emerald-500/15 text-emerald-200'
                          : 'bg-[#3B1119] text-rose-200'
                      }`}
                    >
                      {testFeedback.ok ? (
                        <Check className="h-3.5 w-3.5 shrink-0" />
                      ) : (
                        <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                      )}
                      <span>{testFeedback.message}</span>
                    </p>
                  )}
                </div>

                {/* Anti-Spam Delay & Manual Broadcast */}
                <div className="pt-4">
                  {attachCertificate && (
                    <div className="mb-3 flex items-center gap-2 rounded-lg border border-[#2F92D0]/45 bg-[#2F92D0]/12 px-3 py-2 text-xs font-medium text-[#8FD0F8]">
                      <Award className="h-4 w-4 shrink-0" />
                      <span>
                        {certificateOnly
                          ? isAr
                            ? 'وضع الشهادة فقط: سيتم إرسال الشهادة المخصصة (JPG) دون نص بريد طويل.'
                            : 'Certificate-Only Mode: sends only the personalized Certificate (JPG).'
                          : isAr
                            ? 'سيتم إرفاق شهادة تقدير مخصصة (JPG) مع كل بريد إلكتروني.'
                            : 'Each email will include a personalized Certificate of Appreciation (JPG).'}
                      </span>
                    </div>
                  )}

                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="flex items-center gap-1.5 text-xs font-semibold text-white">
                      <Clock className="h-4 w-4 text-[#D46D77]" />
                      <span>
                        {isAr ? 'الفاصل الزمني بين كل رسالة (لحماية البريد من السبام)' : 'Anti-Spam Delay Between Emails'}
                      </span>
                    </span>
                    <span className="font-mono-tabular text-[11px] text-zinc-400">
                      {selectedIds.size > 1
                        ? `~${Math.max(1, (selectedIds.size - 1) * delaySeconds)}s total`
                        : ''}
                    </span>
                  </div>

                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {DELAY_OPTIONS_SEC.map((sec) => (
                      <button
                        key={sec}
                        type="button"
                        disabled={isSending}
                        onClick={() => setDelaySeconds(sec)}
                        className={`font-mono-tabular h-9 rounded-lg border px-3 text-xs font-semibold transition-colors disabled:opacity-50 ${
                          delaySeconds === sec
                            ? 'border-[#D46D77] bg-[#D46D77] text-black'
                            : 'border-white/15 bg-[#14141B] text-zinc-300 hover:border-[#D46D77]/60 hover:text-white'
                        }`}
                      >
                        {sec}s{sec === 3 ? (isAr ? ' · موصى به' : ' · rec') : ''}
                      </button>
                    ))}
                  </div>

                  {/* Active Broadcast Progress */}
                  {isSending && (
                    <div className="mt-4 rounded-xl border border-white/15 bg-[#12121A] p-3.5">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-white">
                          {isPaused
                            ? isAr
                              ? 'متوقف مؤقتاً'
                              : 'Paused'
                            : countdownSec > 0
                              ? isAr
                                ? `انتظار ${countdownSec} ث قبل الرسالة التالية...`
                                : `Waiting ${countdownSec}s before next email...`
                              : isAr
                                ? `جاري إرسال ${broadcastIndex} / ${broadcastTotal}...`
                                : `Sending ${broadcastIndex} / ${broadcastTotal}...`}
                        </span>
                        <span className="font-mono-tabular text-zinc-300">
                          {Math.round((broadcastIndex / Math.max(1, broadcastTotal)) * 100)}%
                        </span>
                      </div>
                      <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-white/10">
                        <div
                          className="h-full rounded-full bg-[#D46D77] transition-all duration-300"
                          style={{
                            width: `${Math.round((broadcastIndex / Math.max(1, broadcastTotal)) * 100)}%`,
                          }}
                        />
                      </div>
                      <div className="mt-3 flex items-center gap-2">
                        <button
                          type="button"
                          onClick={togglePause}
                          className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-white/20 bg-white/5 px-3 text-xs font-semibold text-white hover:bg-white/10"
                        >
                          {isPaused ? <Play className="h-3.5 w-3.5" /> : <Pause className="h-3.5 w-3.5" />}
                          <span>{isPaused ? (isAr ? 'استئناف' : 'Resume') : isAr ? 'إيقاف مؤقت' : 'Pause'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={stopBroadcast}
                          className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-rose-500/40 bg-rose-500/15 px-3 text-xs font-semibold text-rose-200 hover:bg-rose-500/25"
                        >
                          <Square className="h-3.5 w-3.5" />
                          <span>{isAr ? 'إيقاف الإرسال' : 'Stop'}</span>
                        </button>
                      </div>
                    </div>
                  )}

                  {broadcastNotice && (
                    <p
                      role="status"
                      className="mt-3 rounded-lg border border-white/12 bg-[#14141C] px-3 py-2 text-xs text-zinc-200"
                    >
                      {broadcastNotice}
                    </p>
                  )}

                  {/* Manual Confirmation Step or Primary Send Button */}
                  {!isSending && (
                    <div className="mt-4">
                      {confirmOpen ? (
                        <div className="rounded-xl border border-[#D46D77]/55 bg-[#1B0D11] p-3.5">
                          <p className="text-xs font-semibold text-white">
                            {isAr
                              ? `تأكيد إرسال ${selectedIds.size} رسالة من ${senderEmail || '(غير محدد)'} بفاصل ${delaySeconds} ثوانٍ؟`
                              : `Send ${selectedIds.size} personalized email(s) from ${senderEmail || '(not set)'} with a ${delaySeconds}s delay between each?`}
                          </p>
                          <div className="mt-3 flex items-center gap-2">
                            <button
                              type="button"
                              data-testid="confirm-broadcast-btn"
                              onClick={startBroadcast}
                              className="inline-flex h-10 items-center gap-2 rounded-lg bg-[#D46D77] px-4 text-xs font-bold text-black hover:bg-[#EB8490]"
                            >
                              <Send className="h-3.5 w-3.5" />
                              <span>{isAr ? 'نعم، ابدأ الإرسال' : 'Yes, Send Now'}</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmOpen(false)}
                              className="h-10 rounded-lg border border-white/20 px-4 text-xs font-medium text-zinc-200 hover:bg-white/10"
                            >
                              {isAr ? 'إلغاء' : 'Cancel'}
                            </button>
                          </div>
                        </div>
                      ) : (
                        <button
                          type="button"
                          data-testid="start-broadcast-btn"
                          disabled={selectedIds.size === 0}
                          onClick={() => {
                            const err = validateSenderReady();
                            if (err) {
                              setBroadcastNotice(err);
                              return;
                            }
                            setBroadcastNotice(null);
                            setConfirmOpen(true);
                          }}
                          className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#D46D77] px-5 text-sm font-bold text-black transition-colors hover:bg-[#EB8490] disabled:cursor-not-allowed disabled:opacity-45"
                        >
                          <Send className="h-4 w-4" />
                          <span>
                            {isAr
                              ? `إرسال إلى ${selectedIds.size} مشارك محدد`
                              : `Send to ${selectedIds.size} Selected Participant${selectedIds.size === 1 ? '' : 's'}`}
                          </span>
                        </button>
                      )}
                    </div>
                  )}
                </div>
              </section>
            </div>
          </div>
        </main>
      )}
    </div>
  );
}
