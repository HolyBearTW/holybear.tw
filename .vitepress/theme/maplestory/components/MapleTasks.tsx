import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Bell,
  BellOff,
  CalendarDays,
  CalendarPlus,
  CalendarRange,
  ChevronDown,
  ChevronUp,
  Clock,
  Copy,
  Download,
  ListPlus,
  Plus,
  RotateCcw,
  Send,
  SlidersHorizontal,
  Swords,
  Undo2,
  Upload,
  Users,
  X,
} from 'lucide-react';
import type { DashboardData } from '../types';
import {
  BOSS_HEALTH_DATA,
  BOSS_NAMES,
  formatBossHp,
  type BossDifficulty,
  type BossHealthRow,
} from '../calculator/bossDamageCalculator';
import BossIcon from './BossIcon';
import './mapleTasks.css';

type ListTitle = '每日任務' | '每週任務' | 'Boss';
type DailyCycle = 'daily' | 'manual';
type WeeklyCycle = 'weekly_thu' | 'weekly_mon' | 'manual';
type BossCycle = 'weekly_thu' | 'daily' | 'monthly' | 'manual';
type ActiveCycle = Exclude<DailyCycle | WeeklyCycle | BossCycle, 'manual'>;
type PartyMode = 'solo' | 'party';

type Task = {
  name: string;
  done: boolean;
  difficulty?: BossDifficulty;
  party?: PartyMode;
  partySize?: number;
  note?: string;
  resetCycle?: BossCycle;
};

type Tasks = Record<ListTitle, Task[]>;
type Backup = { version: 1; character: string; tasks: Tasks };

type TasksMeta = {
  cycles: {
    每日任務: DailyCycle;
    每週任務: WeeklyCycle;
    Boss: BossCycle;
  };
  lastChecked: Partial<Record<ActiveCycle, string>>;
  lastAutoReset?: {
    at: number;
    reason: string;
    previousTasks: Tasks;
  };
  reminderEnabled: boolean;
  reminderTime: string;
  lastRemindedKey?: string;
};

type CharacterOverview = {
  ocid: string;
  name: string;
  isCurrent: boolean;
  tasks: Tasks;
};

type ListConfig = {
  title: ListTitle;
  icon: typeof CalendarDays;
  suggestions: string[];
  templateLabel?: string;
};

const LISTS: ListConfig[] = [
  {
    title: '每日任務',
    icon: CalendarDays,
    suggestions: ['怪物公園', '奧術之河每日任務', '格蘭蒂斯每日任務', '活動簽到'],
    templateLabel: '套用每日範本',
  },
  {
    title: '每週任務',
    icon: CalendarRange,
    suggestions: ['怪物公園每週獎勵', '史詩副本', '地下水路', '旗幟爭奪戰', '艾爾達斯光譜'],
    templateLabel: '套用每週範本',
  },
  {
    title: 'Boss',
    icon: Swords,
    suggestions: BOSS_NAMES,
  },
];

const LIST_TITLES: ListTitle[] = ['每日任務', '每週任務', 'Boss'];
const TASKS_PREFIX = 'maple:tasks:';
const META_PREFIX = 'maple:tasks-meta:';
const NAMES_KEY = 'maple:tasks-names';

const TAIPEI_OFFSET_MS = 8 * 60 * 60 * 1000;
const MINUTE_MS = 60 * 1000;
const MAX_TIMEOUT_MS = 2_147_483_647;
const DEFAULT_REMINDER_TIME = '21:00';
const REMINDER_TIME_PATTERN = /^([01]\d|2[0-3]):([0-5]\d)$/;

type NotificationPermissionState = NotificationPermission | 'unsupported';

const VALID_DIFFICULTIES = new Set<BossDifficulty>(['簡單', '一般', '普通', '困難', '混沌', '極限']);
const VALID_DAILY_CYCLES = new Set<DailyCycle>(['daily', 'manual']);
const VALID_WEEKLY_CYCLES = new Set<WeeklyCycle>(['weekly_thu', 'weekly_mon', 'manual']);
const VALID_BOSS_CYCLES = new Set<BossCycle>(['weekly_thu', 'daily', 'monthly', 'manual']);

const CYCLE_LABELS: Record<DailyCycle | WeeklyCycle | BossCycle, string> = {
  daily: '每日 00:00',
  weekly_thu: '週四 00:00',
  weekly_mon: '週一 00:00',
  monthly: '每月 00:00',
  manual: '手動',
};

const BOSS_CYCLE_SHORT: Record<BossCycle, string> = {
  daily: '每日',
  weekly_thu: '週四',
  monthly: '每月',
  manual: '手動',
};

const BOSS_ROWS_BY_NAME = (() => {
  const map = new Map<string, BossHealthRow[]>();
  for (const row of BOSS_HEALTH_DATA) {
    const existing = map.get(row.name);
    if (existing) existing.push(row);
    else map.set(row.name, [row]);
  }
  return map;
})();

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function taipeiDateParts(nowMs: number) {
  const shifted = new Date(nowMs + TAIPEI_OFFSET_MS);
  return {
    year: shifted.getUTCFullYear(),
    month: shifted.getUTCMonth(),
    day: shifted.getUTCDate(),
    dow: shifted.getUTCDay(), // 0 = Sun, 1 = Mon, 4 = Thu
  };
}

function taipeiStartOfDayMs(year: number, month: number, day: number): number {
  return Date.UTC(year, month, day) - TAIPEI_OFFSET_MS;
}

function formatYmd(year: number, month: number, day: number): string {
  const d = new Date(Date.UTC(year, month, day));
  return `${d.getUTCFullYear()}-${pad2(d.getUTCMonth() + 1)}-${pad2(d.getUTCDate())}`;
}

function getCyclePeriodKey(cycle: ActiveCycle, nowMs: number): string {
  const { year, month, day, dow } = taipeiDateParts(nowMs);
  if (cycle === 'daily') return formatYmd(year, month, day);
  if (cycle === 'weekly_thu') {
    const diff = (dow - 4 + 7) % 7;
    return formatYmd(year, month, day - diff);
  }
  if (cycle === 'weekly_mon') {
    const diff = (dow - 1 + 7) % 7;
    return formatYmd(year, month, day - diff);
  }
  return `${year}-${pad2(month + 1)}`;
}

function getNextResetMs(cycle: ActiveCycle, nowMs: number): number {
  const { year, month, day, dow } = taipeiDateParts(nowMs);
  if (cycle === 'daily') return taipeiStartOfDayMs(year, month, day + 1);
  if (cycle === 'weekly_thu') {
    const diff = (dow - 4 + 7) % 7;
    return taipeiStartOfDayMs(year, month, day - diff + 7);
  }
  if (cycle === 'weekly_mon') {
    const diff = (dow - 1 + 7) % 7;
    return taipeiStartOfDayMs(year, month, day - diff + 7);
  }
  return taipeiStartOfDayMs(year, month + 1, 1);
}

function formatCountdown(cycle: DailyCycle | WeeklyCycle | BossCycle, nowMs: number): string {
  if (cycle === 'manual') return '手動重設';
  const remainingMs = getNextResetMs(cycle, nowMs) - nowMs;
  if (remainingMs <= 0) return '即將重設';
  const totalMinutes = Math.floor(remainingMs / MINUTE_MS);
  const days = Math.floor(totalMinutes / (24 * 60));
  const hours = Math.floor((totalMinutes % (24 * 60)) / 60);
  const minutes = totalMinutes % 60;
  if (days > 0) return `距下次重設 ${days} 天 ${hours} 時 ${minutes} 分`;
  if (hours > 0) return `距下次重設 ${hours} 時 ${minutes} 分`;
  return `距下次重設 ${minutes} 分`;
}

function getCurrentPeriodKeys(nowMs: number): Record<ActiveCycle, string> {
  return {
    daily: getCyclePeriodKey('daily', nowMs),
    weekly_thu: getCyclePeriodKey('weekly_thu', nowMs),
    weekly_mon: getCyclePeriodKey('weekly_mon', nowMs),
    monthly: getCyclePeriodKey('monthly', nowMs),
  };
}

function normalizeReminderTime(value: unknown): string {
  return typeof value === 'string' && REMINDER_TIME_PATTERN.test(value) ? value : DEFAULT_REMINDER_TIME;
}

function parseReminderTime(hhmm: string): { hour: number; minute: number } {
  const normalized = normalizeReminderTime(hhmm);
  const [hour, minute] = normalized.split(':').map(Number);
  return { hour, minute };
}

function getTaipeiReminderMs(nowMs: number, reminderTime: string): number {
  const { year, month, day } = taipeiDateParts(nowMs);
  const { hour, minute } = parseReminderTime(reminderTime);
  return taipeiStartOfDayMs(year, month, day) + (hour * 60 + minute) * MINUTE_MS;
}

function getNextReminderAt(nowMs: number, reminderTime: string): number {
  const todayMs = getTaipeiReminderMs(nowMs, reminderTime);
  if (nowMs < todayMs) return todayMs;
  const { year, month, day } = taipeiDateParts(nowMs);
  return getTaipeiReminderMs(taipeiStartOfDayMs(year, month, day + 1) + 1, reminderTime);
}

function periodKeysChanged(lastChecked: TasksMeta['lastChecked'], nowMs: number): boolean {
  const currentKeys = getCurrentPeriodKeys(nowMs);
  return (['daily', 'weekly_thu', 'weekly_mon', 'monthly'] as const)
    .some(cycle => lastChecked[cycle] !== currentKeys[cycle]);
}

function msUntilNextMinute(nowMs: number): number {
  const remainder = nowMs % MINUTE_MS;
  return remainder === 0 ? MINUTE_MS : MINUTE_MS - remainder;
}

function getPendingSummary(tasks: Tasks): { total: number; text: string } {
  const parts: string[] = [];
  let total = 0;
  const dailyLeft = tasks.每日任務.filter(task => !task.done).length;
  const weeklyLeft = tasks.每週任務.filter(task => !task.done).length;
  const bossLeft = tasks.Boss.filter(task => !task.done).length;
  if (dailyLeft > 0) {
    parts.push(`每日 ${dailyLeft}`);
    total += dailyLeft;
  }
  if (weeklyLeft > 0) {
    parts.push(`每週 ${weeklyLeft}`);
    total += weeklyLeft;
  }
  if (bossLeft > 0) {
    parts.push(`BOSS ${bossLeft}`);
    total += bossLeft;
  }
  return { total, text: parts.join('、') };
}

function isNotificationSupported(): boolean {
  return typeof window !== 'undefined' && typeof Notification !== 'undefined';
}

function getNotificationPermission(): NotificationPermissionState {
  if (!isNotificationSupported()) return 'unsupported';
  try {
    return Notification.permission;
  } catch {
    return 'unsupported';
  }
}

function tryShowNotification(title: string, body: string): boolean {
  if (getNotificationPermission() !== 'granted') return false;
  try {
    new Notification(title, {
      body,
      tag: 'maple-tasks-reminder',
    });
    return true;
  } catch {
    return false;
  }
}

function formatIcsLocalDateTime(year: number, month: number, day: number, hour: number, minute: number, second = 0): string {
  const d = new Date(Date.UTC(year, month, day, hour, minute, second));
  return `${d.getUTCFullYear()}${pad2(d.getUTCMonth() + 1)}${pad2(d.getUTCDate())}T${pad2(d.getUTCHours())}${pad2(d.getUTCMinutes())}${pad2(d.getUTCSeconds())}`;
}

function formatIcsUtcStamp(ms: number): string {
  const d = new Date(ms);
  return `${d.getUTCFullYear()}${pad2(d.getUTCMonth() + 1)}${pad2(d.getUTCDate())}T${pad2(d.getUTCHours())}${pad2(d.getUTCMinutes())}${pad2(d.getUTCSeconds())}Z`;
}

function escapeIcsText(value: string): string {
  return value
    .replace(/\\/g, '\\\\')
    .replace(/\r?\n/g, '\\n')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,');
}

function foldIcsLine(line: string): string {
  const encoder = new TextEncoder();
  const maxBytes = 75;
  if (encoder.encode(line).length <= maxBytes) return line;
  const chunks: string[] = [];
  let current = '';
  let currentBytes = 0;
  for (const ch of line) {
    const chBytes = encoder.encode(ch).length;
    const limit = chunks.length === 0 ? maxBytes : maxBytes - 1;
    if (currentBytes + chBytes > limit && current.length > 0) {
      chunks.push(current);
      current = ch;
      currentBytes = chBytes;
    } else {
      current += ch;
      currentBytes += chBytes;
    }
  }
  if (current.length > 0) chunks.push(current);
  return chunks.join('\r\n ');
}

function hashText(input: string): string {
  let hash = 0x811c9dc5;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(16).padStart(8, '0');
}

function buildReminderIcs(character: string, reminderTime: string, tasks: Tasks, nowMs: number): string {
  const { year, month, day } = taipeiDateParts(nowMs);
  const { hour, minute } = parseReminderTime(reminderTime);
  const dtStart = formatIcsLocalDateTime(year, month, day, hour, minute);
  const dtEnd = formatIcsLocalDateTime(year, month, day, hour, minute + 15);
  const dtStamp = formatIcsUtcStamp(nowMs);
  const uid = `maple-tasks-${hashText(character)}-${pad2(hour)}${pad2(minute)}@holybear.tw`;
  const summary = escapeIcsText(`${character} 的楓之谷功課提醒`);
  const description = escapeIcsText(
    `每日台灣時間（Asia/Taipei）${normalizeReminderTime(reminderTime)} 檢查楓之谷功課：`
      + `每日 ${tasks.每日任務.length} 項、每週 ${tasks.每週任務.length} 項、BOSS ${tasks.Boss.length} 項。`
      + `\n完成後可回到 holybear.tw 楓之谷工具打勾紀錄。`,
  );
  const alarmDesc = escapeIcsText(`該檢查 ${character} 的楓之谷功課了`);

  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//holybear.tw//MapleTasks//ZH-TW',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VTIMEZONE',
    'TZID:Asia/Taipei',
    'BEGIN:STANDARD',
    'DTSTART:19700101T000000',
    'TZOFFSETFROM:+0800',
    'TZOFFSETTO:+0800',
    'TZNAME:CST',
    'END:STANDARD',
    'END:VTIMEZONE',
    'BEGIN:VEVENT',
    `UID:${uid}`,
    `DTSTAMP:${dtStamp}`,
    `DTSTART;TZID=Asia/Taipei:${dtStart}`,
    `DTEND;TZID=Asia/Taipei:${dtEnd}`,
    'RRULE:FREQ=DAILY',
    `SUMMARY:${summary}`,
    `DESCRIPTION:${description}`,
    'BEGIN:VALARM',
    'ACTION:DISPLAY',
    'TRIGGER:PT0M',
    `DESCRIPTION:${alarmDesc}`,
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR',
  ];

  return `${lines.map(foldIcsLine).join('\r\n')}\r\n`;
}

function defaultMeta(nowMs: number): TasksMeta {
  return {
    cycles: {
      每日任務: 'daily',
      每週任務: 'weekly_thu',
      Boss: 'weekly_thu',
    },
    lastChecked: getCurrentPeriodKeys(nowMs),
    reminderEnabled: false,
    reminderTime: DEFAULT_REMINDER_TIME,
  };
}

function emptyTasks(): Tasks {
  return { 每日任務: [], 每週任務: [], Boss: [] };
}

function sanitizeTask(raw: unknown): Task | null {
  if (!raw || typeof raw !== 'object') return null;
  const item = raw as Record<string, unknown>;
  if (typeof item.name !== 'string' || !item.name.trim() || typeof item.done !== 'boolean') return null;
  const task: Task = { name: item.name, done: item.done };
  if (typeof item.difficulty === 'string' && VALID_DIFFICULTIES.has(item.difficulty as BossDifficulty)) {
    task.difficulty = item.difficulty as BossDifficulty;
  }
  if (item.party === 'solo' || item.party === 'party') {
    task.party = item.party;
  }
  if (typeof item.partySize === 'number' && Number.isInteger(item.partySize) && item.partySize >= 1 && item.partySize <= 6) {
    task.partySize = item.partySize;
  }
  if (typeof item.note === 'string') {
    const trimmed = item.note.slice(0, 100);
    if (trimmed) task.note = trimmed;
  }
  if (typeof item.resetCycle === 'string' && VALID_BOSS_CYCLES.has(item.resetCycle as BossCycle)) {
    task.resetCycle = item.resetCycle as BossCycle;
  }
  return task;
}

function isTaskList(value: unknown): value is Task[] {
  return Array.isArray(value) && value.every(item =>
    Boolean(item)
    && typeof item === 'object'
    && typeof (item as Task).name === 'string'
    && (item as Task).name.trim().length > 0
    && typeof (item as Task).done === 'boolean');
}

function sanitizeTaskList(value: unknown): Task[] {
  if (!Array.isArray(value)) return [];
  const result: Task[] = [];
  for (const item of value) {
    const clean = sanitizeTask(item);
    if (clean) result.push(clean);
  }
  return result;
}

function cloneTasks(tasks: Tasks): Tasks {
  return {
    每日任務: tasks.每日任務.map(task => ({ ...task })),
    每週任務: tasks.每週任務.map(task => ({ ...task })),
    Boss: tasks.Boss.map(task => ({ ...task })),
  };
}

function readStoredNames(): Record<string, string> {
  try {
    const parsed = JSON.parse(localStorage.getItem(NAMES_KEY) ?? '{}');
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    const names: Record<string, string> = {};
    for (const [key, value] of Object.entries(parsed)) {
      if (typeof value === 'string' && value.trim()) names[key] = value;
    }
    return names;
  } catch {
    return {};
  }
}

function saveStoredName(ocid: string, name: string) {
  if (!ocid || !name.trim()) return;
  try {
    const names = readStoredNames();
    if (names[ocid] === name) return;
    names[ocid] = name;
    localStorage.setItem(NAMES_KEY, JSON.stringify(names));
  } catch {
    // 忽略儲存配額錯誤，主要錯誤提示交由任務儲存流程處理
  }
}

function readTasksForOcid(ocid: string): Tasks {
  const prefix = TASKS_PREFIX + ocid + ':';
  const loaded = emptyTasks();
  for (const title of LIST_TITLES) {
    try {
      const saved = JSON.parse(localStorage.getItem(prefix + title) ?? '[]');
      loaded[title] = sanitizeTaskList(saved);
    } catch {
      loaded[title] = [];
    }
  }
  return loaded;
}

function readMeta(ocid: string, nowMs: number): { meta: TasksMeta; existed: boolean } {
  try {
    const raw = localStorage.getItem(META_PREFIX + ocid);
    if (!raw) return { meta: defaultMeta(nowMs), existed: false };
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return { meta: defaultMeta(nowMs), existed: false };
    const fallback = defaultMeta(nowMs);
    const rawCycles = (parsed as Partial<TasksMeta>).cycles;
    const cycles: TasksMeta['cycles'] = {
      每日任務: rawCycles && VALID_DAILY_CYCLES.has(rawCycles.每日任務) ? rawCycles.每日任務 : fallback.cycles.每日任務,
      每週任務: rawCycles && VALID_WEEKLY_CYCLES.has(rawCycles.每週任務) ? rawCycles.每週任務 : fallback.cycles.每週任務,
      Boss: rawCycles && VALID_BOSS_CYCLES.has(rawCycles.Boss) ? rawCycles.Boss : fallback.cycles.Boss,
    };
    const rawLast = (parsed as Partial<TasksMeta>).lastChecked;
    const lastChecked: TasksMeta['lastChecked'] = {};
    if (rawLast && typeof rawLast === 'object') {
      for (const cycle of ['daily', 'weekly_thu', 'weekly_mon', 'monthly'] as const) {
        if (typeof rawLast[cycle] === 'string' && rawLast[cycle]) lastChecked[cycle] = rawLast[cycle];
      }
    }
    const rawUndo = (parsed as Partial<TasksMeta>).lastAutoReset;
    let lastAutoReset: TasksMeta['lastAutoReset'];
    if (
      rawUndo
      && typeof rawUndo === 'object'
      && typeof rawUndo.at === 'number'
      && typeof rawUndo.reason === 'string'
      && rawUndo.previousTasks
      && LIST_TITLES.every(title => isTaskList(rawUndo.previousTasks[title]))
    ) {
      lastAutoReset = {
        at: rawUndo.at,
        reason: rawUndo.reason,
        previousTasks: {
          每日任務: sanitizeTaskList(rawUndo.previousTasks.每日任務),
          每週任務: sanitizeTaskList(rawUndo.previousTasks.每週任務),
          Boss: sanitizeTaskList(rawUndo.previousTasks.Boss),
        },
      };
    }
    const rawReminderEnabled = (parsed as Partial<TasksMeta>).reminderEnabled;
    const reminderEnabled = typeof rawReminderEnabled === 'boolean' ? rawReminderEnabled : false;
    const reminderTime = normalizeReminderTime((parsed as Partial<TasksMeta>).reminderTime);
    const rawLastRemindedKey = (parsed as Partial<TasksMeta>).lastRemindedKey;
    const lastRemindedKey = typeof rawLastRemindedKey === 'string' && rawLastRemindedKey ? rawLastRemindedKey : undefined;
    return {
      meta: {
        cycles,
        lastChecked,
        reminderEnabled,
        reminderTime,
        ...(lastAutoReset ? { lastAutoReset } : {}),
        ...(lastRemindedKey ? { lastRemindedKey } : {}),
      },
      existed: true,
    };
  } catch {
    return { meta: defaultMeta(nowMs), existed: false };
  }
}

function writeMeta(ocid: string, meta: TasksMeta) {
  try {
    localStorage.setItem(META_PREFIX + ocid, JSON.stringify(meta));
  } catch {
    // 忽略儲存錯誤
  }
}

function initializeCharacterState(ocid: string, nowMs: number): { tasks: Tasks; meta: TasksMeta; notice: string } {
  const loadedTasks = readTasksForOcid(ocid);
  const { meta, existed } = readMeta(ocid, nowMs);
  const currentKeys = getCurrentPeriodKeys(nowMs);

  // 首次建立 meta 時只記錄當前週期戳記，避免誤清舊有勾選進度
  if (!existed) {
    writeMeta(ocid, meta);
    return { tasks: loadedTasks, meta, notice: '' };
  }

  const nextTasks = cloneTasks(loadedTasks);
  const resetReasons: string[] = [];

  const checkSimpleList = (title: '每日任務' | '每週任務') => {
    const cycle = meta.cycles[title];
    if (cycle === 'manual') return;
    const prevKey = meta.lastChecked[cycle];
    if (!prevKey || prevKey === currentKeys[cycle]) return;
    if (nextTasks[title].some(task => task.done)) {
      nextTasks[title] = nextTasks[title].map(task => ({ ...task, done: false }));
      resetReasons.push(`${title}（${CYCLE_LABELS[cycle]}）`);
    }
  };

  checkSimpleList('每日任務');
  checkSimpleList('每週任務');

  let bossResetCount = 0;
  nextTasks.Boss = nextTasks.Boss.map(task => {
    const cycle = task.resetCycle ?? meta.cycles.Boss;
    if (cycle === 'manual') return task;
    const prevKey = meta.lastChecked[cycle];
    if (!prevKey || prevKey === currentKeys[cycle]) return task;
    if (task.done) {
      bossResetCount += 1;
      return { ...task, done: false };
    }
    return task;
  });
  if (bossResetCount > 0) resetReasons.push(`BOSS ${bossResetCount} 項`);

  const nextMeta: TasksMeta = {
    ...meta,
    lastChecked: currentKeys,
  };

  let notice = '';
  if (resetReasons.length > 0) {
    const reason = resetReasons.join('、');
    nextMeta.lastAutoReset = {
      at: nowMs,
      reason,
      previousTasks: cloneTasks(loadedTasks),
    };
    notice = `已依台灣時間自動重設：${reason}。`;
    try {
      for (const title of LIST_TITLES) {
        localStorage.setItem(TASKS_PREFIX + ocid + ':' + title, JSON.stringify(nextTasks[title]));
      }
      localStorage.setItem(META_PREFIX + ocid, JSON.stringify(nextMeta));
    } catch {
      notice = '自動重設完成，但瀏覽器無法完整儲存，請先匯出備份。';
    }
    return { tasks: nextTasks, meta: nextMeta, notice };
  }

  // 若跨週期但沒有需要重設的項目，僅靜默更新 lastChecked 戳記
  const changedKey = (['daily', 'weekly_thu', 'weekly_mon', 'monthly'] as const)
    .some(cycle => meta.lastChecked[cycle] !== currentKeys[cycle]);
  if (changedKey) writeMeta(ocid, nextMeta);

  return { tasks: loadedTasks, meta: nextMeta, notice: '' };
}

function scanCharacterOverviews(currentOcid: string, currentName: string, currentTasks: Tasks): CharacterOverview[] {
  const names = readStoredNames();
  const ocidSet = new Set<string>([currentOcid]);

  try {
    for (let i = 0; i < localStorage.length; i += 1) {
      const key = localStorage.key(i);
      if (!key || !key.startsWith(TASKS_PREFIX)) continue;
      const rest = key.slice(TASKS_PREFIX.length);
      const sep = rest.lastIndexOf(':');
      if (sep <= 0) continue;
      const ocid = rest.slice(0, sep);
      const title = rest.slice(sep + 1);
      if (ocid && LIST_TITLES.includes(title as ListTitle)) ocidSet.add(ocid);
    }
  } catch {
    // 忽略無法列舉 localStorage 的例外
  }

  const pending: Array<{ ocid: string; isCurrent: boolean; tasks: Tasks; storedName?: string }> = [];
  for (const ocid of ocidSet) {
    const isCurrent = ocid === currentOcid;
    const tasks = isCurrent ? currentTasks : readTasksForOcid(ocid);
    const total = LIST_TITLES.reduce((sum, title) => sum + tasks[title].length, 0);
    if (!isCurrent && total === 0) continue;
    pending.push({
      ocid,
      isCurrent,
      tasks,
      storedName: names[ocid],
    });
  }

  const unnamedOcids = pending
    .filter(item => !item.isCurrent && !item.storedName)
    .map(item => item.ocid)
    .sort();
  const unnamedCount = unnamedOcids.length;
  const unnamedIndex = new Map(unnamedOcids.map((id, index) => [id, index + 1]));

  const list: CharacterOverview[] = pending.map(item => {
    let name = item.isCurrent ? currentName : item.storedName;
    if (!name) {
      name = unnamedCount <= 1 ? '未命名角色' : `未命名角色 ${unnamedIndex.get(item.ocid)}`;
    }
    return {
      ocid: item.ocid,
      name,
      isCurrent: item.isCurrent,
      tasks: item.tasks,
    };
  });

  list.sort((a, b) => {
    if (a.isCurrent !== b.isCurrent) return a.isCurrent ? -1 : 1;
    return a.name.localeCompare(b.name, 'zh-TW');
  });
  return list;
}

function countList(items: Task[]): { done: number; total: number } {
  let done = 0;
  for (const item of items) if (item.done) done += 1;
  return { done, total: items.length };
}

function findBossRow(name: string, difficulty?: BossDifficulty): BossHealthRow | undefined {
  if (!difficulty) return undefined;
  return BOSS_ROWS_BY_NAME.get(name)?.find(row => row.difficulty === difficulty);
}

function TaskList({
  tasks,
  list,
  cycle,
  nowMs,
  onCycleChange,
  save,
}: {
  tasks: Task[];
  list: ListConfig;
  cycle: DailyCycle | WeeklyCycle | BossCycle;
  nowMs: number;
  onCycleChange: (nextCycle: DailyCycle | WeeklyCycle | BossCycle) => void;
  save: (recipe: (current: Task[]) => Task[]) => void;
}) {
  const { title, icon: Icon, suggestions, templateLabel } = list;
  const [previous, setPrevious] = useState<Task[]>();
  const [query, setQuery] = useState('');
  const [expandedIndex, setExpandedIndex] = useState<number | null>(null);
  const boss = title === 'Boss';
  const completed = tasks.filter(task => task.done).length;
  const available = suggestions.filter(name => !tasks.some(task => task.name === name));
  const missingTemplateCount = !boss ? available.length : 0;

  function update(recipe: (current: Task[]) => Task[], reversible = false) {
    setPrevious(reversible ? tasks : undefined);
    save(recipe);
  }

  function moveTask(index: number, delta: -1 | 1) {
    const target = index + delta;
    if (target < 0 || target >= tasks.length) return;
    if (expandedIndex === index) setExpandedIndex(target);
    else if (expandedIndex === target) setExpandedIndex(index);
    update(current => {
      if (target < 0 || target >= current.length) return current;
      const next = [...current];
      const temp = next[index];
      next[index] = next[target];
      next[target] = temp;
      return next;
    });
  }

  function patchTask(index: number, patch: Partial<Task>) {
    update(current => current.map((task, i) => {
      if (i !== index) return task;
      const merged: Task = { ...task, ...patch };
      if (!merged.difficulty) delete merged.difficulty;
      if (!merged.party) delete merged.party;
      if (merged.party !== 'party') {
        if (merged.party === 'solo') merged.partySize = 1;
        else delete merged.partySize;
      }
      if (!merged.note) delete merged.note;
      if (!merged.resetCycle) delete merged.resetCycle;
      return merged;
    }));
  }

  function addSuggestion(name: string) {
    if (boss) {
      const rows = BOSS_ROWS_BY_NAME.get(name);
      const newTask: Task = rows?.length
        ? { name, done: false, difficulty: rows[0].difficulty }
        : { name, done: false };
      update(current => [...current, newTask]);
      setQuery('');
      return;
    }
    update(current => [...current, { name, done: false }]);
  }

  function applyTemplate() {
    update(current => {
      const additions = suggestions
        .filter(name => !current.some(task => task.name === name))
        .map(name => ({ name, done: false }));
      return additions.length === 0 ? current : [...current, ...additions];
    }, true);
  }

  return (
    <section className="mt-task-list">
      <h3>
        <Icon size={19} />
        {boss ? 'BOSS 挑戰' : title}
        <span className="ml-auto tabular-nums">{completed} / {tasks.length}</span>
      </h3>

      <div className="mt2-cycle-bar">
        <label>
          重設
          <select
            aria-label={`${boss ? 'BOSS' : title}重設週期`}
            value={cycle}
            onChange={e => onCycleChange(e.target.value as DailyCycle | WeeklyCycle | BossCycle)}
          >
            {title === '每日任務' && <>
              <option value="daily">每日 00:00</option>
              <option value="manual">手動</option>
            </>}
            {title === '每週任務' && <>
              <option value="weekly_thu">週四 00:00</option>
              <option value="weekly_mon">週一 00:00</option>
              <option value="manual">手動</option>
            </>}
            {title === 'Boss' && <>
              <option value="weekly_thu">週四 00:00</option>
              <option value="daily">每日 00:00</option>
              <option value="monthly">每月 00:00</option>
              <option value="manual">手動</option>
            </>}
          </select>
        </label>
        <span className="mt2-countdown">
          <Clock size={12} aria-hidden="true" />
          {formatCountdown(cycle, nowMs)}
        </span>
        {title === '每週任務' && (
          <p className="mt2-cycle-hint">台服不同內容可能分別於週四或週一 00:00（台灣時間）重設，可依自身習慣切換。</p>
        )}
      </div>

      {tasks.length > 0 && <progress aria-label={title + '完成進度'} max={tasks.length} value={completed} />}
      <div className="flex items-center justify-between gap-1 text-xs">
        <span>{!tasks.length ? '尚未安排' : completed === tasks.length ? '全部完成' : `還有 ${tasks.length - completed} 項`}</span>
        {previous ? (
          <button
            type="button"
            data-no-glass=""
            className="min-h-8 px-2 py-1 hover:underline"
            onClick={() => { setExpandedIndex(null); update(() => previous); }}
          >
            復原上一步
          </button>
        ) : (
          completed > 0 && (
            <button
              type="button"
              data-no-glass=""
              className="min-h-8 px-2 py-1 hover:underline"
              onClick={() => update(current => current.map(task => ({ ...task, done: false })), true)}
            >
              <RotateCcw size={13} />重設勾選
            </button>
          )
        )}
      </div>

      {templateLabel && (
        <div className="mt2-template-row">
          <button
            type="button"
            className="mt2-template-btn"
            disabled={missingTemplateCount === 0}
            onClick={applyTemplate}
          >
            <ListPlus size={14} aria-hidden="true" />
            {templateLabel}
          </button>
          {missingTemplateCount === 0 && <span className="text-xs text-[var(--dash-muted)]">已包含全部範本項目</span>}
        </div>
      )}

      <div className="mt2-task-list">
        {tasks.map((task, index) => {
          const { name, done } = task;
          const bossRows = boss ? (BOSS_ROWS_BY_NAME.get(name) ?? []) : [];
          const selectedRow = boss ? findBossRow(name, task.difficulty) : undefined;
          const isExpanded = boss && expandedIndex === index;
          const partyLabel = task.party === 'party'
            ? `組隊 ${task.partySize ?? 2} 人`
            : task.party === 'solo'
              ? '單人'
              : null;

          return (
            <div key={index} className="mt2-task-item">
              <div className="mt2-task-row">
                <label className="mt2-task-label">
                  <input
                    type="checkbox"
                    checked={done}
                    className="h-5 w-5 shrink-0 accent-[var(--dash-cyan)]"
                    onChange={() => update(current => current.map((item, i) => (i === index ? { ...item, done: !item.done } : item)))}
                  />
                  {boss && <BossIcon name={name} compact />}
                  <span className="mt2-task-text">
                    <span className={done ? 'mt2-task-name is-done' : 'mt2-task-name'}>{name}</span>
                    {boss && (task.difficulty || partyLabel || task.resetCycle || task.note || selectedRow) && (
                      <span className="mt2-task-meta">
                        {task.difficulty && <span className="mt2-pill">{task.difficulty}</span>}
                        {partyLabel && <span className="mt2-pill">{partyLabel}</span>}
                        {task.resetCycle && (
                          <span className="mt2-pill is-cycle">{BOSS_CYCLE_SHORT[task.resetCycle]}</span>
                        )}
                        {selectedRow && (
                          <span>HP {formatBossHp(selectedRow.hpTrillion)} · {selectedRow.timeLimitMinutes} 分</span>
                        )}
                        {task.note && <span className="mt2-pill is-note">{task.note}</span>}
                      </span>
                    )}
                  </span>
                </label>

                <div className="mt2-row-actions">
                  <button
                    type="button"
                    data-no-glass=""
                    className="mt2-icon-btn"
                    aria-label={`上移${name}`}
                    disabled={index === 0}
                    onClick={() => moveTask(index, -1)}
                  >
                    <ChevronUp size={15} />
                  </button>
                  <button
                    type="button"
                    data-no-glass=""
                    className="mt2-icon-btn"
                    aria-label={`下移${name}`}
                    disabled={index === tasks.length - 1}
                    onClick={() => moveTask(index, 1)}
                  >
                    <ChevronDown size={15} />
                  </button>
                  {boss && (
                    <button
                      type="button"
                      data-no-glass=""
                      className="mt2-icon-btn"
                      aria-label={`設定${name}`}
                      aria-expanded={isExpanded}
                      onClick={() => setExpandedIndex(isExpanded ? null : index)}
                    >
                      <SlidersHorizontal size={14} />
                    </button>
                  )}
                  <button
                    type="button"
                    data-no-glass=""
                    className="mt2-icon-btn"
                    aria-label={`刪除${name}`}
                    onClick={() => {
                      if (expandedIndex === index) setExpandedIndex(null);
                      else if (expandedIndex !== null && expandedIndex > index) setExpandedIndex(expandedIndex - 1);
                      update(current => current.filter((_, i) => i !== index), true);
                    }}
                  >
                    <X size={16} />
                  </button>
                </div>
              </div>

              {isExpanded && (
                <div className="mt2-boss-editor">
                  <label>
                    難度
                    <select
                      aria-label={`${name}難度`}
                      value={task.difficulty ?? ''}
                      onChange={e => patchTask(index, {
                        difficulty: (e.target.value || undefined) as BossDifficulty | undefined,
                      })}
                    >
                      <option value="">{bossRows.length ? '不指定' : '自訂 / 未收錄'}</option>
                      {bossRows.map(row => (
                        <option key={row.difficulty} value={row.difficulty}>{row.difficulty}</option>
                      ))}
                    </select>
                  </label>

                  <label>
                    重設週期
                    <select
                      aria-label={`${name}重設週期`}
                      value={task.resetCycle ?? ''}
                      onChange={e => patchTask(index, {
                        resetCycle: (e.target.value || undefined) as BossCycle | undefined,
                      })}
                    >
                      <option value="">跟隨預設（{BOSS_CYCLE_SHORT[cycle as BossCycle]}）</option>
                      <option value="weekly_thu">週四 00:00</option>
                      <option value="daily">每日 00:00</option>
                      <option value="monthly">每月 00:00</option>
                      <option value="manual">手動</option>
                    </select>
                  </label>

                  <label>
                    隊伍
                    <select
                      aria-label={`${name}隊伍模式`}
                      value={task.party ?? ''}
                      onChange={e => {
                        const mode = (e.target.value || undefined) as PartyMode | undefined;
                        patchTask(index, {
                          party: mode,
                          partySize: mode === 'solo' ? 1 : mode === 'party' ? Math.max(2, task.partySize ?? 2) : undefined,
                        });
                      }}
                    >
                      <option value="">未指定</option>
                      <option value="solo">單人</option>
                      <option value="party">組隊</option>
                    </select>
                  </label>

                  <label>
                    人數
                    <select
                      aria-label={`${name}人數`}
                      disabled={task.party !== 'party'}
                      value={task.party === 'solo' ? 1 : (task.partySize ?? 2)}
                      onChange={e => patchTask(index, {
                        party: 'party',
                        partySize: Number(e.target.value),
                      })}
                    >
                      {task.party === 'solo' ? (
                        <option value={1}>1 人</option>
                      ) : (
                        [2, 3, 4, 5, 6].map(n => <option key={n} value={n}>{n} 人</option>)
                      )}
                    </select>
                  </label>

                  {selectedRow && (
                    <p className="mt2-boss-stats">
                      總血量 <strong>{formatBossHp(selectedRow.hpTrillion)}</strong> · 時限 <strong>{selectedRow.timeLimitMinutes} 分鐘</strong>
                    </p>
                  )}

                  <label className="is-wide">
                    備註
                    <input
                      type="text"
                      aria-label={`${name}備註`}
                      maxLength={100}
                      placeholder="例如：固定團 21:00"
                      value={task.note ?? ''}
                      onChange={e => patchTask(index, { note: e.target.value })}
                    />
                  </label>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {available.length > 0 && (
        <div className="mt-suggestions">
          <strong>{boss ? '從 BOSS 分析器加入' : '快速加入'}</strong>
          {boss && (
            <input
              type="search"
              aria-label="搜尋 BOSS"
              placeholder="搜尋 BOSS 名稱"
              value={query}
              onChange={e => setQuery(e.target.value)}
            />
          )}
          <div className={boss ? 'mt-boss-list' : 'contents'}>
            {available.filter(name => name.includes(query.trim())).map(name => (
              <button key={name} type="button" onClick={() => addSuggestion(name)}>
                {boss && <BossIcon name={name} compact />}
                <Plus size={14} className="shrink-0" />
                {boss ? <span className="min-w-0 whitespace-normal py-1 text-left leading-4">{name}</span> : name}
              </button>
            ))}
          </div>
        </div>
      )}

      <form
        className="mt-auto flex gap-2 pt-4"
        onSubmit={event => {
          event.preventDefault();
          const form = event.currentTarget;
          const name = String(new FormData(form).get('task')).trim();
          if (!name) return;
          update(current => [...current, { name, done: false }]);
          form.reset();
        }}
      >
        <input
          name="task"
          aria-label={`${title}名稱`}
          placeholder={boss ? '自訂 BOSS 與難度' : '自訂' + title}
          className="min-w-0 flex-1 rounded-lg border border-[var(--dash-line)] bg-transparent px-2 text-base"
        />
        <button className="shrink-0 rounded-lg bg-[var(--dash-fill)] px-3 py-3 font-bold text-[var(--dash-cyan)]">新增</button>
      </form>
    </section>
  );
}

export default function MapleTasks({ data, favorites = [] }: { data: DashboardData; favorites?: string[] }) {
  const character = data.basic.character_name;
  const ocid = data.ocid;
  const prefix = TASKS_PREFIX + ocid + ':';

  const [nowMs, setNowMs] = useState(() => Date.now());
  const initialRef = useRef<{ tasks: Tasks; meta: TasksMeta; notice: string } | null>(null);
  if (!initialRef.current) {
    initialRef.current = initializeCharacterState(ocid, nowMs);
  }

  const [tasks, setTasks] = useState<Tasks>(initialRef.current.tasks);
  const [meta, setMeta] = useState<TasksMeta>(initialRef.current.meta);
  const [pending, setPending] = useState<Backup>();
  const [notice, setNotice] = useState(initialRef.current.notice);
  const [revision, setRevision] = useState(0);
  const [rosterOpen, setRosterOpen] = useState(false);
  const [reminderOpen, setReminderOpen] = useState(false);
  const [reminderStatus, setReminderStatus] = useState('');
  const [notificationPermission, setNotificationPermission] = useState<NotificationPermissionState>(() => getNotificationPermission());
  const [copySource, setCopySource] = useState('');
  const [copyMode, setCopyMode] = useState<'merge' | 'replace'>('merge');
  const file = useRef<HTMLInputElement>(null);
  const stateRef = useRef({ tasks, meta, character, ocid });
  stateRef.current = { tasks, meta, character, ocid };

  const pendingSummary = useMemo(() => getPendingSummary(tasks), [tasks]);

  // 記錄目前角色名稱對照，供多角色總覽顯示
  useEffect(() => {
    saveStoredName(ocid, character);
  }, [ocid, character]);

  const checkAndSendReminder = useCallback((checkMs: number, overrideMeta?: TasksMeta) => {
    const current = stateRef.current;
    const activeMeta = overrideMeta ?? current.meta;
    const permission = getNotificationPermission();
    setNotificationPermission(permission);
    if (!activeMeta.reminderEnabled || permission !== 'granted') return;

    const todayReminderMs = getTaipeiReminderMs(checkMs, activeMeta.reminderTime);
    if (checkMs < todayReminderMs) return;

    const pending = getPendingSummary(current.tasks);
    if (pending.total === 0) return;

    const { year, month, day } = taipeiDateParts(checkMs);
    const dedupeKey = `${formatYmd(year, month, day)}|${activeMeta.reminderTime}`;
    if (activeMeta.lastRemindedKey === dedupeKey) return;

    const previousKey = activeMeta.lastRemindedKey;
    const nextMeta: TasksMeta = { ...activeMeta, lastRemindedKey: dedupeKey };
    stateRef.current = { ...current, meta: nextMeta };

    const shown = tryShowNotification(
      `${current.character} 的楓之谷功課提醒`,
      `還有 ${pending.total} 項未完成（${pending.text}），記得完成後回來打勾！`,
    );
    if (!shown) {
      const rollback: TasksMeta = { ...activeMeta };
      if (previousKey) rollback.lastRemindedKey = previousKey;
      else delete rollback.lastRemindedKey;
      stateRef.current = { ...current, meta: rollback };
      setReminderStatus('無法顯示瀏覽器通知，請確認系統與瀏覽器通知權限，或改用匯出 .ics。');
      return;
    }

    setMeta(nextMeta);
    writeMeta(current.ocid, nextMeta);
    setReminderStatus(`已於台灣時間發送提醒：${pending.text}。`);
  }, []);

  const refreshFromClock = useCallback(() => {
    const ts = Date.now();
    setNowMs(ts);
    const current = stateRef.current;
    if (periodKeysChanged(current.meta.lastChecked, ts)) {
      const initialized = initializeCharacterState(current.ocid, ts);
      setTasks(initialized.tasks);
      setMeta(initialized.meta);
      stateRef.current = { ...current, tasks: initialized.tasks, meta: initialized.meta };
      if (initialized.notice) {
        setNotice(initialized.notice);
        setRevision(r => r + 1);
      }
      checkAndSendReminder(ts, initialized.meta);
      return initialized;
    }
    checkAndSendReminder(ts);
    return { tasks: current.tasks, meta: current.meta, notice: '' };
  }, [checkAndSendReminder]);

  // 首次掛載檢查提醒；回到前景、分頁可見或對齊下一分鐘時刷新倒數、跨週期重設與提醒
  useEffect(() => {
    refreshFromClock();
    const onVisibility = () => {
      if (document.visibilityState === 'visible') refreshFromClock();
    };
    window.addEventListener('focus', refreshFromClock);
    document.addEventListener('visibilitychange', onVisibility);
    const minuteTimer = window.setTimeout(() => {
      refreshFromClock();
    }, msUntilNextMinute(Date.now()));
    return () => {
      window.removeEventListener('focus', refreshFromClock);
      document.removeEventListener('visibilitychange', onVisibility);
      window.clearTimeout(minuteTimer);
    };
  }, [refreshFromClock]);

  // 僅在已開啟提醒、已授權且有未完成項目時，排程下一個提醒點的單次 timeout
  useEffect(() => {
    if (!meta.reminderEnabled || notificationPermission !== 'granted' || pendingSummary.total === 0) return;
    const currentMs = Date.now();
    const targetMs = getNextReminderAt(currentMs, meta.reminderTime);
    const delay = targetMs - currentMs;
    if (delay <= 0 || delay > MAX_TIMEOUT_MS) return;
    const timer = window.setTimeout(() => {
      refreshFromClock();
    }, delay);
    return () => window.clearTimeout(timer);
  }, [meta.reminderEnabled, meta.reminderTime, notificationPermission, pendingSummary.total, nowMs, refreshFromClock]);

  const overviews = useMemo(
    () => scanCharacterOverviews(ocid, character, tasks),
    [ocid, character, tasks, revision],
  );
  const otherCharacters = useMemo(
    () => overviews.filter(item => !item.isCurrent),
    [overviews],
  );
  const trackedNames = useMemo(() => new Set(overviews.map(item => item.name)), [overviews]);
  const untrackedFavorites = useMemo(
    () => favorites.filter(name => name.trim() && !trackedNames.has(name)),
    [favorites, trackedNames],
  );

  const selectedCopySource = otherCharacters.some(item => item.ocid === copySource)
    ? copySource
    : (otherCharacters[0]?.ocid ?? '');

  function save(changes: Partial<Tasks> | ((current: Tasks) => Partial<Tasks>), message = '') {
    const synced = refreshFromClock();
    const resolved = typeof changes === 'function' ? changes(synced.tasks) : changes;
    const next: Tasks = { ...synced.tasks, ...resolved };
    setTasks(next);
    stateRef.current = { ...stateRef.current, tasks: next };
    saveStoredName(ocid, character);
    if (synced.meta.lastAutoReset) {
      const { lastAutoReset: _removed, ...restMeta } = synced.meta;
      updateMeta(restMeta);
    }
    try {
      for (const title of LIST_TITLES) {
        localStorage.setItem(prefix + title, JSON.stringify(next[title]));
      }
      setNotice(message);
    } catch {
      setNotice('瀏覽器無法完整儲存，請先匯出備份。');
    }
  }

  function updateMeta(nextMeta: TasksMeta, message?: string) {
    stateRef.current = { ...stateRef.current, meta: nextMeta };
    setMeta(nextMeta);
    writeMeta(ocid, nextMeta);
    if (message !== undefined) setNotice(message);
  }

  function handleReminderTimeChange(rawTime: string) {
    const nextTime = normalizeReminderTime(rawTime);
    const { lastRemindedKey: _oldKey, ...restMeta } = meta;
    const nextMeta: TasksMeta = { ...restMeta, reminderTime: nextTime };
    updateMeta(nextMeta);
    setReminderStatus(`已更新每日提醒時間為台灣時間 ${nextTime}。`);
    checkAndSendReminder(Date.now(), nextMeta);
  }

  async function handleEnableOrRequestReminder() {
    if (!isNotificationSupported()) {
      setNotificationPermission('unsupported');
      setReminderStatus('此瀏覽器不支援桌面通知（仍可匯出 .ics 至系統行事曆）。');
      return;
    }
    let permission = getNotificationPermission();
    if (permission === 'default') {
      try {
        permission = await Notification.requestPermission();
      } catch {
        permission = getNotificationPermission();
      }
      setNotificationPermission(permission);
    }
    if (permission !== 'granted') {
      const nextMeta: TasksMeta = { ...meta, reminderEnabled: false };
      updateMeta(nextMeta);
      setReminderStatus(
        permission === 'denied'
          ? '通知權限已被瀏覽器封鎖，請至瀏覽器網站設定允許，或改用匯出 .ics 行事曆提醒。'
          : '尚未授予通知權限，提醒尚未啟用。',
      );
      return;
    }
    const nextMeta: TasksMeta = { ...meta, reminderEnabled: true };
    updateMeta(nextMeta);
    setReminderStatus(`已啟用每日提醒（台灣時間 ${meta.reminderTime}）。`);
    checkAndSendReminder(Date.now(), nextMeta);
  }

  function handleDisableReminder() {
    updateMeta({ ...meta, reminderEnabled: false });
    setReminderStatus('已停用瀏覽器提醒。');
  }

  function handleSendTestReminder() {
    const permission = getNotificationPermission();
    setNotificationPermission(permission);
    if (permission === 'unsupported') {
      setReminderStatus('此瀏覽器不支援桌面通知（仍可匯出 .ics 至系統行事曆）。');
      return;
    }
    if (permission === 'denied') {
      setReminderStatus('通知權限已被瀏覽器封鎖，請至瀏覽器網站設定允許，或改用匯出 .ics 行事曆提醒。');
      return;
    }
    if (permission === 'default') {
      setReminderStatus('請先點擊「申請通知權限」允許通知後，再發送測試提醒。');
      return;
    }
    const body = pendingSummary.total > 0
      ? `測試成功！目前還有 ${pendingSummary.total} 項未完成（${pendingSummary.text}）。`
      : '測試成功！目前所有功課都已完成（或尚未安排項目）。';
    const shown = tryShowNotification(`${character} 的功課測試提醒`, body);
    setReminderStatus(
      shown
        ? '已發送測試提醒（若未彈出請確認系統勿擾模式或瀏覽器通知設定）。'
        : '無法顯示瀏覽器通知，請確認系統與瀏覽器設定，或改用匯出 .ics。',
    );
  }

  function handleExportReminderIcs() {
    const ics = buildReminderIcs(character, meta.reminderTime, tasks, Date.now());
    const link = document.createElement('a');
    link.href = URL.createObjectURL(new Blob([ics], { type: 'text/calendar;charset=utf-8' }));
    link.download = `${character}-功課提醒.ics`;
    link.click();
    URL.revokeObjectURL(link.href);
    setReminderStatus(`已匯出「${character}-功課提醒.ics」（每日台灣時間 ${meta.reminderTime}）。`);
  }

  function handleCycleChange(title: ListTitle, nextCycle: DailyCycle | WeeklyCycle | BossCycle) {
    const synced = refreshFromClock();
    const currentKeys = getCurrentPeriodKeys(Date.now());
    const nextLastChecked: TasksMeta['lastChecked'] = { ...synced.meta.lastChecked };
    if (nextCycle !== 'manual' && !nextLastChecked[nextCycle]) {
      nextLastChecked[nextCycle] = currentKeys[nextCycle];
    }
    const nextMeta: TasksMeta = {
      ...synced.meta,
      cycles: { ...synced.meta.cycles, [title]: nextCycle },
      lastChecked: nextLastChecked,
    };
    updateMeta(nextMeta);
  }

  function undoAutoReset() {
    const synced = refreshFromClock();
    if (!synced.meta.lastAutoReset) return;
    const restored = cloneTasks(synced.meta.lastAutoReset.previousTasks);
    const { lastAutoReset: _removed, ...restMeta } = synced.meta;
    save(restored, '已復原上次自動重設前的勾選狀態。');
    updateMeta(restMeta);
    setRevision(r => r + 1);
  }

  function handleCopyFromCharacter() {
    const source = otherCharacters.find(item => item.ocid === selectedCopySource);
    if (!source) return;
    const synced = refreshFromClock();
    const next = emptyTasks();
    for (const title of LIST_TITLES) {
      const incoming = source.tasks[title].map(task => ({ ...task, done: false }));
      if (copyMode === 'replace') {
        next[title] = incoming;
      } else {
        const existing = synced.tasks[title];
        next[title] = [
          ...existing,
          ...incoming.filter(item => !existing.some(t => t.name === item.name)),
        ];
      }
    }
    save(next, `已從「${source.name}」複製清單（全部設為未完成）。`);
    setRevision(r => r + 1);
  }

  const dailySummary = countList(tasks.每日任務);
  const weeklySummary = countList(tasks.每週任務);
  const bossSummary = countList(tasks.Boss);
  const reminderBadgeText = notificationPermission === 'unsupported'
    ? '不支援通知'
    : notificationPermission === 'denied'
      ? '已被封鎖'
      : meta.reminderEnabled && notificationPermission === 'granted'
        ? '已啟用'
        : '未啟用';
  const ReminderIcon = meta.reminderEnabled && notificationPermission === 'granted' ? Bell : BellOff;

  return (
    <div
      className="mt2-root"
      onPointerDown={() => refreshFromClock()}
      onKeyDown={() => refreshFromClock()}
    >
      <div className="mt-task-actions mt2-header">
        <h3>{character} 的功課表</h3>
        <button type="button" onClick={() => file.current?.click()}><Upload size={16} />匯入</button>
        <input
          hidden
          ref={file}
          type="file"
          accept=".json,application/json"
          aria-label="匯入功課表"
          onChange={async event => {
            const selected = event.target.files?.[0];
            if (!selected) return;
            event.target.value = '';
            setPending(undefined);
            setNotice('');
            try {
              const backup = JSON.parse(await selected.text());
              if (
                backup?.version !== 1
                || typeof backup.character !== 'string'
                || !LIST_TITLES.every(title => isTaskList(backup.tasks?.[title]))
              ) {
                setNotice('格式不符，請選擇從「我的功課」匯出的 JSON 檔。');
                return;
              }
              setPending({
                version: 1,
                character: backup.character,
                tasks: {
                  每日任務: sanitizeTaskList(backup.tasks.每日任務),
                  每週任務: sanitizeTaskList(backup.tasks.每週任務),
                  Boss: sanitizeTaskList(backup.tasks.Boss),
                },
              });
            } catch {
              setNotice('無法讀取功課表，請確認檔案是有效的 JSON。');
            }
          }}
        />
        <button
          type="button"
          onClick={() => {
            const backup: Backup = { version: 1, character, tasks };
            const link = document.createElement('a');
            link.href = URL.createObjectURL(new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' }));
            link.download = character + '-功課表.json';
            link.click();
            URL.revokeObjectURL(link.href);
          }}
        >
          <Download size={16} />匯出
        </button>
      </div>

      {meta.lastAutoReset && (
        <div className="mt2-reset-banner" role="status">
          <span>上次自動重設：{meta.lastAutoReset.reason}</span>
          <button type="button" onClick={undoAutoReset}>
            <Undo2 size={14} aria-hidden="true" />
            復原上次自動重設
          </button>
        </div>
      )}

      {pending && (
        <form
          className="mt-task-actions mt2-import-form"
          onSubmit={event => {
            event.preventDefault();
            const replace = new FormData(event.currentTarget).get('mode') === 'replace';
            const synced = refreshFromClock();
            const next = emptyTasks();
            for (const title of LIST_TITLES) {
              const incoming = pending.tasks[title];
              const existing = synced.tasks[title];
              next[title] = replace
                ? incoming
                : [...existing, ...incoming.filter(item => !existing.some(t => t.name === item.name))];
            }
            save(next, '已匯入功課表。');
            setRevision(r => r + 1);
            setPending(undefined);
          }}
        >
          <p>
            從「{pending.character}」匯入到「{character}」 ·{' '}
            {LIST_TITLES.map(title => `${title === 'Boss' ? 'BOSS' : title} ${pending.tasks[title].length} 項`).join('、')}
          </p>
          <select name="mode" aria-label="匯入方式">
            <option value="merge">合併，保留同名任務進度</option>
            <option value="replace">取代目前角色的全部清單</option>
          </select>
          <button type="submit">確認匯入</button>
          <button type="button" onClick={() => setPending(undefined)}>取消</button>
        </form>
      )}

      {notice && <p role="status" className="mt2-notice">{notice}</p>}

      <section className="mt2-roster" aria-label="多角色進度總覽">
        <button
          type="button"
          data-no-glass=""
          className="mt2-roster-toggle"
          aria-expanded={rosterOpen}
          onClick={() => setRosterOpen(open => !open)}
        >
          <Users size={16} aria-hidden="true" />
          <span>多角色進度總覽（{overviews.length} 位）</span>
          <span className="mt2-roster-summary">
            每日 {dailySummary.done}/{dailySummary.total} · 每週 {weeklySummary.done}/{weeklySummary.total} · BOSS {bossSummary.done}/{bossSummary.total}
            {rosterOpen ? <ChevronUp size={15} aria-hidden="true" /> : <ChevronDown size={15} aria-hidden="true" />}
          </span>
        </button>

        {rosterOpen && (
          <div className="mt2-roster-body">
            <div className="mt2-roster-grid">
              {overviews.map(item => {
                const daily = countList(item.tasks.每日任務);
                const weekly = countList(item.tasks.每週任務);
                const boss = countList(item.tasks.Boss);
                return (
                  <div
                    key={item.ocid}
                    className={`mt2-roster-card${item.isCurrent ? ' is-current' : ''}`}
                  >
                    <div className="mt2-roster-card-head">
                      <strong>{item.name}</strong>
                      {item.isCurrent && <span className="mt2-badge">目前</span>}
                      {favorites.includes(item.name) && <span className="mt2-badge is-amber">收藏</span>}
                    </div>
                    <div className="mt2-roster-stats">
                      <span>每日<b>{daily.done} / {daily.total}</b></span>
                      <span>每週<b>{weekly.done} / {weekly.total}</b></span>
                      <span>BOSS<b>{boss.done} / {boss.total}</b></span>
                    </div>
                  </div>
                );
              })}
            </div>

            {untrackedFavorites.length > 0 && (
              <div className="mt2-fav-empty">
                <span>尚未建立功課表的收藏角色：</span>
                {untrackedFavorites.map(name => (
                  <span key={name} className="mt2-fav-chip">{name}</span>
                ))}
              </div>
            )}

            <div className="mt2-copy-bar">
              {otherCharacters.length > 0 ? (
                <>
                  <label>
                    複製其他角色清單
                    <select
                      aria-label="複製來源角色"
                      value={selectedCopySource}
                      onChange={e => setCopySource(e.target.value)}
                    >
                      {otherCharacters.map(item => (
                        <option key={item.ocid} value={item.ocid}>{item.name}</option>
                      ))}
                    </select>
                  </label>
                  <select
                    name="copyMode"
                    aria-label="複製方式"
                    value={copyMode}
                    onChange={e => setCopyMode(e.target.value as 'merge' | 'replace')}
                  >
                    <option value="merge">合併（略過同名）</option>
                    <option value="replace">取代目前清單</option>
                  </select>
                  <button
                    type="button"
                    className="mt2-copy-btn"
                    onClick={handleCopyFromCharacter}
                  >
                    <Copy size={14} aria-hidden="true" />
                    複製清單
                  </button>
                </>
              ) : (
                <span className="text-[var(--dash-muted)]">尚未偵測到其他角色的功課紀錄，查詢並建立其他角色功課後即可在此複製清單。</span>
              )}
            </div>
          </div>
        )}
      </section>

      <section className="mt2-reminder" aria-label="自訂時間提醒">
        <button
          type="button"
          data-no-glass=""
          className="mt2-roster-toggle"
          aria-expanded={reminderOpen}
          onClick={() => setReminderOpen(open => !open)}
        >
          <ReminderIcon size={16} aria-hidden="true" />
          <span>自訂時間提醒（台灣時間）</span>
          <span className="mt2-roster-summary">
            每日 {meta.reminderTime} · {reminderBadgeText}
            {reminderOpen ? <ChevronUp size={15} aria-hidden="true" /> : <ChevronDown size={15} aria-hidden="true" />}
          </span>
        </button>

        {reminderOpen && (
          <div className="mt2-reminder-body">
            <div className="mt2-reminder-controls">
              <label className="mt2-reminder-time">
                提醒時間（Asia/Taipei）
                <input
                  type="time"
                  aria-label="提醒時間"
                  value={meta.reminderTime}
                  onChange={e => handleReminderTimeChange(e.target.value)}
                />
              </label>

              <div className="mt2-reminder-actions">
                {meta.reminderEnabled ? (
                  <button type="button" className="mt2-reminder-btn" onClick={handleDisableReminder}>
                    <BellOff size={14} aria-hidden="true" />
                    停用提醒
                  </button>
                ) : notificationPermission === 'unsupported' ? (
                  <button type="button" className="mt2-reminder-btn" disabled>
                    <BellOff size={14} aria-hidden="true" />
                    不支援瀏覽器通知
                  </button>
                ) : notificationPermission === 'denied' ? (
                  <button type="button" className="mt2-reminder-btn" disabled>
                    <BellOff size={14} aria-hidden="true" />
                    通知已被封鎖
                  </button>
                ) : (
                  <button type="button" className="mt2-reminder-btn is-primary" onClick={handleEnableOrRequestReminder}>
                    <Bell size={14} aria-hidden="true" />
                    {notificationPermission === 'granted' ? '啟用提醒' : '申請通知權限'}
                  </button>
                )}

                <button type="button" className="mt2-reminder-btn" onClick={handleSendTestReminder}>
                  <Send size={14} aria-hidden="true" />
                  發送測試提醒
                </button>

                <button type="button" className="mt2-reminder-btn" onClick={handleExportReminderIcs}>
                  <CalendarPlus size={14} aria-hidden="true" />
                  匯出提醒行事曆（.ics）
                </button>
              </div>
            </div>

            <p className="mt2-reminder-meta">
              {pendingSummary.total > 0
                ? `目前尚有 ${pendingSummary.total} 項未完成（${pendingSummary.text}）。`
                : '目前沒有未完成任務。'}
            </p>

            {reminderStatus && (
              <p className="mt2-reminder-status" role="status">{reminderStatus}</p>
            )}

            <p className="mt2-reminder-note">
              瀏覽器通知僅在開啟網站期間檢查並提醒（不會在關閉網頁後背景推播）；需要背景提醒請匯出 .ics 至行事曆。
            </p>
          </div>
        )}
      </section>

      <p className="text-sm">點「＋」或快速範本加入常做的功課，完成後打勾；可使用上移／下移調整順序。系統會依台灣時間（UTC+8）在跨週期載入時自動重設勾選。</p>

      <div className="mt2-grid">
        {LISTS.map(list => (
          <TaskList
            key={revision + ':' + list.title}
            list={list}
            tasks={tasks[list.title]}
            cycle={meta.cycles[list.title]}
            nowMs={nowMs}
            onCycleChange={nextCycle => handleCycleChange(list.title, nextCycle)}
            save={recipe => save(current => ({ [list.title]: recipe(current[list.title]) }))}
          />
        ))}
      </div>

      <p className="text-sm text-[var(--dash-muted)]">每位角色的清單分開保存在此瀏覽器，匯出備份不含角色內部識別碼。進度不會自動同步遊戲伺服器。</p>
    </div>
  );
}
