// @vitest-environment jsdom
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import MainDashboard from '../.vitepress/theme/maplestory/components/MainDashboard';
import BossDamageCalculatorModal from '../.vitepress/theme/maplestory/components/BossDamageCalculatorModal';
import {
  BOSS_DATA_META, BOSS_HEALTH_DATA, BOSS_NAMES, bossDamageStorageRoot,
  createBossPlayerContext, formatBossHp, getEligibleBosses,
} from '../.vitepress/theme/maplestory/calculator/bossDamageCalculator';
import * as stats from '../.vitepress/theme/maplestory/services/statCalculator';
import { storeCharacterAppearance } from '../.vitepress/theme/maplestory/characterAppearance';
import type { DashboardData } from '../.vitepress/theme/maplestory/types';

vi.mock('../.vitepress/theme/maplestory/services/holyBearService', () => ({
  fetchHolyBearCharacterRank: async () => null,
}));
vi.mock('../.vitepress/theme/maplestory/services/nexonService', () => ({
  fetchWeeklyHistory: async () => [],
}));
vi.mock('../.vitepress/theme/maplestory/components/GrowthTracker', () => ({ default: () => null }));
vi.mock('../.vitepress/theme/maplestory/components/RelatedCharacters', () => ({ default: () => null }));
vi.mock('../.vitepress/theme/maplestory/components/MapleTools', () => ({ default: () => null }));
vi.mock('../.vitepress/theme/maplestory/components/FullMapleCombatEmbed', () => ({ default: () => null }));

const data: DashboardData = {
  ocid: 'hero', lastUpdated: '',
  basic: {
    character_name: '測試', character_class: '英雄', character_level: 300, character_exp: 0,
    world_name: '測試世界', character_gender: '男', character_class_level: '6', character_guild_name: '',
    character_image: 'https://example.com/hero.png', character_exp_rate: '10',
  },
  equipment: { date: null, character_gender: '男', character_class: '英雄', item_equipment: [], preset_no: 1, title: null },
  ability: { date: null, ability_grade: '', ability_info: [], remain_fame: null },
  hyperStat: { character_class: '英雄', hyper_stat_preset_1: [], hyper_stat_preset_1_remain_point: null },
  linkSkill: { character_link_skill: [], character_owned_link_skill: null },
  stat: { date: null, character_class: '英雄', remain_ap: null, final_stat: [
    { stat_name: '戰鬥力', stat_value: '100000' },
    { stat_name: '神祕力量', stat_value: '2000' },
    { stat_name: '真實之力', stat_value: '810' },
  ] },
};

const storageRoot = bossDamageStorageRoot(data.basic.character_name);
const source = BOSS_HEALTH_DATA.find(row => row.name === '尤比太' && row.difficulty === '普通')!;
const record = {
  bossName: source.name, difficulty: source.difficulty, measuredHpTrillion: source.hpTrillion,
  measurementVersion: BOSS_DATA_META.version, measurementConfirmed: true,
  total: { min: '20', sec: '00' }, remaining: { min: '19', sec: '00' },
  selfAuto: true, teammates: ['1'],
};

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
  Reflect.deleteProperty(HTMLLIElement.prototype, 'scrollIntoView');
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.doUnmock('../.vitepress/theme/maplestory/components/CharacterCardModal');
  vi.doUnmock('../.vitepress/theme/maplestory/components/CharacterCalculatorModal');
  vi.doUnmock('../.vitepress/theme/maplestory/components/BossDamageCalculatorModal');
  vi.doUnmock('../.vitepress/theme/maplestory/components/GuildLookupModal');
});

it('opens and closes all three lazy dialogs without running MainDashboard or its six stat calculations', async ({ onTestFinished }) => {
  // jsdom lacks showModal and its initial focus on the first available control.
  if (!HTMLDialogElement.prototype.showModal) {
    HTMLDialogElement.prototype.showModal = function () {
      this.open = true;
      this.querySelector<HTMLElement>('button:enabled, input:enabled, select:enabled, textarea:enabled, a[href]')?.focus();
    };
    onTestFinished(() => { Reflect.deleteProperty(HTMLDialogElement.prototype, 'showModal'); });
  }

  // A Profiler would count descendant commits too. Spy on the memoized component's render function.
  type Dashboard = React.FC<React.ComponentProps<typeof MainDashboard>>;
  const render = vi.spyOn(MainDashboard as React.MemoExoticComponent<Dashboard>, 'type');
  const breakdown = vi.spyOn(stats, 'getStatBreakdown');
  const analyze = vi.fn();
  storeCharacterAppearance(data.ocid, { action: 'A04', emotion: 'E03', weaponMotion: 'W02' });
  await act(async () => root.render(
    <MainDashboard data={data} apiKey="test" loading={false} isScanningBest={false} getStatVal={() => 1}
      detailedStats={[]} onSelectCharacter={vi.fn()} handleAiAnalyze={analyze} />,
  ));
  const buttons = Array.from(app.querySelectorAll<HTMLButtonElement>('.maple-tool-grid > button'));
  expect(buttons.map(button => button.textContent)).toEqual(['角色工具', '生成角色圖卡', 'AI 健檢', '戰力計算機', 'BOSS 傷害計算機']);
  const tools = app.querySelector<HTMLDialogElement>('dialog.maple-tools-dialog')!;
  tools.showModal = () => { tools.open = true; };
  tools.close = () => { tools.open = false; tools.dispatchEvent(new Event('close')); };
  act(() => buttons[0].click());
  expect(tools.open).toBe(true);
  act(() => tools.querySelector<HTMLButtonElement>('[aria-label="關閉角色工具"]')!.click());
  expect(tools.open).toBe(false);
  expect(render).toHaveBeenCalled();
  expect(breakdown).toHaveBeenCalledTimes(6 * render.mock.calls.length);
  render.mockClear();
  breakdown.mockClear();

  act(() => buttons[2].click());
  expect(analyze).toHaveBeenCalledOnce();
  expect(document.querySelector('body > [role="status"]')).toBeNull();
  for (const [trigger, closeLabel] of [
    [buttons[1], '關閉角色圖卡視窗'], [buttons[3], '關閉計算機'], [buttons[4], '關閉 BOSS 傷害計算機'],
  ] as const) {
    trigger.focus();
    act(() => trigger.click());
    expect(document.querySelector('body > [role="status"]')).toBeNull();
    expect(document.body.textContent).not.toMatch(/正在準備角色圖卡|正在開啟(?: BOSS 傷害)?計算機/);
    await act(async () => { await vi.dynamicImportSettled(); });
    expect(trigger.hasAttribute('aria-busy')).toBe(false);
    const close = document.querySelector<HTMLButtonElement>(`[aria-label="${closeLabel}"]`)!;
    expect(close).toBeTruthy();
    expect(close.closest('dialog[open]')).toBeTruthy();
    expect(render).not.toHaveBeenCalled();
    expect(breakdown).not.toHaveBeenCalled();
    if (trigger === buttons[1] || trigger === buttons[4]) expect(document.activeElement).toBe(close);
    if (trigger === buttons[1]) {
      expect(document.querySelector<HTMLImageElement>('img[alt="測試 角色造型"]')?.src)
        .toBe('https://example.com/hero.png?action=A04&emotion=E03&wmotion=W02');
    }
    close.focus();
    act(() => close.click());
    expect(close.isConnected).toBe(false);
    expect(document.activeElement).toBe(trigger);
    expect(render).not.toHaveBeenCalled();
    expect(breakdown).not.toHaveBeenCalled();
  }
});

async function mountActions(guildName = '') {
  // Isolate the module-level lazy cache so each test starts with cold downloads.
  vi.resetModules();
  let finishCard!: () => void;
  const cardDownload = new Promise<void>(resolve => { finishCard = resolve; });
  const requested = vi.fn((name: string) => ({ default: () => <div role="dialog">{name}</div> }));
  vi.doMock('../.vitepress/theme/maplestory/components/CharacterCardModal', async () => {
    const card = requested('card');
    await cardDownload;
    return card;
  });
  vi.doMock('../.vitepress/theme/maplestory/components/CharacterCalculatorModal', () => requested('calculator'));
  vi.doMock('../.vitepress/theme/maplestory/components/BossDamageCalculatorModal', () => requested('boss'));
  vi.doMock('../.vitepress/theme/maplestory/components/GuildLookupModal', () => requested('guild'));
  const { default: Actions } = await import('../.vitepress/theme/maplestory/components/CharacterActionModals');
  const analyze = vi.fn();
  act(() => root.render(
    <Actions data={{ ...data, basic: { ...data.basic, character_guild_name: guildName } }} apiKey="test" characterImage="" analyzing={false} hasAnalysis={false} onAiAnalyze={analyze}
      characterCardButtonRef={React.createRef()} aiCheckButtonRef={React.createRef()}
      calculatorButtonRef={React.createRef()} bossCalculatorButtonRef={React.createRef()} />,
  ));
  const [card, ai, calculator, boss] = app.querySelectorAll('button');
  return { card, ai, calculator, boss, requested, analyze, finishCard };
}

it.each(['', '神將綠水帝國'])('preloads dialogs in order when idle, including guild lookup only for guild members (%s)', async guildName => {
  const idle = vi.fn((_callback: () => void) => 42);
  const cancel = vi.fn();
  vi.stubGlobal('requestIdleCallback', idle);
  vi.stubGlobal('cancelIdleCallback', cancel);
  const { requested, finishCard } = await mountActions(guildName);
  expect(requested).not.toHaveBeenCalled();
  idle.mock.calls[0][0]();
  await vi.waitFor(() => expect(requested).toHaveBeenCalledOnce());
  expect(requested).toHaveBeenCalledWith('card');
  finishCard();
  await vi.dynamicImportSettled();
  expect(requested.mock.calls).toEqual([['card'], ['calculator'], ['boss'], ...(guildName ? [['guild']] : [])]);
  expect(document.querySelector('[role="dialog"], [role="status"], [aria-busy="true"]')).toBeNull();
  act(() => root.render(null));
  expect(cancel).toHaveBeenCalledWith(42);
});

it('uses the 600ms fallback and stops preloading after unmount', async () => {
  vi.useFakeTimers();
  vi.stubGlobal('requestIdleCallback', undefined);
  const { requested, card, finishCard } = await mountActions();
  vi.advanceTimersByTime(599);
  expect(requested).not.toHaveBeenCalled();
  vi.advanceTimersByTime(1);
  await vi.waitFor(() => expect(requested).toHaveBeenCalledWith('card'));
  act(() => card.click());
  act(() => root.render(null));
  expect(vi.getTimerCount()).toBe(0);
  finishCard();
  await vi.dynamicImportSettled();
  expect(requested).toHaveBeenCalledOnce();
  expect(document.querySelector('[role="dialog"]')).toBeNull();
});

it('respects saveData but preloads on pointer entry and focus without opening a dialog', async () => {
  vi.stubGlobal('navigator', { connection: { saveData: true } });
  const idle = vi.fn();
  vi.stubGlobal('requestIdleCallback', idle);
  const { requested, card, calculator, finishCard } = await mountActions();
  expect(idle).not.toHaveBeenCalled();
  card.dispatchEvent(new MouseEvent('pointerover', { bubbles: true }));
  finishCard();
  await vi.dynamicImportSettled();
  expect(requested.mock.calls).toEqual([['card']]);
  calculator.focus();
  await vi.dynamicImportSettled();
  expect(requested.mock.calls).toEqual([['card'], ['calculator']]);
  expect(document.querySelector('[role="dialog"], [role="status"], [aria-busy="true"]')).toBeNull();
  const timer = vi.spyOn(window, 'setTimeout');
  await act(async () => calculator.click());
  expect(timer.mock.calls.some(([, delay]) => delay === 180)).toBe(false);
  expect(document.querySelector('[role="dialog"]')?.textContent).toBe('calculator');
});

it('shows feedback only on the clicked button after 180ms and opens when ready', async () => {
  vi.useFakeTimers();
  const { card, finishCard } = await mountActions();
  act(() => card.click());
  act(() => vi.advanceTimersByTime(179));
  expect(card.hasAttribute('aria-busy')).toBe(false);
  act(() => vi.advanceTimersByTime(1));
  expect(Array.from(app.querySelectorAll('[aria-busy="true"]'))).toEqual([card]);
  expect(card.querySelector('.animate-spin')).not.toBeNull();
  expect(document.querySelector('[role="dialog"], [role="status"]')).toBeNull();
  await act(async () => {
    finishCard();
    await vi.dynamicImportSettled();
  });
  expect(card.hasAttribute('aria-busy')).toBe(false);
  expect(card.querySelector('.animate-spin')).toBeNull();
  expect(document.querySelector('[role="dialog"]')?.textContent).toBe('card');
});

it.each(['boss', 'ai', 'tools'] as const)('keeps the latest action (%s) when a previous download finishes late', async name => {
  vi.useFakeTimers();
  const { card, ai, boss, analyze, finishCard } = await mountActions();
  const tools = document.createElement('button');
  tools.textContent = '角色工具';
  app.before(tools);
  act(() => card.click());
  act(() => vi.advanceTimersByTime(180));
  act(() => ({ boss, ai, tools })[name].click());
  tools.remove();
  expect(card.hasAttribute('aria-busy')).toBe(false);
  await act(async () => {
    finishCard();
    await vi.dynamicImportSettled();
  });
  expect(analyze).toHaveBeenCalledTimes(name === 'ai' ? 1 : 0);
  expect(document.querySelector('[role="dialog"]')?.textContent).toBe(name === 'boss' ? 'boss' : undefined);
  expect(document.querySelector('[role="status"], [aria-busy="true"]')).toBeNull();
});

function openBossCalculator() {
  const onClose = vi.fn(() => root.render(null));
  act(() => root.render(<BossDamageCalculatorModal data={data} apiKey="test" onClose={onClose} />));
  return onClose;
}

it('uses a single native BOSS tool dialog and keeps the wide table in its own scroll area', () => {
  const onClose = openBossCalculator();
  const dialog = document.querySelector<HTMLDialogElement>('body > dialog.maple-glass-dialog')!;
  expect(dialog.open).toBe(true);
  expect(dialog.dataset.variant).toBe('tool');
  expect(dialog.style.getPropertyValue('--maple-dialog-max')).toBe('1240px');
  expect(dialog.getAttribute('aria-labelledby')).toBe(dialog.querySelector('h2')!.id);
  expect(dialog.querySelector('.maple-ui-modal, .maple-ui-backdrop')).toBeNull();
  const panel = dialog.querySelector<HTMLElement>('.maple-glass-panel.maple-boss-calculator-panel')!;
  const content = panel.querySelector('.maple-glass-body > .maple-calculator-scroll.overflow-y-auto')!;
  expect(content.querySelector('.maple-boss-table-wrap.overflow-auto > table.maple-boss-table')).toBeTruthy();
  act(() => panel.click());
  expect(onClose).not.toHaveBeenCalled();
  act(() => dialog.click());
  expect(onClose).toHaveBeenCalledOnce();
  expect(dialog.isConnected).toBe(false);
});

it('mounts the BOSS options only while open and keeps selection, scrolling and Escape working', () => {
  const scroll = vi.fn();
  HTMLLIElement.prototype.scrollIntoView = scroll;
  const onClose = openBossCalculator();
  const picker = document.querySelector<HTMLButtonElement>('[role="combobox"]')!;
  const options = () => document.querySelectorAll<HTMLElement>('[role="option"]');
  const key = (key: string) => {
    const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true });
    act(() => { picker.dispatchEvent(event); });
    return event;
  };
  picker.focus();
  expect(options()).toHaveLength(0);
  key('ArrowDown');
  expect(options()).toHaveLength(BOSS_NAMES.length);
  expect(document.querySelectorAll('[role="option"] img')).toHaveLength(BOSS_NAMES.length);
  key('End');
  expect(picker.getAttribute('aria-activedescendant')).toBe(options()[BOSS_NAMES.length - 1].id);
  expect(scroll).toHaveBeenCalledWith({ block: 'nearest' });
  key('Enter');
  expect(picker.textContent).toBe(BOSS_NAMES.at(-1));
  expect(options()).toHaveLength(0);
  act(() => picker.click());
  act(() => options()[1].click());
  expect(picker.textContent).toBe(BOSS_NAMES[1]);
  expect(options()).toHaveLength(0);
  key('Home');
  expect(key('Escape').defaultPrevented).toBe(true);
  expect(picker.getAttribute('aria-expanded')).toBe('false');
  expect(picker.textContent).toBe(BOSS_NAMES[1]);
  expect(onClose).not.toHaveBeenCalled();
  expect(key('Escape').defaultPrevented).toBe(false);
  expect(onClose).not.toHaveBeenCalled();
  // jsdom does not dispatch the native dialog cancel event for an unhandled Escape.
  const dialog = picker.closest('dialog')!;
  const cancel = new Event('cancel', { cancelable: true });
  act(() => { dialog.dispatchEvent(cancel); });
  expect(cancel.defaultPrevented).toBe(true);
  expect(onClose).toHaveBeenCalledOnce();
  expect(dialog.isConnected).toBe(false);
});

const resultRows = () => document.querySelectorAll<HTMLTableRowElement>('.maple-boss-table tbody tr');
const clickButton = (text: string) => act(() => Array.from(document.querySelectorAll('button'))
  .find(button => button.textContent === text)!.click());

it('restores the summary before rendering batches and filters and sorts rows after loading a slot', () => {
  vi.useFakeTimers();
  localStorage.setItem(`${storageRoot}_auto`, JSON.stringify(record));
  localStorage.setItem(`${storageRoot}_slot_1`, JSON.stringify({ ...record, selfAuto: false, selfDamage: '1', teammates: [] }));
  openBossCalculator();
  expect(BOSS_HEALTH_DATA.length).toBeGreaterThan(80);
  expect(document.body.textContent).toContain('實際戰鬥時間1:00');
  expect(document.body.textContent).toContain('隊伍 2 人合計');
  expect(document.body.textContent).toContain(`${BOSS_HEALTH_DATA.length} 個`);
  expect(resultRows()).toHaveLength(0);
  for (let offset = 0; offset < BOSS_HEALTH_DATA.length; offset += 12) {
    act(() => vi.advanceTimersToNextFrame());
    expect(resultRows()).toHaveLength(Math.min(offset + 12, BOSS_HEALTH_DATA.length));
  }
  clickButton('載入');
  const expected = getEligibleBosses(1, 1200, source, createBossPlayerContext(data));
  expect(expected.length).toBeLessThan(BOSS_HEALTH_DATA.length);
  expect(Array.from(resultRows(), row => [row.cells[1].textContent, row.cells[2].textContent]))
    .toEqual(expected.map(row => [row.difficulty, formatBossHp(row.hpTrillion)]));
  expect(JSON.parse(localStorage.getItem(`${storageRoot}_auto`)!)).toMatchObject({ selfAuto: false, selfDamage: '1' });
});

it('cancels pending batches when a historical measurement replaces current results', () => {
  vi.useFakeTimers();
  const historical = { ...record, measurementVersion: 'V283' };
  localStorage.setItem(`${storageRoot}_auto`, JSON.stringify(record));
  localStorage.setItem(`${storageRoot}_slot_1`, JSON.stringify(historical));
  openBossCalculator();
  act(() => vi.advanceTimersToNextFrame());
  expect(resultRows().length).toBeGreaterThan(0);
  clickButton('載入');
  expect(vi.getTimerCount()).toBe(0);
  expect(document.body.textContent).toContain('這筆紀錄不適用目前版本的試算');
  expect(document.querySelector<HTMLInputElement>('[aria-label="結束時剩餘時間分鐘"]')?.readOnly).toBe(true);
  expect(document.querySelector('.maple-boss-table')).toBeNull();
  expect(JSON.parse(localStorage.getItem(`${storageRoot}_auto`)!)).toEqual(historical);
  clickButton('開始新版實測');
  expect(resultRows()).toHaveLength(0);
  expect(document.querySelector<HTMLInputElement>('[aria-label="結束時剩餘時間分鐘"]')?.value).toBe('');
});

it('keeps a retired difficulty read-only on initial restore until a current difficulty is selected', () => {
  const retired = { ...record, bossName: '西格諾斯', difficulty: '簡單', measuredHpTrillion: 0.0105, measurementVersion: 'V283' };
  localStorage.setItem(`${storageRoot}_auto`, JSON.stringify(retired));
  openBossCalculator();
  const difficulty = document.querySelector<HTMLSelectElement>('.maple-boss-difficulty-select')!;
  expect(difficulty.value).toBe('簡單');
  expect(difficulty.selectedOptions[0].disabled).toBe(true);
  expect(document.body.textContent).toContain('這個難度已移除');
  expect(document.querySelector('.maple-boss-table')).toBeNull();
  expect(JSON.parse(localStorage.getItem(`${storageRoot}_auto`)!)).toEqual(retired);
  act(() => {
    difficulty.value = '普通';
    difficulty.dispatchEvent(new Event('change', { bubbles: true }));
  });
  expect(document.body.textContent).not.toContain('這個難度已移除');
  expect(document.querySelector<HTMLInputElement>('[aria-label="結束時剩餘時間分鐘"]')?.readOnly).toBe(false);
  expect(resultRows()).toHaveLength(0);
});

it('cancels the next batch if the calculator closes during rendering', () => {
  vi.useFakeTimers();
  localStorage.setItem(`${storageRoot}_auto`, JSON.stringify(record));
  openBossCalculator();
  act(() => vi.advanceTimersToNextFrame());
  expect(resultRows().length).toBeGreaterThan(0);
  expect(vi.getTimerCount()).toBeGreaterThan(0);
  act(() => root.render(null));
  expect(vi.getTimerCount()).toBe(0);
  expect(resultRows()).toHaveLength(0);
});
