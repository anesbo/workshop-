import * as XLSX from 'xlsx';
import {
  ATTENDANCE_DAYS,
  WORKSHOPS,
  type Language,
  type RegistrationRecord,
} from '../types/workshop';
import { sanitizeSpreadsheetCell } from './security';

function formatWorkshopName(id: string, lang: Language): string {
  const found = WORKSHOPS.find((w) => w.id === id);
  return found ? found.title[lang] : id;
}

function formatDayName(id: string, lang: Language): string {
  const found = ATTENDANCE_DAYS.find((d) => d.id === id);
  return found ? `${found.label[lang]} (${found.dateLabel[lang]})` : id;
}

function buildRows(records: RegistrationRecord[], lang: Language) {
  return records.map((r) => ({
    'Registration Code': sanitizeSpreadsheetCell(r.registration_code),
    'First Name': sanitizeSpreadsheetCell(r.first_name),
    'Last Name': sanitizeSpreadsheetCell(r.last_name),
    Specialty: sanitizeSpreadsheetCell(r.specialty),
    Email: sanitizeSpreadsheetCell(r.email),
    Workshop: sanitizeSpreadsheetCell(formatWorkshopName(r.workshop_id, lang)),
    'Attendance Day': sanitizeSpreadsheetCell(formatDayName(r.attendance_day, lang)),
    'Lunch Requested': r.wants_lunch ? 'Yes' : 'No',
    'Lunch Fee (DA)': r.wants_lunch ? 200 : 0,
    'Payment Status': sanitizeSpreadsheetCell(r.payment_status),
    'Registered At': new Date(r.created_at).toLocaleString('en-GB'),
  }));
}

function triggerDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function exportToExcel(records: RegistrationRecord[], lang: Language) {
  const rows = buildRows(records, lang);
  const worksheet = XLSX.utils.json_to_sheet(rows);
  worksheet['!cols'] = [
    { wch: 16 },
    { wch: 18 },
    { wch: 18 },
    { wch: 24 },
    { wch: 30 },
    { wch: 32 },
    { wch: 26 },
    { wch: 16 },
    { wch: 15 },
    { wch: 16 },
    { wch: 22 },
  ];
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, 'Registrations');
  const buffer = XLSX.write(workbook, { bookType: 'xlsx', type: 'array' });
  const blob = new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  const stamp = new Date().toISOString().slice(0, 10);
  triggerDownload(blob, `esperanza-workshops-${stamp}.xlsx`);
}

export function exportToCsv(records: RegistrationRecord[], lang: Language) {
  const rows = buildRows(records, lang);
  if (rows.length === 0) return;
  const headers = Object.keys(rows[0]) as Array<keyof (typeof rows)[number]>;
  const escapeCsv = (val: string | number) => {
    const s = String(val);
    if (/[",\n\r]/.test(s)) {
      return `"${s.replace(/"/g, '""')}"`;
    }
    return s;
  };
  const csvLines = [
    headers.map(escapeCsv).join(','),
    ...rows.map((row) => headers.map((h) => escapeCsv(row[h])).join(',')),
  ];
  // UTF-8 BOM ensures Arabic text opens cleanly in Microsoft Excel
  const blob = new Blob(['\uFEFF' + csvLines.join('\r\n')], {
    type: 'text/csv;charset=utf-8;',
  });
  const stamp = new Date().toISOString().slice(0, 10);
  triggerDownload(blob, `esperanza-workshops-${stamp}.csv`);
}
