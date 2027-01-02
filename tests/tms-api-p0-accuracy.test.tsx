// @vitest-environment jsdom
import { resolve } from 'node:path';
import React, { act } from 'react';
import { build } from 'vite';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import CharacterDetails from '../.vitepress/theme/maplestory/components/CharacterDetails';
import LinkSkillPanel from '../.vitepress/theme/maplestory/components/LinkSkillPanel';
import { createCalculatorProfile } from '../.vitepress/theme/maplestory/calculator/mapleCombatCalculator';
import { analyzeCharacter } from '../.vitepress/theme/maplestory/services/geminiService';
import { getHyperStatPreset, getStatBreakdown, matchLinkSkillPreset } from '../.vitepress/theme/maplestory/services/statCalculator';
import type { DashboardData, LinkSkill } from '../.vitepress/theme/maplestory/types';

vi.mock('../.vitepress/theme/maplestory/components/Familiar', () => ({ default: () => null }));

const { createRoot } = await vi.importActual<{
  createRoot(host: Element): { render(node: React.ReactNode): void; unmount(): void };
}>('react-dom/client');

const data: DashboardData = {
  ocid: 'accuracy', lastUpdated: '2027-01-01',
  basic: {
    character_name: '測試角色', character_class: '英雄', character_level: 280,
    character_gender: '男', character_class_level: '6', world_name: '艾麗亞',
    character_guild_name: '', character_image: '', character_exp: 0, character_exp_rate: '0',
  },
  stat: { date: null, character_class: '英雄', final_stat: [], remain_ap: 0 },
  ability: { date: null, ability_grade: '', ability_info: [], remain_fame: 0 },
  equipment: { date: null, character_gender: '男', character_class: '英雄', preset_no: 1, item_equipment: [] },
  hyperStat: { character_class: '英雄', hyper_stat_preset_1: [], hyper_stat_preset_1_remain_point: 0 },
  linkSkill: { character_link_skill: [], character_owned_link_skill: null },
};

const skill = (skill_name: string, skill_level = 2): LinkSkill => ({
  skill_name, skill_level, skill_description: '', skill_effect: '', skill_icon: '',
});
const links = {
  character_link_skill: [skill('惡魔之怒'), skill('判斷')],
  character_owned_link_skill: skill('蒼刃傳授'),
  character_link_skill_preset_1: [skill('紫扇傳授')],
  character_owned_link_skill_preset_1: skill('靈魂契約'),
  character_link_skill_preset_2: [skill('判斷'), skill('惡魔之怒')],
  character_owned_link_skill_preset_2: skill('蒼刃傳授'),
  character_link_skill_preset_3: [skill('判斷'), skill('惡魔之怒', 1)],
  character_owned_link_skill_preset_3: skill('氣魄'),
};

let host: HTMLElement;
let root: ReturnType<typeof createRoot>;
beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} });
  host = document.createElement('div');
  document.body.append(host);
  root = createRoot(host);
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

function details(overrides: Partial<DashboardData>) {
  act(() => root.render(<CharacterDetails data={{ ...data, ...overrides }} apiKey="" />));
}

function clickTab(group: string, text: string) {
  const tabs = host.querySelectorAll<HTMLButtonElement>(`[aria-label="${group}"] [role="tab"]`);
  const button = [...tabs].find(tab => tab.textContent?.startsWith(text));
  expect(button, `${group} / ${text}`).toBeDefined();
  act(() => button!.click());
}

describe('TMS 極限屬性', () => {
  it.each(['2', 2])('使用 use_preset_no %j 進行顯示、拆解與 AI 分析，保留 0 點', async use_preset_no => {
    const hyperStat = {
      ...data.hyperStat, use_preset_no, preset_no: 1, use_available_hyper_stat: 123,
      hyper_stat_preset_1: [{ stat_type: '力量', stat_point: 4, stat_level: 2, stat_increase: 'STR +60' }],
      hyper_stat_preset_1_remain_point: 119,
      hyper_stat_preset_2: [{ stat_type: '首領', stat_point: 67, stat_level: 8, stat_increase: 'BOSS傷害 +24%' }],
      hyper_stat_preset_2_remain_point: 0,
    };
    details({ hyperStat });
    expect(host.textContent).toContain('可用點數 123');
    expect(host.textContent).toContain('預設 2 剩餘點數 0');
    expect(host.textContent).toContain('已分配 67 點');
    expect(host.textContent).toContain('BOSS傷害 +24%');
    const current = { ...data, hyperStat };
    expect(getStatBreakdown(current, 'BOSS怪物傷害')!.sections[0].items)
      .toContainEqual({ label: '極限屬性', value: '24%' });
    clickTab('極限屬性 (Hyper Stats) 預設切換', '1');
    expect(host.textContent).toContain('預設 1 剩餘點數 119');
    expect(host.textContent).toContain('STR +60');

    const send = vi.fn(async (_url: string, _init: RequestInit) => Response.json({ output_text: 'ok' }));
    vi.stubGlobal('fetch', send);
    await analyzeCharacter(current, {} as Parameters<typeof analyzeCharacter>[1], '', 'test-only',
      { apiKey: '', baseUrl: '', model: '' }, 'openai:test-model:standard');
    const prompt = JSON.parse(String(send.mock.calls[0][1].body)).input;
    expect(prompt).toContain('"hyperStatPoints":0');
    expect(prompt).toContain('"hyperStatPreset":2');
    expect(prompt).toContain('BOSS傷害 +24%');
    expect(prompt).not.toContain('STR +60');
  });

  it('相容舊版 preset_no，缺省時才使用第一組', () => {
    expect(getHyperStatPreset({ ...data.hyperStat, preset_no: '3', hyper_stat_preset_3_remain_point: 32 }))
      .toMatchObject({ activePresetNo: 3, remainPoints: 32 });
    expect(getHyperStatPreset(data.hyperStat).presetNo).toBe(1);
  });
});

describe('TMS 傳授技能', () => {
  it('兩個畫面都比對名稱、等級和自身技能，切換時更新自身技能與總和', () => {
    const current = { ...data, linkSkill: links };
    act(() => root.render(<><CharacterDetails data={current} apiKey="" /><LinkSkillPanel data={current} /></>));
    const section = host.querySelector('.maple-link-section')!;
    const panel = host.querySelector('[aria-label="傳授技能配置"]')!;
    const linkTabs = section.querySelectorAll<HTMLButtonElement>('[aria-label="連結技能預設切換"] [role="tab"]');
    expect([...linkTabs].map(tab => tab.textContent?.trim())).toEqual(['0', '1', '2', '3']);
    expect(linkTabs[2].querySelector('.maple-tab-live')).not.toBeNull();
    expect(linkTabs[0].querySelector('.maple-tab-live')).toBeNull();
    expect(section.textContent).toContain('BOSS 傷害+15%');
    expect(panel.textContent).toContain('使用中預設 2');
    expect(getStatBreakdown(current, 'BOSS怪物傷害')!.sections[0].items)
      .toContainEqual({ label: '傳授技能', value: '15%' });
    for (const group of ['連結技能預設切換', '傳授技能預設切換']) clickTab(group, '1');
    expect(section.textContent).toContain('靈魂契約');
    expect(section.textContent).not.toContain('BOSS 傷害');
    expect(panel.querySelector('[aria-label="自身持有傳授"]')?.textContent).toContain('靈魂契約');
    expect(panel.querySelector('[aria-label="預設差異比對"]')?.textContent).toContain('蒼刃傳授');
    clickTab('連結技能預設切換', '0');
    expect(section.textContent).toContain('蒼刃傳授');
    expect(section.textContent).not.toContain('靈魂契約');
  });

  it('目前生效清單不同或空白時不誤套預設 1，同組重複也不猜編號', () => {
    const linkSkill = { ...links, preset_no: 1, character_link_skill: [skill('滲透')] };
    const current = { ...data, linkSkill };
    act(() => root.render(<><CharacterDetails data={current} apiKey="" /><LinkSkillPanel data={current} /></>));
    const linkTabs = host.querySelectorAll<HTMLButtonElement>('[aria-label="連結技能預設切換"] [role="tab"]');
    expect(linkTabs[0].querySelector('.maple-tab-live')).not.toBeNull();
    expect(linkTabs[1].querySelector('.maple-tab-live')).toBeNull();
    expect(host.textContent).toContain('目前生效');
    expect(host.textContent).not.toContain('使用中');
    expect(host.textContent).not.toContain('紫扇傳授');
    expect(host.querySelectorAll('.maple-rs-link-name')[1].textContent).toBe('滲透');
    clickTab('傳授技能預設切換', '1');
    expect(host.textContent).toContain('目前生效 → 預設 1');
    details({ linkSkill: { ...linkSkill, character_link_skill: [] } });
    expect(host.textContent).not.toContain('紫扇傳授');
    expect(matchLinkSkillPreset({ ...links, character_owned_link_skill_preset_2: skill('不同的自身傳授') })).toBeUndefined();
    expect(matchLinkSkillPreset({ ...links, character_link_skill_preset_3: links.character_link_skill,
      character_owned_link_skill_preset_3: links.character_owned_link_skill })).toBeUndefined();
  });

  it('工具頁按需取得資料時保留預設 3 的自身技能', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => Response.json(links)));
    await act(async () => root.render(<LinkSkillPanel data={data} />));
    clickTab('傳授技能預設切換', '3');
    expect(host.querySelector('[aria-label="自身持有傳授"]')?.textContent).toContain('氣魄');
  });

  it('MapleCombat 自動帶入生效清單與自身技能，不讀第一組', async () => {
    // 與既有 MapleCombat 測試相同，在記憶體內載入實際別名及增益表。
    const dir = resolve('.vitepress/theme/maplestory/maplecombat-full');
    const result = await build({
      configFile: false, logLevel: 'error', publicDir: false,
      resolve: { alias: { '@maplecombat': dir } },
      build: { write: false, lib: { entry: resolve(dir, 'autoFill.ts'), name: 'calculator', formats: ['iife'] } },
    });
    const bundle = Array.isArray(result) ? result[0] : result;
    if (!('output' in bundle)) throw new Error('找不到 MapleCombat 測試模組');
    const calc: typeof import('../.vitepress/theme/maplestory/maplecombat-full/autoFill') =
      new Function(bundle.output[0].code + '\nreturn calculator')();
    const { autoFilledBuffIds } = calc.createMapleCombatAutoFill({ ...data, linkSkill: links });
    expect(autoFilledBuffIds).toContain('pass:惡魔之怒');
    expect(autoFilledBuffIds).toContain('pass:蒼刃傳授');
    expect(autoFilledBuffIds).not.toContain('pass:紫扇傳授');
    expect(autoFilledBuffIds).not.toContain('pass:靈魂契約');
  }, 20000);
});

it('列出三隻寵物各階雙數值、舊欄名與裝備外型，略過未開放的空階段', () => {
  details({ petEquipment: {
    date: data.lastUpdated, pet_1_name: '一號', pet_2_name: '二號', pet_3_name: '三號',
    pet_1_potential: [
      { potential_step: '1', potential_type: '物理攻擊力', potential_increase1: '+8', potential_increase2: '+9' },
      { potential_step: '2' },
      { potential_step: '3', potential_type: '魔力', potential_increase_1: '+11', potential_increase_2: '+12' },
    ],
    pet_2_potential: [{ potential_step: '1', potential_type: '防禦力', potential_increase1: '+13', potential_increase_2: '+14' }],
    pet_3_potential: [{ potential_step: '1', potential_type: '爆擊率', potential_increase1: '5%', potential_increase2: '6%' }],
    pet_3_equipment: { item_name: '蝴蝶結', item_icon: '/bow.png', item_description: '', item_shape: '白雪', item_shape_icon: '/snow.png' },
  } });
  const pets = host.querySelectorAll('.maple-rs-pet-item');
  expect(pets).toHaveLength(3);
  expect(pets[0].textContent).toContain('寵物強化');
  expect(pets[0].textContent).not.toContain('寵物潛能');
  expect(pets[0].textContent).toContain('1 階物理攻擊力 +8 / +9');
  expect(pets[0].textContent).not.toContain('2 階');
  expect(pets[0].textContent).toContain('3 階魔力 +11 / +12');
  expect(pets[1].textContent).toContain('防禦力 +13 / +14');
  expect(pets[2].textContent).toContain('爆擊率 +5% / +6%');
  expect(pets[2].querySelector('img[alt="白雪"]')?.getAttribute('src')).toBe('/snow.png');
  expect(pets[2].textContent).toContain('裝備外型：白雪');
});

it('正確格式化台版寵物強化百分比、平值與尚未強化狀態', () => {
  details({ petEquipment: {
    date: data.lastUpdated,
    pet_1_name: '神寵一號',
    pet_2_name: '神寵二號',
    pet_1_potential: [
      { potential_step: '1', potential_type: '全屬性', potential_increase1: '12' },
      { potential_step: '2', potential_type: 'BOSS怪物傷害', potential_increase1: '8' },
      { potential_step: '3', potential_type: '經驗值獲得量', potential_increase1: '+8%%' },
    ],
    pet_2_potential: [],
  } });
  const pets = host.querySelectorAll('.maple-rs-pet-item');
  expect(pets).toHaveLength(2);
  expect(pets[0].textContent).toContain('寵物強化');
  expect(pets[0].textContent).toContain('1 階全屬性 +12');
  expect(pets[0].textContent).toContain('2 階BOSS怪物傷害 +8%');
  expect(pets[0].textContent).toContain('3 階經驗值獲得量 +8%');
  expect(pets[1].textContent).toContain('寵物強化');
  expect(pets[1].textContent).toContain('尚未強化');
  expect(pets[1].textContent).not.toContain('無寵物潛能資料');
});

it('三隻寵物同類型強化自動依台版公式還原 1/2/3 階並累加總和', () => {
  details({ petEquipment: {
    date: data.lastUpdated,
    pet_1_name: '蕭公',
    pet_2_name: '菇菇寶貝',
    pet_3_name: '迷你綠水靈',
    pet_1_potential: [{ potential_step: '3', potential_type: 'BOSS怪物傷害', potential_increase1: '8' }],
    pet_2_potential: [{ potential_step: '3', potential_type: 'BOSS怪物傷害', potential_increase1: '8' }],
    pet_3_potential: [{ potential_step: '3', potential_type: 'BOSS怪物傷害', potential_increase1: '8' }],
  } });
  const pets = host.querySelectorAll('.maple-rs-pet-item');
  expect(pets).toHaveLength(3);
  expect(pets[0].textContent).toContain('1 階BOSS怪物傷害 +5%');
  expect(pets[1].textContent).toContain('2 階BOSS怪物傷害 +7%');
  expect(pets[2].textContent).toContain('3 階BOSS怪物傷害 +8%');
  const summary = host.querySelector('.maple-rs-pet-summary');
  expect(summary?.textContent).toContain('BOSS怪物傷害');
  expect(summary?.textContent).toContain('+20%');
  expect(summary?.textContent).toContain('(5% + 7% + 8%)');
});

it('保留全部神器效果原文、等級與未識別項目，依旗標判讀過期，顯示冠軍個人徽章', () => {
  const effects = [
    '傷害增加 15%', '冷卻時間未套用機率增加 7.5%', '終極攻擊類技能傷害增加 30%',
    '加持持續時間增加 20%', '無視防禦率增加 20%', '道具掉落率增加 12%', '新增效果 8.5%',
  ];
  const crystal = { name: '水晶', level: 4, date_expire: null, crystal_option_name_1: '傷害', crystal_option_name_2: '', crystal_option_name_3: '' };
  const champ = {
    champion_slot: 2, champion_class: '英雄', champion_grade: 'S', champion_name: '冠軍',
    character_image: '/character.png', champion_level: 280, champion_badge_info: [{ stat: '全屬性 +12' }, { stat: '爆擊傷害 +1%' }],
  };
  details({
    union: { date: null, union_level: 9000, union_grade: '聯盟', union_artifact_exp: 850, union_artifact_point: 0 },
    unionArtifact: {
      date: data.lastUpdated, union_artifact_remain_ap: 0, union_artifact_level: 50,
      union_artifact_effect: effects.map(name => ({ name, level: 7 })),
      union_artifact_crystal: [
        { ...crystal, validity_flag: '0', date_expire: '2001-01-01T00:00:00+08:00' },
        { ...crystal, validity_flag: '1', date_expire: '2099-01-01T00:00:00+08:00' },
        crystal,
      ],
    },
    unionChampion: { date: data.lastUpdated, union_champion: [champ], champion_badge_total_info: [] },
  });
  expect([...host.querySelectorAll('.maple-rs-stat-row')].map(row => row.textContent)).toEqual(effects.map(effect => effect + 'Lv.7'));
  const crystals = host.querySelectorAll('.maple-rs-crystal-item');
  expect(crystals[0].classList.contains('is-inactive')).toBe(false);
  expect(crystals[1].textContent).toContain('Lv.4 已過期');
  expect(crystals[1].classList.contains('is-inactive')).toBe(true);
  expect(crystals[2].classList.contains('is-inactive')).toBe(false);
  expect(crystals[3].textContent).toContain('未啟用');
  expect(host.textContent).toContain('神器經驗值 850');
  expect(host.textContent).toContain('神器點數 0');
  const card = host.querySelector('.maple-champion-card')!;
  expect(card.textContent).toContain('欄位 2');
  expect(card.textContent).not.toContain('全屬性 +12');
  const flagTitles = [...card.querySelectorAll<HTMLButtonElement>('.maple-champion-flag-btn')].map(b => b.title);
  expect(flagTitles.join(' ')).toContain('全屬性 +12');
  expect(flagTitles.join(' ')).toContain('爆擊傷害 +1%');
});

it('HEXA 傷害增加主、副屬性套用不同係數，切換各核心儲存預設時重算總和', () => {
  const core = {
    slot_id: '0', stat_grade: 10, main_stat_name: '傷害增加', main_stat_level: 5,
    sub_stat_name_1: '攻擊力', sub_stat_level_1: 3, sub_stat_name_2: '無視防禦率', sub_stat_level_2: 2,
  };
  details({ hexaMatrixStat: {
    date: data.lastUpdated, character_class: '英雄',
    character_hexa_stat_core: [core],
    character_hexa_stat_core_2: [{ ...core, main_stat_name: 'STR', sub_stat_name_1: '傷害增加' }],
    character_hexa_stat_core_3: [{ ...core, main_stat_name: '傷害', sub_stat_name_2: 'Damage' }],
    preset_hexa_stat_core: [{ ...core, main_stat_name: 'DEX' }, { ...core, main_stat_name: 'LUK' }],
    preset_hexa_stat_core_2: [{ ...core, main_stat_name: 'INT' }],
    preset_hexa_stat_core_3: [{ ...core, main_stat_name: '爆擊傷害' }],
  } });
  const stats = host.querySelector('.maple-hexa-stats')!;
  const summary = () => stats.querySelector('.maple-rs-stat-grid')?.textContent;
  expect(stats.querySelector('.is-main .maple-rs-hexa-row-val')?.textContent).toBe('+4.50%');
  expect(stats.querySelectorAll('.maple-hexa-core')[1].textContent).toContain('傷害增加+2.25%');
  expect(summary()).toContain('傷害增加+12.75%');
  clickTab('HEXA 屬性預設切換', '1');
  for (const text of ['DEX+600', 'INT+600', '爆擊傷害+2.10%']) expect(summary()).toContain(text);
  expect(summary()).not.toContain('傷害增加');
  clickTab('HEXA 屬性預設切換', '2');
  expect(summary()).toContain('LUK+600');
  expect(stats.querySelectorAll('.maple-hexa-core')).toHaveLength(1);
  clickTab('HEXA 屬性預設切換', '0');
  expect(summary()).toContain('傷害增加+12.75%');
});

it('只展示下一個未達套裝門檻，列出 V 核心詳情與 HEXA 關聯技能 ID', () => {
  const equipped = { set_count: 2, set_option: '攻擊力 +10' };
  const cores = ['技能核心', '強化核心', '特殊核心'].map((v_core_type, n) => ({
    slot_id: String(n), slot_level: n * 2, v_core_name: '核心' + n, v_core_type, v_core_level: 15,
    v_core_skill_1: n === 1 ? '突進' : '', v_core_skill_2: n === 1 ? '斬擊' : '', v_core_skill_3: n === 1 ? '反擊' : '',
  }));
  const vMatrix = { date: data.lastUpdated, character_v_core_equipment: cores, character_v_matrix_remain_slot_upgrade_point: 0 };
  details({
    setEffect: { date: data.lastUpdated, set_effect: [{
      set_name: '測試套裝', total_set_count: 3, set_effect_info: [equipped],
      set_option_full: [equipped, { set_count: 7, set_option: '終極門檻' }, { set_count: 5, set_option: '全屬性 +20' }],
    }] },
    vMatrix,
    hexaMatrix: { date: data.lastUpdated, character_hexa_core_equipment: [{
      hexa_core_name: '起源', hexa_core_level: 15, hexa_core_type: '技能核心',
      linked_skill: [{ hexa_skill_id: '123' }, { hexa_skill_id: '456' }],
    }] },
  });
  const set = host.querySelector('.maple-rs-set-group')!;
  expect(set.querySelectorAll('.maple-rs-set-line')).toHaveLength(2);
  expect(set.textContent).toContain('2件攻擊力 +10');
  expect(set.textContent).toContain('5件下一階（還差 2 件） 全屬性 +20');
  expect(set.textContent).not.toContain('終極門檻');
  for (const line of ['技能核心 · 欄位強化 +0', '強化核心 · 欄位強化 +2', '特殊核心 · 欄位強化 +4',
    '強化技能 突進、斬擊、反擊', '剩餘欄位強化點數 0', '關聯技能 ID 123、456']) expect(host.textContent).toContain(line);
  expect(cores[0].slot_id).toBe('0');
  expect(host.querySelectorAll('.maple-core-toggle[data-no-glass]')).toHaveLength(2);
});

describe('羈絆萌獸使用已折算的 option_value', () => {
  const familiar = {
    familiar_link_slot: ['1', '2', '3', 'vip'].map(slot_id => ({ slot_id, active_flag: String(slot_id !== '3') })),
    familiar_info: [
      { slot_id: '1', summoned_flag: 'false', option: [
        { option_name: '最終傷害%', option_value: '2' }, { option_name: '物理攻擊力%', option_value: '4' },
        { option_name: '魔法攻擊力%', option_value: '2' }, { option_name: '物理攻擊力', option_value: '4' },
      ] },
      { slot_id: '2', summoned_flag: 'true', option: [
        { option_name: '最終傷害', option_value: '+20%' }, { option_name: '攻擊力', option_value: '+14%' },
      ] },
      { slot_id: 'vip', summoned_flag: 'false', familiar_special_flag: 'true', option: [
        { option_name: '最終傷害', option_value: '2.5' }, { option_name: '攻擊力/魔力%', option_value: '5' },
      ] },
      { slot_id: '3', summoned_flag: 'false', option: [
        { option_name: '最終傷害%', option_value: '10' }, { option_name: '攻擊力%', option_value: '5' },
      ] },
    ],
  };

  it('加總傳說與傲天羈絆，保留召喚數值且排除未啟用插槽、固定攻擊力', () => {
    const hero = createCalculatorProfile({ ...data, familiar });
    expect(hero.familiarFinalDamageSources).toEqual([2, 20, 2.5]);
    expect(hero.familiarFinalDamageEquivalent).toBeCloseTo(24.5);
    expect(hero.familiarAttackPercent).toBe(23);
    const mage = createCalculatorProfile({ ...data, basic: { ...data.basic, character_class: '主教' }, familiar });
    expect(mage.familiarAttackPercent).toBe(7);
  });

  it('以隔離的 API 和檔案系統執行雷達產生器，與角色戰力計算一致', async () => {
    const jobs = ['英雄', '主教'];
    vi.stubEnv('NEXON_API_KEY', 'test-only');
    vi.stubEnv('RADAR_MIN_SOURCE_COUNT', '1');
    vi.stubEnv('RADAR_SAMPLES_PER_JOB', '10');
    vi.stubGlobal('fetch', vi.fn(async (url: string) => {
      if (url.endsWith('/api/radar/candidates')) return Response.json({
        schemaVersion: 1, sourceCount: 2, sampledSourceCount: 2, minimumLevel: 260, samplesPerJob: 10,
        jobs: jobs.map(job => ({ job, sourceCount: 1, sampledCount: 1 })),
        candidates: jobs.map(jobName => ({ ocid: jobName, characterName: jobName, jobName, level: 280 })),
      });
      return Response.json(url.includes('/character/familiar?') ? familiar : {});
    }));
    const writeFileSync = vi.fn();
    vi.doMock('node:fs', () => ({ default: {
      existsSync: () => false, readFileSync: () => 'null', mkdirSync: vi.fn(), writeFileSync, renameSync: vi.fn(),
    } }));
    await import('../scripts/generate-tms-radar-reference.mjs');
    vi.doUnmock('node:fs');
    const reference = JSON.parse(writeFileSync.mock.calls.find(([file]) => file.endsWith('tmsRadarReference.json'))![1]);
    expect(reference.jobs.英雄.attackPercent).toEqual([23]);
    expect(reference.jobs.主教.attackPercent).toEqual([7]);
  });
});
