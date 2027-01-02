// @vitest-environment jsdom
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { DEFAULT_CHARACTER_APPEARANCE } from '../.vitepress/theme/maplestory/characterAppearance';
import CashEquipmentGrid from '../.vitepress/theme/maplestory/components/CashEquipmentGrid';
import EquipmentGrid from '../.vitepress/theme/maplestory/components/EquipmentGrid';
import EquipmentTooltip from '../.vitepress/theme/maplestory/components/EquipmentTooltip';
import MainDashboard from '../.vitepress/theme/maplestory/components/MainDashboard';
import type {
  CashItemEquipmentPreset, CharacterBeautyEquipment, CharacterCashItemEquipment, CharacterEquipment,
  DashboardData, EquipmentItem,
} from '../.vitepress/theme/maplestory/types';

vi.mock('../.vitepress/theme/maplestory/services/holyBearService', () => ({ fetchHolyBearCharacterRank: async () => null }));
vi.mock('../.vitepress/theme/maplestory/services/nexonService', () => ({ fetchWeeklyHistory: async () => [] }));
vi.mock('../.vitepress/theme/maplestory/components/GrowthTracker', () => ({ default: () => null }));
vi.mock('../.vitepress/theme/maplestory/components/RelatedCharacters', () => ({ default: () => null }));
vi.mock('../.vitepress/theme/maplestory/components/MapleTools', () => ({ default: () => null }));

let app: HTMLElement;
let root: Root;
beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  vi.stubGlobal('matchMedia', () => ({ matches: true }));
  vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} });
  app = document.createElement('div');
  document.body.append(app);
  root = createRoot(app);
});
afterEach(() => {
  act(() => root.unmount());
  app.remove();
  localStorage.clear();
  vi.unstubAllGlobals();
});

const equipment: CharacterEquipment = {
  date: null, character_gender: '男', character_class: '英雄', preset_no: 1, item_equipment: [], title: null,
};
const gear = (slot: string, name: string) => ({
  item_equipment_slot: slot, item_equipment_part: slot, item_name: name, item_icon: '/gear.png',
  item_total_option: { str: '24' }, item_base_option: {}, item_add_option: {}, item_etc_option: {}, item_starforce_option: {},
} as EquipmentItem);
const cash = (name: string, slot = '帽子') => ({
  cash_item_equipment_part: slot, cash_item_equipment_slot: slot, cash_item_name: name, cash_item_icon: '/cash.png',
} as CashItemEquipmentPreset);
const renderGrid = (data: Partial<CharacterEquipment>) => act(() => root.render(
  <EquipmentGrid equipment={{ ...equipment, ...data }} appearanceSettings={DEFAULT_CHARACTER_APPEARANCE}
    selectedMapId="100000000" onAppearanceSettingsChange={vi.fn()} onSelectedMapIdChange={vi.fn()} onResetMapScene={vi.fn()} />
));
const click = (selector: string) => act(() => app.querySelector<HTMLElement>(selector)!.click());
const slot = (name: string) => app.querySelector<HTMLImageElement>(`.maple-equip-slot img[alt="${name}"]`);
const tooltip = () => app.querySelector<HTMLElement>('[data-maple-tooltip-open] .maple-equipment-tooltip')!;

it('keeps 30 gear slots and shows the title, its appearance and independent effect expiry', () => {
  const title = {
    title_name: '星光勇士', title_icon: '/title.png', title_description: '稱號能力',
    title_shape_name: '夏日星光', title_shape_icon: '/look.png', title_shape_description: '夏日活動外型',
    date_expire: '2099-06-30T16:00:00Z', date_option_expire: 'expired',
  };
  renderGrid({ title, dragon_equipment: [] });
  expect(app.querySelectorAll('.maple-equip-slot')).toHaveLength(30);
  expect(app.querySelector('section')).toBeNull();
  const badge = app.querySelector<HTMLElement>('[role="button"]')!;
  expect(badge.textContent).toContain('夏日星光');
  expect(badge.querySelector('img')?.getAttribute('src')).toBe('/look.png');
  act(() => badge.click());
  for (const text of ['星光勇士', '稱號能力', '夏日星光', '夏日活動外型', '稱號有效期限 2099-07-01', '屬性已過期']) {
    expect(tooltip().textContent).toContain(text);
  }
  renderGrid({ title: { ...title, date_option_expire: '2001-01-01T00:00:00Z' } });
  expect(tooltip().textContent).toContain('屬性已過期 2001-01-01');
  renderGrid({ title: { ...title, date_option_expire: '2098-03-01T00:00:00Z' } });
  expect(tooltip().textContent).toContain('屬性有效期限 2098-03-01');
});

it('uses the changed medal icon while retaining the underlying medal stats and both descriptions', () => {
  renderGrid({
    item_equipment: [gear('勳章', '原始勳章')],
    medal_shape: {
      medal_shape_name: '原始外型', medal_shape_icon: '/original.png', medal_shape_description: '原始說明',
      medal_shape_changed_name: '收藏外型', medal_shape_changed_icon: '/changed.png', medal_shape_changed_description: '收藏說明',
    },
  });
  expect(app.querySelectorAll('.maple-equip-slot')).toHaveLength(30);
  expect(slot('原始勳章')?.getAttribute('src')).toBe('/changed.png');
  act(() => slot('原始勳章')!.dispatchEvent(new MouseEvent('mouseover', { bubbles: true })));
  for (const text of ['原始勳章', '原始外型', '原始說明', '收藏外型', '收藏說明', '+24']) {
    expect(tooltip().textContent).toContain(text);
  }
});

it.each([
  ['龍魔導士', 'dragon_equipment', '龍裝備', 4],
  ['機甲戰神', 'mechanic_equipment', '機甲裝備', 5],
] as const)('renders %s gear below the grid with interactive stars, potential and stats', (job, key, label, count) => {
  const items = Array.from({ length: count }, (_, i) => ({
    ...gear(`部位${i}`, `${label}${i}`), starforce: '7', potential_option_grade: '傳說', potential_option_1: 'STR +12%',
  }));
  renderGrid({ character_class: job, [key]: items });
  expect(app.querySelectorAll('.maple-equip-stage .maple-equip-slot')).toHaveLength(30);
  expect(app.querySelectorAll(`section[aria-label="${label}"] .maple-equip-slot`)).toHaveLength(count);
  act(() => slot(`${label}0`)!.dispatchEvent(new MouseEvent('mouseover', { bubbles: true })));
  expect(tooltip().querySelectorAll('img[alt="★"]')).toHaveLength(7);
  expect(tooltip().textContent).toContain('STR +12%');
  expect(tooltip().textContent).toContain('+24');
  act(() => slot(`${label}0`)!.click());
  act(() => slot(`${label}0`)!.dispatchEvent(new MouseEvent('mouseout', { bubbles: true })));
  expect(app.querySelector('[data-maple-tooltip-pinned]')?.textContent).toContain(job);
});

it.each([
  ['神之子', 'Alpha', 'Beta', '1'],
  ['天使破壞者', '一般', '變裝', '0'],
  ['其他', '主外觀', '副外觀', '1'],
])('keeps both %s outfits separate across base and presets, starting in the live look', (job, main, extra, mode) => {
  const data: CharacterCashItemEquipment = {
    date: '', character_class: job, character_gender: '', preset_no: 2, character_look_mode: mode,
    cash_item_equipment_base: [cash('主帽'), cash('主鞋', '鞋子')], additional_cash_item_equipment_base: [cash('副帽')],
    cash_item_equipment_preset_1: [cash('主一')], cash_item_equipment_preset_2: [cash('主二')], cash_item_equipment_preset_3: [],
    additional_cash_item_equipment_preset_1: [], additional_cash_item_equipment_preset_2: [cash('副二')],
    additional_cash_item_equipment_preset_3: [cash('副三')],
  };
  const beauty = { character_hair: { hair_name: '主髮' }, additional_character_hair: { hair_name: '副髮' } } as CharacterBeautyEquipment;
  act(() => root.render(<CashEquipmentGrid cashEquipment={data} beautyEquipment={beauty} />));
  const tabs = app.querySelectorAll<HTMLButtonElement>('[aria-label="時裝外觀"] [role="tab"]');
  expect(Array.from(tabs, tab => tab.textContent)).toEqual([main, extra]);
  expect(tabs[Number(mode)].getAttribute('aria-selected')).toBe('true');
  expect(slot(mode === '1' ? '副二' : '主二')).toBeTruthy();
  act(() => tabs[1].click());
  expect(slot('副二')).toBeTruthy();
  expect(slot('主二')).toBeNull();
  expect(slot('主鞋')).toBeNull();
  expect(app.textContent).toContain('副髮');
  click('[title="當前實際穿戴 (Base)"]');
  expect(slot('副帽')).toBeTruthy();
  click('[title="預設 3"]');
  expect(slot('副三')).toBeTruthy();
  act(() => tabs[0].click());
  expect(slot('主帽')).toBeTruthy();
  expect(slot('主鞋')).toBeTruthy();
  expect(slot('副三')).toBeNull();
  expect(app.textContent).toContain('主髮');
  click('[title="預設 1"]');
  expect(slot('主一')).toBeTruthy();
});

it('detects an additional preset without a base and removes the switch for a single outfit', () => {
  const data = { character_look_mode: '1', preset_no: 3, cash_item_equipment_base: [cash('主帽')] };
  const dual = { ...data, additional_cash_item_equipment_preset_3: [cash('副三')] } as CharacterCashItemEquipment;
  act(() => root.render(<CashEquipmentGrid cashEquipment={dual} />));
  expect(slot('副三')).toBeTruthy();
  act(() => root.render(<CashEquipmentGrid cashEquipment={data as CharacterCashItemEquipment} />));
  expect(app.querySelector('[aria-label="時裝外觀"]')).toBeNull();
  expect(slot('主帽')).toBeTruthy();
});

it('keeps android controls reachable on hover and only offers occupied presets', () => {
  const androidEquipment = {
    date: null, preset_no: 3, android_name: '目前機器人', android_icon: '/live.png', android_description: '目前說明',
    android_preset_1: { android_name: '備用機器人', android_icon: '/other.png', android_description: '備用說明' },
    android_preset_2: null,
  };
  act(() => root.render(<EquipmentGrid equipment={equipment} androidEquipment={androidEquipment}
    appearanceSettings={DEFAULT_CHARACTER_APPEARANCE} selectedMapId="100000000" onAppearanceSettingsChange={vi.fn()}
    onSelectedMapIdChange={vi.fn()} onResetMapScene={vi.fn()} />));
  const icon = slot('目前機器人')!;
  act(() => icon.dispatchEvent(new MouseEvent('mouseover', { bubbles: true })));
  const first = tooltip().querySelector<HTMLButtonElement>('[aria-label="機器人預設 1"]')!;
  expect(first.hasAttribute('data-no-glass')).toBe(true);
  expect(tooltip().querySelector('[aria-label="機器人預設 2"]')).toBeNull();
  act(() => icon.dispatchEvent(new MouseEvent('mouseout', { bubbles: true, relatedTarget: first })));
  act(() => first.click());
  expect(tooltip().textContent).toContain('備用說明');
  act(() => first.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })));
  expect(tooltip()).toBeNull();
});

it('passes the android response through the dashboard and switches its own presets without leaking live equipment', async () => {
  const active = {
    android_name: '二號機器人', android_icon: '/two.png', android_description: '機器人說明', android_nickname: '小熊',
    android_gender: '女', android_grade: '9', android_shop_usable_flag: '1', android_non_humanoid_flag: '0', android_ear_sensor_clip_flag: '1',
    android_hair: { hair_name: '長髮', base_color: '黑', mix_color: '紅', mix_rate: '35' },
    android_face: { face_name: '笑臉', base_color: '藍', mix_color: '綠', mix_rate: '45' },
    android_skin: { skin_name: '白皙', color_style: '玫瑰', hue: 22, saturation: 10, brightness: 5 },
  };
  const data: DashboardData = {
    ocid: 'test', lastUpdated: '', equipment,
    basic: {
      character_name: '測試', character_class: '英雄', character_level: 300, character_exp: 0, world_name: '測試世界',
      character_gender: '男', character_class_level: '6', character_guild_name: '', character_image: '', character_exp_rate: '10',
    },
    ability: { date: null, ability_grade: '', ability_info: [], remain_fame: null },
    hyperStat: { character_class: '英雄', hyper_stat_preset_1: [] },
    linkSkill: { character_link_skill: [], character_owned_link_skill: null },
    stat: { date: null, character_class: '英雄', remain_ap: null, final_stat: [] },
    androidEquipment: {
      ...active, date: null, preset_no: 2,
      android_preset_1: { android_name: '一號機器人', android_icon: '/one.png', android_description: '一號說明' },
      android_preset_2: active,
      android_preset_3: { android_name: '三號機器人', android_icon: '/three.png', android_description: '三號說明' },
      android_cash_item_equipment: [{ ...cash('小熊帽'), cash_item_option: [{ option_type: '幸運', option_value: '+3' }] }],
    },
  };
  await act(async () => root.render(<MainDashboard data={data} apiKey="" loading={false} isScanningBest={false}
    getStatVal={() => 1} detailedStats={[]} onSelectCharacter={vi.fn()} />));
  expect(slot('二號機器人')).toBeTruthy();
  act(() => slot('二號機器人')!.click());
  for (const text of ['機器人說明', '小熊', '等級9', '性別女', '長髮 黑', '混染 紅 35%', '笑臉 藍', '混染 綠 45%',
    '白皙 玫瑰', '色相 22', '商店功能可使用', '耳朵感應器夾已套用', '非人形否', '帽子小熊帽', '幸運 +3']) {
    expect(tooltip().textContent).toContain(text);
  }
  expect(tooltip().querySelector('img[src="/cash.png"]')).toBeTruthy();
  click('[aria-label="機器人預設 3"]');
  expect(tooltip().textContent).toContain('三號說明');
  expect(tooltip().textContent).not.toContain('小熊帽');
  click('[aria-label="機器人預設 1"]');
  expect(slot('一號機器人')).toBeTruthy();
  click('[aria-label="機器人預設 2"]');
  expect(tooltip().textContent).toContain('小熊帽');
  click('[aria-label="裝備預設切換"] [title="預設 3"]');
  expect(slot('二號機器人')).toBeTruthy();
});

it('distinguishes active, next and later set tiers, falling back to legacy active effects', () => {
  const item = gear('帽子', '永恆帽子');
  const active = { set_count: 2, set_option: '全屬性 +10' };
  const full = [active, { set_count: 5, set_option: '攻擊力 +50' },
    { set_count: 3, set_option: '攻擊力 +20' }, { set_count: 3, set_option: '魔法攻擊力 +20' }];
  const renderSet = (tiers?: typeof full) => act(() => root.render(<EquipmentTooltip item={item} showSetEffect
    setEffect={{ date: '', set_effect: [{ set_name: '永恆套裝', total_set_count: 2, set_effect_info: [active], set_option_full: tiers }] }} />));
  renderSet(full);
  expect(app.textContent).toContain('2 件套裝效果已生效全屬性 +10');
  expect(app.textContent).toContain('3 件套裝效果下一階 · 還差 1 件攻擊力 +20\n魔法攻擊力 +20');
  expect(app.textContent).toContain('5 件套裝效果未達成攻擊力 +50');
  renderSet();
  expect(app.textContent).toContain('2 件套裝效果已生效全屬性 +10');
  expect(app.textContent).not.toContain('下一階');
});
