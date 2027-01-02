// @vitest-environment jsdom
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import CharacterActionModals from '../.vitepress/theme/maplestory/components/CharacterActionModals';
import CharacterCalculatorModal from '../.vitepress/theme/maplestory/components/CharacterCalculatorModal';
import CharacterCardModal from '../.vitepress/theme/maplestory/components/CharacterCardModal';
import * as glass from '../.vitepress/theme/maplestory/components/GlassModalDialog';
import SearchForm from '../.vitepress/theme/maplestory/components/SearchForm';
import UtilityToolsModal from '../.vitepress/theme/maplestory/components/UtilityToolsModal';
import type { DashboardData } from '../.vitepress/theme/maplestory/types';

const renderEmbed = vi.hoisted(() => vi.fn((_props: { onDirtyChange: (dirty: boolean) => void }) => null));
vi.mock('../.vitepress/theme/maplestory/components/FullMapleCombatEmbed', () => ({ default: renderEmbed }));
vi.mock('../.vitepress/theme/maplestory/services/holyBearService', () => ({
  fetchHolyBearCharacterRank: async () => null,
}));
const domToPng = vi.hoisted(() => vi.fn(async () => 'data:image/png;base64,AA=='));
vi.mock('modern-screenshot', () => ({ domToPng }));

const data = {
  basic: { character_name: '測試', character_class: '英雄' },
  stat: { final_stat: [{ stat_name: '戰鬥力', stat_value: '100000' }] },
  equipment: { item_equipment: [], preset_no: 1 },
} as DashboardData;

let app: HTMLElement;
let root: Root;
beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} });
  app = document.createElement('div');
  root = createRoot(app);
});

afterEach(() => {
  act(() => root.unmount());
  localStorage.clear();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

function toolDialog(labelId: string) {
  return document.querySelector<HTMLDialogElement>(
    `body > dialog.maple-glass-dialog[open][data-variant="tool"][aria-labelledby="${labelId}"]`,
  )!;
}

it('passes the actual action or search button through each tool to GlassModalDialog', async () => {
  const dialog = vi.spyOn(glass, 'default');
  act(() => root.render(<>
    <CharacterActionModals data={data} apiKey="test" characterImage="/character.png" analyzing={false} hasAnalysis={false}
      characterCardButtonRef={React.createRef()} aiCheckButtonRef={React.createRef()}
      calculatorButtonRef={React.createRef()} bossCalculatorButtonRef={React.createRef()} />
    <SearchForm data={data} selectedDate="" setSelectedDate={vi.fn()} characterName="" setCharacterName={vi.fn()}
      handleSearch={vi.fn()} onToolsSearch={vi.fn()} toolsOnly={false} handleBestSearch={vi.fn()} loading={false}
      isScanningBest={false} favorites={[]} toggleFavorite={vi.fn()} searchHistory={[]} setSearchHistory={vi.fn()} />
  </>));
  const triggers = app.querySelectorAll<HTMLButtonElement>('button[aria-haspopup="dialog"]');
  expect(Array.from(triggers, button => button.textContent)).toEqual(['生成角色圖卡', '戰力計算機', 'BOSS 傷害計算機', '實用工具']);
  for (const trigger of triggers) {
    await act(async () => {
      trigger.click();
      await vi.dynamicImportSettled();
    });
    expect(dialog.mock.calls.at(-1)?.[0].sourceRef?.current).toBe(trigger);
    const opened = document.querySelector<HTMLDialogElement>('body > dialog[open]')!;
    act(() => opened.querySelector<HTMLButtonElement>('[aria-label^="關閉"]')!.click());
    expect(opened.isConnected).toBe(false);
  }
});

it('checks the embedded calculator draft once per Escape, backdrop or close button request', () => {
  const onClose = vi.fn();
  const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false);
  act(() => root.render(<CharacterCalculatorModal data={data} onClose={onClose} />));
  const dialog = toolDialog('maple-calculator-title');
  const close = dialog.querySelector<HTMLButtonElement>('button[aria-label="關閉計算機"]')!;
  act(() => renderEmbed.mock.calls.at(-1)![0].onDirtyChange(true));
  window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
  const cancel = new Event('cancel', { cancelable: true });
  dialog.dispatchEvent(cancel);
  expect(cancel.defaultPrevented).toBe(true);
  expect(confirm).toHaveBeenCalledOnce();
  dialog.click();
  expect(confirm).toHaveBeenCalledTimes(2);
  close.click();
  expect(confirm).toHaveBeenCalledTimes(3);
  expect(onClose).not.toHaveBeenCalled();
  expect(dialog.open).toBe(true);
  confirm.mockReturnValue(true);
  close.click();
  expect(onClose).toHaveBeenCalledOnce();
});

it('keeps a quick simulation after cancelling close and skips confirmation once cleared', () => {
  const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false);
  const onClose = vi.fn();
  act(() => root.render(<CharacterCalculatorModal data={data} onClose={onClose} />));
  const dialog = toolDialog('maple-calculator-title');
  const adjust = Array.from(dialog.querySelectorAll<HTMLButtonElement>('[role="tab"]'))
    .find(tab => tab.textContent === '數值模擬')!;
  act(() => adjust.click());
  const input = dialog.querySelector<HTMLInputElement>('.maple-calculator-input input')!;
  const edit = (value: string) => act(() => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, value);
    input.dispatchEvent(new Event('input', { bubbles: true }));
  });
  edit('12');
  dialog.click();
  expect(confirm).toHaveBeenCalledOnce();
  expect(onClose).not.toHaveBeenCalled();
  expect(input.value).toBe('12');
  edit('0');
  dialog.click();
  expect(confirm).toHaveBeenCalledOnce();
  expect(onClose).toHaveBeenCalledOnce();
});

it('resizes only the card preview and sends the full 1200×900 card to PNG export', async () => {
  let resize!: () => void;
  const observe = vi.fn();
  const disconnect = vi.fn();
  vi.stubGlobal('ResizeObserver', class {
    constructor(callback: () => void) { resize = callback; }
    observe = observe;
    disconnect = disconnect;
  });
  vi.spyOn(HTMLImageElement.prototype, 'complete', 'get').mockReturnValue(true);
  vi.spyOn(HTMLImageElement.prototype, 'naturalWidth', 'get').mockReturnValue(96);
  const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
  await act(async () => root.render(<CharacterCardModal data={data} characterImage="/character.png" onClose={vi.fn()} />));
  const dialog = toolDialog('character-card-modal-title');
  const preview = dialog.querySelector<HTMLElement>('.maple-character-card-preview')!;
  const card = preview.querySelector<HTMLElement>('[data-character-share-card]')!;
  expect(observe).toHaveBeenCalledWith(preview);
  const width = vi.spyOn(preview, 'clientWidth', 'get').mockReturnValue(1400);
  const height = vi.spyOn(preview, 'clientHeight', 'get').mockReturnValue(1000);
  act(() => resize());
  expect(card.parentElement!.style.transform).toBe('scale(1)');
  height.mockReturnValue(540);
  act(() => resize());
  expect(card.parentElement!.style.transform).toBe('scale(0.6)');
  expect(preview.firstElementChild).toMatchObject({ style: { width: '720px', height: '540px' } });
  width.mockReturnValue(360);
  act(() => resize());
  expect(card.parentElement!.style.transform).toBe('scale(0.3)');
  expect(preview.firstElementChild).toMatchObject({ style: { width: '360px', height: '270px' } });
  expect(card).toMatchObject({ style: { width: '1200px', height: '900px' } });
  const download = dialog.querySelector<HTMLButtonElement>('.maple-character-card-download')!;
  await act(async () => {
    download.click();
    await vi.waitFor(() => expect(click).toHaveBeenCalledOnce());
  });
  expect(domToPng).toHaveBeenCalledWith(card, expect.objectContaining({ width: 1200, height: 900, scale: 1.2 }));
  expect(click.mock.contexts[0]).toMatchObject({ download: 'holybear-測試-card.png', href: 'data:image/png;base64,AA==' });
  expect(download.textContent).toContain('已下載');
  act(() => root.render(null));
  expect(disconnect).toHaveBeenCalledOnce();
});

it('keeps the entire toolbox free of liquid-glass paint canvases across tabs', () => {
  act(() => root.render(<UtilityToolsModal onClose={vi.fn()} />));
  const dialog = toolDialog('maple-utility-tools-title');
  expect(dialog.hasAttribute('data-no-glass')).toBe(true);
  const tabs = dialog.querySelectorAll<HTMLButtonElement>('nav [role="tab"]');
  expect(tabs).toHaveLength(11);
  for (const tab of tabs) {
    act(() => tab.click());
    expect(tab.getAttribute('aria-selected')).toBe('true');
    expect(dialog.querySelector('.lg-paint')).toBeNull();
  }
});

it('uses one selection highlight per amount and switches loot and deduction units independently', () => {
  act(() => root.render(<UtilityToolsModal onClose={vi.fn()} />));
  const dialog = toolDialog('maple-utility-tools-title');
  const units = () => Array.from(dialog.querySelectorAll('[role="tablist"][aria-label="金額單位"]'));
  const selection = () => units().map(track => {
    expect(track.querySelectorAll('.pure-liquid-seg__lens')).toHaveLength(1);
    expect(track.querySelectorAll('[aria-selected="true"]')).toHaveLength(1);
    return track.querySelector('[aria-selected="true"]')?.textContent;
  });
  expect(selection()).toEqual(['億', '億']);
  act(() => units()[0].querySelectorAll<HTMLButtonElement>('[role="tab"]')[1].click());
  expect(selection()).toEqual(['楓幣', '億']);
  expect(dialog.querySelector<HTMLInputElement>('input[aria-labelledby="meso-split-direct-amount"]')?.placeholder)
    .toContain('1250000000');
  act(() => units()[1].querySelectorAll<HTMLButtonElement>('[role="tab"]')[1].click());
  act(() => dialog.querySelectorAll<HTMLButtonElement>('[role="tablist"][aria-label="戰利品輸入方式"] [role="tab"]')[1].click());
  expect(selection()).toEqual(['億', '楓幣']);
});

it.each([
  ['公會查詢', 'maple-guild-lookup-title'],
  ['BOSS 資料庫', 'maple-boss-db-title'],
])('removes the toolbox from the top layer for %s and restores the selected tab on return', async (name, titleId) => {
  const onClose = vi.fn();
  act(() => root.render(<UtilityToolsModal onClose={onClose} />));
  const toolbox = toolDialog('maple-utility-tools-title');
  const exp = Array.from(toolbox.querySelectorAll<HTMLButtonElement>('nav [role="tab"]'))
    .find(tab => tab.textContent === '每日經驗')!;
  act(() => exp.click());
  const button = Array.from(toolbox.querySelectorAll<HTMLButtonElement>('button[type="button"][data-no-glass][aria-haspopup="dialog"]'))
    .find(item => item.textContent === name)!;
  toolbox.close = vi.fn(() => { toolbox.open = false; });
  await act(async () => button.click());
  expect(toolbox.close).toHaveBeenCalledOnce();
  expect(toolbox.isConnected).toBe(false);
  expect(document.getElementById('maple-utility-tools-title')).toBeNull();
  const lookup = document.querySelector(`[aria-modal="true"][aria-labelledby="${titleId}"]`)!;
  expect(lookup.querySelector('.maple-ui-modal[data-no-glass]')).not.toBeNull();
  act(() => lookup.querySelector<HTMLButtonElement>('button[aria-label^="關閉"]')!.click());
  expect(lookup.isConnected).toBe(false);
  expect(onClose).not.toHaveBeenCalled();
  const restored = toolDialog('maple-utility-tools-title');
  expect(restored.querySelector('nav [aria-selected="true"]')?.textContent).toBe('每日經驗');
});
