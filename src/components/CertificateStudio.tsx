import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Award,
  Download,
  Move,
  RotateCcw,
  Sparkles,
  Upload,
} from 'lucide-react';
import {
  CERT_HEIGHT,
  CERT_WIDTH,
  DEFAULT_CERTIFICATE_CONFIG,
  drawCertificateToCanvas,
  renderCertificateAttachment,
  type CertificateConfig,
} from '../lib/certificateRenderer';
import type { Language, RegistrationRecord } from '../types/workshop';

interface CertificateStudioProps {
  enabled: boolean;
  onToggleEnabled: (enabled: boolean) => void;
  certificateOnly: boolean;
  onToggleCertificateOnly: (certOnly: boolean) => void;
  config: CertificateConfig;
  onChange: (next: CertificateConfig) => void;
  previewRecipient: RegistrationRecord;
  lang: Language;
  onApplyThankYouPreset: () => void;
}

const CERT_ACCENTS = [
  { id: 'blue', label: 'Classic Blue', hex: '#2F92D0' },
  { id: 'esperanza', label: 'Esperanza Pink', hex: '#D46D77' },
  { id: 'slate', label: 'Dark Slate', hex: '#334155' },
  { id: 'emerald', label: 'Emerald', hex: '#059669' },
] as const;

const CERT_MERGE_TAGS = ['{{workshop}}', '{{date}}', '{{full_name}}', '{{code}}'] as const;

export function CertificateStudio({
  enabled,
  onToggleEnabled,
  certificateOnly,
  onToggleCertificateOnly,
  config,
  onChange,
  previewRecipient,
  lang,
  onApplyThankYouPreset,
}: CertificateStudioProps) {
  const isAr = lang === 'ar';
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const bodyRef = useRef<HTMLTextAreaElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [dragging, setDragging] = useState(false);
  const dragOffsetRef = useRef<{ dx: number; dy: number }>({ dx: 0, dy: 0 });
  const [downloading, setDownloading] = useState(false);

  const update = useCallback(
    <K extends keyof CertificateConfig>(key: K, value: CertificateConfig[K]) => {
      onChange({ ...config, [key]: value });
    },
    [config, onChange],
  );

  // Re-render live canvas preview whenever config or preview recipient changes
  useEffect(() => {
    if (!enabled) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    let cancelled = false;
    drawCertificateToCanvas(canvas, config, previewRecipient).catch(() => {
      // ignore transient font/image load errors
    });
    return () => {
      cancelled = true;
      void cancelled;
    };
  }, [enabled, config, previewRecipient]);

  // Direct drag-and-drop for stamp/signature (works with mouse & touch)
  const getPointerNorm = (clientX: number, clientY: number) => {
    const rect = wrapRef.current?.getBoundingClientRect();
    if (!rect || rect.width === 0 || rect.height === 0) return null;
    return {
      nx: (clientX - rect.left) / rect.width,
      ny: (clientY - rect.top) / rect.height,
    };
  };

  const handleStampPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    const pos = getPointerNorm(e.clientX, e.clientY);
    if (!pos) return;
    dragOffsetRef.current = {
      dx: config.stampX - pos.nx,
      dy: config.stampY - pos.ny,
    };
    setDragging(true);
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // ignore unsupported capture
    }
  };

  const handleStampPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragging) return;
    const pos = getPointerNorm(e.clientX, e.clientY);
    if (!pos) return;
    const nextX = Math.max(0.05, Math.min(0.95, pos.nx + dragOffsetRef.current.dx));
    const nextY = Math.max(0.05, Math.min(0.95, pos.ny + dragOffsetRef.current.dy));
    // Update X and Y atomically in one state update so Y never overwrites X
    onChange({
      ...config,
      stampX: Number(nextX.toFixed(4)),
      stampY: Number(nextY.toFixed(4)),
    });
  };

  const handleStampPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragging) return;
    setDragging(false);
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // ignore
    }
  };

  const handleCustomStampUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        onChange({
          ...config,
          showStamp: true,
          stampDataUrl: reader.result,
        });
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const insertBodyTag = (tag: string) => {
    const el = bodyRef.current;
    if (!el) {
      update('bodyTemplate', `${config.bodyTemplate} ${tag}`);
      return;
    }
    const start = el.selectionStart ?? config.bodyTemplate.length;
    const end = el.selectionEnd ?? config.bodyTemplate.length;
    const next = `${config.bodyTemplate.slice(0, start)}${tag}${config.bodyTemplate.slice(end)}`;
    update('bodyTemplate', next);
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(start + tag.length, start + tag.length);
    });
  };

  const handleDownloadPreview = async () => {
    setDownloading(true);
    try {
      const att = await renderCertificateAttachment(config, previewRecipient);
      const byteChars = atob(att.contentBase64);
      const bytes = new Uint8Array(byteChars.length);
      for (let i = 0; i < byteChars.length; i++) bytes[i] = byteChars.charCodeAt(i);
      const blob = new Blob([bytes], { type: att.contentType });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = att.filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } finally {
      setDownloading(false);
    }
  };

  // Approximate box height % for the interactive drag overlay handle
  const handleWidthPct = config.stampScale * 100;
  const handleHeightPct = handleWidthPct * 0.6 * (CERT_WIDTH / CERT_HEIGHT);

  return (
    <section
      data-testid="certificate-studio-section"
      className={`rounded-xl border transition-colors ${
        enabled ? 'border-[#2F92D0]/55 bg-[#0C0F14]' : 'border-white/10 bg-[#0C0C10]'
      } p-4 sm:p-5`}
    >
      {/* Header Toggle */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div
            className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border ${
              enabled
                ? 'border-[#2F92D0]/50 bg-[#2F92D0]/15 text-[#6EC1F5]'
                : 'border-white/12 bg-white/5 text-zinc-400'
            }`}
          >
            <Award className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-sm font-semibold text-white">
              {isAr ? '5. إرفاق شهادة تقدير مخصصة' : '5. Attach Personalized Certificate'}
            </h2>
            <p className="text-[11px] text-zinc-400">
              {isAr
                ? 'تُولّد تلقائياً باسم كل مشارك والورشة والتاريخ مع ختم وتوقيع قابلين للسحب والتحجيم.'
                : 'Auto-fills each participant name, workshop & date with a draggable, resizable stamp/signature.'}
            </p>
          </div>
        </div>

        <label className="flex cursor-pointer items-center gap-2.5">
          <span className="text-xs font-semibold text-zinc-200">
            {enabled ? (isAr ? 'مُفعّل' : 'Included') : isAr ? 'معطّل' : 'Off'}
          </span>
          <input
            type="checkbox"
            data-testid="attach-certificate-toggle"
            checked={enabled}
            onChange={(e) => onToggleEnabled(e.target.checked)}
            className="sr-only"
          />
          <span
            aria-hidden="true"
            className={`relative flex h-6 w-11 items-center rounded-full border p-0.5 transition-colors duration-200 ${
              enabled ? 'border-[#2F92D0]/70 bg-[#2F92D0]' : 'border-white/20 bg-white/10'
            }`}
          >
            <span
              className={`h-4.5 w-4.5 rounded-full bg-white shadow-xs transition-transform duration-200 ${
                enabled ? 'translate-x-5 rtl:-translate-x-5' : 'translate-x-0'
              }`}
            />
          </span>
        </label>
      </div>

      {enabled && (
        <div className="mt-5 space-y-5">
          {/* Certificate-Only Mode Toggle */}
          <label
            htmlFor="certificateOnlyToggle"
            className={`flex cursor-pointer items-center justify-between gap-3 rounded-lg border px-3.5 py-2.5 transition-colors ${
              certificateOnly
                ? 'border-[#2F92D0]/65 bg-[#2F92D0]/15'
                : 'border-white/10 bg-black/35 hover:border-white/25'
            }`}
          >
            <div>
              <span className="block text-xs font-semibold text-white">
                {isAr ? 'إرسال الشهادة فقط (بدون رسالة طويلة)' : 'Send Certificate Only'}
              </span>
              <span className="block text-[11px] text-zinc-400">
                {isAr
                  ? 'يرسل الشهادة المخصصة كمرفق مع عنوان مختصر فقط دون محتوى بريد إضافي.'
                  : 'Sends only the personalized certificate attachment with a minimal subject line.'}
              </span>
            </div>
            <input
              id="certificateOnlyToggle"
              data-testid="certificate-only-toggle"
              type="checkbox"
              checked={certificateOnly}
              onChange={(e) => onToggleCertificateOnly(e.target.checked)}
              className="sr-only"
            />
            <span
              aria-hidden="true"
              className={`relative flex h-5.5 w-10 shrink-0 items-center rounded-full border p-0.5 transition-colors duration-200 ${
                certificateOnly ? 'border-[#2F92D0] bg-[#2F92D0]' : 'border-white/20 bg-white/10'
              }`}
            >
              <span
                className={`h-4 w-4 rounded-full bg-white shadow-xs transition-transform duration-200 ${
                  certificateOnly ? 'translate-x-4.5 rtl:-translate-x-4.5' : 'translate-x-0'
                }`}
              />
            </span>
          </label>

          {/* Quick Action Row */}
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-white/10 bg-black/40 px-3 py-2.5">
            <p className="flex items-center gap-1.5 text-xs text-zinc-300">
              <Move className="h-3.5 w-3.5 text-[#6EC1F5]" />
              <span>
                {isAr
                  ? 'اسحب الختم والتوقيع مباشرة فوق الشهادة لتغيير مكانه.'
                  : 'Drag the club stamp & signature directly on the certificate preview below.'}
              </span>
            </p>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={onApplyThankYouPreset}
                className="inline-flex h-8 items-center gap-1.5 rounded-md border border-[#2F92D0]/45 bg-[#2F92D0]/15 px-2.5 text-xs font-semibold text-[#8FD0F8] hover:bg-[#2F92D0]/25"
              >
                <Sparkles className="h-3.5 w-3.5" />
                <span>{isAr ? 'استخدم نص رسالة الشكر' : 'Load Thank-You Email'}</span>
              </button>
              <button
                type="button"
                onClick={handleDownloadPreview}
                disabled={downloading}
                className="inline-flex h-8 items-center gap-1.5 rounded-md border border-white/15 bg-[#14141B] px-2.5 text-xs font-medium text-white hover:border-[#2F92D0] disabled:opacity-50"
              >
                <Download className="h-3.5 w-3.5 text-[#6EC1F5]" />
                <span>{isAr ? 'تحميل المعاينة JPG' : 'Download JPG'}</span>
              </button>
            </div>
          </div>

          {/* INTERACTIVE DRAGGABLE CERTIFICATE CANVAS PREVIEW */}
          <div
            ref={wrapRef}
            className="relative mx-auto w-full select-none overflow-hidden rounded-xl border border-white/15 bg-white shadow-[0_18px_50px_rgba(0,0,0,0.75)]"
            style={{ aspectRatio: `${CERT_WIDTH} / ${CERT_HEIGHT}` }}
          >
            <canvas
              ref={canvasRef}
              data-testid="certificate-preview-canvas"
              className="block h-full w-full"
            />

            {/* Transparent Drag Handle aligned over the Stamp/Signature (never rendered into emailed JPG) */}
            {config.showStamp && (
              <div
                data-testid="stamp-drag-handle"
                role="slider"
                aria-label="Drag to reposition club stamp and signature"
                aria-valuenow={Math.round(config.stampX * 100)}
                onPointerDown={handleStampPointerDown}
                onPointerMove={handleStampPointerMove}
                onPointerUp={handleStampPointerUp}
                onPointerCancel={handleStampPointerUp}
                style={{
                  left: `${config.stampX * 100}%`,
                  top: `${config.stampY * 100}%`,
                  width: `${handleWidthPct}%`,
                  height: `${handleHeightPct}%`,
                  transform: `translate(-50%, -50%) rotate(${config.stampRotation}deg)`,
                  touchAction: 'none',
                }}
                className={`absolute cursor-grab rounded-md border-2 border-dashed transition-colors active:cursor-grabbing ${
                  dragging
                    ? 'border-[#2F92D0] bg-[#2F92D0]/10'
                    : 'border-[#2F92D0]/55 hover:border-[#2F92D0] hover:bg-[#2F92D0]/5'
                }`}
              >
                <span className="pointer-events-none absolute -top-6 left-1/2 -translate-x-1/2 whitespace-nowrap rounded bg-[#09090B]/85 px-2 py-0.5 text-[10px] font-semibold text-white shadow">
                  {dragging ? `${Math.round(config.stampX * 100)}%, ${Math.round(config.stampY * 100)}%` : 'Drag stamp'}
                </span>
              </div>
            )}
          </div>

          {/* STAMP / SIGNATURE FULL CONTROLS */}
          <div className="rounded-xl border border-white/10 bg-[#09090D] p-3.5 sm:p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold text-white">
                {isAr ? 'التحكم الكامل في الختم والتوقيع' : 'Stamp & Signature Controls'}
              </span>
              <div className="flex flex-wrap items-center gap-2">
                <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs text-zinc-300">
                  <input
                    type="checkbox"
                    checked={config.showStamp}
                    onChange={(e) => update('showStamp', e.target.checked)}
                    className="h-3.5 w-3.5 accent-[#2F92D0]"
                  />
                  <span>{isAr ? 'إظهار' : 'Show'}</span>
                </label>

                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={handleCustomStampUpload}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex h-7 items-center gap-1 rounded-md border border-white/15 bg-[#14141B] px-2 text-[11px] font-medium text-zinc-200 hover:border-[#2F92D0] hover:text-white"
                >
                  <Upload className="h-3 w-3" />
                  <span>{isAr ? 'رفع توقيع آخر' : 'Upload Custom'}</span>
                </button>
                {config.stampDataUrl && (
                  <button
                    type="button"
                    onClick={() => update('stampDataUrl', null)}
                    className="inline-flex h-7 items-center rounded-md border border-white/15 px-2 text-[11px] text-zinc-300 hover:text-white"
                  >
                    {isAr ? 'الختم الأصلي' : 'Use Club Stamp'}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() =>
                    onChange({
                      ...config,
                      stampX: DEFAULT_CERTIFICATE_CONFIG.stampX,
                      stampY: DEFAULT_CERTIFICATE_CONFIG.stampY,
                      stampScale: DEFAULT_CERTIFICATE_CONFIG.stampScale,
                      stampRotation: DEFAULT_CERTIFICATE_CONFIG.stampRotation,
                      stampOpacity: DEFAULT_CERTIFICATE_CONFIG.stampOpacity,
                    })
                  }
                  className="inline-flex h-7 items-center gap-1 rounded-md border border-white/15 px-2 text-[11px] text-zinc-300 hover:border-white/35 hover:text-white"
                >
                  <RotateCcw className="h-3 w-3" />
                  <span>{isAr ? 'إعادة ضبط' : 'Reset'}</span>
                </button>
              </div>
            </div>

            <div className="mt-3.5 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
              <div>
                <div className="flex justify-between text-[11px] text-zinc-300">
                  <span>{isAr ? 'أفقي (يسار / يمين)' : 'Left / Right (X)'}</span>
                  <span className="font-mono-tabular text-[#6EC1F5]">
                    {Math.round(config.stampX * 100)}%
                  </span>
                </div>
                <input
                  type="range"
                  data-testid="stamp-x-slider"
                  min={0.05}
                  max={0.95}
                  step={0.005}
                  value={config.stampX}
                  onChange={(e) => update('stampX', Number(e.target.value))}
                  className="mt-1 w-full accent-[#2F92D0]"
                />
              </div>

              <div>
                <div className="flex justify-between text-[11px] text-zinc-300">
                  <span>{isAr ? 'عمودي (أعلى / أسفل)' : 'Up / Down (Y)'}</span>
                  <span className="font-mono-tabular text-[#6EC1F5]">
                    {Math.round(config.stampY * 100)}%
                  </span>
                </div>
                <input
                  type="range"
                  data-testid="stamp-y-slider"
                  min={0.05}
                  max={0.95}
                  step={0.005}
                  value={config.stampY}
                  onChange={(e) => update('stampY', Number(e.target.value))}
                  className="mt-1 w-full accent-[#2F92D0]"
                />
              </div>

              <div>
                <div className="flex justify-between text-[11px] text-zinc-300">
                  <span>{isAr ? 'الحجم' : 'Size'}</span>
                  <span className="font-mono-tabular text-[#6EC1F5]">
                    {Math.round(config.stampScale * 100)}%
                  </span>
                </div>
                <input
                  type="range"
                  data-testid="stamp-size-slider"
                  min={0.08}
                  max={0.55}
                  step={0.01}
                  value={config.stampScale}
                  onChange={(e) => update('stampScale', Number(e.target.value))}
                  className="mt-1 w-full accent-[#2F92D0]"
                />
              </div>

              <div>
                <div className="flex justify-between text-[11px] text-zinc-300">
                  <span>{isAr ? 'الدوران' : 'Rotation'}</span>
                  <span className="font-mono-tabular text-[#6EC1F5]">
                    {config.stampRotation}°
                  </span>
                </div>
                <input
                  type="range"
                  data-testid="stamp-rotation-slider"
                  min={-45}
                  max={45}
                  step={1}
                  value={config.stampRotation}
                  onChange={(e) => update('stampRotation', Number(e.target.value))}
                  className="mt-1 w-full accent-[#2F92D0]"
                />
              </div>

              <div>
                <div className="flex justify-between text-[11px] text-zinc-300">
                  <span>{isAr ? 'الشفافية' : 'Opacity'}</span>
                  <span className="font-mono-tabular text-[#6EC1F5]">
                    {Math.round(config.stampOpacity * 100)}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0.15}
                  max={1}
                  step={0.01}
                  value={config.stampOpacity}
                  onChange={(e) => update('stampOpacity', Number(e.target.value))}
                  className="mt-1 w-full accent-[#2F92D0]"
                />
              </div>
            </div>
          </div>

          {/* EDITABLE CERTIFICATE TEXTS & ACCENT COLOR */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-zinc-300">
                {isAr ? 'عنوان الشهادة' : 'Ribbon Title'}
              </label>
              <input
                type="text"
                value={config.ribbonTitle}
                onChange={(e) => update('ribbonTitle', e.target.value)}
                className="mt-1 h-9 w-full rounded-lg border border-white/15 bg-[#14141B] px-3 text-xs text-white focus:border-[#2F92D0] focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-zinc-300">
                {isAr ? 'العبارة التمهيدية' : 'Presented To Line'}
              </label>
              <input
                type="text"
                value={config.presentedToText}
                onChange={(e) => update('presentedToText', e.target.value)}
                className="mt-1 h-9 w-full rounded-lg border border-white/15 bg-[#14141B] px-3 text-xs text-white focus:border-[#2F92D0] focus:outline-none"
              />
            </div>

            <div className="sm:col-span-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="block text-xs font-medium text-zinc-300">
                  {isAr ? 'نص الشكر على الشهادة' : 'Certificate Thank-You Text'}
                </label>
                <div className="flex flex-wrap gap-1">
                  {CERT_MERGE_TAGS.map((tag) => (
                    <button
                      key={tag}
                      type="button"
                      onClick={() => insertBodyTag(tag)}
                      className="font-mono-tabular rounded border border-[#2F92D0]/40 bg-[#2F92D0]/12 px-1.5 py-0.5 text-[10px] font-medium text-[#8FD0F8] hover:bg-[#2F92D0]/25"
                    >
                      {tag}
                    </button>
                  ))}
                </div>
              </div>
              <textarea
                ref={bodyRef}
                rows={3}
                value={config.bodyTemplate}
                onChange={(e) => update('bodyTemplate', e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-white/15 bg-[#14141B] p-2.5 text-xs leading-relaxed text-white focus:border-[#2F92D0] focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-zinc-300">
                {isAr ? 'توقيع أسفل اليمين' : 'President / Signer Title'}
              </label>
              <input
                type="text"
                value={config.presidentTitle}
                onChange={(e) => update('presidentTitle', e.target.value)}
                className="mt-1 h-9 w-full rounded-lg border border-white/15 bg-[#14141B] px-3 text-xs text-white focus:border-[#2F92D0] focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-zinc-300">
                {isAr ? 'تاريخ مخصص (اختياري — اتركه فارغاً للتلقائي)' : 'Date Override (blank = auto)'}
              </label>
              <input
                type="text"
                value={config.dateOverride}
                onChange={(e) => update('dateOverride', e.target.value)}
                placeholder="Auto: 22-12-2026 / 23-12-2026"
                className="mt-1 h-9 w-full rounded-lg border border-white/15 bg-[#14141B] px-3 text-xs text-white placeholder:text-zinc-500 focus:border-[#2F92D0] focus:outline-none"
              />
            </div>

            <div className="sm:col-span-2">
              <span className="block text-xs font-medium text-zinc-300">
                {isAr ? 'لون زوايا الشهادة' : 'Certificate Accent Color'}
              </span>
              <div className="mt-1.5 flex flex-wrap items-center gap-2">
                {CERT_ACCENTS.map((sw) => {
                  const active = config.accentColor.toLowerCase() === sw.hex.toLowerCase();
                  return (
                    <button
                      key={sw.id}
                      type="button"
                      onClick={() => update('accentColor', sw.hex)}
                      className={`flex h-8 items-center gap-1.5 rounded-lg border px-2.5 text-xs ${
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
                  aria-label="Custom certificate accent color"
                  value={config.accentColor}
                  onChange={(e) => update('accentColor', e.target.value)}
                  className="h-8 w-10 cursor-pointer rounded-lg border border-white/15 bg-[#14141B] p-1"
                />
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
