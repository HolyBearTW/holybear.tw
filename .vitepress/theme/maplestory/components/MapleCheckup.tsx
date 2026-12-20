import { mapleAssetOrNull } from '../assets';
import {
  Bell,
  BellOff,
  BellRing,
  CalendarClock,
  CalendarPlus,
  CheckCircle2,
  EyeOff,
  Gem,
  Hexagon,
  Layers,
  PawPrint,
  RotateCcw,
  ShieldAlert,
  Shirt,
  SlidersHorizontal,
  Sparkles,
} from 'lucide-react';
import React, { useEffect, useMemo, useState } from 'react';
import { GRADE_ORDER, normalizeGrade, type PotentialGrade } from '../potentialInference';
import { buildExpiryIcs, formatCrystalExpiry, isPermanentExpiry } from '../services/mapleExpiry';
import type { DashboardData, EquipmentItem } from '../types';

type StarforceTarget = 0 | 17 | 20 | 22 | 23 | 25 | 26;
type GradeTarget = '' | PotentialGrade;
type ExpiryFilter = 'all' | 'expired' | '3d' | '7d' | '30d';

interface CheckupRules {
  starforceTarget: StarforceTarget;
  mainGradeTarget: GradeTarget;
  additionalGradeTarget: GradeTarget;
  ignoredKeys: string[];
}

interface CheckupIssue {
  key: string;
  category: 'starforce' | 'main-potential' | 'additional-potential' | 'scroll' | 'expire';
  slot: string;
  name: string;
  icon?: string;
  badge: string;
  detail: string;
  note?: string;
}

interface ExpiryEntry {
  key: string;
  type: string;
  name: string;
  date: string;
  rawDate?: string;
  days: number;
  crystals?: { name: string; level: number; icon: string | null }[];
}

const STARFORCE_OPTIONS: { value: StarforceTarget; label: string }[] = [
  { value: 0, label: '關閉' },
  { value: 17, label: '17★' },
  { value: 20, label: '20★' },
  { value: 22, label: '22★' },
  { value: 23, label: '23★' },
  { value: 25, label: '25★' },
  { value: 26, label: '26★' },
];

// 對齊 Nexon API 與 potentialInference.ts 的 GRADE_ORDER 對應關係：
// rare = 特殊, epic = 稀有, unique = 罕見, legendary = 傳說
const GRADE_LABELS: Record<PotentialGrade, string> = {
  rare: '特殊',
  epic: '稀有',
  unique: '罕見',
  legendary: '傳說',
};

const MAIN_GRADE_OPTIONS: { value: GradeTarget; label: string }[] = [
  { value: '', label: '不限' },
  { value: 'epic', label: '稀有' },
  { value: 'unique', label: '罕見' },
  { value: 'legendary', label: '傳說' },
];

const ADDITIONAL_GRADE_OPTIONS: { value: GradeTarget; label: string }[] = [
  { value: '', label: '不限' },
  { value: 'rare', label: '特殊' },
  { value: 'epic', label: '稀有' },
  { value: 'unique', label: '罕見' },
  { value: 'legendary', label: '傳說' },
];

const EXPIRY_FILTERS: { value: ExpiryFilter; label: string }[] = [
  { value: 'all', label: '全部' },
  { value: 'expired', label: '已過期' },
  { value: '3d', label: '3 天內' },
  { value: '7d', label: '7 天內' },
  { value: '30d', label: '30 天內' },
];

const DEFAULT_RULES: CheckupRules = {
  starforceTarget: 0,
  mainGradeTarget: '',
  additionalGradeTarget: '',
  ignoredKeys: [],
};

const VALID_STARFORCE = new Set<number>(STARFORCE_OPTIONS.map(o => o.value));
const VALID_GRADES = new Set<string>(GRADE_ORDER);

function rulesStorageKey(ocid: string): string {
  return `maple:checkup-rules:${ocid}`;
}

function readCheckupRules(ocid: string): CheckupRules {
  if (typeof localStorage === 'undefined' || !ocid) return DEFAULT_RULES;
  try {
    const raw = localStorage.getItem(rulesStorageKey(ocid));
    if (!raw) return DEFAULT_RULES;
    const parsed = JSON.parse(raw) as Partial<CheckupRules> | null;
    if (!parsed || typeof parsed !== 'object') return DEFAULT_RULES;
    const starforceTarget = typeof parsed.starforceTarget === 'number' && VALID_STARFORCE.has(parsed.starforceTarget)
      ? (parsed.starforceTarget as StarforceTarget)
      : 0;
    const mainGradeTarget = typeof parsed.mainGradeTarget === 'string'
      && (parsed.mainGradeTarget === '' || (VALID_GRADES.has(parsed.mainGradeTarget) && parsed.mainGradeTarget !== 'rare'))
      ? (parsed.mainGradeTarget as GradeTarget)
      : '';
    const additionalGradeTarget = typeof parsed.additionalGradeTarget === 'string'
      && (parsed.additionalGradeTarget === '' || VALID_GRADES.has(parsed.additionalGradeTarget))
      ? (parsed.additionalGradeTarget as GradeTarget)
      : '';
    const ignoredKeys = Array.isArray(parsed.ignoredKeys)
      ? [...new Set(parsed.ignoredKeys.filter((k): k is string => typeof k === 'string' && k.length > 0))]
      : [];
    return { starforceTarget, mainGradeTarget, additionalGradeTarget, ignoredKeys };
  } catch {
    return DEFAULT_RULES;
  }
}

function writeCheckupRules(ocid: string, rules: CheckupRules): void {
  if (typeof localStorage === 'undefined' || !ocid) return;
  try {
    localStorage.setItem(rulesStorageKey(ocid), JSON.stringify(rules));
  } catch {
    /* ignore storage quota / privacy errors */
  }
}

type NotifySupportState = 'unsupported' | NotificationPermission;

function notifyStorageKey(ocid: string): string {
  return `maple:checkup-notify:${ocid}`;
}

function notifiedStorageKey(ocid: string): string {
  return `maple:checkup-notified:${ocid}`;
}

function getNotificationSupportState(): NotifySupportState {
  if (typeof window === 'undefined' || !('Notification' in window)) return 'unsupported';
  return window.Notification.permission;
}

function readNotifyEnabled(ocid: string): boolean {
  if (typeof localStorage === 'undefined' || !ocid) return false;
  try {
    return localStorage.getItem(notifyStorageKey(ocid)) === 'true';
  } catch {
    return false;
  }
}

function writeNotifyEnabled(ocid: string, enabled: boolean): void {
  if (typeof localStorage === 'undefined' || !ocid) return;
  try {
    localStorage.setItem(notifyStorageKey(ocid), String(enabled));
  } catch {
    /* ignore storage quota / privacy errors */
  }
}

function readNotifiedKeys(ocid: string, today: string): Set<string> {
  if (typeof localStorage === 'undefined' || !ocid) return new Set();
  try {
    const raw = localStorage.getItem(notifiedStorageKey(ocid));
    if (!raw) return new Set();
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return new Set();
    const prefix = `${today}|`;
    return new Set(parsed.filter((item): item is string => typeof item === 'string' && item.startsWith(prefix)));
  } catch {
    return new Set();
  }
}

function writeNotifiedKeys(ocid: string, today: string, keys: Set<string>): void {
  if (typeof localStorage === 'undefined' || !ocid) return;
  try {
    const prefix = `${today}|`;
    const pruned = [...keys].filter(item => item.startsWith(prefix));
    localStorage.setItem(notifiedStorageKey(ocid), JSON.stringify(pruned));
  } catch {
    /* ignore storage quota / privacy errors */
  }
}

const taipeiDateFormatter = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Taipei' });

function parseValidExpiry(raw?: string): { date: string; time: number } | null {
  if (!raw || !/^\d{4}-\d{2}-\d{2}/.test(raw)) return null;
  const [y, m, d] = raw.slice(0, 10).split('-').map(Number);
  const probe = new Date(Date.UTC(y, m - 1, d));
  if (probe.getUTCFullYear() !== y || probe.getUTCMonth() !== m - 1 || probe.getUTCDate() !== d) return null;
  const time = Date.parse(raw);
  if (!Number.isFinite(time)) return null;
  const date = /Z|[+-]\d\d:?\d\d$/.test(raw) ? taipeiDateFormatter.format(time) : raw.slice(0, 10);
  return { date, time };
}

function getBaseDayMs(lastUpdated?: string): number {
  if (lastUpdated) {
    const match = /^\d{4}-\d{2}-\d{2}/.exec(lastUpdated);
    if (match) {
      const parsed = Date.parse(match[0]);
      if (Number.isFinite(parsed)) return parsed;
    }
  }
  return Date.parse(taipeiDateFormatter.format(new Date()));
}

function formatDaysLeft(days: number): string {
  if (days < 0) return '已過期';
  if (days === 0) return '當日到期';
  return `剩 ${days} 天`;
}

function hasAnyPotentialText(lines: (string | undefined)[]): boolean {
  return lines.some(line => typeof line === 'string' && line.trim().length > 0);
}

function parseStarforceValue(item: EquipmentItem): number | null {
  if (item.starforce == null || item.starforce === '') return null;
  const value = Number(item.starforce);
  return Number.isFinite(value) && value > 0 ? value : null;
}

function countEquipmentNameDifferences(base: EquipmentItem[], target: EquipmentItem[]): number {
  const buildBag = (items: EquipmentItem[]) => {
    const map = new Map<string, number>();
    for (const item of items) {
      const key = `${item.item_equipment_slot || ''}::${item.item_name || ''}`;
      map.set(key, (map.get(key) ?? 0) + 1);
    }
    return map;
  };
  const a = buildBag(base);
  const b = buildBag(target);
  const allKeys = new Set([...a.keys(), ...b.keys()]);
  let diff = 0;
  for (const key of allKeys) {
    diff += Math.abs((a.get(key) ?? 0) - (b.get(key) ?? 0));
  }
  return Math.ceil(diff / 2);
}

function matchesExpiryFilter(days: number, filter: ExpiryFilter): boolean {
  switch (filter) {
    case 'expired':
      return days < 0;
    case '3d':
      return days >= 0 && days <= 3;
    case '7d':
      return days >= 0 && days <= 7;
    case '30d':
      return days >= 0 && days <= 30;
    case 'all':
    default:
      return true;
  }
}

export default function MapleCheckup({ data }: { data: DashboardData }) {
  const { stat, ability, hyperStat, unionArtifact, equipment, cashItemEquipment, petEquipment } = data;

  const [rules, setRules] = useState<CheckupRules>(() => readCheckupRules(data.ocid));
  const [expiryFilter, setExpiryFilter] = useState<ExpiryFilter>('all');
  const [alarmDays, setAlarmDays] = useState<number>(1);
  const [exportMessage, setExportMessage] = useState<string>('');
  const [notifyState, setNotifyState] = useState<NotifySupportState>(() => getNotificationSupportState());
  const [notifyEnabled, setNotifyEnabled] = useState<boolean>(() => readNotifyEnabled(data.ocid));
  const [notifyMessage, setNotifyMessage] = useState<string>('');

  useEffect(() => {
    setRules(readCheckupRules(data.ocid));
    setExpiryFilter('all');
    setExportMessage('');
    setNotifyState(getNotificationSupportState());
    setNotifyEnabled(readNotifyEnabled(data.ocid));
    setNotifyMessage('');
  }, [data.ocid]);

  const updateRules = (updater: (prev: CheckupRules) => CheckupRules) => {
    setRules(prev => {
      const next = updater(prev);
      writeCheckupRules(data.ocid, next);
      return next;
    });
  };

  const baseDayMs = useMemo(() => getBaseDayMs(data.lastUpdated), [data.lastUpdated]);

  const points: [string, number | null | undefined][] = [
    ['能力點數 AP', stat.remain_ap],
    ['名聲值', ability.remain_fame],
    ['神器 AP', unionArtifact?.union_artifact_remain_ap],
    ...Object.entries(hyperStat).flatMap<[string, number | null]>(([key, value]) => {
      const preset = key.match(/^hyper_stat_preset_(\d+)_remain_point$/);
      return preset ? [[`極限屬性 · 預設 ${preset[1]}`, value]] : [];
    }),
  ];

  // 裝備健檢（僅針對目前穿戴 equipment.item_equipment，不做空缺欄位推測）
  const { allIssues, presetDiffs } = useMemo(() => {
    const items = equipment.item_equipment ?? [];
    const seenCounts = new Map<string, number>();
    const makeKey = (base: string) => {
      const count = seenCounts.get(base) ?? 0;
      seenCounts.set(base, count + 1);
      return count === 0 ? base : `${base}#${count}`;
    };

    const issues: CheckupIssue[] = [];
    for (const item of items) {
      const slot = item.item_equipment_slot || item.item_equipment_part || '裝備';
      const name = item.item_name || '未命名裝備';
      const icon = item.item_icon || undefined;
      const starforce = parseStarforceValue(item);

      // 1. 未達目標星力（僅檢查已有星力 > 0 的裝備，避免誤報徽章／口袋／無星力部位）
      if (rules.starforceTarget > 0 && starforce !== null && starforce < rules.starforceTarget) {
        issues.push({
          key: makeKey(`starforce:${slot}:${name}`),
          category: 'starforce',
          slot,
          name,
          icon,
          badge: `星力 ${starforce}★`,
          detail: `未達目標 ${rules.starforceTarget}★`,
        });
      }

      const mainGrade = normalizeGrade(item.potential_option_grade);
      const hasMainLines = hasAnyPotentialText([
        item.potential_option_1,
        item.potential_option_2,
        item.potential_option_3,
      ]);
      const hasMainEvidence = starforce !== null
        || item.potential_option_flag === 'true'
        || hasMainLines
        || Boolean(item.potential_option_grade?.trim());

      // 2. 主潛能檢查
      if (rules.mainGradeTarget) {
        if (!mainGrade) {
          if (hasMainEvidence) {
            issues.push({
              key: makeKey(`main-missing:${slot}:${name}`),
              category: 'main-potential',
              slot,
              name,
              icon,
              badge: '未設定主潛能',
              detail: `目標為 ${GRADE_LABELS[rules.mainGradeTarget]} 以上`,
              note: '若為無潛能特殊裝備可點忽略',
            });
          }
        } else if (GRADE_ORDER.indexOf(mainGrade) < GRADE_ORDER.indexOf(rules.mainGradeTarget)) {
          issues.push({
            key: makeKey(`main-grade:${slot}:${name}`),
            category: 'main-potential',
            slot,
            name,
            icon,
            badge: `主潛 ${GRADE_LABELS[mainGrade]}`,
            detail: `未達目標 ${GRADE_LABELS[rules.mainGradeTarget]}`,
          });
        }
      }

      const addGrade = normalizeGrade(item.additional_potential_option_grade);
      const hasAddLines = hasAnyPotentialText([
        item.additional_potential_option_1,
        item.additional_potential_option_2,
        item.additional_potential_option_3,
      ]);
      const hasAddEvidence = mainGrade !== null
        || starforce !== null
        || item.additional_potential_option_flag === 'true'
        || hasAddLines
        || Boolean(item.additional_potential_option_grade?.trim());

      // 3. 附加潛能檢查
      if (rules.additionalGradeTarget) {
        if (!addGrade) {
          if (hasAddEvidence) {
            issues.push({
              key: makeKey(`add-missing:${slot}:${name}`),
              category: 'additional-potential',
              slot,
              name,
              icon,
              badge: '未設定附加潛能',
              detail: `目標為 ${GRADE_LABELS[rules.additionalGradeTarget]} 以上`,
              note: '若為無潛能特殊裝備可點忽略',
            });
          }
        } else if (GRADE_ORDER.indexOf(addGrade) < GRADE_ORDER.indexOf(rules.additionalGradeTarget)) {
          issues.push({
            key: makeKey(`add-grade:${slot}:${name}`),
            category: 'additional-potential',
            slot,
            name,
            icon,
            badge: `附加潛能 ${GRADE_LABELS[addGrade]}`,
            detail: `未達目標 ${GRADE_LABELS[rules.additionalGradeTarget]}`,
          });
        }
      }

      // 4. 剩餘可升級次數
      const rawScroll = item.scroll_upgradeable_count ?? item.scroll_upgradable_count;
      if (rawScroll != null && rawScroll !== '') {
        const scrollLeft = Number(rawScroll);
        if (Number.isFinite(scrollLeft) && scrollLeft > 0) {
          issues.push({
            key: makeKey(`scroll:${slot}:${name}`),
            category: 'scroll',
            slot,
            name,
            icon,
            badge: `可升級 ${scrollLeft} 次`,
            detail: '尚有剩餘卷軸可升級次數',
          });
        }
      }

      // 5. 限時裝備（有效日期且非永久）
      if (item.date_expire && !isPermanentExpiry(item.date_expire)) {
        const parsed = parseValidExpiry(item.date_expire);
        if (parsed) {
          const days = (Date.parse(parsed.date) - baseDayMs) / 86400000;
          issues.push({
            key: makeKey(`expire:${slot}:${name}:${parsed.date}`),
            category: 'expire',
            slot,
            name,
            icon,
            badge: formatDaysLeft(days),
            detail: `限時裝備 · ${parsed.date} 到期`,
          });
        }
      }
    }

    // 6. 裝備預設差異摘要
    const presets: { label: string; presetNo: number; items: EquipmentItem[] }[] = [
      { label: '預設 1', presetNo: 1, items: equipment.item_equipment_preset_1 ?? [] },
      { label: '預設 2', presetNo: 2, items: equipment.item_equipment_preset_2 ?? [] },
      { label: '預設 3', presetNo: 3, items: equipment.item_equipment_preset_3 ?? [] },
    ];
    const diffs = presets
      .filter(p => p.items.length > 0 && p.presetNo !== equipment.preset_no)
      .map(p => ({
        label: p.label,
        presetNo: p.presetNo,
        diffCount: countEquipmentNameDifferences(items, p.items),
      }));

    return { allIssues: issues, presetDiffs: diffs };
  }, [equipment, rules.starforceTarget, rules.mainGradeTarget, rules.additionalGradeTarget, baseDayMs]);

  const ignoredSet = useMemo(() => new Set(rules.ignoredKeys), [rules.ignoredKeys]);
  const visibleIssues = useMemo(
    () => allIssues.filter(issue => !ignoredSet.has(issue.key)),
    [allIssues, ignoredSet],
  );
  const ignoredIssues = useMemo(
    () => allIssues.filter(issue => ignoredSet.has(issue.key)),
    [allIssues, ignoredSet],
  );
  const staleIgnoredCount = rules.ignoredKeys.length - ignoredIssues.length;
  const totalIgnoredCount = rules.ignoredKeys.length;

  // 養成健檢：符文已達升級條件（沿用 MapleSymbols.tsx 的滿等條件）
  const symbols = data.symbolEquipment?.symbol ?? [];
  const upgradableSymbols = useMemo(() => {
    return symbols.filter(symbol => {
      const name = symbol.symbol_name;
      const limit = /^[祕秘]法符文/.test(name) ? 20 : /^(豪華)?真實符文/.test(name) ? 11 : undefined;
      if (limit && Number(symbol.symbol_level) === limit) return false;
      const count = symbol.symbol_growth_count;
      const required = symbol.symbol_require_growth_count;
      return Number.isInteger(count) && Number.isInteger(required) && required > 0 && count >= required;
    });
  }, [symbols]);

  // 養成健檢：尚未滿級的 HEXA 核心（hexa_core_level < 30，若無資料則略過）
  const hexaCores = data.hexaMatrix?.character_hexa_core_equipment ?? [];
  const unmaxedHexaCores = useMemo(
    () => hexaCores.filter(core => {
      const level = Number(core.hexa_core_level);
      return Number.isFinite(level) && level < 30;
    }),
    [hexaCores],
  );

  // 永久寵物、永久內襯、到期提醒（保持既有邏輯與相容格式）
  const { permanentPets, linings, entries } = useMemo(() => {
    const permPets: { name: string; icon?: string }[] = [];
    const liningSet = new Set<string>();
    const dates = new Map<string, ExpiryEntry>();

    function add(type: string, name: string, raw?: string) {
      if (!raw || !/^\d{4}-\d{2}-\d{2}/.test(raw)) return;
      if (name?.includes('內襯') && isPermanentExpiry(raw)) {
        liningSet.add(name);
        return;
      }
      const parsed = parseValidExpiry(raw);
      if (!parsed) return;
      const days = (Date.parse(parsed.date) - baseDayMs) / 86400000;
      const key = [type, name, parsed.date].join('|');
      dates.set(key, { key, type, name, date: parsed.date, rawDate: raw, days });
    }

    for (const group of [
      equipment.item_equipment,
      equipment.item_equipment_preset_1,
      equipment.item_equipment_preset_2,
      equipment.item_equipment_preset_3,
    ]) {
      for (const item of group ?? []) add(`裝備 · ${item.item_equipment_slot}`, item.item_name, item.date_expire);
    }

    for (const group of Object.values(cashItemEquipment ?? {})) {
      if (!Array.isArray(group)) continue;
      for (const item of group) {
        const slot = item.cash_item_equipment_slot;
        add(`點裝 · ${slot}`, item.cash_item_name, item.date_expire);
        add(`點裝屬性 · ${slot}`, item.cash_item_name, item.date_option_expire);
      }
    }

    for (const n of [1, 2, 3] as const) {
      const expiry = petEquipment?.[`pet_${n}_date_expire`];
      const name = petEquipment?.[`pet_${n}_name`] || '寵物';
      if (isPermanentExpiry(expiry)) permPets.push({ name, icon: petEquipment?.[`pet_${n}_icon`] });
      else add(`寵物 ${n}`, name, expiry);
    }

    for (const [index, crystal] of (unionArtifact?.union_artifact_crystal ?? []).entries()) {
      if (!crystal.date_expire) continue;
      const parsed = Date.parse(crystal.date_expire);
      if (!Number.isFinite(parsed)) continue;
      const date = formatCrystalExpiry(crystal.date_expire);
      const key = 'artifact|' + date;
      const group = dates.get(key);
      const entry = {
        name: crystal.name.replace(/^水晶：/, ''),
        level: crystal.level,
        icon: mapleAssetOrNull(`artifact/Artifact${index + 1}.png`),
      };
      if (group) group.crystals!.push(entry);
      else dates.set(key, {
        key,
        type: '聯盟神器',
        name: '水晶',
        date,
        rawDate: crystal.date_expire,
        crystals: [entry],
        days: (Date.parse(date.slice(0, 10)) - baseDayMs) / 86400000,
      });
    }

    return {
      permanentPets: permPets,
      linings: liningSet,
      entries: [...dates.values()].sort((a, b) => a.date.localeCompare(b.date)),
    };
  }, [equipment, cashItemEquipment, petEquipment, unionArtifact, baseDayMs]);

  const filterCounts = useMemo(() => {
    const counts: Record<ExpiryFilter, number> = { all: entries.length, expired: 0, '3d': 0, '7d': 0, '30d': 0 };
    for (const entry of entries) {
      if (entry.days < 0) counts.expired++;
      if (entry.days >= 0 && entry.days <= 3) counts['3d']++;
      if (entry.days >= 0 && entry.days <= 7) counts['7d']++;
      if (entry.days >= 0 && entry.days <= 30) counts['30d']++;
    }
    return counts;
  }, [entries]);

  const filteredEntries = useMemo(
    () => entries.filter(entry => matchesExpiryFilter(entry.days, expiryFilter)),
    [entries, expiryFilter],
  );

  const exportableEntries = useMemo(
    () => filteredEntries.filter(entry => !isPermanentExpiry(entry.rawDate ?? entry.date) && !isPermanentExpiry(entry.date)),
    [filteredEntries],
  );

  const clampedAlarmDays = Math.max(0, Math.min(14, Math.floor(Number.isFinite(alarmDays) ? alarmDays : 0)));

  // 純前端瀏覽器通知：僅於已授權且開啟時檢查即將到期之非永久項目，依台灣當日日期＋項目摘要去重
  useEffect(() => {
    if (notifyState !== 'granted' || !notifyEnabled || !data.ocid) return;
    if (typeof window === 'undefined' || !('Notification' in window) || window.Notification.permission !== 'granted') {
      setNotifyState(getNotificationSupportState());
      return;
    }

    const dueEntries = entries.filter(entry => (
      !isPermanentExpiry(entry.rawDate ?? entry.date)
      && !isPermanentExpiry(entry.date)
      && entry.days >= 0
      && entry.days <= clampedAlarmDays
    ));
    if (dueEntries.length === 0) return;

    const todayTw = taipeiDateFormatter.format(new Date());
    const notified = readNotifiedKeys(data.ocid, todayTw);
    const pending = dueEntries.map(entry => {
      const summary = entry.crystals ? `聯盟神器 · ${entry.crystals.length} 顆水晶` : entry.name;
      return { entry, summary, dedupeKey: `${todayTw}|${entry.key}|${summary}` };
    }).filter(item => !notified.has(item.dedupeKey));
    if (pending.length === 0) return;

    const characterName = data.basic?.character_name || '角色';
    const title = pending.length === 1
      ? `${characterName}｜到期提醒：${pending[0].summary}`
      : `${characterName}｜${pending.length} 項即將到期`;
    const body = pending.length === 1
      ? `${formatDaysLeft(pending[0].entry.days)}（${pending[0].entry.date} 到期）`
      : pending.slice(0, 3).map(item => `${item.summary}（${formatDaysLeft(item.entry.days)}）`).join('、')
        + (pending.length > 3 ? ` 等 ${pending.length} 項` : '');

    try {
      new window.Notification(title, {
        body,
        tag: `maple-checkup-${data.ocid}-${todayTw}`,
      });
      for (const item of pending) notified.add(item.dedupeKey);
      writeNotifiedKeys(data.ocid, todayTw, notified);
      setNotifyMessage(`已發送 ${pending.length} 項即將到期提醒。`);
    } catch {
      setNotifyMessage('此環境無法直接發送瀏覽器通知，請改用 .ics 行事曆匯出。');
    }
  }, [notifyState, notifyEnabled, entries, clampedAlarmDays, data.ocid, data.basic?.character_name]);

  const handleRequestNotifyPermission = async () => {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      setNotifyState('unsupported');
      return;
    }
    try {
      const result = await window.Notification.requestPermission();
      setNotifyState(result);
      if (result === 'granted') {
        setNotifyEnabled(true);
        writeNotifyEnabled(data.ocid, true);
        setNotifyMessage('已開啟瀏覽器通知，將在開啟本網站時檢查即將到期項目。');
      } else if (result === 'denied') {
        setNotifyEnabled(false);
        writeNotifyEnabled(data.ocid, false);
        setNotifyMessage('通知權限已被拒絕，請前往瀏覽器網站設定開啟。');
      } else {
        setNotifyMessage('尚未授予通知權限。');
      }
    } catch {
      setNotifyMessage('無法取得通知權限，請改用 .ics 行事曆匯出。');
    }
  };

  const handleToggleNotify = () => {
    const next = !notifyEnabled;
    setNotifyEnabled(next);
    writeNotifyEnabled(data.ocid, next);
    setNotifyMessage(next ? '已啟用此角色的到期通知提醒。' : '已停用此角色的到期通知提醒。');
  };

  const handleSendTestNotify = () => {
    if (typeof window === 'undefined' || !('Notification' in window) || window.Notification.permission !== 'granted') {
      setNotifyState(getNotificationSupportState());
      setNotifyMessage('尚未取得瀏覽器通知權限。');
      return;
    }
    const characterName = data.basic?.character_name || '角色';
    try {
      new window.Notification(`${characterName}｜MapleStory 到期通知測試`, {
        body: `目前提前提醒設定：${clampedAlarmDays} 天內到期項目（僅開啟本網站時提醒）。`,
        tag: `maple-checkup-test-${data.ocid || 'char'}`,
      });
      setNotifyMessage('已發送測試通知。');
    } catch {
      setNotifyMessage('此環境無法直接發送瀏覽器通知，請改用 .ics 行事曆匯出。');
    }
  };

  const handleExportIcs = () => {
    if (exportableEntries.length === 0) return;
    const clampedAlarm = clampedAlarmDays;
    const characterName = data.basic?.character_name || '角色';
    const icsEvents = exportableEntries.map(entry => {
      const summary = entry.crystals
        ? `${characterName}｜聯盟神器 · ${entry.crystals.length} 顆水晶`
        : `${characterName}｜${entry.name}`;
      const description = entry.crystals
        ? `聯盟神器到期：${entry.crystals.map(c => `${c.name} Lv.${c.level}`).join('、')}\n到期時間（台灣時間）：${entry.date}`
        : `分類：${entry.type}\n到期時間（台灣時間）：${entry.date}`;
      return {
        uid: `maple-${data.ocid || 'char'}-${entry.key}`,
        summary,
        description,
        date: entry.date,
        permanent: isPermanentExpiry(entry.rawDate ?? entry.date),
      };
    });

    const content = buildExpiryIcs(icsEvents, {
      calendarName: `${characterName} 到期提醒`,
      alarmDaysBefore: clampedAlarm,
    });

    const blob = new Blob([content], { type: 'text/calendar;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `maple-expiry-${characterName.replace(/[\\/:*?"<>|]+/g, '_')}.ics`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    setExportMessage(`已匯出 ${exportableEntries.length} 筆到期事件（提前 ${clampedAlarm} 天提醒）`);
  };

  const hasActiveRule = rules.starforceTarget > 0 || rules.mainGradeTarget !== '' || rules.additionalGradeTarget !== '';
  const selectClass = 'mt-1 block w-full min-w-0 rounded-lg border border-[var(--dash-line)] bg-[var(--vp-c-bg)] px-2.5 py-2 text-sm text-[var(--dash-ink)] appearance-auto';

  return <div className="space-y-5 text-sm">
    {/* 自訂健檢標準 */}
    <section className="space-y-3 rounded-xl border border-[var(--dash-line)] bg-[var(--dash-fill)] p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="!m-0 font-bold"><SlidersHorizontal size={18} />自訂健檢標準</h3>
        <span className="text-xs text-[var(--dash-muted)]">依角色自動儲存於本機瀏覽器</span>
      </div>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <label className="min-w-0 text-xs font-semibold text-[var(--dash-muted)]">
          目標星力
          <select
            aria-label="目標星力"
            className={selectClass}
            value={rules.starforceTarget}
            onChange={e => updateRules(prev => ({ ...prev, starforceTarget: Number(e.target.value) as StarforceTarget }))}
          >
            {STARFORCE_OPTIONS.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}
          </select>
        </label>
        <label className="min-w-0 text-xs font-semibold text-[var(--dash-muted)]">
          目標主潛階級
          <select
            aria-label="目標主潛階級"
            className={selectClass}
            value={rules.mainGradeTarget}
            onChange={e => updateRules(prev => ({ ...prev, mainGradeTarget: e.target.value as GradeTarget }))}
          >
            {MAIN_GRADE_OPTIONS.map(option => <option key={option.value || 'none'} value={option.value}>{option.label}</option>)}
          </select>
        </label>
        <label className="min-w-0 text-xs font-semibold text-[var(--dash-muted)]">
          目標附加潛能階級
          <select
            aria-label="目標附加潛能階級"
            className={selectClass}
            value={rules.additionalGradeTarget}
            onChange={e => updateRules(prev => ({ ...prev, additionalGradeTarget: e.target.value as GradeTarget }))}
          >
            {ADDITIONAL_GRADE_OPTIONS.map(option => <option key={option.value || 'none'} value={option.value}>{option.label}</option>)}
          </select>
        </label>
      </div>
    </section>

    <div className="grid items-start gap-5 lg:grid-cols-2">
      {/* 左側：裝備健檢 */}
      <div className="space-y-5 min-w-0">
        {/* 裝備健檢 */}
        <section className="space-y-3 rounded-xl border border-[var(--dash-line)] p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="!m-0 font-bold"><ShieldAlert size={18} />裝備健檢</h3>
            <span className="text-xs font-semibold text-[var(--dash-muted)]">
              {visibleIssues.length > 0 ? `${visibleIssues.length} 項提醒` : '無待處理項目'}
            </span>
          </div>
          {!hasActiveRule && (
            <p className="text-xs text-[var(--dash-muted)]">
              可在上方設定目標星力與潛能階級；目前仍自動檢查剩餘可升級次數與限時裝備。
            </p>
          )}
          {visibleIssues.length === 0 ? (
            <p className="flex items-center gap-2 rounded-lg bg-[var(--dash-fill)] px-3 py-2.5 text-[var(--dash-cyan)] font-semibold">
              <CheckCircle2 size={16} />目前裝備健檢沒有符合條件的提醒項目。
            </p>
          ) : (
            <ul className="space-y-2">
              {visibleIssues.map(issue => (
                <li
                  key={issue.key}
                  className="flex flex-wrap items-start justify-between gap-2 rounded-lg bg-[var(--dash-fill)] p-3"
                >
                  <div className="flex min-w-0 flex-1 items-start gap-2.5">
                    {issue.icon && <img src={issue.icon} alt="" className="h-8 w-8 flex-none object-contain" />}
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                        <strong className="break-words text-[var(--dash-ink)]">{issue.name}</strong>
                        <span className="text-xs font-bold text-[var(--dash-amber)]">{issue.badge}</span>
                      </div>
                      <p className="mt-0.5 text-xs text-[var(--dash-muted)]">
                        {issue.slot} · {issue.detail}
                      </p>
                      {issue.note && (
                        <p className="mt-0.5 text-xs text-[var(--dash-muted)]">{issue.note}</p>
                      )}
                    </div>
                  </div>
                  <button
                    type="button"
                    className="inline-flex flex-none items-center gap-1 rounded-lg border border-[var(--dash-line)] bg-[var(--vp-c-bg)] px-2.5 py-1 text-xs font-semibold text-[var(--dash-muted)] hover:border-[var(--dash-cyan)] hover:text-[var(--dash-cyan)]"
                    onClick={() => updateRules(prev => ({
                      ...prev,
                      ignoredKeys: prev.ignoredKeys.includes(issue.key) ? prev.ignoredKeys : [...prev.ignoredKeys, issue.key],
                    }))}
                  >
                    <EyeOff size={13} />忽略此項
                  </button>
                </li>
              ))}
            </ul>
          )}

          {/* 裝備預設差異摘要 */}
          {presetDiffs.length > 0 && (
            <div className="space-y-1.5 border-t border-[var(--dash-line)] pt-3">
              <div className="flex items-center gap-1.5 text-xs font-bold text-[var(--dash-ink)]">
                <Sparkles size={14} className="text-[var(--dash-cyan)]" />裝備預設差異摘要
              </div>
              <div className="flex flex-wrap gap-2">
                {presetDiffs.map(diff => (
                  <span
                    key={diff.presetNo}
                    className="rounded-lg bg-[var(--dash-fill)] px-2.5 py-1 text-xs text-[var(--dash-ink)]"
                  >
                    {diff.label}：{diff.diffCount === 0 ? '與目前相同' : `${diff.diffCount} 件不同`}
                  </span>
                ))}
              </div>
              <p className="text-xs text-[var(--dash-muted)]">
                想看詳細能力與裝備差異，可前往「角色比較 → 比較自己的裝備預設」。
              </p>
            </div>
          )}

          {/* 已忽略項目（展開顯示，不使用 <details>） */}
          {totalIgnoredCount > 0 && (
            <div className="space-y-2 border-t border-[var(--dash-line)] pt-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <strong className="text-xs text-[var(--dash-muted)]">
                  已忽略項目（{totalIgnoredCount}）
                </strong>
                <button
                  type="button"
                  className="inline-flex items-center gap-1 text-xs font-bold text-[var(--dash-cyan)] hover:underline"
                  onClick={() => updateRules(prev => ({ ...prev, ignoredKeys: [] }))}
                >
                  <RotateCcw size={13} />全部恢復
                </button>
              </div>
              {ignoredIssues.length > 0 && (
                <ul className="space-y-1.5">
                  {ignoredIssues.map(issue => (
                    <li
                      key={issue.key}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[var(--dash-line)] px-3 py-1.5 text-xs text-[var(--dash-muted)]"
                    >
                      <span className="min-w-0 break-words">{issue.slot} · {issue.name}（{issue.badge}）</span>
                      <button
                        type="button"
                        className="flex-none font-bold text-[var(--dash-cyan)] hover:underline"
                        onClick={() => updateRules(prev => ({
                          ...prev,
                          ignoredKeys: prev.ignoredKeys.filter(k => k !== issue.key),
                        }))}
                      >
                        恢復
                      </button>
                    </li>
                  ))}
                </ul>
              )}
              {staleIgnoredCount > 0 && (
                <p className="text-xs text-[var(--dash-muted)]">
                  另有 {staleIgnoredCount} 筆已忽略紀錄目前未觸發（例如更換裝備或調整標準後）。
                </p>
              )}
            </div>
          )}
        </section>
      </div>

      {/* 右側：到期提醒 2.0 + 養成健檢 */}
      <div className="space-y-5 min-w-0">
      <section className="space-y-3 rounded-xl border border-[var(--dash-line)] p-4 min-w-0">
        <h3><CalendarClock size={18} />到期提醒</h3>
        <p className="text-[var(--dash-muted)]">依 {data.lastUpdated} 的角色資料，按台灣時間排列。</p>

        {/* 篩選按鈕 */}
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="篩選到期範圍">
          {EXPIRY_FILTERS.map(({ value, label }) => {
            const active = expiryFilter === value;
            return (
              <button
                key={value}
                type="button"
                aria-pressed={active}
                onClick={() => { setExpiryFilter(value); setExportMessage(''); }}
                className={`rounded-lg border px-2.5 py-1.5 text-xs font-bold transition-colors ${
                  active
                    ? 'border-[var(--dash-cyan)] bg-[var(--dash-glow)] text-[var(--dash-cyan)]'
                    : 'border-[var(--dash-line)] bg-[var(--dash-fill)] text-[var(--dash-muted)] hover:text-[var(--dash-ink)]'
                }`}
              >
                {label} <span className="tabular-nums opacity-80">({filterCounts[value]})</span>
              </button>
            );
          })}
        </div>

        {/* 匯出 .ics 工具列 */}
        <div className="flex flex-wrap items-center gap-2 rounded-lg bg-[var(--dash-fill)] p-2.5 text-xs">
          <label className="inline-flex items-center gap-1.5 font-semibold text-[var(--dash-ink)]">
            提前
            <input
              type="number"
              min={0}
              max={14}
              step={1}
              aria-label="提前提醒天數"
              value={alarmDays}
              onChange={e => {
                const raw = e.target.valueAsNumber;
                if (!Number.isFinite(raw)) setAlarmDays(0);
                else setAlarmDays(Math.max(0, Math.min(14, Math.floor(raw))));
              }}
              className="w-16 rounded-lg border border-[var(--dash-line)] bg-[var(--vp-c-bg)] px-2 py-1 text-center text-sm text-[var(--dash-ink)]"
            />
            天提醒
          </label>
          <button
            type="button"
            disabled={exportableEntries.length === 0}
            onClick={handleExportIcs}
            className="ml-auto inline-flex items-center gap-1.5 rounded-lg border border-[var(--dash-cyan)] bg-[var(--vp-c-bg)] px-3 py-1.5 text-xs font-bold text-[var(--dash-cyan)] hover:bg-[var(--dash-glow)] disabled:cursor-not-allowed disabled:opacity-45"
          >
            <CalendarPlus size={14} />匯出 .ics 行事曆
          </button>
          {exportableEntries.length === 0 && (
            <p className="w-full text-[var(--dash-muted)]">目前篩選沒有可匯出的非永久到期項目。</p>
          )}
          {exportMessage && exportableEntries.length > 0 && (
            <p className="w-full font-semibold text-[var(--dash-cyan)]">{exportMessage}</p>
          )}
        </div>

        {/* 瀏覽器通知權限 */}
        <div className="space-y-2 rounded-lg border border-[var(--dash-line)] bg-[var(--dash-fill)] p-3 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 font-bold text-[var(--dash-ink)]">
              {notifyState === 'granted' && notifyEnabled
                ? <BellRing size={14} className="text-[var(--dash-cyan)]" />
                : notifyState === 'denied' || notifyState === 'unsupported'
                  ? <BellOff size={14} className="text-[var(--dash-muted)]" />
                  : <Bell size={14} className="text-[var(--dash-cyan)]" />}
              瀏覽器通知提醒
            </span>
            {notifyState === 'unsupported' && (
              <span className="font-semibold text-[var(--dash-muted)]">此瀏覽器不支援通知</span>
            )}
            {notifyState === 'default' && (
              <button
                type="button"
                onClick={handleRequestNotifyPermission}
                className="inline-flex items-center gap-1 rounded-lg border border-[var(--dash-cyan)] bg-[var(--vp-c-bg)] px-2.5 py-1 font-bold text-[var(--dash-cyan)] hover:bg-[var(--dash-glow)]"
              >
                <Bell size={13} />開啟瀏覽器通知
              </button>
            )}
            {notifyState === 'granted' && (
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  aria-pressed={notifyEnabled}
                  onClick={handleToggleNotify}
                  className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 font-bold ${
                    notifyEnabled
                      ? 'border-[var(--dash-cyan)] bg-[var(--dash-glow)] text-[var(--dash-cyan)]'
                      : 'border-[var(--dash-line)] bg-[var(--vp-c-bg)] text-[var(--dash-muted)] hover:text-[var(--dash-ink)]'
                  }`}
                >
                  {notifyEnabled ? <BellRing size={13} /> : <BellOff size={13} />}
                  {notifyEnabled ? '通知已啟用（點此停用）' : '通知已停用（點此開啟）'}
                </button>
                <button
                  type="button"
                  onClick={handleSendTestNotify}
                  className="inline-flex items-center gap-1 rounded-lg border border-[var(--dash-line)] bg-[var(--vp-c-bg)] px-2.5 py-1 font-semibold text-[var(--dash-ink)] hover:border-[var(--dash-cyan)] hover:text-[var(--dash-cyan)]"
                >
                  發送測試通知
                </button>
              </div>
            )}
            {notifyState === 'denied' && (
              <span className="font-semibold text-[var(--dash-amber)]">已拒絕（請至瀏覽器網站設定開啟）</span>
            )}
          </div>
          {notifyMessage && (
            <p className="font-semibold text-[var(--dash-cyan)]">{notifyMessage}</p>
          )}
          <p className="leading-relaxed text-[var(--dash-muted)]">
            瀏覽器通知僅在開啟本網站時檢查並提醒（不會在關閉網頁後背景推播）；需要跨裝置或背景提醒請搭配上方 .ics 匯出至行事曆。
          </p>
        </div>

        {!filteredEntries.length && (
          <p className="text-[var(--dash-muted)]">
            {entries.length === 0 ? '沒有需提醒的到期日期。' : '目前篩選條件下沒有到期項目。'}
          </p>
        )}
        {filteredEntries.map(({ key, type, name, date, days, crystals }) =>
          <div key={key} className="border-t border-[var(--dash-line)] pt-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <strong>{crystals ? `聯盟神器 · ${crystals.length} 顆水晶` : name}</strong>
              <span className={days <= 7 ? 'font-bold text-[var(--dash-amber)]' : 'font-bold text-[var(--dash-cyan)]'}>{formatDaysLeft(days)}</span>
            </div>
            <p className="mt-1 text-[var(--dash-muted)]">{!crystals && type + ' · '}{date} 到期</p>
            {crystals && <div className="mt-inventory mt-3">
              {crystals.map(crystal => <div key={crystal.name}>
                {crystal.icon && <img src={crystal.icon} alt="" />}
                <span>{crystal.name}<small>Lv.{crystal.level}</small></span>
              </div>)}
            </div>}
          </div>)}
      </section>

        {/* 養成健檢 */}
        <section className="space-y-4 rounded-xl border border-[var(--dash-line)] p-4">
          <h3 className="!m-0 !mb-1 flex items-center gap-2 font-bold"><Layers size={18} />養成健檢</h3>

          <div className="space-y-2.5 pt-1">
            <h4 className="!m-0 text-xs font-bold tracking-wide text-[var(--dash-muted)]">
              剩餘資源
            </h4>
            <dl className="!m-0 grid grid-cols-2 gap-2 sm:grid-cols-3">
              {points.map(([label, value]) => <div key={label} className="rounded-xl bg-[var(--dash-fill)] p-3">
                <dt className="text-xs text-[var(--dash-muted)]">{label}</dt>
                <dd className="mt-1 text-lg font-bold tabular-nums">{value?.toLocaleString() ?? '未提供'}</dd>
              </div>)}
            </dl>
          </div>

          {symbols.length > 0 && (
            <div className="rounded-xl border border-[var(--dash-line)] p-3.5 space-y-2">
              <h4 className="!m-0 flex items-center gap-1.5 text-sm font-bold text-[var(--dash-ink)]">
                <Gem size={15} className="text-[var(--dash-cyan)]" />符文升級檢查（{upgradableSymbols.length}）
              </h4>
              {upgradableSymbols.length === 0 ? (
                <p className="text-xs text-[var(--dash-muted)]">目前沒有已達升級條件的符文。</p>
              ) : (
                <div className="mt-inventory">
                  {upgradableSymbols.map(symbol => (
                    <div key={symbol.symbol_name}>
                      {symbol.symbol_icon && <img src={symbol.symbol_icon} alt="" />}
                      <span>
                        {symbol.symbol_name}
                        <small>Lv.{symbol.symbol_level} · {symbol.symbol_growth_count} / {symbol.symbol_require_growth_count} 可升級</small>
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {hexaCores.length > 0 && (
            <div className="rounded-xl border border-[var(--dash-line)] p-3.5 space-y-2">
              <h4 className="!m-0 flex items-center gap-1.5 text-sm font-bold text-[var(--dash-ink)]">
                <Hexagon size={15} className="text-[var(--dash-cyan)]" />尚未滿級的 HEXA 核心（{unmaxedHexaCores.length} / {hexaCores.length}）
              </h4>
              {unmaxedHexaCores.length === 0 ? (
                <p className="text-xs text-[var(--dash-cyan)] font-semibold">所有已裝備 HEXA 核心皆已滿級（Lv.30）。</p>
              ) : (
                <div className="mt-cores !mt-1">
                  {unmaxedHexaCores.map((core, index) => (
                    <span key={`${core.hexa_core_type}-${core.hexa_core_name}-${index}`} className="flex items-center justify-between gap-2 text-xs">
                      <span className="min-w-0 break-words">{core.hexa_core_name}</span>
                      <b>Lv.{core.hexa_core_level}</b>
                    </span>
                  ))}
                </div>
              )}
            </div>
          )}

          {permanentPets.length > 0 && <div className="space-y-2">
            <h4 className="!m-0 flex items-center gap-1.5 text-sm font-bold text-[var(--dash-ink)]">
              <PawPrint size={15} className="text-[var(--dash-cyan)]" />永久寵物
            </h4>
            <div className="mt-inventory">{permanentPets.map(({ name, icon }, i) =>
              <div key={i}>{icon && <img src={icon} alt="" />}{name}</div>)}</div>
          </div>}
          {linings.size > 0 && <div className="space-y-2">
            <h4 className="!m-0 flex items-center gap-1.5 text-sm font-bold text-[var(--dash-ink)]">
              <Shirt size={15} className="text-[var(--dash-cyan)]" />永久內襯（{linings.size}）
            </h4>
            <div className="mt-inventory">{[...linings].map(name => <div key={name}>{name}</div>)}</div>
          </div>}
        </section>
      </div>
    </div>
  </div>;
}
