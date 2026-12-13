import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowLeft,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Globe,
  Loader2,
  LogOut,
  RefreshCw,
  Search,
  ShieldCheck,
  Trash2,
  Undo2,
  Users,
  Utensils,
  Wallet,
} from 'lucide-react';
import { useLanguage } from '../i18n/LanguageContext';
import {
  deleteRegistration,
  fetchAllRegistrations,
  getAdminSession,
  isSupabaseConfigured,
  restoreSandboxRegistration,
  signInAdmin,
  signOutAdmin,
  updatePaymentStatus,
} from '../lib/supabase';
import { exportToCsv, exportToExcel } from '../lib/exportData';
import {
  ATTENDANCE_DAYS,
  LUNCH_PRICE_DA,
  WORKSHOPS,
  type AttendanceDayId,
  type PaymentStatus,
  type RegistrationRecord,
  type WorkshopId,
} from '../types/workshop';

export function AdminPage() {
  const { t, lang, toggleLang } = useLanguage();

  const [checkingAuth, setCheckingAuth] = useState(true);
  const [adminEmail, setAdminEmail] = useState<string | null>(null);

  // Login form state
  const [emailInput, setEmailInput] = useState(
    isSupabaseConfigured ? '' : 'admin@esperanza.club',
  );
  const [passwordInput, setPasswordInput] = useState('');
  const [loginError, setLoginError] = useState<string | null>(null);
  const [loggingIn, setLoggingIn] = useState(false);

  // Dashboard data & filters
  const [records, setRecords] = useState<RegistrationRecord[]>([]);
  const [loadingData, setLoadingData] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [workshopFilter, setWorkshopFilter] = useState<'all' | WorkshopId>('all');
  const [dayFilter, setDayFilter] = useState<'all' | AttendanceDayId>('all');
  const [lunchFilter, setLunchFilter] = useState<'all' | 'yes' | 'no'>('all');

  // Undo snackbar for deletes (ui-principles #5 User control & freedom)
  const [deletedUndo, setDeletedUndo] = useState<RegistrationRecord | null>(null);
  const undoTimerRef = useRef<number | null>(null);

  const loadData = useCallback(async () => {
    setLoadingData(true);
    const { data } = await fetchAllRegistrations();
    setRecords(data);
    setLoadingData(false);
  }, []);

  useEffect(() => {
    (async () => {
      const session = await getAdminSession();
      if (session) {
        setAdminEmail(session.email);
        await loadData();
      }
      setCheckingAuth(false);
    })();
  }, [loadData]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError(null);
    setLoggingIn(true);
    const res = await signInAdmin(emailInput, passwordInput);
    setLoggingIn(false);
    if (res.error || !res.email) {
      setLoginError(t.admin.login.error);
      return;
    }
    setAdminEmail(res.email);
    setPasswordInput('');
    await loadData();
  };

  const handleSignOut = async () => {
    await signOutAdmin();
    setAdminEmail(null);
    setRecords([]);
  };

  const handleTogglePayment = async (record: RegistrationRecord) => {
    if (!record.wants_lunch) return;
    const next: PaymentStatus = record.payment_status === 'paid' ? 'pay_on_arrival' : 'paid';
    setRecords((prev) =>
      prev.map((r) => (r.id === record.id ? { ...r, payment_status: next } : r)),
    );
    await updatePaymentStatus(record.id, next);
  };

  const handleDelete = async (record: RegistrationRecord) => {
    setRecords((prev) => prev.filter((r) => r.id !== record.id));
    await deleteRegistration(record.id);

    if (undoTimerRef.current) window.clearTimeout(undoTimerRef.current);
    setDeletedUndo(record);
    undoTimerRef.current = window.setTimeout(() => {
      setDeletedUndo(null);
    }, 6000);
  };

  const handleUndoDelete = async () => {
    if (!deletedUndo) return;
    if (undoTimerRef.current) window.clearTimeout(undoTimerRef.current);
    const toRestore = deletedUndo;
    setDeletedUndo(null);
    await restoreSandboxRegistration(toRestore);
    await loadData();
  };

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return records.filter((r) => {
      if (workshopFilter !== 'all' && r.workshop_id !== workshopFilter) return false;
      if (dayFilter !== 'all' && r.attendance_day !== dayFilter) return false;
      if (lunchFilter === 'yes' && !r.wants_lunch) return false;
      if (lunchFilter === 'no' && r.wants_lunch) return false;
      if (q) {
        const hay = `${r.registration_code} ${r.first_name} ${r.last_name} ${r.email} ${r.specialty}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [records, workshopFilter, dayFilter, lunchFilter, searchQuery]);

  const stats = useMemo(() => {
    const total = records.length;
    const lunchCount = records.filter((r) => r.wants_lunch).length;
    const lunchTotalDa = lunchCount * LUNCH_PRICE_DA;
    return { total, lunchCount, lunchTotalDa, showing: filtered.length };
  }, [records, filtered.length]);

  const getWorkshopName = (id: WorkshopId) =>
    WORKSHOPS.find((w) => w.id === id)?.shortTitle[lang] ?? id;

  const getDayLabel = (id: AttendanceDayId) =>
    ATTENDANCE_DAYS.find((d) => d.id === id)?.label[lang] ?? id;

  if (checkingAuth) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#18060A] text-[#F5EEE8]">
        <Loader2 className="h-6 w-6 animate-spin text-[#D46D77]" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#160509] text-[#F5EEE8]">
      {/* Top Bar */}
      <header className="sticky top-0 z-30 border-b border-[#D46D77]/20 bg-[#1C070C]/90 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <Link
              to="/"
              className="inline-flex min-h-[40px] items-center gap-2 rounded-md border border-white/15 px-3 py-1.5 text-xs font-medium text-[#C9B9B2] transition-colors hover:border-[#D46D77]/50 hover:text-[#F5EEE8]"
            >
              <ArrowLeft className="h-4 w-4" />
              <span>{t.admin.backHome}</span>
            </Link>
            <div className="hidden items-center gap-2 sm:flex">
              <img src="/assets/logo-emblem.png" alt="" className="h-5 w-auto object-contain" />
              <span className="font-accent text-sm font-semibold">{t.admin.title}</span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={toggleLang}
              className="flex min-h-[40px] items-center gap-1.5 rounded-md border border-[#D46D77]/30 bg-[#2C0C13] px-3 py-1.5 text-xs font-medium text-[#F5EEE8] hover:border-[#D46D77]"
            >
              <Globe className="h-3.5 w-3.5" />
              <span>{t.nav.langSwitch}</span>
            </button>

            {adminEmail && (
              <button
                type="button"
                onClick={handleSignOut}
                data-testid="admin-signout-btn"
                className="flex min-h-[40px] items-center gap-1.5 rounded-md border border-white/15 px-3 py-1.5 text-xs font-medium text-[#C9B9B2] hover:bg-white/5 hover:text-[#F5EEE8]"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">{t.admin.signOut}</span>
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Connection / Security Status Strip */}
      <div
        className={`border-b px-4 py-2 text-center text-xs font-medium ${
          isSupabaseConfigured
            ? 'border-emerald-500/20 bg-emerald-950/35 text-emerald-200'
            : 'border-[#D46D77]/25 bg-[#2A0C12] text-[#E4B8BE]'
        }`}
      >
        <span className="inline-flex items-center gap-1.5">
          <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
          <span>{isSupabaseConfigured ? t.admin.liveBanner : t.admin.sandboxBanner}</span>
        </span>
      </div>

      {/* BODY: LOGIN GATE OR DASHBOARD */}
      {!adminEmail ? (
        <main className="mx-auto flex min-h-[calc(100vh-110px)] max-w-md items-center px-4 py-12">
          <form
            onSubmit={handleLogin}
            data-testid="admin-login-form"
            className="w-full rounded-2xl border border-[#D46D77]/30 bg-[#23090E] p-6 shadow-sm sm:p-8"
          >
            <div className="flex items-center gap-3">
              <img src="/assets/logo-emblem.png" alt="" className="h-8 w-auto object-contain" />
              <div>
                <h1 className="font-display text-xl font-bold text-[#F5EEE8]">
                  {t.admin.login.title}
                </h1>
                <p className="text-xs text-[#C9B9B2]">{t.brand.fullName}</p>
              </div>
            </div>

            <p className="mt-4 text-sm text-[#C9B9B2]">{t.admin.login.subtitle}</p>

            <div className="mt-6 space-y-4">
              <div>
                <label htmlFor="adminEmail" className="block text-xs font-medium text-[#F5EEE8]">
                  {t.admin.login.email}
                </label>
                <input
                  id="adminEmail"
                  type="email"
                  required
                  value={emailInput}
                  onChange={(e) => setEmailInput(e.target.value)}
                  className="mt-1.5 h-11 w-full rounded-lg border border-[#D46D77]/30 bg-[#310E16] px-3.5 text-sm text-[#F5EEE8] focus:border-[#D46D77] focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor="adminPassword" className="block text-xs font-medium text-[#F5EEE8]">
                  {t.admin.login.password}
                </label>
                <input
                  id="adminPassword"
                  type="password"
                  required
                  value={passwordInput}
                  onChange={(e) => setPasswordInput(e.target.value)}
                  className="mt-1.5 h-11 w-full rounded-lg border border-[#D46D77]/30 bg-[#310E16] px-3.5 text-sm text-[#F5EEE8] focus:border-[#D46D77] focus:outline-none"
                />
              </div>
            </div>

            {loginError && (
              <p role="alert" className="mt-4 rounded-lg bg-[#5C1722] px-3.5 py-2.5 text-xs text-[#F5EEE8]">
                {loginError}
              </p>
            )}

            <button
              type="submit"
              data-testid="admin-login-submit"
              disabled={loggingIn}
              className="mt-6 flex min-h-[46px] w-full items-center justify-center gap-2 rounded-lg bg-[#D46D77] px-4 py-2.5 text-sm font-semibold text-[#1B060A] transition-colors hover:bg-[#E4848E] disabled:opacity-60"
            >
              {loggingIn && <Loader2 className="h-4 w-4 animate-spin" />}
              <span>{t.admin.login.submit}</span>
            </button>

            {!isSupabaseConfigured && (
              <p className="mt-4 rounded-lg border border-[#F5EEE8]/10 bg-[#1B060B] p-3 font-mono-tabular text-[11px] text-[#C9B9B2]">
                {t.admin.login.sandboxHint}
              </p>
            )}
          </form>
        </main>
      ) : (
        <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
          {/* Header & Export Actions */}
          <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <h1 className="font-display text-2xl font-bold text-[#F5EEE8] sm:text-3xl">
                {t.admin.title}
              </h1>
              <p className="mt-1 text-sm text-[#C9B9B2]">{t.admin.subtitle}</p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={loadData}
                className="inline-flex min-h-[42px] items-center gap-2 rounded-lg border border-white/15 bg-[#250A10] px-3.5 py-2 text-xs font-medium text-[#F5EEE8] hover:border-[#D46D77]/60"
              >
                <RefreshCw className={`h-4 w-4 ${loadingData ? 'animate-spin' : ''}`} />
                <span>{t.admin.filters.refresh}</span>
              </button>

              <button
                type="button"
                data-testid="export-csv-btn"
                onClick={() => exportToCsv(filtered, lang)}
                disabled={filtered.length === 0}
                className="inline-flex min-h-[42px] items-center gap-2 rounded-lg border border-[#D46D77]/40 bg-[#310E16] px-4 py-2 text-xs font-semibold text-[#F5EEE8] hover:border-[#D46D77] disabled:opacity-45"
              >
                <Download className="h-4 w-4 text-[#D46D77]" />
                <span>{t.admin.filters.exportCsv}</span>
              </button>

              <button
                type="button"
                data-testid="export-excel-btn"
                onClick={() => exportToExcel(filtered, lang)}
                disabled={filtered.length === 0}
                className="inline-flex min-h-[42px] items-center gap-2 rounded-lg bg-[#D46D77] px-4 py-2 text-xs font-semibold text-[#1B060A] hover:bg-[#E4848E] disabled:opacity-45"
              >
                <FileSpreadsheet className="h-4 w-4" />
                <span>{t.admin.filters.exportExcel}</span>
              </button>
            </div>
          </div>

          {/* KPI Metric Cards (Tabular Numerals, single level surface) */}
          <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-xl border border-[#D46D77]/22 bg-[#23090E] p-4">
              <div className="flex items-center justify-between text-xs text-[#C9B9B2]">
                <span>{t.admin.stats.total}</span>
                <Users className="h-4 w-4 text-[#D46D77]" />
              </div>
              <p
                data-testid="stat-total"
                className="font-mono-tabular mt-2 text-2xl font-bold text-[#F5EEE8]"
              >
                {stats.total}
              </p>
            </div>

            <div className="rounded-xl border border-[#D46D77]/22 bg-[#23090E] p-4">
              <div className="flex items-center justify-between text-xs text-[#C9B9B2]">
                <span>{t.admin.stats.lunchRequested}</span>
                <Utensils className="h-4 w-4 text-[#D46D77]" />
              </div>
              <p
                data-testid="stat-lunch-count"
                className="font-mono-tabular mt-2 text-2xl font-bold text-[#F5EEE8]"
              >
                {stats.lunchCount}
              </p>
            </div>

            <div className="rounded-xl border border-[#D46D77]/22 bg-[#23090E] p-4">
              <div className="flex items-center justify-between text-xs text-[#C9B9B2]">
                <span>{t.admin.stats.lunchRevenue}</span>
                <Wallet className="h-4 w-4 text-[#D46D77]" />
              </div>
              <p className="font-mono-tabular mt-2 text-2xl font-bold text-[#E4848E]">
                {stats.lunchTotalDa.toLocaleString()} DA
              </p>
            </div>

            <div className="rounded-xl border border-[#D46D77]/22 bg-[#23090E] p-4">
              <div className="flex items-center justify-between text-xs text-[#C9B9B2]">
                <span>{t.admin.stats.workshopsActive}</span>
                <CheckCircle2 className="h-4 w-4 text-[#D46D77]" />
              </div>
              <p
                data-testid="stat-showing"
                className="font-mono-tabular mt-2 text-2xl font-bold text-[#F5EEE8]"
              >
                {stats.showing}
              </p>
            </div>
          </div>

          {/* Filter Toolbar (Workshop, Attendance Day, Lunch Status, Search) */}
          <div className="mt-6 grid grid-cols-1 gap-3 rounded-xl border border-[#D46D77]/20 bg-[#23090E] p-4 md:grid-cols-12">
            <div className="relative md:col-span-4">
              <Search className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#9F8882]" />
              <input
                type="search"
                data-testid="filter-search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={t.admin.filters.searchPlaceholder}
                className="h-10 w-full rounded-lg border border-[#D46D77]/25 bg-[#310E16] ps-9 pe-3 text-sm text-[#F5EEE8] placeholder:text-[#9F8882] focus:border-[#D46D77] focus:outline-none"
              />
            </div>

            <div className="md:col-span-3">
              <select
                data-testid="filter-workshop"
                aria-label={t.admin.filters.allWorkshops}
                value={workshopFilter}
                onChange={(e) => setWorkshopFilter(e.target.value as 'all' | WorkshopId)}
                className="h-10 w-full rounded-lg border border-[#D46D77]/25 bg-[#310E16] px-3 text-sm text-[#F5EEE8] focus:border-[#D46D77] focus:outline-none"
              >
                <option value="all">{t.admin.filters.allWorkshops}</option>
                {WORKSHOPS.map((w) => (
                  <option key={w.id} value={w.id}>
                    {w.shortTitle[lang]}
                  </option>
                ))}
              </select>
            </div>

            <div className="md:col-span-2">
              <select
                data-testid="filter-day"
                aria-label={t.admin.filters.allDays}
                value={dayFilter}
                onChange={(e) => setDayFilter(e.target.value as 'all' | AttendanceDayId)}
                className="h-10 w-full rounded-lg border border-[#D46D77]/25 bg-[#310E16] px-3 text-sm text-[#F5EEE8] focus:border-[#D46D77] focus:outline-none"
              >
                <option value="all">{t.admin.filters.allDays}</option>
                {ATTENDANCE_DAYS.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.label[lang]}
                  </option>
                ))}
              </select>
            </div>

            <div className="md:col-span-3">
              <select
                data-testid="filter-lunch"
                aria-label={t.admin.filters.allLunch}
                value={lunchFilter}
                onChange={(e) => setLunchFilter(e.target.value as 'all' | 'yes' | 'no')}
                className="h-10 w-full rounded-lg border border-[#D46D77]/25 bg-[#310E16] px-3 text-sm text-[#F5EEE8] focus:border-[#D46D77] focus:outline-none"
              >
                <option value="all">{t.admin.filters.allLunch}</option>
                <option value="yes">{t.admin.filters.lunchYes}</option>
                <option value="no">{t.admin.filters.lunchNo}</option>
              </select>
            </div>
          </div>

          {/* Registrations Table */}
          <div className="mt-5 overflow-hidden rounded-xl border border-[#D46D77]/20 bg-[#23090E]">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[820px] border-collapse text-start text-sm">
                <thead>
                  <tr className="border-b border-[#F5EEE8]/10 bg-[#2B0B12] text-xs font-medium text-[#C9B9B2]">
                    <th className="px-4 py-3 text-start">{t.admin.table.code}</th>
                    <th className="px-4 py-3 text-start">{t.admin.table.participant}</th>
                    <th className="px-4 py-3 text-start">{t.admin.table.specialty}</th>
                    <th className="px-4 py-3 text-start">{t.admin.table.workshop}</th>
                    <th className="px-4 py-3 text-start">{t.admin.table.day}</th>
                    <th className="px-4 py-3 text-start">{t.admin.table.lunch}</th>
                    <th className="px-4 py-3 text-start">{t.admin.table.status}</th>
                    <th className="px-4 py-3 text-end">{t.admin.table.actions}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F5EEE8]/8">
                  {filtered.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="px-4 py-12 text-center text-sm text-[#C9B9B2]">
                        {t.admin.table.empty}
                      </td>
                    </tr>
                  ) : (
                    filtered.map((row) => (
                      <tr
                        key={row.id}
                        data-testid={`reg-row-${row.registration_code}`}
                        className="transition-colors hover:bg-[#310E16]/60"
                      >
                        <td className="px-4 py-3.5 font-mono-tabular text-xs font-medium text-[#E4848E]">
                          {row.registration_code}
                        </td>
                        <td className="px-4 py-3.5">
                          <p className="font-medium text-[#F5EEE8]">
                            {row.first_name} {row.last_name}
                          </p>
                          <p className="text-xs text-[#C9B9B2]">{row.email}</p>
                        </td>
                        <td className="px-4 py-3.5 text-[#D8C9C2]">{row.specialty}</td>
                        <td className="px-4 py-3.5">
                          <span className="rounded-md border border-[#F5EEE8]/15 bg-[#310E16] px-2.5 py-1 text-xs font-medium text-[#F5EEE8]">
                            {getWorkshopName(row.workshop_id)}
                          </span>
                        </td>
                        <td className="px-4 py-3.5 font-mono-tabular text-xs text-[#D8C9C2]">
                          {getDayLabel(row.attendance_day)}
                        </td>
                        <td className="px-4 py-3.5">
                          {row.wants_lunch ? (
                            <span className="inline-flex items-center gap-1 rounded-md border border-[#D46D77]/50 bg-[#D46D77]/20 px-2.5 py-1 font-mono-tabular text-xs font-semibold text-[#F5EEE8]">
                              <Utensils className="h-3 w-3 text-[#E4848E]" />
                              {t.admin.table.lunchBadgeYes}
                            </span>
                          ) : (
                            <span className="text-xs text-[#9F8882]">{t.admin.table.lunchBadgeNo}</span>
                          )}
                        </td>
                        <td className="px-4 py-3.5">
                          {row.wants_lunch ? (
                            <button
                              type="button"
                              onClick={() => handleTogglePayment(row)}
                              className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                                row.payment_status === 'paid'
                                  ? 'bg-emerald-500/20 text-emerald-200 ring-1 ring-emerald-500/40'
                                  : 'bg-amber-500/15 text-amber-200 ring-1 ring-amber-400/35 hover:bg-amber-500/25'
                              }`}
                            >
                              {row.payment_status === 'paid'
                                ? t.admin.table.markPaid
                                : t.admin.table.markArrival}
                            </button>
                          ) : (
                            <span className="text-xs text-[#9F8882]">—</span>
                          )}
                        </td>
                        <td className="px-4 py-3.5 text-end">
                          <button
                            type="button"
                            onClick={() => handleDelete(row)}
                            aria-label={`${t.admin.table.delete} ${row.first_name} ${row.last_name}`}
                            className="inline-flex h-9 w-9 items-center justify-center rounded-md text-[#C9B9B2] transition-colors hover:bg-[#5C1722] hover:text-[#F5EEE8]"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </main>
      )}

      {/* Undo Snackbar (ui-principles #5) */}
      {deletedUndo && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 end-5 z-50 flex items-center gap-4 rounded-xl border border-[#D46D77]/45 bg-[#2A0B12] px-4 py-3 text-sm text-[#F5EEE8] shadow-[0_14px_36px_rgba(0,0,0,0.7)]"
        >
          <span>{t.admin.table.undoDelete}</span>
          <button
            type="button"
            onClick={handleUndoDelete}
            className="inline-flex items-center gap-1.5 rounded-md bg-[#D46D77] px-3 py-1.5 text-xs font-semibold text-[#1B060A] hover:bg-[#E4848E]"
          >
            <Undo2 className="h-3.5 w-3.5" />
            <span>{t.admin.table.undoAction}</span>
          </button>
        </div>
      )}
    </div>
  );
}
