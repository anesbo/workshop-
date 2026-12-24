import {
  WORKSHOPS,
  type AttendanceDayId,
  type RegistrationRecord,
} from '../types/workshop';

export const CERT_WIDTH = 1792;
export const CERT_HEIGHT = 1278;

export interface CertificateConfig {
  ribbonTitle: string;
  presentedToText: string;
  bodyTemplate: string;
  presidentTitle: string;
  dateLabel: string;
  signatureLabel: string;
  dateOverride: string; // blank = auto-fill from participant's attendance_day
  showStamp: boolean;
  stampDataUrl: string | null; // null = default /assets/club-stamp.png
  /** Normalized center X (0..1) of the certificate canvas */
  stampX: number;
  /** Normalized center Y (0..1) of the certificate canvas */
  stampY: number;
  /** Stamp width as a fraction of certificate width (0.08..0.65) */
  stampScale: number;
  /** Stamp rotation in degrees (-45..45) */
  stampRotation: number;
  /** Stamp opacity (0.15..1) */
  stampOpacity: number;
  accentColor: string;
}

export const DEFAULT_CERTIFICATE_CONFIG: CertificateConfig = {
  ribbonTitle: 'CERTIFICATE OF APPRECIATION',
  presentedToText: 'This certificate is proudly presented to',
  bodyTemplate:
    'In appreciation of your active participation and dedication in attending the {{workshop}} Workshop on {{date}}. Thank you for your enthusiasm, curiosity, and commitment to learning with Esperanza Club.',
  presidentTitle: 'Club President',
  dateLabel: 'Date',
  signatureLabel: 'Signature',
  dateOverride: '',
  showStamp: true,
  stampDataUrl: null,
  stampX: 0.785,
  stampY: 0.815,
  stampScale: 0.21,
  stampRotation: -6,
  stampOpacity: 0.92,
  accentColor: '#2F92D0',
};

export function formatCertificateDate(day: AttendanceDayId | string): string {
  if (day === '22-dec') return '22-12-2026';
  if (day === '23-dec') return '23-12-2026';
  if (day === 'both-days') return '22 & 23-12-2026';
  return day;
}

export function getCertificateWorkshopName(workshopId: string): string {
  const found = WORKSHOPS.find((w) => w.id === workshopId);
  if (!found) return workshopId;
  return found.shortTitle.en;
}

export function resolveCertificateText(
  template: string,
  recipient: RegistrationRecord,
  dateOverride?: string,
): string {
  const fullName = `${recipient.first_name} ${recipient.last_name}`.trim();
  const workshop = getCertificateWorkshopName(recipient.workshop_id);
  const dateText = dateOverride?.trim() || formatCertificateDate(recipient.attendance_day);

  return template
    .split('{{full_name}}').join(fullName)
    .split('{{first_name}}').join(recipient.first_name)
    .split('{{last_name}}').join(recipient.last_name)
    .split('{{workshop}}').join(workshop)
    .split('{{date}}').join(dateText)
    .split('{{code}}').join(recipient.registration_code)
    .split('{{specialty}}').join(recipient.specialty);
}

const imageCache = new Map<string, HTMLImageElement>();

function loadImageCached(src: string): Promise<HTMLImageElement> {
  const existing = imageCache.get(src);
  if (existing && existing.complete && existing.naturalWidth > 0) {
    return Promise.resolve(existing);
  }
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      imageCache.set(src, img);
      resolve(img);
    };
    img.onerror = (err) => reject(err);
    img.src = src;
  });
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function wrapTextLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
): string[] {
  const paragraphs = text.split('\n');
  const lines: string[] = [];

  for (const para of paragraphs) {
    const trimmed = para.trim();
    if (!trimmed) {
      lines.push('');
      continue;
    }
    const words = trimmed.split(/\s+/);
    let current = '';
    for (const word of words) {
      const candidate = current ? `${current} ${word}` : word;
      if (ctx.measureText(candidate).width <= maxWidth) {
        current = candidate;
      } else {
        if (current) lines.push(current);
        current = word;
      }
    }
    if (current) lines.push(current);
  }
  return lines;
}

/**
 * Draws the official Esperanza Club Certificate of Appreciation onto an HTML5 Canvas
 * at full print resolution (1792 x 1278 px).
 */
export async function drawCertificateToCanvas(
  canvas: HTMLCanvasElement,
  config: CertificateConfig,
  recipient: RegistrationRecord,
): Promise<void> {
  if (canvas.width !== CERT_WIDTH) canvas.width = CERT_WIDTH;
  if (canvas.height !== CERT_HEIGHT) canvas.height = CERT_HEIGHT;

  // Ensure calligraphy & UI fonts are loaded before painting text
  if (typeof document !== 'undefined' && document.fonts) {
    try {
      await Promise.all([
        document.fonts.load('700 48px "Space Grotesk"'),
        document.fonts.load('400 124px "Great Vibes"'),
        document.fonts.load('400 46px "Great Vibes"'),
      ]);
    } catch {
      // Fallback fonts will still render cleanly
    }
  }

  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const W = CERT_WIDTH;
  const H = CERT_HEIGHT;
  const accent = /^#[0-9a-fA-F]{6}$/.test(config.accentColor) ? config.accentColor : '#2F92D0';

  // 1. Crisp white base
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, W, H);

  // 2. Subtle inner rounded card with concentric guilloche line pattern
  const frameX = 112;
  const frameY = 108;
  const frameW = W - 224;
  const frameH = H - 190;

  ctx.save();
  drawRoundedRect(ctx, frameX, frameY, frameW, frameH, 48);
  ctx.fillStyle = '#FAFAFA';
  ctx.fill();
  ctx.clip();

  // Concentric rounded rectangle pattern matching prototype
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.03)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 42; i++) {
    const inset = i * 16;
    const rx = frameX + inset;
    const ry = frameY + inset * 0.72;
    const rw = frameW - inset * 2;
    const rh = frameH - inset * 1.44;
    if (rw < 80 || rh < 60) break;
    drawRoundedRect(ctx, rx, ry, rw, rh, Math.max(12, 48 - inset * 0.08));
    ctx.stroke();
  }
  ctx.restore();

  // Inner card subtle border
  ctx.save();
  drawRoundedRect(ctx, frameX, frameY, frameW, frameH, 48);
  ctx.strokeStyle = '#ECECEE';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.restore();

  // 3. Sweeping Top-Right Blue & Light Grey Corner Waves
  ctx.save();
  // Grey backing wave
  ctx.fillStyle = '#CDCFD1';
  ctx.beginPath();
  ctx.moveTo(W * 0.54, 0);
  ctx.lineTo(W, 0);
  ctx.lineTo(W, H * 0.52);
  ctx.bezierCurveTo(W * 0.94, H * 0.42, W * 0.95, H * 0.24, W * 0.93, H * 0.14);
  ctx.bezierCurveTo(W * 0.91, H * 0.04, W * 0.72, H * 0.04, W * 0.62, H * 0.06);
  ctx.bezierCurveTo(W * 0.58, H * 0.06, W * 0.55, H * 0.03, W * 0.54, 0);
  ctx.closePath();
  ctx.fill();

  // Primary blue foreground wave
  ctx.fillStyle = accent;
  ctx.beginPath();
  ctx.moveTo(W * 0.58, 0);
  ctx.lineTo(W, 0);
  ctx.lineTo(W, H * 0.46);
  ctx.bezierCurveTo(W * 0.96, H * 0.36, W * 0.965, H * 0.18, W * 0.95, H * 0.11);
  ctx.bezierCurveTo(W * 0.92, H * 0.01, W * 0.76, H * 0.06, W * 0.65, H * 0.055);
  ctx.bezierCurveTo(W * 0.61, H * 0.05, W * 0.59, H * 0.025, W * 0.58, 0);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // 4. Sweeping Bottom-Left Blue & Light Grey Corner Waves
  ctx.save();
  // Grey backing wave
  ctx.fillStyle = '#CDCFD1';
  ctx.beginPath();
  ctx.moveTo(0, H * 0.48);
  ctx.lineTo(0, H);
  ctx.lineTo(W * 0.46, H);
  ctx.bezierCurveTo(W * 0.41, H * 0.93, W * 0.24, H * 0.95, W * 0.13, H * 0.93);
  ctx.bezierCurveTo(W * 0.04, H * 0.91, W * 0.04, H * 0.7, W * 0.055, H * 0.6);
  ctx.bezierCurveTo(W * 0.06, H * 0.55, W * 0.03, H * 0.51, 0, H * 0.48);
  ctx.closePath();
  ctx.fill();

  // Primary blue foreground wave
  ctx.fillStyle = accent;
  ctx.beginPath();
  ctx.moveTo(0, H * 0.55);
  ctx.lineTo(0, H);
  ctx.lineTo(W * 0.42, H);
  ctx.bezierCurveTo(W * 0.37, H * 0.94, W * 0.21, H * 0.95, W * 0.1, H * 0.945);
  ctx.bezierCurveTo(W * 0.02, H * 0.93, W * 0.065, H * 0.76, W * 0.05, H * 0.66);
  ctx.bezierCurveTo(W * 0.045, H * 0.61, W * 0.025, H * 0.57, 0, H * 0.55);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // 5. Top-center Esperanza Club EC Logo
  try {
    const logo = await loadImageCached('/assets/cert-logo-blue.png');
    const targetW = 240;
    const targetH = (logo.naturalHeight / Math.max(1, logo.naturalWidth)) * targetW;
    ctx.drawImage(logo, (W - targetW) / 2, 138, targetW, targetH);
  } catch {
    ctx.fillStyle = '#0F172A';
    ctx.font = '800 34px "Space Grotesk", Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('ESPERANZA CLUB', W / 2, 232);
  }

  // 6. Notched Ribbon Banner Frame + "CERTIFICATE OF APPRECIATION"
  const ribX = 216;
  const ribW = W - 432;
  const ribY = 380;
  const ribH = 122;
  const notch = 56;

  ctx.save();
  ctx.strokeStyle = '#6B7280';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(ribX, ribY);
  ctx.lineTo(ribX + ribW, ribY);
  ctx.lineTo(ribX + ribW - notch, ribY + ribH / 2);
  ctx.lineTo(ribX + ribW, ribY + ribH);
  ctx.lineTo(ribX, ribY + ribH);
  ctx.lineTo(ribX + notch, ribY + ribH / 2);
  ctx.closePath();
  ctx.stroke();

  const rawTitle = (config.ribbonTitle || 'CERTIFICATE OF APPRECIATION').trim().toUpperCase();
  const titleWords = rawTitle.split(/\s+/);
  const firstWord = titleWords[0] ?? 'CERTIFICATE';
  const restTitle = titleWords.slice(1).join(' ');

  ctx.textBaseline = 'middle';
  ctx.font = '900 72px "Space Grotesk", Arial, sans-serif';
  const firstW = ctx.measureText(firstWord).width;
  const gapW = restTitle ? ctx.measureText(' ').width * 1.1 : 0;
  const restW = restTitle ? ctx.measureText(restTitle).width : 0;
  const totalTitleW = firstW + gapW + restW;

  // Auto-scale down if custom ribbon title is long
  const maxRibbonTextW = ribW - notch * 2.6;
  const titleScale = totalTitleW > maxRibbonTextW ? maxRibbonTextW / totalTitleW : 1;

  ctx.translate(W / 2, ribY + ribH / 2 + 2);
  ctx.scale(titleScale, titleScale);
  ctx.textAlign = 'left';

  const startX = -totalTitleW / 2;
  ctx.fillStyle = '#09090B';
  ctx.fillText(firstWord, startX, 0);
  if (restTitle) {
    ctx.fillStyle = '#52525B';
    ctx.fillText(restTitle, startX + firstW + gapW, 0);
  }
  ctx.restore();

  // 7. Subtitle: "This certificate is proudly presented to"
  ctx.save();
  ctx.fillStyle = '#18181B';
  ctx.font = '400 40px "Space Grotesk", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(config.presentedToText || 'This certificate is proudly presented to', W / 2, 608);
  ctx.restore();

  // 8. Participant Name (Large Script Calligraphy)
  const participantName =
    `${recipient.first_name} ${recipient.last_name}`.trim() || 'Participant Name';

  ctx.save();
  ctx.fillStyle = '#09090B';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  let nameFontSize = 132;
  ctx.font = `400 ${nameFontSize}px "Great Vibes", "Brush Script MT", Georgia, italic`;
  const maxNameW = W - 460;
  while (ctx.measureText(participantName).width > maxNameW && nameFontSize > 68) {
    nameFontSize -= 6;
    ctx.font = `400 ${nameFontSize}px "Great Vibes", "Brush Script MT", Georgia, italic`;
  }
  ctx.fillText(participantName, W / 2, 756);

  // Underline below participant name
  ctx.strokeStyle = '#6B7280';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(W * 0.285, 796);
  ctx.lineTo(W * 0.715, 796);
  ctx.stroke();
  ctx.restore();

  // 9. Thank-You Body Paragraph
  const bodyText = resolveCertificateText(config.bodyTemplate, recipient, config.dateOverride);
  ctx.save();
  ctx.fillStyle = '#1F2937';
  ctx.font = '400 29px "Space Grotesk", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  const bodyLines = wrapTextLines(ctx, bodyText, 1180);
  const lineHeight = 44;
  const startY = 858;
  bodyLines.slice(0, 5).forEach((line, idx) => {
    ctx.fillText(line, W / 2, startY + idx * lineHeight);
  });
  ctx.restore();

  // 10. Bottom Left: Date + Underline + Label
  const dateDisplay = config.dateOverride.trim() || formatCertificateDate(recipient.attendance_day);
  const leftCenterX = W * 0.18;
  const lineY = 1110;

  ctx.save();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#09090B';
  ctx.font = '500 34px "Space Grotesk", Arial, sans-serif';
  ctx.fillText(dateDisplay, leftCenterX, lineY - 18);

  ctx.strokeStyle = '#18181B';
  ctx.lineWidth = 2.8;
  ctx.beginPath();
  ctx.moveTo(leftCenterX - 110, lineY);
  ctx.lineTo(leftCenterX + 110, lineY);
  ctx.stroke();

  ctx.fillStyle = '#18181B';
  ctx.font = '400 36px "Space Grotesk", Arial, sans-serif';
  ctx.fillText(config.dateLabel || 'Date', leftCenterX, lineY + 46);
  ctx.restore();

  // 11. Bottom Right: Club President + Underline + Signature Label
  const rightCenterX = W * 0.815;
  ctx.save();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#09090B';
  ctx.font = '400 56px "Great Vibes", "Brush Script MT", Georgia, italic';
  ctx.fillText(config.presidentTitle || 'Club President', rightCenterX, lineY - 14);

  ctx.strokeStyle = '#18181B';
  ctx.lineWidth = 2.8;
  ctx.beginPath();
  ctx.moveTo(rightCenterX - 110, lineY);
  ctx.lineTo(rightCenterX + 110, lineY);
  ctx.stroke();

  ctx.fillStyle = '#18181B';
  ctx.font = '400 36px "Space Grotesk", Arial, sans-serif';
  ctx.fillText(config.signatureLabel || 'Signature', rightCenterX, lineY + 46);
  ctx.restore();

  // 12. Draggable / Resizable / Rotatable Official Club Stamp & Signature
  if (config.showStamp) {
    const stampSrc = config.stampDataUrl || '/assets/club-stamp.png';
    try {
      const stampImg = await loadImageCached(stampSrc);
      const drawW = W * config.stampScale;
      const drawH = (stampImg.naturalHeight / Math.max(1, stampImg.naturalWidth)) * drawW;
      const cx = W * config.stampX;
      const cy = H * config.stampY;

      ctx.save();
      ctx.globalAlpha = Math.max(0.15, Math.min(1, config.stampOpacity));
      ctx.translate(cx, cy);
      ctx.rotate((config.stampRotation * Math.PI) / 180);
      ctx.drawImage(stampImg, -drawW / 2, -drawH / 2, drawW, drawH);
      ctx.restore();
    } catch {
      // Ignore if custom stamp image failed to load
    }
  }
}

/**
 * Generates a high-resolution, email-friendly JPEG base64 attachment (typically ~180–260 KB)
 * for attaching to a participant's email.
 */
export async function renderCertificateAttachment(
  config: CertificateConfig,
  recipient: RegistrationRecord,
): Promise<{ filename: string; contentBase64: string; contentType: string }> {
  const offscreen = document.createElement('canvas');
  await drawCertificateToCanvas(offscreen, config, recipient);

  // Use high-quality JPEG (0.9) so attachments are ultra-crisp AND compact over SMTP
  const dataUrl = offscreen.toDataURL('image/jpeg', 0.9);
  const base64 = dataUrl.split(',')[1] ?? '';
  const safeCode = (recipient.registration_code || 'ESP').replace(/[^A-Za-z0-9_-]/g, '');
  return {
    filename: `Esperanza-Certificate-${safeCode}.jpg`,
    contentBase64: base64,
    contentType: 'image/jpeg',
  };
}
