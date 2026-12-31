// @vitest-environment jsdom
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import CharacterCalculatorModal from '../.vitepress/theme/maplestory/components/CharacterCalculatorModal';
import EquipmentGrid from '../.vitepress/theme/maplestory/components/EquipmentGrid';
import MapleSideAdsOverlay from '../.vitepress/theme/maplestory/components/MapleSideAdsOverlay';
import MapleTools from '../.vitepress/theme/maplestory/components/MapleTools';
import StatRadarChart from '../.vitepress/theme/maplestory/components/StatRadarChart';
import type { MapleCombatSectionResult } from '../.vitepress/theme/maplestory/components/FullMapleCombatEmbed';
import type { DashboardData, EquipmentItem } from '../.vitepress/theme/maplestory/types';
import { DEFAULT_CHARACTER_APPEARANCE } from '../.vitepress/theme/maplestory/characterAppearance';
import { useAiAnalysis } from '../.vitepress/theme/maplestory/hooks/useAiAnalysis';
import { CUSTOM_COMPATIBLE_AI_MODEL } from '../.vitepress/theme/maplestory/data/aiModels';

vi.mock('../.vitepress/theme/maplestory/components/MapleAdPlacement', () => ({ default: () => null }));
const renderEmbed = vi.hoisted(() => vi.fn((_props: { onResultChange: (result: MapleCombatSectionResult) => void }) => null));
vi.mock('../.vitepress/theme/maplestory/components/FullMapleCombatEmbed', () => ({ default: renderEmbed }));

const data = {
  basic: { character_name: '測試', character_class: '英雄' },
  stat: { final_stat: [{ stat_name: '戰鬥力', stat_value: '100000' }] },
  equipment: { item_equipment: [], preset_no: 1 },
} as DashboardData;

let app: HTMLElement;
let root: Root;
beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} });
  app = document.createElement('div');
  app.id = 'app';
  document.body.append(app);
  root = createRoot(app);
});

afterEach(() => {
  act(() => root.unmount());
  app.remove();
  localStorage.clear();
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

it('defers model discovery when opening settings and preserves a custom model after sync', async () => {
  vi.useFakeTimers();
  localStorage.setItem('gemini_api_key', 'test-key');
  localStorage.setItem('gemini_model', CUSTOM_COMPATIBLE_AI_MODEL);
  const fetchModels = vi.fn(async () => Response.json({
    models: [{ name: 'models/gemini-3.8-flash', supportedGenerationMethods: ['generateContent'] }],
  }));
  vi.stubGlobal('fetch', fetchModels);
  const render = vi.fn();
  function Dashboard() {
    const { refreshModels, geminiModel, modelSyncStatus } = useAiAnalysis(data, vi.fn());
    render();
    return <button onClick={refreshModels}>{geminiModel} {modelSyncStatus.google}</button>;
  }
  act(() => root.render(<Dashboard />));
  const settings = app.querySelector('button')!;
  act(() => settings.click());
  expect(render).toHaveBeenCalledOnce();
  expect(fetchModels).not.toHaveBeenCalled();
  await act(async () => { await vi.advanceTimersByTimeAsync(600); });
  expect(fetchModels).toHaveBeenCalledOnce();
  expect(settings.textContent).toBe(`${CUSTOM_COMPATIBLE_AI_MODEL} ok`);
});

it('only observes, measures and tracks side ad anchors while the viewport fits both ads', () => {
  vi.useFakeTimers();
  const media = Object.assign(new EventTarget(), { matches: false });
  const matchMedia = vi.fn(() => media);
  vi.stubGlobal('matchMedia', matchMedia);
  vi.stubGlobal('innerWidth', 1939);
  const observe = vi.fn();
  const disconnect = vi.fn();
  const observer = vi.fn(class { observe = observe; disconnect = disconnect; });
  vi.stubGlobal('MutationObserver', observer);
  const listen = vi.spyOn(window, 'addEventListener');
  const measure = vi.spyOn(Element.prototype, 'getBoundingClientRect');
  act(() => root.render(<><div data-maple-side-ad-anchor="profile" /><MapleSideAdsOverlay /></>));
  expect(matchMedia).toHaveBeenCalledWith('(min-width: 1940px)');
  expect(observer).not.toHaveBeenCalled();
  expect(listen.mock.calls.some(([name]) => name === 'scroll')).toBe(false);
  window.dispatchEvent(new Event('scroll'));
  act(() => vi.advanceTimersToNextFrame());
  expect(measure).not.toHaveBeenCalled();

  function resize(width: number) {
    vi.stubGlobal('innerWidth', width);
    media.matches = width >= 1940;
    act(() => { media.dispatchEvent(new Event('change')); });
  }
  resize(1940);
  expect(observe).toHaveBeenCalledWith(app, { childList: true, subtree: true });
  expect(document.querySelectorAll('.maple-side-ad')).toHaveLength(2);
  act(() => vi.advanceTimersToNextFrame());
  expect(measure).toHaveBeenCalledTimes(1);
  window.dispatchEvent(new Event('scroll'));
  resize(1939);
  expect(disconnect).toHaveBeenCalledOnce();
  expect(document.querySelector('.maple-side-ads-portal')).toBeNull();
  window.dispatchEvent(new Event('scroll'));
  act(() => vi.advanceTimersToNextFrame());
  expect(measure).toHaveBeenCalledTimes(1);
});

it('skips duplicate calculator results and propagates changes in each result field', () => {
  act(() => root.render(<CharacterCalculatorModal data={data} onClose={vi.fn()} />));
  const { onResultChange } = renderEmbed.mock.calls.at(-1)![0];
  let result: MapleCombatSectionResult = {
    section: 'character', baselinePower: 100000, projectedPower: 120000, actualPercentChange: null,
  };
  for (const change of [{}, { actualPercentChange: 0 }, { projectedPower: 125000 }, { baselinePower: 110000 }, { section: 'buffs' as const }]) {
    result = { ...result, ...change };
    renderEmbed.mockClear();
    act(() => onResultChange(result));
    expect(renderEmbed).toHaveBeenCalledOnce();
    act(() => onResultChange({ ...result }));
    expect(renderEmbed).toHaveBeenCalledOnce();
  }
});

it('moves the radar tooltip once per frame without rendering the chart and cancels on leave', () => {
  vi.useFakeTimers();
  vi.stubGlobal('matchMedia', () => ({ matches: true }));
  const render = vi.fn();
  act(() => root.render(<React.Profiler id="radar" onRender={render}><StatRadarChart data={data} /></React.Profiler>));
  const svg = app.querySelector('.maple-rs-radar-svg')!;
  const measure = vi.spyOn(svg, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 280, 256));
  const line = svg.querySelector('polygon[pointer-events="stroke"]')!;
  const tooltip = svg.querySelector('g[visibility="hidden"]')!;
  const move = (clientX: number) => line.dispatchEvent(new MouseEvent('mousemove', { bubbles: true, clientX, clientY: 60 }));
  render.mockClear();
  move(95);
  move(140);
  expect(measure).not.toHaveBeenCalled();
  act(() => vi.advanceTimersToNextFrame());
  expect(measure).toHaveBeenCalledOnce();
  expect(tooltip.getAttribute('transform')).toBe('translate(140 72)');
  expect(tooltip.getAttribute('visibility')).toBe('visible');
  expect(render).not.toHaveBeenCalled();
  move(170);
  line.dispatchEvent(new MouseEvent('mouseout', { bubbles: true }));
  act(() => vi.advanceTimersToNextFrame());
  expect(measure).toHaveBeenCalledOnce();
  expect(tooltip.getAttribute('visibility')).toBe('hidden');
});

it('waits for HEXA before indexing skills or reading targets and retains the plan across tabs', () => {
  localStorage.setItem('maple:tools-active-tab', '符文進度');
  localStorage.setItem('maple:hexa-plan:hero', JSON.stringify({ 測試核心: 10 }));
  const read = vi.spyOn(Storage.prototype, 'getItem');
  const icon = vi.fn(() => '/boost.png');
  const hero = {
    ...data, ocid: 'hero',
    skill6: { character_skill: [{ skill_name: '強化測試核心', get skill_icon() { return icon(); } }] },
    hexaMatrix: { character_hexa_core_equipment: [{ hexa_core_name: '測試核心', hexa_core_level: 8, hexa_core_type: '強化核心' }] },
  } as DashboardData;
  act(() => root.render(<MapleTools data={hero} favorites={[]} toolsOnly={false} />));
  expect(read).not.toHaveBeenCalledWith('maple:hexa-plan:hero');
  expect(icon).not.toHaveBeenCalled();
  const click = (label: string) => act(() => Array.from(app.querySelectorAll('button'))
    .find(button => (button.querySelector('.maple-tab-full') ?? button).textContent === label)!.click());
  const target = () => app.querySelector<HTMLSelectElement>('[aria-label="測試核心目標等級"]')!.value;
  click('HEXA 資源');
  click('逐顆規劃');
  expect(target()).toBe('10');
  click('各升一級');
  expect(icon).toHaveBeenCalledOnce();
  expect(localStorage.getItem('maple:hexa-plan:hero')).toBe(JSON.stringify({ 測試核心: 9 }));
  click('符文進度');
  expect(icon).toHaveBeenCalledOnce();
  click('HEXA 資源');
  expect(target()).toBe('9');
});

it('keeps shared TMS items, preset-specific equipment and weapon and ring toggles independent', () => {
  const item = (slot: string, name: string, part = slot) => ({
    item_equipment_slot: slot, item_equipment_part: part, item_name: name, item_icon: '/icon.png', special_ring_level: 1,
    item_total_option: {}, item_base_option: {}, item_add_option: {}, item_etc_option: {}, item_starforce_option: {},
  } as EquipmentItem);
  const equipment = {
    ...data.equipment, character_class: '神之子',
    item_equipment: [item('墜飾', '寶玉'), item('墜飾', '項鍊甲'), item('馴服的怪物', '圖騰甲'), item('拼圖1', '拼圖片', '拼圖')],
    item_equipment_preset_2: [
      item('墜飾', '項鍊乙'), item('圖騰1', '圖騰乙'), item('武器', '璃'), item('輔助武器', '琉', '琉'),
      item('阿斯特拉輔助武器神之子', '阿斯特拉'), item('戒指1', '規範戒指'), item('輔助特殊技能戒指', '永續戒指'),
      item('套服', '套服乙'), item('褲子', '褲子乙'),
    ],
  };
  act(() => root.render(<EquipmentGrid equipment={equipment} appearanceSettings={DEFAULT_CHARACTER_APPEARANCE}
    selectedMapId="100000000" onAppearanceSettingsChange={vi.fn()} onSelectedMapIdChange={vi.fn()} onResetMapScene={vi.fn()} />));
  const names = () => Array.from(app.querySelectorAll<HTMLImageElement>('.maple-equip-slot img'), image => image.alt).sort();
  expect(names()).toEqual(['寶玉', '項鍊甲', '圖騰甲', '拼圖盒'].sort());
  act(() => app.querySelector<HTMLElement>('[title="預設 2"]')!.click());
  const shared = ['寶玉', '項鍊乙', '圖騰甲', '拼圖盒', '套服乙', '阿斯特拉'];
  expect(names()).toEqual([...shared, '璃', '規範戒指'].sort());
  act(() => app.querySelector<HTMLElement>('[aria-label^="切換神之子武器"]')!.click());
  act(() => app.querySelector<HTMLElement>('[aria-label^="開啟輔助特殊技能戒指"]')!.click());
  expect(names()).toEqual([...shared, '琉', '永續戒指'].sort());
});
