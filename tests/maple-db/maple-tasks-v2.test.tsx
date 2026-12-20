// @vitest-environment jsdom
import { Blob as NodeBlob } from 'node:buffer';
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  BOSS_HEALTH_DATA,
  formatBossHp,
} from '../../.vitepress/theme/maplestory/calculator/bossDamageCalculator';
import MapleTasks from '../../.vitepress/theme/maplestory/components/MapleTasks';
import type { DashboardData } from '../../.vitepress/theme/maplestory/types';

vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);

const OCID = 'tasks-v2-ocid';
const OTHER_OCID = 'other-char-ocid';
const CHARACTER = '測試角';
const OTHER_NAME = '分身角';

type Task = {
  name: string;
  done: boolean;
  difficulty?: string;
  party?: 'solo' | 'party';
  partySize?: number;
  note?: string;
  resetCycle?: 'weekly_thu' | 'daily' | 'monthly' | 'manual';
};

type Tasks = { 每日任務: Task[]; 每週任務: Task[]; Boss: Task[] };

type TasksMeta = {
  cycles: { 每日任務: string; 每週任務: string; Boss: string };
  lastChecked: Partial<Record<'daily' | 'weekly_thu' | 'weekly_mon' | 'monthly', string>>;
  lastAutoReset?: { at: number; reason: string; previousTasks: Tasks };
  reminderEnabled: boolean;
  reminderTime: string;
  lastRemindedKey?: string;
};

type MockNotificationInstance = { title: string; options?: NotificationOptions };

function taipeiMs(local: string): number {
  return Date.parse(`${local}+08:00`);
}

function makeData(ocid = OCID, name = CHARACTER): DashboardData {
  return {
    ocid,
    lastUpdated: '2026-12-21',
    basic: {
      character_name: name,
      world_name: '測試世界',
      character_gender: '男',
      character_class: '英雄',
      character_class_level: '6',
      character_level: 285,
      character_exp: 0,
      character_exp_rate: '0',
      character_guild_name: '',
      character_image: '',
    },
    stat: {
      date: '2026-12-21',
      character_class: '英雄',
      final_stat: [{ stat_name: '戰鬥力', stat_value: '123456' }],
      remain_ap: 0,
    },
    equipment: {
      date: '2026-12-21',
      character_gender: '男',
      character_class: '英雄',
      preset_no: null,
      item_equipment: [],
      title: null,
    },
    ability: { date: '2026-12-21', ability_grade: '傳說', ability_info: [], remain_fame: 0 },
    hyperStat: {
      character_class: '英雄',
      hyper_stat_preset_1: [],
      hyper_stat_preset_1_remain_point: 0,
    },
    linkSkill: { character_link_skill: [], character_owned_link_skill: null },
  };
}

function emptyTasks(): Tasks {
  return { 每日任務: [], 每週任務: [], Boss: [] };
}

function seedTasks(ocid: string, tasks: Partial<Tasks>) {
  const next = { ...emptyTasks(), ...tasks };
  localStorage.setItem(`maple:tasks:${ocid}:每日任務`, JSON.stringify(next.每日任務));
  localStorage.setItem(`maple:tasks:${ocid}:每週任務`, JSON.stringify(next.每週任務));
  localStorage.setItem(`maple:tasks:${ocid}:Boss`, JSON.stringify(next.Boss));
}

function seedMeta(ocid: string, meta: Partial<TasksMeta> & Pick<TasksMeta, 'lastChecked'>) {
  const payload: TasksMeta = {
    cycles: { 每日任務: 'daily', 每週任務: 'weekly_thu', Boss: 'weekly_thu', ...meta.cycles },
    lastChecked: meta.lastChecked,
    reminderEnabled: meta.reminderEnabled ?? false,
    reminderTime: meta.reminderTime ?? '21:00',
    ...(meta.lastAutoReset ? { lastAutoReset: meta.lastAutoReset } : {}),
    ...(meta.lastRemindedKey ? { lastRemindedKey: meta.lastRemindedKey } : {}),
  };
  localStorage.setItem(`maple:tasks-meta:${ocid}`, JSON.stringify(payload));
}

function readMeta(ocid = OCID): TasksMeta {
  return JSON.parse(localStorage.getItem(`maple:tasks-meta:${ocid}`) ?? '{}');
}

function readTasks(ocid = OCID): Tasks {
  return {
    每日任務: JSON.parse(localStorage.getItem(`maple:tasks:${ocid}:每日任務`) ?? '[]'),
    每週任務: JSON.parse(localStorage.getItem(`maple:tasks:${ocid}:每週任務`) ?? '[]'),
    Boss: JSON.parse(localStorage.getItem(`maple:tasks:${ocid}:Boss`) ?? '[]'),
  };
}

function installNotification(permission: NotificationPermission) {
  const instances: MockNotificationInstance[] = [];
  class MockNotification {
    static permission = permission;
    static requestPermission = vi.fn(async () => MockNotification.permission);
    title: string;
    options?: NotificationOptions;
    constructor(title: string, options?: NotificationOptions) {
      this.title = title;
      this.options = options;
      instances.push({ title, options });
    }
  }
  vi.stubGlobal('Notification', MockNotification);
  return { MockNotification, instances };
}

function installDownloadCapture() {
  const blobs: NodeBlob[] = [];
  const download = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
  vi.stubGlobal('Blob', NodeBlob);
  vi.stubGlobal('URL', class extends URL {
    static createObjectURL = (blob: NodeBlob) => {
      blobs.push(blob);
      return `blob:maple-tasks-${blobs.length}`;
    };
    static revokeObjectURL = vi.fn();
  });
  return { blobs, download };
}

async function mountTasks(options: {
  ocid?: string;
  name?: string;
  favorites?: string[];
} = {}) {
  const container = document.createElement('div');
  document.body.append(container);
  const root = createRoot(container);
  const data = makeData(options.ocid ?? OCID, options.name ?? CHARACTER);
  await act(async () => {
    root.render(<MapleTasks data={data} favorites={options.favorites} />);
  });
  return { container, root, data };
}

async function unmount(root: Root, container: HTMLElement) {
  await act(async () => { root.unmount(); });
  container.remove();
}

async function click(scope: ParentNode, label: string) {
  const button = Array.from(scope.querySelectorAll('button')).find(el =>
    el.getAttribute('aria-label') === label || el.textContent?.includes(label),
  );
  expect(button, `找不到按鈕：${label}`).toBeTruthy();
  await act(async () => { button!.click(); });
}

async function setControl(el: HTMLInputElement | HTMLSelectElement, value: string) {
  await act(async () => {
    const proto = el instanceof HTMLSelectElement ? HTMLSelectElement.prototype : HTMLInputElement.prototype;
    Object.getOwnPropertyDescriptor(proto, 'value')!.set!.call(el, value);
    el.dispatchEvent(new Event('input', { bubbles: true }));
    el.dispatchEvent(new Event('change', { bubbles: true }));
  });
}

function taskNames(container: HTMLElement, listTitle: string): string[] {
  const section = Array.from(container.querySelectorAll('section.mt-task-list')).find(el =>
    el.querySelector('h3')?.textContent?.includes(listTitle),
  );
  expect(section, `找不到清單：${listTitle}`).toBeTruthy();
  return Array.from(section!.querySelectorAll('.mt2-task-name'), el => el.textContent ?? '');
}

function checkboxByName(container: HTMLElement, name: string): HTMLInputElement {
  const label = Array.from(container.querySelectorAll('label.mt2-task-label')).find(el =>
    el.querySelector('.mt2-task-name')?.textContent === name,
  );
  const box = label?.querySelector<HTMLInputElement>('input[type=checkbox]');
  expect(box, `找不到任務勾選：${name}`).toBeTruthy();
  return box!;
}

async function importJson(container: HTMLElement, payload: unknown) {
  const upload = container.querySelector<HTMLInputElement>('input[aria-label="匯入功課表"]')!;
  Object.defineProperty(upload, 'files', {
    configurable: true,
    value: [{ text: async () => JSON.stringify(payload) }],
  });
  await act(async () => { upload.dispatchEvent(new Event('change', { bubbles: true })); });
}

beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  vi.useFakeTimers();
  vi.setSystemTime(taipeiMs('2026-12-21T12:00:00'));
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  localStorage.clear();
  document.body.replaceChildren();
});

describe('台灣時間自動重設', () => {
  it('跨日後依 Asia/Taipei 重設每日勾選，顯示倒數並可復原上次自動重設', async () => {
    seedTasks(OCID, {
      每日任務: [{ name: '怪物公園', done: true }, { name: '活動簽到', done: false }],
      每週任務: [{ name: '史詩副本', done: true }],
    });
    seedMeta(OCID, {
      lastChecked: {
        daily: '2026-12-20',
        weekly_thu: '2026-12-17',
        weekly_mon: '2026-12-14',
        monthly: '2026-12',
      },
    });

    const { container, root } = await mountTasks();
    expect(container.textContent).toContain('已依台灣時間自動重設：每日任務（每日 00:00）。');
    expect(checkboxByName(container, '怪物公園').checked).toBe(false);
    expect(checkboxByName(container, '活動簽到').checked).toBe(false);
    expect(checkboxByName(container, '史詩副本').checked).toBe(true);
    expect(container.textContent).toContain('上次自動重設：每日任務（每日 00:00）');
    expect(container.textContent).toContain('距下次重設 12 時 0 分');
    expect(container.textContent).toContain('距下次重設 2 天 12 時');

    await click(container, '復原上次自動重設');
    expect(checkboxByName(container, '怪物公園').checked).toBe(true);
    expect(container.textContent).toContain('已復原上次自動重設前的勾選狀態。');
    expect(container.textContent).not.toContain('上次自動重設：');
    expect(readTasks().每日任務.find(task => task.name === '怪物公園')?.done).toBe(true);
    await unmount(root, container);
  });

  it('每週任務可在週四 00:00 與週一 00:00 間切換，並在對應台灣時間重設', async () => {
    vi.setSystemTime(taipeiMs('2026-12-16T18:00:00'));
    seedTasks(OCID, { 每週任務: [{ name: '地下水路', done: true }] });
    seedMeta(OCID, {
      lastChecked: {
        daily: '2026-12-16',
        weekly_thu: '2026-12-10',
        weekly_mon: '2026-12-14',
        monthly: '2026-12',
      },
    });

    let mounted = await mountTasks();
    expect(checkboxByName(mounted.container, '地下水路').checked).toBe(true);
    expect(mounted.container.textContent).not.toContain('已依台灣時間自動重設');
    await unmount(mounted.root, mounted.container);

    vi.setSystemTime(taipeiMs('2026-12-17T00:01:00'));
    mounted = await mountTasks();
    expect(checkboxByName(mounted.container, '地下水路').checked).toBe(false);
    expect(mounted.container.textContent).toContain('已依台灣時間自動重設：每週任務（週四 00:00）。');
    await click(mounted.container, '復原上次自動重設');
    const weeklyCycle = mounted.container.querySelector<HTMLSelectElement>('select[aria-label="每週任務重設週期"]')!;
    await setControl(weeklyCycle, 'weekly_mon');
    expect(mounted.container.textContent).toContain('距下次重設 3 天 23 時');
    expect(readMeta().cycles.每週任務).toBe('weekly_mon');
    expect(checkboxByName(mounted.container, '地下水路').checked).toBe(true);
    await unmount(mounted.root, mounted.container);

    vi.setSystemTime(taipeiMs('2026-12-21T00:01:00'));
    mounted = await mountTasks();
    expect(checkboxByName(mounted.container, '地下水路').checked).toBe(false);
    expect(mounted.container.textContent).toContain('已依台灣時間自動重設：每週任務（週一 00:00）。');
    await unmount(mounted.root, mounted.container);
  });

  it('個別 BOSS 可分別依每日、週四、每月或手動重設', async () => {
    seedTasks(OCID, {
      Boss: [
        { name: '史烏', done: true, resetCycle: 'daily' },
        { name: '威爾', done: true, resetCycle: 'weekly_thu' },
        { name: '頓凱爾', done: true, resetCycle: 'monthly' },
        { name: '露希妲', done: true, resetCycle: 'manual' },
      ],
    });
    seedMeta(OCID, {
      lastChecked: {
        daily: '2026-12-20',
        weekly_thu: '2026-12-17',
        weekly_mon: '2026-12-14',
        monthly: '2026-12',
      },
    });

    let mounted = await mountTasks();
    expect(checkboxByName(mounted.container, '史烏').checked).toBe(false);
    expect(checkboxByName(mounted.container, '威爾').checked).toBe(true);
    expect(checkboxByName(mounted.container, '頓凱爾').checked).toBe(true);
    expect(checkboxByName(mounted.container, '露希妲').checked).toBe(true);
    expect(mounted.container.textContent).toContain('已依台灣時間自動重設：BOSS 1 項。');
    await unmount(mounted.root, mounted.container);

    seedTasks(OCID, {
      Boss: [
        { name: '史烏', done: true, resetCycle: 'daily' },
        { name: '威爾', done: true, resetCycle: 'weekly_thu' },
        { name: '頓凱爾', done: true, resetCycle: 'monthly' },
        { name: '露希妲', done: true, resetCycle: 'manual' },
      ],
    });
    seedMeta(OCID, {
      lastChecked: {
        daily: '2026-12-23',
        weekly_thu: '2026-12-17',
        weekly_mon: '2026-12-21',
        monthly: '2026-12',
      },
    });
    vi.setSystemTime(taipeiMs('2026-12-24T00:01:00'));
    mounted = await mountTasks();
    expect(checkboxByName(mounted.container, '史烏').checked).toBe(false);
    expect(checkboxByName(mounted.container, '威爾').checked).toBe(false);
    expect(checkboxByName(mounted.container, '頓凱爾').checked).toBe(true);
    expect(checkboxByName(mounted.container, '露希妲').checked).toBe(true);
    await unmount(mounted.root, mounted.container);

    seedTasks(OCID, {
      Boss: [
        { name: '史烏', done: false, resetCycle: 'daily' },
        { name: '威爾', done: false, resetCycle: 'weekly_thu' },
        { name: '頓凱爾', done: true, resetCycle: 'monthly' },
        { name: '露希妲', done: true, resetCycle: 'manual' },
      ],
    });
    seedMeta(OCID, {
      lastChecked: {
        daily: '2026-12-31',
        weekly_thu: '2026-12-31',
        weekly_mon: '2026-12-28',
        monthly: '2026-12',
      },
    });
    vi.setSystemTime(taipeiMs('2027-01-01T00:01:00'));
    mounted = await mountTasks();
    expect(checkboxByName(mounted.container, '頓凱爾').checked).toBe(false);
    expect(checkboxByName(mounted.container, '露希妲').checked).toBe(true);
    expect(mounted.container.textContent).toContain('已依台灣時間自動重設：BOSS 1 項。');
    await unmount(mounted.root, mounted.container);
  });

  it('首次建立 meta 或改為手動週期時保留既有勾選，手動倒數顯示手動重設', async () => {
    seedTasks(OCID, { 每日任務: [{ name: '怪物公園', done: true }] });
    let mounted = await mountTasks();
    expect(checkboxByName(mounted.container, '怪物公園').checked).toBe(true);
    expect(mounted.container.textContent).not.toContain('已依台灣時間自動重設');
    expect(readMeta().lastChecked.daily).toBe('2026-12-21');

    const dailyCycle = mounted.container.querySelector<HTMLSelectElement>('select[aria-label="每日任務重設週期"]')!;
    await setControl(dailyCycle, 'manual');
    expect(mounted.container.textContent).toContain('手動重設');
    await unmount(mounted.root, mounted.container);

    vi.setSystemTime(taipeiMs('2026-12-22T00:01:00'));
    mounted = await mountTasks();
    expect(checkboxByName(mounted.container, '怪物公園').checked).toBe(true);
    expect(mounted.container.textContent).not.toContain('已依台灣時間自動重設');
    await unmount(mounted.root, mounted.container);
  });
});

describe('自訂時間提醒', () => {
  it('以 HH:MM 保存提醒時間到 maple:tasks-meta，並依通知權限顯示狀態', async () => {
    const denied = installNotification('denied');
    let mounted = await mountTasks();
    await click(mounted.container, '自訂時間提醒');
    expect(mounted.container.textContent).toContain('已被封鎖');
    expect(Array.from(mounted.container.querySelectorAll('button')).some(btn => btn.textContent?.includes('通知已被封鎖'))).toBe(true);
    await click(mounted.container, '發送測試提醒');
    expect(mounted.container.textContent).toContain('通知權限已被瀏覽器封鎖');
    expect(denied.instances).toHaveLength(0);
    await unmount(mounted.root, mounted.container);

    vi.unstubAllGlobals();
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    const unsupported = await mountTasks();
    await click(unsupported.container, '自訂時間提醒');
    expect(unsupported.container.textContent).toContain('不支援通知');
    await click(unsupported.container, '發送測試提醒');
    expect(unsupported.container.textContent).toContain('此瀏覽器不支援桌面通知');
    await unmount(unsupported.root, unsupported.container);

    const pending = installNotification('default');
    pending.MockNotification.requestPermission.mockImplementation(async () => {
      pending.MockNotification.permission = 'granted';
      return 'granted';
    });
    mounted = await mountTasks();
    await click(mounted.container, '自訂時間提醒');
    expect(mounted.container.textContent).toContain('未啟用');
    await click(mounted.container, '發送測試提醒');
    expect(mounted.container.textContent).toContain('請先點擊「申請通知權限」允許通知後，再發送測試提醒。');
    await click(mounted.container, '申請通知權限');
    expect(pending.MockNotification.requestPermission).toHaveBeenCalledOnce();
    expect(readMeta().reminderEnabled).toBe(true);
    expect(mounted.container.textContent).toContain('已啟用每日提醒（台灣時間 21:00）。');

    const time = mounted.container.querySelector<HTMLInputElement>('input[aria-label="提醒時間"]')!;
    await setControl(time, '08:30');
    expect(readMeta().reminderTime).toBe('08:30');
    expect(localStorage.getItem(`maple:tasks-meta:${OCID}`)).toContain('"reminderTime":"08:30"');
    expect(mounted.container.textContent).toContain('已更新每日提醒時間為台灣時間 08:30。');
    await unmount(mounted.root, mounted.container);
  });

  it('達提醒時間且有未完成項目時只發一次通知並去重，測試提醒可立即送出', async () => {
    vi.setSystemTime(taipeiMs('2026-12-21T20:30:00'));
    const granted = installNotification('granted');
    seedTasks(OCID, {
      每日任務: [{ name: '怪物公園', done: false }],
      每週任務: [{ name: '史詩副本', done: true }],
      Boss: [{ name: '史烏', done: false }],
    });
    seedMeta(OCID, {
      lastChecked: {
        daily: '2026-12-21',
        weekly_thu: '2026-12-17',
        weekly_mon: '2026-12-21',
        monthly: '2026-12',
      },
      reminderEnabled: true,
      reminderTime: '21:00',
    });

    let mounted = await mountTasks();
    expect(granted.instances).toHaveLength(0);
    await act(async () => { await vi.advanceTimersByTimeAsync(30 * 60 * 1000); });
    expect(granted.instances).toHaveLength(1);
    expect(granted.instances[0].title).toBe('測試角 的楓之谷功課提醒');
    expect(granted.instances[0].options?.body).toContain('還有 2 項未完成（每日 1、BOSS 1）');
    expect(readMeta().lastRemindedKey).toBe('2026-12-21|21:00');

    await act(async () => { window.dispatchEvent(new Event('focus')); });
    expect(granted.instances).toHaveLength(1);
    await unmount(mounted.root, mounted.container);

    mounted = await mountTasks();
    expect(granted.instances).toHaveLength(1);
    await click(mounted.container, '自訂時間提醒');
    await click(mounted.container, '發送測試提醒');
    expect(granted.instances).toHaveLength(2);
    expect(granted.instances[1].title).toBe('測試角 的功課測試提醒');
    expect(mounted.container.textContent).toContain('已發送測試提醒');
    await unmount(mounted.root, mounted.container);
  });

  it('全部完成時不發到期提醒，匯出 .ics 含每日規則且不含 ocid', async () => {
    vi.setSystemTime(taipeiMs('2026-12-21T21:05:00'));
    const granted = installNotification('granted');
    seedTasks(OCID, { 每日任務: [{ name: '怪物公園', done: true }] });
    seedMeta(OCID, {
      lastChecked: {
        daily: '2026-12-21',
        weekly_thu: '2026-12-17',
        weekly_mon: '2026-12-21',
        monthly: '2026-12',
      },
      reminderEnabled: true,
      reminderTime: '21:00',
    });
    const { blobs, download } = installDownloadCapture();
    const { container, root } = await mountTasks();
    expect(granted.instances).toHaveLength(0);

    await click(container, '自訂時間提醒');
    await click(container, '匯出提醒行事曆（.ics）');
    expect(download).toHaveBeenCalledOnce();
    const ics = await blobs[0].text();
    expect(ics).toContain('RRULE:FREQ=DAILY');
    expect(ics).toContain('TZID:Asia/Taipei');
    expect(ics).toContain('測試角 的楓之谷功課提醒');
    expect(ics).not.toContain(OCID);
    expect(container.textContent).toContain('已匯出「測試角-功課提醒.ics」');
    download.mockRestore();
    await unmount(root, container);
  });
});

describe('多角色進度總覽', () => {
  it('掃描 localStorage 與 favorites，並可複製其他角色清單且全部重設為未完成', async () => {
    seedTasks(OCID, {
      每日任務: [{ name: '怪物公園', done: true }],
      每週任務: [{ name: '史詩副本', done: false }],
    });
    seedTasks(OTHER_OCID, {
      每日任務: [{ name: '怪物公園', done: true }, { name: '活動簽到', done: true }],
      每週任務: [{ name: '地下水路', done: true }],
      Boss: [{ name: '威爾', done: true, difficulty: '困難' }],
    });
    localStorage.setItem('maple:tasks-names', JSON.stringify({ [OTHER_OCID]: OTHER_NAME }));
    seedMeta(OCID, {
      lastChecked: {
        daily: '2026-12-21',
        weekly_thu: '2026-12-17',
        weekly_mon: '2026-12-21',
        monthly: '2026-12',
      },
    });

    const { container, root } = await mountTasks({ favorites: [CHARACTER, OTHER_NAME, '尚未建立角'] });
    expect(container.textContent).toContain('多角色進度總覽（2 位）');
    await click(container, '多角色進度總覽');
    expect(container.textContent).toContain(CHARACTER);
    expect(container.textContent).toContain(OTHER_NAME);
    expect(container.textContent).toContain('目前');
    expect(container.textContent).toContain('收藏');
    expect(container.textContent).toContain('尚未建立功課表的收藏角色：');
    expect(container.textContent).toContain('尚未建立角');
    expect(container.querySelector('.mt2-roster-card.is-current')?.textContent).toContain('每日1 / 1');

    const source = container.querySelector<HTMLSelectElement>('select[aria-label="複製來源角色"]')!;
    expect(Array.from(source.options, option => option.textContent)).toEqual([OTHER_NAME]);
    const mode = container.querySelector<HTMLSelectElement>('select[aria-label="複製方式"]')!;
    await setControl(mode, 'replace');
    await click(container, '複製清單');
    expect(container.textContent).toContain(`已從「${OTHER_NAME}」複製清單（全部設為未完成）。`);
    expect(checkboxByName(container, '怪物公園').checked).toBe(false);
    expect(checkboxByName(container, '活動簽到').checked).toBe(false);
    expect(checkboxByName(container, '地下水路').checked).toBe(false);
    expect(checkboxByName(container, '威爾').checked).toBe(false);
    expect(readTasks().每日任務.every(task => task.done === false)).toBe(true);
    expect(readTasks().Boss[0]).toMatchObject({ name: '威爾', done: false, difficulty: '困難' });
    await unmount(root, container);
  });
});

describe('BOSS 難度、隊伍與備註', () => {
  it('僅列出 BOSS_HEALTH_DATA 實際收錄的難度，並顯示血量、時限、單人／組隊人數與備註', async () => {
    const { container, root } = await mountTasks();
    await click(container, '史烏');
    expect(container.textContent).toContain('極限');
    const lotusRows = BOSS_HEALTH_DATA.filter(row => row.name === '史烏');
    expect(container.textContent).toContain(`HP ${formatBossHp(lotusRows[0].hpTrillion)} · ${lotusRows[0].timeLimitMinutes} 分`);

    await click(container, '設定史烏');
    const difficulty = container.querySelector<HTMLSelectElement>('select[aria-label="史烏難度"]')!;
    expect(Array.from(difficulty.options, option => option.value)).toEqual(['', ...lotusRows.map(row => row.difficulty)]);
    expect(Array.from(difficulty.options, option => option.value)).not.toContain('簡單');
    expect(Array.from(difficulty.options, option => option.value)).not.toContain('混沌');

    const hard = lotusRows.find(row => row.difficulty === '困難')!;
    await setControl(difficulty, '困難');
    expect(container.textContent).toContain(`總血量 ${formatBossHp(hard.hpTrillion)}`);
    expect(container.textContent).toContain(`時限 ${hard.timeLimitMinutes} 分鐘`);
    expect(container.textContent).toContain(`HP ${formatBossHp(hard.hpTrillion)} · ${hard.timeLimitMinutes} 分`);

    const party = container.querySelector<HTMLSelectElement>('select[aria-label="史烏隊伍模式"]')!;
    const size = container.querySelector<HTMLSelectElement>('select[aria-label="史烏人數"]')!;
    await setControl(party, 'solo');
    expect(container.textContent).toContain('單人');
    expect(size.disabled).toBe(true);
    expect(size.value).toBe('1');

    await setControl(party, 'party');
    expect(size.disabled).toBe(false);
    expect(Array.from(size.options, option => option.value)).toEqual(['2', '3', '4', '5', '6']);
    await setControl(size, '4');
    expect(container.textContent).toContain('組隊 4 人');

    const note = container.querySelector<HTMLInputElement>('input[aria-label="史烏備註"]')!;
    await setControl(note, '固定團 21:00');
    expect(container.textContent).toContain('固定團 21:00');
    expect(readTasks().Boss[0]).toMatchObject({
      name: '史烏',
      difficulty: '困難',
      party: 'party',
      partySize: 4,
      note: '固定團 21:00',
    });

    const zakumRows = BOSS_HEALTH_DATA.filter(row => row.name === '殘暴炎魔');
    await click(container, '殘暴炎魔');
    await click(container, '設定殘暴炎魔');
    const zakumDifficulty = container.querySelector<HTMLSelectElement>('select[aria-label="殘暴炎魔難度"]')!;
    expect(Array.from(zakumDifficulty.options, option => option.value)).toEqual(['', ...zakumRows.map(row => row.difficulty)]);
    expect(Array.from(zakumDifficulty.options, option => option.value)).toContain('一般');

    const custom = container.querySelector<HTMLInputElement>('input[aria-label="Boss名稱"]')!;
    await setControl(custom, '自訂王');
    await act(async () => { custom.form!.requestSubmit(); });
    await click(container, '設定自訂王');
    const customDifficulty = container.querySelector<HTMLSelectElement>('select[aria-label="自訂王難度"]')!;
    expect(Array.from(customDifficulty.options, option => option.textContent)).toEqual(['自訂 / 未收錄']);
    expect(container.querySelector('.mt2-boss-editor .mt2-boss-stats')).toBeNull();
    await unmount(root, container);
  });
});

describe('快速範本與排序', () => {
  it('套用範本時略過重複且不覆蓋既有進度，並可用上移／下移調整順序', async () => {
    seedTasks(OCID, { 每日任務: [{ name: '怪物公園', done: true }] });
    seedMeta(OCID, {
      lastChecked: {
        daily: '2026-12-21',
        weekly_thu: '2026-12-17',
        weekly_mon: '2026-12-21',
        monthly: '2026-12',
      },
    });
    const { container, root } = await mountTasks();
    expect(checkboxByName(container, '怪物公園').checked).toBe(true);

    await click(container, '套用每日範本');
    expect(taskNames(container, '每日任務')).toEqual([
      '怪物公園', '奧術之河每日任務', '格蘭蒂斯每日任務', '活動簽到',
    ]);
    expect(checkboxByName(container, '怪物公園').checked).toBe(true);
    expect(checkboxByName(container, '活動簽到').checked).toBe(false);
    expect(container.textContent).toContain('已包含全部範本項目');
    expect(container.querySelector<HTMLButtonElement>('button.mt2-template-btn')!.disabled).toBe(true);

    await click(container, '套用每週範本');
    expect(taskNames(container, '每週任務')).toEqual([
      '怪物公園每週獎勵', '史詩副本', '地下水路', '旗幟爭奪戰', '艾爾達斯光譜',
    ]);

    expect(container.querySelector<HTMLButtonElement>('button[aria-label="上移怪物公園"]')!.disabled).toBe(true);
    expect(container.querySelector<HTMLButtonElement>('button[aria-label="下移活動簽到"]')!.disabled).toBe(true);
    await click(container, '下移怪物公園');
    expect(taskNames(container, '每日任務')[0]).toBe('奧術之河每日任務');
    expect(taskNames(container, '每日任務')[1]).toBe('怪物公園');
    await click(container, '上移活動簽到');
    expect(taskNames(container, '每日任務')).toEqual([
      '奧術之河每日任務', '怪物公園', '活動簽到', '格蘭蒂斯每日任務',
    ]);
    expect(readTasks().每日任務.map(task => task.name)).toEqual([
      '奧術之河每日任務', '怪物公園', '活動簽到', '格蘭蒂斯每日任務',
    ]);
    await unmount(root, container);
  });
});

describe('匯入匯出 v1 相容性', () => {
  it('可匯入舊版 { name, done } JSON，匯出內容不含 ocid', async () => {
    const { blobs, download } = installDownloadCapture();
    const { container, root } = await mountTasks();
    await importJson(container, {
      version: 1,
      character: '舊角',
      tasks: {
        每日任務: [{ name: '怪物公園', done: true }],
        每週任務: [{ name: '史詩副本', done: false }],
        Boss: [{ name: '威爾', done: true }],
      },
    });
    expect(container.textContent).toContain('從「舊角」匯入到「測試角」');
    await click(container, '確認匯入');
    expect(checkboxByName(container, '怪物公園').checked).toBe(true);
    expect(checkboxByName(container, '史詩副本').checked).toBe(false);
    expect(checkboxByName(container, '威爾').checked).toBe(true);

    await click(container, '匯出');
    expect(download).toHaveBeenCalledOnce();
    const backup = await blobs[0].text();
    const parsed = JSON.parse(backup);
    expect(parsed).toMatchObject({
      version: 1,
      character: CHARACTER,
      tasks: {
        每日任務: [{ name: '怪物公園', done: true }],
        每週任務: [{ name: '史詩副本', done: false }],
        Boss: [{ name: '威爾', done: true }],
      },
    });
    expect(backup).not.toContain(OCID);
    expect(backup).not.toContain('ocid');
    download.mockRestore();
    await unmount(root, container);
  });
});
