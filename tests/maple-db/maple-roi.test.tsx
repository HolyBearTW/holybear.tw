// @vitest-environment jsdom
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import CharacterCalculatorModal from '../../.vitepress/theme/maplestory/components/CharacterCalculatorModal';
import {
  calculateProjection,
  createCalculatorProfile,
  EMPTY_ADJUSTMENT,
  type CalculatorAdjustment,
} from '../../.vitepress/theme/maplestory/calculator/mapleCombatCalculator';
import type { DashboardData } from '../../.vitepress/theme/maplestory/types';

beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} });
});

vi.mock('../../.vitepress/theme/maplestory/components/FullMapleCombatEmbed', async () => {
  const ReactModule = await import('react');
  return {
    default: ReactModule.forwardRef(function MockFullMapleCombatEmbed() {
      return ReactModule.createElement('div', { 'data-testid': 'full-maple-combat-embed' });
    }),
  };
});

const CHARACTER_NAME = '效益測試角';
const STORAGE_KEY = `maple_calculator_scenarios_${CHARACTER_NAME}`;
const LAST_UPDATED = '2026-12-21';

afterEach(() => {
  vi.unstubAllGlobals();
  localStorage.clear();
  document.body.replaceChildren();
  document.body.style.overflow = '';
});

function makeData(overrides: {
  combatPower?: string;
  stats?: Array<{ stat_name: string; stat_value: string }>;
} = {}): DashboardData {
  return {
    ocid: 'roi-test',
    lastUpdated: LAST_UPDATED,
    basic: {
      character_name: CHARACTER_NAME,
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
      final_stat: overrides.stats ?? [
        { stat_name: '戰鬥力', stat_value: overrides.combatPower ?? '100000' },
        { stat_name: 'STR', stat_value: '12000' },
        { stat_name: 'DEX', stat_value: '2500' },
        { stat_name: '攻擊力', stat_value: '1800' },
        { stat_name: '傷害', stat_value: '40' },
        { stat_name: 'BOSS怪物傷害', stat_value: '320' },
        { stat_name: '爆擊傷害', stat_value: '55' },
        { stat_name: '最終傷害', stat_value: '10' },
        { stat_name: '無視防禦率', stat_value: '92' },
      ],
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
  };
}

function makeZeroBaselineData(): DashboardData {
  return makeData({
    stats: [
      { stat_name: '戰鬥力', stat_value: '0' },
      { stat_name: 'STR', stat_value: '0' },
      { stat_name: 'DEX', stat_value: '0' },
      { stat_name: '攻擊力', stat_value: '0' },
      { stat_name: '傷害', stat_value: '0' },
      { stat_name: 'BOSS怪物傷害', stat_value: '0' },
      { stat_name: '爆擊傷害', stat_value: '0' },
      { stat_name: '最終傷害', stat_value: '0' },
      { stat_name: '無視防禦率', stat_value: '0' },
    ],
  });
}

function adjustment(partial: Partial<CalculatorAdjustment> = {}): CalculatorAdjustment {
  return { ...EMPTY_ADJUSTMENT, ...partial };
}

function scenario(partial: {
  id: string;
  name?: string;
  adjustment?: CalculatorAdjustment;
  projectedPower?: number;
  costHundredMillion?: unknown;
}) {
  const item: Record<string, unknown> = {
    id: partial.id,
    name: partial.name ?? partial.id,
    adjustment: partial.adjustment ?? adjustment({ bossDamage: 10 }),
    projectedPower: partial.projectedPower ?? 110000,
  };
  if ('costHundredMillion' in partial) item.costHundredMillion = partial.costHundredMillion;
  return item;
}

function seedScenarios(items: unknown) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
}

function readStoredScenarios(): Array<Record<string, unknown>> {
  return JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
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

function clickByText(label: string) {
  const button = Array.from(document.body.querySelectorAll('button'))
    .find((item) => item.textContent?.trim() === label);
  if (!button) throw new Error(`找不到按鈕：${label}`);
  button.click();
}

async function openAdjustTab(data: DashboardData = makeData()) {
  const mounted = await mount(<CharacterCalculatorModal data={data} onClose={() => {}} />);
  await act(async () => { clickByText('數值模擬'); });
  return mounted;
}

function scenarioArticles() {
  return Array.from(document.body.querySelectorAll('article'));
}

function scenarioNames() {
  return scenarioArticles().map((article) => (
    article.querySelector<HTMLInputElement>('input[type="text"]')?.value ?? ''
  ));
}

function efficiencyText(article: Element) {
  const label = Array.from(article.querySelectorAll('div'))
    .find((node) => node.textContent === '每億楓幣戰力提升');
  return label?.nextElementSibling?.textContent?.trim() ?? '';
}

function deltaText(article: Element) {
  const label = Array.from(article.querySelectorAll('div'))
    .find((node) => node.textContent === '戰力提升');
  return label?.nextElementSibling?.textContent?.trim() ?? '';
}

function percentText(article: Element) {
  const label = Array.from(article.querySelectorAll('div'))
    .find((node) => node.textContent === '戰力提升');
  return label?.nextElementSibling?.nextElementSibling?.textContent?.trim() ?? '';
}

function crownedArticle() {
  return scenarioArticles().find((article) => (
    Array.from(article.querySelectorAll('span')).some((span) => span.textContent?.includes('每億楓幣效益最高'))
  )) ?? null;
}

async function setInputValue(input: HTMLInputElement, value: string) {
  await act(async () => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, value);
    input.dispatchEvent(new Event('input', { bubbles: true }));
    input.dispatchEvent(new Event('change', { bubbles: true }));
  });
}

function formatEfficiency(value: number): string {
  if (value >= 100) return Math.round(value).toLocaleString();
  return value.toLocaleString(undefined, { maximumFractionDigits: value < 10 ? 2 : 1 });
}

function assertNoInvalidNumbers() {
  const text = document.body.textContent ?? '';
  expect(text).not.toMatch(/NaN|Infinity|-Infinity/);
}

describe('數值模擬投資效益分析', () => {
  it('舊格式存檔可讀取，並過濾負成本、NaN、Infinity、重複 id 與缺欄位', async () => {
    seedScenarios([
      scenario({ id: 'legacy-ok', name: '舊方案', adjustment: adjustment({ bossDamage: 20 }) }),
      scenario({ id: 'neg-cost', name: '負成本', costHundredMillion: -8 }),
      scenario({ id: 'nan-cost', name: 'NaN成本', costHundredMillion: Number.NaN }),
      scenario({ id: 'inf-cost', name: '無限成本', costHundredMillion: Number.POSITIVE_INFINITY }),
      scenario({ id: 'legacy-ok', name: '重複方案', adjustment: adjustment({ damage: 5 }) }),
      { id: '', name: '空 id', adjustment: adjustment({ bossDamage: 1 }), projectedPower: 1 },
      { name: '缺 id', adjustment: adjustment({ bossDamage: 1 }), projectedPower: 1 },
      { id: 'missing-adjust', name: '缺調整' },
      { id: 'bad-adjust', name: '壞調整', adjustment: 'nope', projectedPower: 1 },
      null,
      'skip-me',
      scenario({ id: 'valid-cost', name: '有效成本', costHundredMillion: 4 }),
      scenario({ id: 'string-cost', name: '字串成本', costHundredMillion: '2.5' }),
    ]);

    const { container, root } = await openAdjustTab();
    expect(document.body.textContent).toContain('方案比較與投資效益');
    expect(scenarioNames()).toEqual(['舊方案', '負成本', 'NaN成本', '無限成本', '有效成本', '字串成本']);
    expect(document.body.textContent).toContain('6 / 12');
    expect(document.body.textContent).not.toContain('重複方案');
    expect(document.body.textContent).not.toContain('缺調整');

    const articles = scenarioArticles();
    expect(articles[0].querySelector<HTMLInputElement>('input[type="number"]')?.value).toBe('');
    expect(efficiencyText(articles[0])).toBe('—');
    expect(articles[1].querySelector<HTMLInputElement>('input[type="number"]')?.value).toBe('');
    expect(articles[4].querySelector<HTMLInputElement>('input[type="number"]')?.value).toBe('4');
    expect(articles[5].querySelector<HTMLInputElement>('input[type="number"]')?.value).toBe('2.5');
    assertNoInvalidNumbers();
    await unmount(root, container);
  });

  it('讀取與再儲存都會把方案截斷至 12 筆', async () => {
    seedScenarios(Array.from({ length: 15 }, (_, index) => scenario({
      id: `saved-${index + 1}`,
      name: `方案 ${index + 1}`,
      adjustment: adjustment({ bossDamage: index + 1 }),
    })));

    const first = await openAdjustTab();
    expect(document.body.textContent).toContain('12 / 12');
    expect(scenarioNames()).toEqual(Array.from({ length: 12 }, (_, index) => `方案 ${index + 1}`));
    await unmount(first.root, first.container);

    localStorage.clear();
    const second = await openAdjustTab();
    const damageInput = document.body.querySelector<HTMLInputElement>('input[aria-label="BOSS 傷害差值"]');
    expect(damageInput).toBeTruthy();
    await setInputValue(damageInput!, '15');
    for (let index = 0; index < 13; index += 1) {
      await act(async () => { clickByText('儲存方案'); });
    }
    expect(document.body.textContent).toContain('12 / 12');
    expect(scenarioArticles()).toHaveLength(12);
    expect(readStoredScenarios()).toHaveLength(12);
    await unmount(second.root, second.container);
  });

  it('編輯方案名稱與預估花費會寫回 localStorage 並更新每億楓幣戰力提升', async () => {
    const data = makeData();
    const profile = createCalculatorProfile(data);
    const savedAdjustment = adjustment({ bossDamage: 30 });
    const projection = calculateProjection(profile, savedAdjustment);
    seedScenarios([
      scenario({
        id: 'edit-me',
        name: '待改名',
        adjustment: savedAdjustment,
        projectedPower: projection.projectedPower,
      }),
    ]);

    const { container, root } = await openAdjustTab(data);
    const article = scenarioArticles()[0];
    const nameInput = article.querySelector<HTMLInputElement>('input[type="text"]')!;
    const costInput = article.querySelector<HTMLInputElement>('input[type="number"]')!;

    await setInputValue(nameInput, '換武器');
    await setInputValue(costInput, '5');

    const stored = readStoredScenarios();
    expect(stored).toHaveLength(1);
    expect(stored[0].name).toBe('換武器');
    expect(stored[0].costHundredMillion).toBe(5);

    const expected = projection.difference / 5;
    expect(efficiencyText(scenarioArticles()[0])).toBe(`+${formatEfficiency(expected)}`);
    expect(scenarioArticles()[0].querySelector<HTMLInputElement>('input[type="text"]')?.value).toBe('換武器');
    expect(scenarioArticles()[0].querySelector<HTMLInputElement>('input[type="number"]')?.value).toBe('5');
    assertNoInvalidNumbers();
    await unmount(root, container);
  });

  it('成本為 0、未填或戰力提升不大於 0 時顯示破折號且不出現 NaN 或 Infinity', async () => {
    const data = makeData();
    const profile = createCalculatorProfile(data);
    const gain = adjustment({ bossDamage: 25 });
    const loss = adjustment({ bossDamage: -20 });
    seedScenarios([
      scenario({
        id: 'no-cost',
        name: '未填成本',
        adjustment: gain,
        projectedPower: calculateProjection(profile, gain).projectedPower,
      }),
      scenario({
        id: 'zero-cost',
        name: '零成本',
        adjustment: gain,
        projectedPower: calculateProjection(profile, gain).projectedPower,
        costHundredMillion: 0,
      }),
      scenario({
        id: 'no-gain',
        name: '沒提升',
        adjustment: loss,
        projectedPower: calculateProjection(profile, loss).projectedPower,
        costHundredMillion: 3,
      }),
    ]);

    const { container, root } = await openAdjustTab(data);
    const [emptyCost, zeroCost, noGain] = scenarioArticles();
    expect(efficiencyText(emptyCost)).toBe('—');
    expect(efficiencyText(zeroCost)).toBe('—');
    expect(efficiencyText(noGain)).toBe('—');
    expect(crownedArticle()).toBeNull();
    assertNoInvalidNumbers();

    const liveCost = emptyCost.querySelector<HTMLInputElement>('input[type="number"]')!;
    await setInputValue(liveCost, '0');
    expect(efficiencyText(scenarioArticles()[0])).toBe('—');
    await setInputValue(liveCost, '');
    expect(efficiencyText(scenarioArticles()[0])).toBe('—');
    assertNoInvalidNumbers();
    await unmount(root, container);
  });

  it('可切換四種排序，並以皇冠標示每億楓幣效益最高的方案', async () => {
    const data = makeData();
    const profile = createCalculatorProfile(data);
    const highDelta = adjustment({ bossDamage: 40 });
    const midDelta = adjustment({ bossDamage: 20 });
    const lowDelta = adjustment({ bossDamage: 8 });
    const highDeltaPower = calculateProjection(profile, highDelta);
    const midDeltaPower = calculateProjection(profile, midDelta);
    const lowDeltaPower = calculateProjection(profile, lowDelta);

    seedScenarios([
      scenario({
        id: 'latest-high-cost',
        name: '高提升高成本',
        adjustment: highDelta,
        projectedPower: highDeltaPower.projectedPower,
        costHundredMillion: 20,
      }),
      scenario({
        id: 'best-efficiency',
        name: '高效益',
        adjustment: midDelta,
        projectedPower: midDeltaPower.projectedPower,
        costHundredMillion: 2,
      }),
      scenario({
        id: 'cheap-low-gain',
        name: '低成本低提升',
        adjustment: lowDelta,
        projectedPower: lowDeltaPower.projectedPower,
        costHundredMillion: 1,
      }),
    ]);

    const { container, root } = await openAdjustTab(data);
    expect(scenarioNames()).toEqual(['高提升高成本', '高效益', '低成本低提升']);

    await act(async () => { clickByText('戰力提升最多'); });
    expect(scenarioNames()[0]).toBe('高提升高成本');
    expect(highDeltaPower.difference).toBeGreaterThan(midDeltaPower.difference);
    expect(midDeltaPower.difference).toBeGreaterThan(lowDeltaPower.difference);

    await act(async () => { clickByText('成本最低'); });
    expect(scenarioNames()).toEqual(['低成本低提升', '高效益', '高提升高成本']);

    const efficiencyByName = {
      高提升高成本: highDeltaPower.difference / 20,
      高效益: midDeltaPower.difference / 2,
      低成本低提升: lowDeltaPower.difference / 1,
    };
    const bestName = (Object.entries(efficiencyByName) as Array<[string, number]>)
      .sort((left, right) => right[1] - left[1])[0][0];

    await act(async () => { clickByText('每億楓幣效益最高'); });
    expect(scenarioNames()[0]).toBe(bestName);
    expect(crownedArticle()?.querySelector<HTMLInputElement>('input[type="text"]')?.value).toBe(bestName);

    await act(async () => { clickByText('最新'); });
    expect(scenarioNames()).toEqual(['高提升高成本', '高效益', '低成本低提升']);
    expect(crownedArticle()?.querySelector<HTMLInputElement>('input[type="text"]')?.value).toBe(bestName);
    await unmount(root, container);
  });

  it('基準戰力為 0 時顯示提示，且增幅與效益不會誤算', async () => {
    const data = makeZeroBaselineData();
    const profile = createCalculatorProfile(data);
    expect(calculateProjection(profile, EMPTY_ADJUSTMENT).currentPower).toBe(0);

    seedScenarios([
      scenario({
        id: 'zero-base',
        name: '零基準方案',
        adjustment: adjustment({ bossDamage: 30 }),
        projectedPower: 5000,
        costHundredMillion: 4,
      }),
    ]);

    const { container, root } = await openAdjustTab(data);
    expect(document.body.textContent).toContain('官方面板或基準戰力尚未完整取得，無法計算準確增幅。');
    const article = scenarioArticles()[0];
    expect(deltaText(article)).toBe('—');
    expect(percentText(article)).toBe('—');
    expect(efficiencyText(article)).toBe('—');
    expect(crownedArticle()).toBeNull();
    assertNoInvalidNumbers();
    await unmount(root, container);
  });
});
