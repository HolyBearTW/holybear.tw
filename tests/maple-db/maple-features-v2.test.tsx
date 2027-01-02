// @vitest-environment jsdom
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import BossDatabaseModal from '../../.vitepress/theme/maplestory/components/BossDatabaseModal';
import MapleCheckup from '../../.vitepress/theme/maplestory/components/MapleCheckup';
import MapleCompare from '../../.vitepress/theme/maplestory/components/MapleCompare';
import MaplePropensity from '../../.vitepress/theme/maplestory/components/MaplePropensity';
import MapleTools from '../../.vitepress/theme/maplestory/components/MapleTools';
import { comparisonMetrics } from '../../.vitepress/theme/maplestory/components/mapleComparison';
import {
  BOSS_HEALTH_DATA,
  BOSS_NAMES,
  getBossCombatMultiplier,
} from '../../.vitepress/theme/maplestory/calculator/bossDamageCalculator';
import { buildExpiryIcs } from '../../.vitepress/theme/maplestory/services/mapleExpiry';
import type { DashboardData, EquipmentItem, ItemOption } from '../../.vitepress/theme/maplestory/types';

beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} });
});

const LAST_UPDATED = '2026-12-05';

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  localStorage.clear();
  document.body.replaceChildren();
  document.body.style.overflow = '';
});

function emptyOption(overrides: Partial<ItemOption> = {}): ItemOption {
  return {
    str: '', dex: '', int: '', luk: '', max_hp: '', max_mp: '',
    attack_power: '', magic_power: '', armor: '', speed: '', jump: '',
    boss_damage: '', ignore_monster_armor: '', all_stat: '', damage: '',
    equipment_level_decrease: 0, max_hp_rate: '', max_mp_rate: '',
    ...overrides,
  };
}

function makeItem(partial: Partial<EquipmentItem> & Pick<EquipmentItem, 'item_name' | 'item_equipment_slot'>): EquipmentItem {
  return {
    item_equipment_part: partial.item_equipment_slot,
    item_icon: '',
    item_description: '',
    item_shape_name: '',
    item_shape_icon: '',
    item_gender: '',
    item_total_option: emptyOption(),
    item_base_option: emptyOption(),
    item_add_option: emptyOption(),
    item_etc_option: emptyOption(),
    item_starforce_option: emptyOption(),
    potential_option_grade: '',
    additional_potential_option_grade: '',
    potential_option_1: '',
    potential_option_2: '',
    potential_option_3: '',
    additional_potential_option_1: '',
    additional_potential_option_2: '',
    additional_potential_option_3: '',
    starforce: '',
    scroll_upgrade: '',
    scroll_upgradable_count: '',
    golden_hammer_flag: '',
    cuttable_count: '',
    starforce_scroll_flag: '',
    item_level: 0,
    special_ring_level: 0,
    date_expire: '',
    ...partial,
  };
}

function makeData(overrides: Partial<DashboardData> = {}): DashboardData {
  const ocid = overrides.ocid ?? 'feat-v2';
  return {
    ocid,
    lastUpdated: LAST_UPDATED,
    basic: {
      character_name: '測試角',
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
      date: LAST_UPDATED,
      character_class: '英雄',
      final_stat: [{ stat_name: '戰鬥力', stat_value: '123456' }],
      remain_ap: 0,
    },
    equipment: {
      date: LAST_UPDATED,
      character_gender: '男',
      character_class: '英雄',
      preset_no: null,
      item_equipment: [],
      title: null,
    },
    ability: { date: LAST_UPDATED, ability_grade: '傳說', ability_info: [], remain_fame: 0 },
    hyperStat: {
      character_class: '英雄',
      hyper_stat_preset_1: [],
      hyper_stat_preset_1_remain_point: 0,
    },
    linkSkill: { character_link_skill: [], character_owned_link_skill: null },
    ...overrides,
  };
}

async function mount(node: React.ReactElement) {
  const container = document.createElement('div');
  document.body.append(container);
  const root = createRoot(container);
  await act(async () => { root.render(node); });
  return { container, root };
}

async function unmount(root: Root, container: HTMLElement) {
  await act(async () => { root.unmount(); });
  container.remove();
}

async function flush() {
  await act(async () => {
    await Promise.resolve();
    await Promise.resolve();
  });
}

async function waitFor(assert: () => void, timeout = 2500) {
  const start = Date.now();
  let last: unknown;
  while (Date.now() - start < timeout) {
    try {
      assert();
      return;
    } catch (error) {
      last = error;
      await act(async () => { await new Promise(resolve => setTimeout(resolve, 20)); });
    }
  }
  if (last) throw last;
  assert();
}

async function clickButton(scope: ParentNode, label: string) {
  const button = Array.from(scope.querySelectorAll('button')).find(el => (el.querySelector('.maple-tab-full') ?? el).textContent?.trim() === label);
  if (!button) throw new Error(`找不到按鈕：${label}`);
  await act(async () => { button.click(); });
}

async function fillInput(input: HTMLInputElement, value: string) {
  await act(async () => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, value);
    input.dispatchEvent(new Event('input', { bubbles: true }));
  });
}

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
}

describe('buildExpiryIcs', () => {
  const now = new Date('2026-12-21T00:00:00Z');

  it('uses RFC 5545 CRLF line endings and a trailing CRLF', () => {
    const ics = buildExpiryIcs([{ summary: '測試', date: '2026-12-21' }], { now });
    expect(ics.endsWith('\r\n')).toBe(true);
    expect(ics.replaceAll('\r\n', '')).not.toMatch(/[\r\n]/);
    expect(ics.split('\r\n')[0]).toBe('BEGIN:VCALENDAR');
  });

  it('emits all-day events for date-only values', () => {
    const ics = buildExpiryIcs([{ summary: '全天', date: '2026-12-21' }], { now });
    expect(ics).toContain('DTSTART;VALUE=DATE:20261221');
    expect(ics).toContain('DTEND;VALUE=DATE:20261222');
  });

  it('converts Taipei date-times without a zone into UTC', () => {
    const ics = buildExpiryIcs([{ summary: '限時', date: '2026-12-21 17:00' }], { now });
    expect(ics).toContain('DTSTART:20261221T090000Z');
    expect(ics).toContain('DTEND:20261221T100000Z');
  });

  it('escapes comma, semicolon, backslash and newline in text fields', () => {
    const ics = buildExpiryIcs([{
      summary: '帽,子;測\\試\n換行',
      description: '說明,A;B\\C\nD',
      date: '2026-12-21',
    }], { now, calendarName: '日曆,名;稱' });
    expect(ics).toContain('SUMMARY:帽\\,子\\;測\\\\試\\n換行');
    expect(ics).toContain('DESCRIPTION:說明\\,A\\;B\\\\C\\nD');
    expect(ics).toContain('X-WR-CALNAME:日曆\\,名\\;稱');
  });

  it('omits VALARM at 0 days, clamps to 14, and writes TRIGGER for positive alarms', () => {
    const event = [{ summary: '提醒', date: '2026-12-21' }];
    expect(buildExpiryIcs(event, { now, alarmDaysBefore: 0 })).not.toContain('BEGIN:VALARM');
    expect(buildExpiryIcs(event, { now, alarmDaysBefore: 3 })).toContain('TRIGGER:-P3D');
    expect(buildExpiryIcs(event, { now, alarmDaysBefore: 99 })).toContain('TRIGGER:-P14D');
    expect(buildExpiryIcs(event, { now, alarmDaysBefore: -2 })).not.toContain('BEGIN:VALARM');
  });

  it('excludes permanent flags, 2078/2079 dates and invalid calendar dates such as 2026-02-30', () => {
    const ics = buildExpiryIcs([
      { summary: '有效', date: '2026-12-21' },
      { summary: '永久標記', date: '2026-12-22', permanent: true },
      { summary: '永久寵物', date: '2078-12-31' },
      { summary: '永久內襯', date: '2079-01-01T00:00:00+08:00' },
      { summary: '無效日期', date: '2026-02-30' },
    ], { now });
    expect(ics).toContain('SUMMARY:有效');
    expect(ics).not.toContain('永久標記');
    expect(ics).not.toContain('永久寵物');
    expect(ics).not.toContain('永久內襯');
    expect(ics).not.toContain('無效日期');
    expect(ics.match(/BEGIN:VEVENT/g)).toHaveLength(1);
  });

  it('keeps the same UID for a given uid across event order', () => {
    const events = [
      { uid: 'pet-alpha', summary: '甲', date: '2026-12-21' },
      { uid: 'pet-beta', summary: '乙', date: '2026-12-22' },
    ];
    const first = [...buildExpiryIcs(events, { now }).matchAll(/^UID:(.+)$/gm)].map(match => match[1]);
    const second = [...buildExpiryIcs([...events].reverse(), { now }).matchAll(/^UID:(.+)$/gm)].map(match => match[1]);
    expect(first).toHaveLength(2);
    expect(new Set(first)).toEqual(new Set(second));
    expect(first[0]).not.toBe(first[1]);
  });
});

describe('MaplePropensity', () => {
  it('requests /api/nexon/character/propensity on mount', async () => {
    const urls: string[] = [];
    vi.stubGlobal('fetch', async (input: RequestInfo | URL) => {
      urls.push(String(input));
      return jsonResponse({
        charisma_level: 40, sensibility_level: 41, insight_level: 42,
        willingness_level: 43, handicraft_level: 44, charm_level: 45,
      });
    });
    const { container, root } = await mount(<MaplePropensity data={makeData({ ocid: 'prop-mount' })} />);
    await waitFor(() => expect(container.textContent).toContain('Lv.40'));
    expect(urls).toHaveLength(1);
    expect(urls[0]).toContain('/api/nexon/character/propensity');
    expect(urls[0]).toContain('ocid=prop-mount');
    expect(urls[0]).toContain('date=2026-12-05');
    await unmount(root, container);
  });

  it('reuses the ocid|date cache on remount without a second request', async () => {
    let calls = 0;
    vi.stubGlobal('fetch', async () => {
      calls += 1;
      return jsonResponse({
        charisma_level: 10, sensibility_level: 11, insight_level: 12,
        willingness_level: 13, handicraft_level: 14, charm_level: 50,
      });
    });
    const data = makeData({ ocid: 'prop-cache' });
    const first = await mount(<MaplePropensity data={data} />);
    await waitFor(() => expect(first.container.textContent).toContain('Lv.10'));
    await unmount(first.root, first.container);
    const second = await mount(<MaplePropensity data={data} />);
    await waitFor(() => expect(second.container.textContent).toContain('Lv.10'));
    expect(calls).toBe(1);
    await unmount(second.root, second.container);
  });

  it('distinguishes unknown proxy route 404 from generic 404 and supports retry', async () => {
    let calls = 0;
    vi.stubGlobal('fetch', async () => {
      calls += 1;
      if (calls === 1) return jsonResponse({ error: { code: 'unknown_nexon_route' } }, 404);
      if (calls === 2) return jsonResponse({ error: 'missing' }, 404);
      return jsonResponse({
        charisma_level: 20, sensibility_level: 20, insight_level: 20,
        willingness_level: 20, handicraft_level: 20, charm_level: 20,
      });
    });
    const { container, root } = await mount(<MaplePropensity data={makeData({ ocid: 'prop-404' })} />);
    await waitFor(() => expect(container.textContent).toContain('性向代理路徑尚未部署或暫時無法取得'));
    expect(Array.from(container.querySelectorAll('button')).some(button => button.textContent?.includes('重試'))).toBe(true);
    await clickButton(container, '重試');
    await waitFor(() => expect(container.textContent).toContain('性向資料暫時無法取得，請稍後再試'));
    await clickButton(container, '重試');
    await waitFor(() => expect(container.textContent).toContain('Lv.20'));
    expect(calls).toBe(3);
    await unmount(root, container);
  });

  it('renders an em dash for missing fields and a pocket hint when charm is below 30', async () => {
    vi.stubGlobal('fetch', async () => jsonResponse({
      charisma_level: 12,
      charm_level: 18,
    }));
    const { container, root } = await mount(<MaplePropensity data={makeData({ ocid: 'prop-missing' })} />);
    await waitFor(() => expect(container.textContent).toContain('Lv.12'));
    expect(container.textContent).toContain('—');
    expect(container.textContent).toContain('魅力達 Lv.30 可解鎖口袋道具欄位');
    expect(container.textContent).toContain('部分欄位未提供');
    await unmount(root, container);
  });
});

describe('MapleCheckup', () => {
  const checkupData = (ocid: string, items: EquipmentItem[], extra: Partial<DashboardData> = {}) => makeData({
    ocid,
    equipment: {
      date: LAST_UPDATED,
      character_gender: '男',
      character_class: '英雄',
      preset_no: null,
      item_equipment: items,
      title: null,
    },
    ...extra,
  });

  it('saves custom starforce and potential targets to localStorage and skips slots without those stats', async () => {
    const ocid = 'checkup-rules';
    const data = checkupData(ocid, [
      makeItem({ item_name: '測試帽', item_equipment_slot: '帽子', starforce: '17', potential_option_grade: '稀有', additional_potential_option_grade: '特殊' }),
      makeItem({ item_name: '測試徽章', item_equipment_slot: '徽章', starforce: '', potential_option_grade: '', additional_potential_option_grade: '' }),
      makeItem({ item_name: '口袋道具', item_equipment_slot: '口袋', starforce: '0' }),
    ]);
    const { container, root } = await mount(<MapleCheckup data={data} />);
    expect(container.querySelector('details')).toBeNull();

    const star = container.querySelector<HTMLSelectElement>('select[aria-label="目標星力"]')!;
    const main = container.querySelector<HTMLSelectElement>('select[aria-label="目標主潛階級"]')!;
    const extra = container.querySelector<HTMLSelectElement>('select[aria-label="目標附加潛能階級"]')!;
    await act(async () => {
      star.value = '22';
      star.dispatchEvent(new Event('change', { bubbles: true }));
    });
    await act(async () => {
      main.value = 'legendary';
      main.dispatchEvent(new Event('change', { bubbles: true }));
    });
    await act(async () => {
      extra.value = 'unique';
      extra.dispatchEvent(new Event('change', { bubbles: true }));
    });

    expect(container.textContent).toContain('測試帽');
    expect(container.textContent).toContain('未達目標 22★');
    expect(container.textContent).toContain('未達目標 傳說');
    expect(container.textContent).toContain('未達目標 罕見');
    expect(container.textContent).not.toContain('測試徽章');
    expect(container.textContent).not.toContain('口袋道具');

    const saved = JSON.parse(localStorage.getItem(`maple:checkup-rules:${ocid}`)!);
    expect(saved).toMatchObject({ starforceTarget: 22, mainGradeTarget: 'legendary', additionalGradeTarget: 'unique' });
    await unmount(root, container);
  });

  it('ignores a single issue and restores all ignored items', async () => {
    const data = checkupData('checkup-ignore', [
      makeItem({ item_name: '低星帽', item_equipment_slot: '帽子', starforce: '10' }),
      makeItem({ item_name: '低星鞋', item_equipment_slot: '鞋子', starforce: '12' }),
    ]);
    const { container, root } = await mount(<MapleCheckup data={data} />);
    const star = container.querySelector<HTMLSelectElement>('select[aria-label="目標星力"]')!;
    await act(async () => {
      star.value = '17';
      star.dispatchEvent(new Event('change', { bubbles: true }));
    });
    expect(container.textContent).toContain('2 項提醒');
    await clickButton(container, '忽略此項');
    expect(container.textContent).toContain('1 項提醒');
    expect(container.textContent).toContain('已忽略項目（1）');
    expect(container.querySelector('details')).toBeNull();
    await clickButton(container, '全部恢復');
    expect(container.textContent).toContain('2 項提醒');
    expect(container.textContent).not.toContain('已忽略項目');
    await unmount(root, container);
  });

  it('filters expiry entries with 3 天內, 7 天內 and 已過期', async () => {
    const data = checkupData('checkup-expiry', [
      makeItem({ item_name: '過期戒', item_equipment_slot: '戒指1', date_expire: '2026-12-01' }),
      makeItem({ item_name: '三日戒', item_equipment_slot: '戒指2', date_expire: '2026-12-07' }),
      makeItem({ item_name: '七日戒', item_equipment_slot: '戒指3', date_expire: '2026-12-11' }),
      makeItem({ item_name: '遠期戒', item_equipment_slot: '戒指4', date_expire: '2026-12-20' }),
    ]);
    const { container, root } = await mount(<MapleCheckup data={data} />);
    const expiryPanel = () => Array.from(container.querySelectorAll('section')).find(section => section.textContent?.includes('到期提醒'))!;
    expect(expiryPanel().textContent).toContain('過期戒');
    expect(expiryPanel().textContent).toContain('三日戒');
    expect(expiryPanel().textContent).toContain('七日戒');
    expect(expiryPanel().textContent).toContain('遠期戒');

    await clickButton(container, '3 天內 (1)');
    expect(expiryPanel().textContent).toContain('三日戒');
    expect(expiryPanel().textContent).not.toContain('過期戒');
    expect(expiryPanel().textContent).not.toContain('七日戒');
    expect(expiryPanel().textContent).not.toContain('遠期戒');

    await clickButton(container, '7 天內 (2)');
    expect(expiryPanel().textContent).toContain('三日戒');
    expect(expiryPanel().textContent).toContain('七日戒');
    expect(expiryPanel().textContent).not.toContain('過期戒');
    expect(expiryPanel().textContent).not.toContain('遠期戒');

    await clickButton(container, '已過期 (1)');
    expect(expiryPanel().textContent).toContain('過期戒');
    expect(expiryPanel().textContent).not.toContain('三日戒');
    expect(container.querySelector('details')).toBeNull();
    await unmount(root, container);
  });

  it('renders notification controls for default, granted, denied and unsupported environments', async () => {
    const data = checkupData('checkup-notify-ui', [
      makeItem({ item_name: '當日戒', item_equipment_slot: '戒指1', date_expire: LAST_UPDATED }),
    ]);

    vi.stubGlobal('Notification', undefined);
    delete (window as unknown as { Notification?: unknown }).Notification;
    const unsupported = await mount(<MapleCheckup data={data} />);
    expect(unsupported.container.textContent).toContain('此瀏覽器不支援通知');
    await unmount(unsupported.root, unsupported.container);

    class FakeNotification {
      static permission: NotificationPermission = 'default';
      static requestPermission = vi.fn(async () => FakeNotification.permission);
      constructor(public title: string, public options?: NotificationOptions) {}
    }
    vi.stubGlobal('Notification', FakeNotification);

    FakeNotification.permission = 'default';
    const pending = await mount(<MapleCheckup data={makeData({ ...data, ocid: 'checkup-notify-default' })} />);
    expect(pending.container.textContent).toContain('開啟瀏覽器通知');
    await unmount(pending.root, pending.container);

    FakeNotification.permission = 'granted';
    const granted = await mount(<MapleCheckup data={makeData({ ...data, ocid: 'checkup-notify-granted' })} />);
    expect(granted.container.textContent).toContain('通知已停用（點此開啟）');
    expect(granted.container.textContent).toContain('發送測試通知');
    await unmount(granted.root, granted.container);

    FakeNotification.permission = 'denied';
    const denied = await mount(<MapleCheckup data={makeData({ ...data, ocid: 'checkup-notify-denied' })} />);
    expect(denied.container.textContent).toContain('已拒絕（請至瀏覽器網站設定開啟）');
    await unmount(denied.root, denied.container);
  });

  it('deduplicates browser notifications for the same Taiwan calendar day', async () => {
    const created: string[] = [];
    class FakeNotification {
      static permission: NotificationPermission = 'granted';
      static requestPermission = vi.fn(async () => 'granted' as NotificationPermission);
      constructor(title: string) { created.push(title); }
    }
    vi.stubGlobal('Notification', FakeNotification);
    const ocid = 'checkup-notify-dedupe';
    localStorage.setItem(`maple:checkup-notify:${ocid}`, 'true');
    const data = checkupData(ocid, [
      makeItem({ item_name: '當日戒', item_equipment_slot: '戒指1', date_expire: LAST_UPDATED }),
    ]);

    const first = await mount(<MapleCheckup data={data} />);
    await waitFor(() => expect(created.length).toBeGreaterThan(0));
    const afterFirst = created.length;
    await unmount(first.root, first.container);

    const second = await mount(<MapleCheckup data={data} />);
    await flush();
    expect(created).toHaveLength(afterFirst);
    await unmount(second.root, second.container);
  });
});

describe('BossDatabaseModal', () => {
  it('lists the in-site boss count, searches, filters, sorts, calculates multipliers and closes on Escape', async () => {
    const onClose = vi.fn();
    const { container, root } = await mount(<BossDatabaseModal onClose={onClose} />);
    const dialog = document.body;
    expect(dialog.textContent).toContain(`無須查詢角色即可檢索 ${BOSS_NAMES.length} 位 BOSS、共 ${BOSS_HEALTH_DATA.length} 筆難度資料`);
    expect(dialog.querySelectorAll('.maple-boss-db-row')).toHaveLength(BOSS_HEALTH_DATA.length);
    expect(Array.from(dialog.querySelectorAll('.maple-boss-db-mult-empty')).every(node => node.textContent === '—')).toBe(true);

    const search = dialog.querySelector<HTMLInputElement>('input[aria-label="搜尋 BOSS 名稱"]')!;
    await fillInput(search, '史烏');
    expect(dialog.querySelectorAll('.maple-boss-db-row')).toHaveLength(3);
    expect(dialog.textContent).toContain('史烏');
    expect(dialog.textContent).not.toContain('咖凌');
    await fillInput(search, '');

    const difficulty = Array.from(dialog.querySelectorAll<HTMLButtonElement>('[aria-label="難度篩選"] button'))
      .find(button => button.textContent === '極限')!;
    await act(async () => { difficulty.click(); });
    const extremeCount = BOSS_HEALTH_DATA.filter(row => row.difficulty === '極限').length;
    expect(dialog.querySelectorAll('.maple-boss-db-row')).toHaveLength(extremeCount);
    await act(async () => { Array.from(dialog.querySelectorAll<HTMLButtonElement>('[aria-label="難度篩選"] button')).find(button => button.textContent === '全部')!.click(); });

    await act(async () => { Array.from(dialog.querySelectorAll<HTMLButtonElement>('[aria-label="力量類型篩選"] button')).find(button => button.textContent === 'ARC')!.click(); });
    const arcRows = Array.from(dialog.querySelectorAll('.maple-boss-db-row'));
    expect(arcRows.length).toBeGreaterThan(0);
    expect(arcRows.every(row => row.textContent?.includes('ARC'))).toBe(true);
    await act(async () => { Array.from(dialog.querySelectorAll<HTMLButtonElement>('[aria-label="力量類型篩選"] button')).find(button => button.textContent === '全部')!.click(); });

    const sort = dialog.querySelector<HTMLSelectElement>('.maple-boss-db-sort-select')!;
    await act(async () => {
      sort.value = 'hp-desc';
      sort.dispatchEvent(new Event('change', { bubbles: true }));
    });
    const highest = [...BOSS_HEALTH_DATA].sort((a, b) => b.hpTrillion - a.hpTrillion)[0];
    expect(dialog.querySelector('.maple-boss-db-row .maple-boss-db-name')?.textContent).toBe(highest.name);

    await fillInput(dialog.querySelector<HTMLInputElement>('input[aria-label="試算角色等級"]')!, '285');
    await fillInput(dialog.querySelector<HTMLInputElement>('input[aria-label="試算 ARC 數值"]')!, '1320');
    await fillInput(dialog.querySelector<HTMLInputElement>('input[aria-label="試算 AUT 數值"]')!, '400');
    await fillInput(search, '黑魔法師');
    const hard = BOSS_HEALTH_DATA.find(row => row.name === '黑魔法師' && row.difficulty === '困難')!;
    const combat = getBossCombatMultiplier(hard, { level: 285, arc: 1320, aut: 400 });
    const hardRow = Array.from(dialog.querySelectorAll('.maple-boss-db-row')).find(row => row.textContent?.includes('困難'))!;
    expect(hardRow.textContent).toContain(`${(combat.combinedMultiplier * 100).toLocaleString('zh-TW', { maximumFractionDigits: 2 })}%`);
    expect(dialog.querySelector('.maple-boss-db-mult-empty')).toBeNull();

    await act(async () => {
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    });
    expect(onClose).toHaveBeenCalledOnce();
    await unmount(root, container);
  });
});

describe('mapleComparison + MapleCompare', () => {
  it('builds hexa, symbol, union and vMatrix metrics including skill icons', () => {
    const data = makeData({
      hexaMatrix: {
        date: LAST_UPDATED,
        character_hexa_core_equipment: [
          { hexa_core_name: '測試核心', hexa_core_level: 8, hexa_core_type: '強化核心', linked_skill: [] },
        ],
      },
      skill6: {
        date: LAST_UPDATED, character_class: '英雄', character_skill_grade: '6',
        character_skill: [{ skill_name: '強化測試核心', skill_description: 'desc', skill_level: 8, skill_effect: '', skill_icon: '/hexa.png' }],
      },
      symbolEquipment: {
        date: LAST_UPDATED,
        symbol: [{
          symbol_name: '祕法符文', symbol_icon: '/arc.png', symbol_description: '', symbol_force: '100',
          symbol_level: 12, symbol_str: '0', symbol_dex: '0', symbol_int: '0', symbol_luk: '0', symbol_hp: '0',
          symbol_growth_count: 3, symbol_require_growth_count: 10,
        }],
      },
      union: { date: LAST_UPDATED, union_level: 8500, union_grade: '大師聯盟 I', union_artifact_level: 40 },
      unionRaider: { date: LAST_UPDATED, union_block: [{ block_type: '戰士', block_class: null, block_level: '200', block_control_point: { x: 0, y: 0 }, block_position: [] }] },
      vMatrix: {
        date: LAST_UPDATED,
        character_v_core_equipment: [{
          slot_id: '0', slot_level: 5, v_core_name: '究極分解', v_core_type: '技能核心', v_core_level: 25,
          v_core_skill_1: '究極分解', v_core_skill_2: '', v_core_skill_3: '',
        }],
      },
      skill5: {
        date: LAST_UPDATED, character_class: '英雄', character_skill_grade: '5',
        character_skill: [{ skill_name: '究極分解', skill_description: 'v', skill_level: 25, skill_effect: '', skill_icon: '/v.png' }],
      },
    });

    const hexa = comparisonMetrics(data, 'hexaMatrix');
    expect(hexa.get('測試核心')).toMatchObject({ value: 8, icon: '/hexa.png' });
    const symbols = comparisonMetrics(data, 'symbolEquipment');
    expect(symbols.get('祕法符文')).toMatchObject({ value: 12, icon: '/arc.png' });
    const union = comparisonMetrics(data, 'union');
    expect(union.get('聯盟等級')?.value).toBe(8500);
    expect(union.get('戰地拼圖數')?.value).toBe(1);
    const vmatrix = comparisonMetrics(data, 'vMatrix');
    expect(vmatrix.get('究極分解')).toMatchObject({ value: 25, icon: '/v.png' });
  });

  it('loads the four extra tabs on demand, compares values, and requests skill6/skill5 icons', async () => {
    const urls: URL[] = [];
    vi.stubGlobal('fetch', async (input: RequestInfo | URL) => {
      const url = new URL(String(input), location.href);
      urls.push(url);
      const path = url.pathname;
      const ocid = url.searchParams.get('ocid') ?? 'feat-v2';
      const rival = ocid === 'compare-rival';
      if (path.endsWith('/id')) return jsonResponse({ ocid: 'compare-rival' });
      if (path.endsWith('/character/basic')) {
        return jsonResponse({
          date: LAST_UPDATED, character_name: rival ? '對手角' : '測試角', world_name: '測試世界',
          character_gender: '男', character_class: '英雄', character_class_level: '6', character_level: 280,
          character_exp: 0, character_exp_rate: '0', character_guild_name: '', character_image: '',
        });
      }
      if (path.endsWith('/character/stat')) {
        return jsonResponse({ date: LAST_UPDATED, character_class: '英雄', final_stat: [{ stat_name: '戰鬥力', stat_value: rival ? '100000' : '123456' }], remain_ap: 0 });
      }
      if (path.endsWith('/character/item-equipment')) {
        return jsonResponse({
          date: LAST_UPDATED, character_gender: '男', character_class: '英雄', preset_no: null, title: null,
          item_equipment: [makeItem({ item_name: rival ? '對手帽' : '基準帽', item_equipment_slot: '帽子', starforce: rival ? '17' : '22' })],
        });
      }
      if (path.endsWith('/character/hexamatrix')) {
        return jsonResponse({
          date: LAST_UPDATED,
          character_hexa_core_equipment: [{ hexa_core_name: '測試核心', hexa_core_level: rival ? 5 : 8, hexa_core_type: '強化核心', linked_skill: [] }],
        });
      }
      if (path.endsWith('/character/skill')) {
        const grade = url.searchParams.get('character_skill_grade');
        if (grade === '6') {
          return jsonResponse({
            date: LAST_UPDATED, character_class: '英雄', character_skill_grade: '6',
            character_skill: [{ skill_name: '強化測試核心', skill_description: '', skill_level: 1, skill_effect: '', skill_icon: '/hexa-icon.png' }],
          });
        }
        return jsonResponse({
          date: LAST_UPDATED, character_class: '英雄', character_skill_grade: '5',
          character_skill: [{ skill_name: '究極分解', skill_description: '', skill_level: 1, skill_effect: '', skill_icon: '/v-icon.png' }],
        });
      }
      if (path.endsWith('/character/symbol-equipment')) {
        return jsonResponse({
          date: LAST_UPDATED,
          symbol: [{
            symbol_name: '祕法符文', symbol_icon: '/arc.png', symbol_description: '', symbol_force: '80',
            symbol_level: rival ? 10 : 15, symbol_str: '0', symbol_dex: '0', symbol_int: '0', symbol_luk: '0', symbol_hp: '0',
            symbol_growth_count: 0, symbol_require_growth_count: 0,
          }],
        });
      }
      if (path.endsWith('/user/union')) return jsonResponse({ date: LAST_UPDATED, union_level: rival ? 8000 : 9000, union_grade: '大師' });
      if (path.endsWith('/user/union-artifact')) return jsonResponse({ date: LAST_UPDATED, union_artifact_effect: [], union_artifact_crystal: [], union_artifact_remain_ap: 0, union_artifact_level: 30 });
      if (path.endsWith('/user/union-champion')) return jsonResponse({ date: LAST_UPDATED, union_champion: [], champion_badge_total_info: [] });
      if (path.endsWith('/user/union-raider')) return jsonResponse({ date: LAST_UPDATED, union_block: [] });
      if (path.endsWith('/character/vmatrix')) {
        return jsonResponse({
          date: LAST_UPDATED,
          character_v_core_equipment: [{
            slot_id: '0', slot_level: 1, v_core_name: '究極分解', v_core_type: '技能核心',
            v_core_level: rival ? 20 : 25, v_core_skill_1: '究極分解', v_core_skill_2: '', v_core_skill_3: '',
          }],
        });
      }
      return jsonResponse({});
    });

    const current = makeData({
      ocid: 'compare-self',
      lastUpdated: LAST_UPDATED,
      equipment: {
        date: LAST_UPDATED, character_gender: '男', character_class: '英雄', preset_no: null, title: null,
        item_equipment: [makeItem({
          item_name: '基準帽', item_equipment_slot: '帽子', starforce: '22',
          item_total_option: emptyOption({ str: '', attack_power: '30' }),
        })],
        item_equipment_preset_1: [makeItem({
          item_name: '預設帽', item_equipment_slot: '帽子', starforce: '17',
          item_total_option: emptyOption({ str: '12', attack_power: '18' }),
        })],
      },
    });

    const { container, root } = await mount(<MapleCompare data={current} favorites={[]} />);
    for (const button of Array.from(container.querySelectorAll<HTMLButtonElement>('button[aria-label^="移除"]'))) {
      await act(async () => { button.click(); });
    }

    const name = container.querySelector<HTMLInputElement>('input[aria-label="比較對象"]')!;
    await fillInput(name, '對手角');
    await act(async () => {
      name.form!.requestSubmit();
    });
    await waitFor(() => expect(container.textContent).toContain('對手角'));
    expect(urls.some(url => url.pathname.endsWith('/character/hexamatrix'))).toBe(false);

    await clickButton(container, 'HEXA 核心');
    await waitFor(() => expect(container.textContent).toContain('測試核心'));
    expect(urls.some(url => url.pathname.endsWith('/character/hexamatrix'))).toBe(true);
    expect(urls.some(url => url.pathname.endsWith('/character/skill') && url.searchParams.get('character_skill_grade') === '6')).toBe(true);
    expect(Array.from(container.querySelectorAll('img.mt-metric-icon'), img => img.getAttribute('src'))).toContain('/hexa-icon.png');
    expect(container.textContent).toContain('8');
    expect(container.textContent).toContain('5');

    const hexaFetches = urls.filter(url => url.pathname.endsWith('/character/hexamatrix')).length;
    await clickButton(container, '能力差距');
    await clickButton(container, 'HEXA 核心');
    await waitFor(() => expect(container.textContent).toContain('測試核心'));
    expect(urls.filter(url => url.pathname.endsWith('/character/hexamatrix'))).toHaveLength(hexaFetches);

    await clickButton(container, '符文');
    await waitFor(() => expect(container.textContent).toContain('祕法符文'));
    expect(container.textContent).toContain('15');
    expect(container.textContent).toContain('10');

    await clickButton(container, '戰地聯盟');
    await waitFor(() => expect(container.textContent).toContain('聯盟等級'));
    expect(container.textContent).toContain('9,000');
    expect(container.textContent).toContain('8,000');

    await clickButton(container, 'V 矩陣');
    await waitFor(() => expect(container.textContent).toContain('究極分解'));
    expect(urls.some(url => url.pathname.endsWith('/character/skill') && url.searchParams.get('character_skill_grade') === '5')).toBe(true);
    expect(Array.from(container.querySelectorAll('img.mt-metric-icon'), img => img.getAttribute('src'))).toContain('/v-icon.png');
    expect(container.textContent).toContain('25');
    expect(container.textContent).toContain('20');

    await clickButton(container, '比較自己的裝備預設');
    expect(container.textContent).toContain('比較預設');
    expect(container.textContent).toContain('基準帽');
    expect(container.textContent).toContain('預設帽');
    expect(container.querySelector('.mt-item[data-no-glass]')).toBeTruthy();
    const statsToggle = container.querySelector<HTMLButtonElement>('[aria-label="顯示屬性差異"]')!;
    await act(async () => { statsToggle.click(); });
    expect(container.textContent).toContain('攻擊力');
    expect(container.textContent).toContain('30');
    expect(container.textContent).toContain('18');
    const optionRows = Array.from(container.querySelectorAll('.mt-option-row')).map(row => row.textContent ?? '');
    expect(optionRows).toContain('—STR資料不全12');

    await unmount(root, container);
  });
});

describe('MapleTools HEXA planning', () => {
  const hexaData = (ocid: string) => makeData({
    ocid,
    hexaMatrix: {
      date: LAST_UPDATED,
      character_hexa_core_equipment: [
        { hexa_core_name: '測試核心', hexa_core_level: 8, hexa_core_type: '強化核心', linked_skill: [] },
        { hexa_core_name: '隱藏刀VI/生者必滅', hexa_core_level: 10, hexa_core_type: '精通核心', linked_skill: [] },
      ],
    },
  });

  async function openPlanner(data: DashboardData) {
    vi.stubGlobal('fetch', async () => jsonResponse({
      charisma_level: 50, sensibility_level: 50, insight_level: 50,
      willingness_level: 50, handicraft_level: 50, charm_level: 50,
    }));
    const mounted = await mount(<MapleTools data={data} favorites={[]} toolsOnly={false} />);
    await clickButton(mounted.container, 'HEXA 資源');
    expect(mounted.container.querySelector('.mt-hexa-summary button[data-no-glass]')?.textContent).toBe('自訂目標');
    await clickButton(mounted.container, '逐顆規劃');
    return mounted;
  }

  it('raises each core by one, maxes all, clears targets and reports missing inventory in order', async () => {
    const data = hexaData('hexa-plan');
    const { container, root } = await openPlanner(data);
    expect(container.textContent).toContain('尚未指定升級目標');

    await clickButton(container, '各升一級');
    expect(container.querySelector<HTMLSelectElement>('select[aria-label="測試核心目標等級"]')!.value).toBe('9');
    expect(container.querySelector<HTMLSelectElement>('select[aria-label="隱藏刀VI/生者必滅目標等級"]')!.value).toBe('11');
    expect(container.textContent).not.toContain('尚未指定升級目標');
    expect(JSON.parse(localStorage.getItem('maple:hexa-plan:hexa-plan')!)).toEqual({
      測試核心: 9,
      '隱藏刀VI/生者必滅': 11,
    });

    const owned = Array.from(container.querySelectorAll<HTMLInputElement>('.mt-budget input'));
    await fillInput(owned[0], '49');
    await fillInput(owned[2], '3');
    expect(container.textContent).toContain('庫存可完成');
    expect(container.textContent).toContain('缺 40 碎片');
    expect(container.textContent).toContain('缺 2 艾爾達');

    await clickButton(container, '全部升滿');
    expect(container.querySelector<HTMLSelectElement>('select[aria-label="測試核心目標等級"]')!.value).toBe('30');
    expect(container.querySelector<HTMLSelectElement>('select[aria-label="隱藏刀VI/生者必滅目標等級"]')!.value).toBe('30');

    await clickButton(container, '清除目標');
    expect(container.textContent).toContain('尚未指定升級目標');
    expect(localStorage.getItem('maple:hexa-plan:hexa-plan')).toBeNull();

    await clickButton(container, '各升一級');
    await unmount(root, container);

    const remounted = await openPlanner(data);
    expect(remounted.container.querySelector<HTMLSelectElement>('select[aria-label="測試核心目標等級"]')!.value).toBe('9');
    expect(remounted.container.querySelector<HTMLSelectElement>('select[aria-label="隱藏刀VI/生者必滅目標等級"]')!.value).toBe('11');
    await unmount(remounted.root, remounted.container);
  });
});
