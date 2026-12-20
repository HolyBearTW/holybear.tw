// 台服寵物與內襯依站內慣例顯示為永久，保留 API 原始值。
export const isPermanentExpiry = (expiry?: string) => !!expiry && /^207[89]-/.test(expiry);

const taipei = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Taipei', dateStyle: 'short', timeStyle: 'short' });
export const formatCrystalExpiry = (raw: string) => taipei.format(new Date(raw));

export interface ExpiryIcsEvent {
  uid?: string;
  summary: string;
  description?: string;
  /** YYYY-MM-DD、YYYY-MM-DD HH:mm（視為台灣時間 Asia/Taipei）或含時區的 ISO 字串 */
  date: string;
  /** 明確標記為永久時排除 */
  permanent?: boolean;
}

export interface ExpiryIcsOptions {
  calendarName?: string;
  /** 提前提醒天數（0～14）；大於 0 時加入 VALARM */
  alarmDaysBefore?: number;
  /** 測試或固定輸出用之 DTSTAMP 基準時間 */
  now?: Date;
}

function escapeIcsText(value: string): string {
  return value
    .replace(/\\/g, '\\\\')
    .replace(/\r\n|\r|\n/g, '\\n')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,');
}

function formatUtcTimestamp(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getUTCFullYear()}${pad(date.getUTCMonth() + 1)}${pad(date.getUTCDate())}T${pad(date.getUTCHours())}${pad(date.getUTCMinutes())}${pad(date.getUTCSeconds())}Z`;
}

function isValidCalendarDate(year: number, month: number, day: number): boolean {
  if (month < 1 || month > 12 || day < 1 || day > 31) return false;
  const probe = new Date(Date.UTC(year, month - 1, day));
  return probe.getUTCFullYear() === year && probe.getUTCMonth() === month - 1 && probe.getUTCDate() === day;
}

function parseIcsDateRange(raw?: string): { dtStart: string; dtEnd: string } | null {
  if (!raw || typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed || isPermanentExpiry(trimmed)) return null;

  // 純日期：YYYY-MM-DD（RFC 5545 全天事件，DTEND 為隔日）
  const dateOnly = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimmed);
  if (dateOnly) {
    const year = Number(dateOnly[1]);
    const month = Number(dateOnly[2]);
    const day = Number(dateOnly[3]);
    if (!isValidCalendarDate(year, month, day)) return null;
    const pad = (n: number) => String(n).padStart(2, '0');
    const nextDay = new Date(Date.UTC(year, month - 1, day + 1));
    return {
      dtStart: `DTSTART;VALUE=DATE:${dateOnly[1]}${dateOnly[2]}${dateOnly[3]}`,
      dtEnd: `DTEND;VALUE=DATE:${nextDay.getUTCFullYear()}${pad(nextDay.getUTCMonth() + 1)}${pad(nextDay.getUTCDate())}`,
    };
  }

  // 含時分字串：若無時區資訊則視為台灣時間（+08:00）
  const dateTime = /^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})(?::(\d{2})(?:\.\d+)?)?(Z|[+-]\d{2}:?\d{2})?$/.exec(trimmed);
  if (!dateTime) return null;

  const year = Number(dateTime[1]);
  const month = Number(dateTime[2]);
  const day = Number(dateTime[3]);
  const hour = Number(dateTime[4]);
  const minute = Number(dateTime[5]);
  const second = Number(dateTime[6] ?? '0');
  if (!isValidCalendarDate(year, month, day) || hour > 23 || minute > 59 || second > 59) return null;

  const tz = dateTime[7] ? (dateTime[7] === 'Z' ? 'Z' : dateTime[7].replace(/^([+-]\d{2})(\d{2})$/, '$1:$2')) : '+08:00';
  const iso = `${dateTime[1]}-${dateTime[2]}-${dateTime[3]}T${dateTime[4]}:${dateTime[5]}:${dateTime[6] ?? '00'}${tz}`;
  const startMs = Date.parse(iso);
  if (!Number.isFinite(startMs)) return null;

  const startDate = new Date(startMs);
  const endDate = new Date(startMs + 3600_000);
  return {
    dtStart: `DTSTART:${formatUtcTimestamp(startDate)}`,
    dtEnd: `DTEND:${formatUtcTimestamp(endDate)}`,
  };
}

function stableHash(value: string): string {
  let hash = 0x811c9dc5;
  for (let i = 0; i < value.length; i++) {
    hash ^= value.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(36);
}

function sanitizeUid(raw: string, seed: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9._@-]+/g, '-').replace(/^-+|-+$/g, '').replace(/-{2,}/g, '-');
  if (!cleaned) return `maple-expiry-${stableHash(seed)}@holybear.tw`;
  const hasReplaced = cleaned !== raw;
  const suffix = hasReplaced ? `-${stableHash(seed)}` : '';
  if (cleaned.includes('@')) {
    const [local, ...rest] = cleaned.split('@');
    return `${local}${suffix}@${rest.join('@')}`;
  }
  return `${cleaned}${suffix}@holybear.tw`;
}

export function buildExpiryIcs(events: ExpiryIcsEvent[], options: ExpiryIcsOptions = {}): string {
  const rawAlarm = Number(options.alarmDaysBefore ?? 0);
  const alarmDays = Number.isFinite(rawAlarm) ? Math.max(0, Math.min(14, Math.floor(rawAlarm))) : 0;
  const now = options.now instanceof Date && Number.isFinite(options.now.getTime()) ? options.now : new Date();
  const dtStamp = formatUtcTimestamp(now);
  const calendarName = options.calendarName?.trim() || '楓之谷到期提醒';

  const lines: string[] = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//holybear.tw//MapleStory Checkup//ZH',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    `X-WR-CALNAME:${escapeIcsText(calendarName)}`,
    'X-WR-TIMEZONE:Asia/Taipei',
  ];

  events.forEach((event, index) => {
    if (event.permanent) return;
    const range = parseIcsDateRange(event.date);
    if (!range) return;

    const summary = event.summary?.trim() || '到期提醒';
    const description = event.description?.trim() || summary;
    const seed = event.uid ? `${event.uid}|${event.date}` : `${index}|${event.date}|${summary}`;
    const uid = sanitizeUid(event.uid ?? `maple-expiry-${index}-${stableHash(seed)}`, seed);

    lines.push(
      'BEGIN:VEVENT',
      `UID:${uid}`,
      `DTSTAMP:${dtStamp}`,
      range.dtStart,
      range.dtEnd,
      `SUMMARY:${escapeIcsText(summary)}`,
      `DESCRIPTION:${escapeIcsText(description)}`,
    );

    if (alarmDays > 0) {
      lines.push(
        'BEGIN:VALARM',
        'ACTION:DISPLAY',
        `DESCRIPTION:${escapeIcsText(summary)}`,
        `TRIGGER:-P${alarmDays}D`,
        'END:VALARM',
      );
    }

    lines.push('END:VEVENT');
  });

  lines.push('END:VCALENDAR');
  return lines.join('\r\n') + '\r\n';
}
