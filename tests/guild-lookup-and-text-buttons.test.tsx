// @vitest-environment jsdom
import { readFileSync } from 'node:fs';
import postcss from 'postcss';
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import ExpGoalTool from '../.vitepress/theme/maplestory/components/ExpGoalTool';
import Familiar from '../.vitepress/theme/maplestory/components/Familiar';
import MainDashboard from '../.vitepress/theme/maplestory/components/MainDashboard';
import MapleCompare from '../.vitepress/theme/maplestory/components/MapleCompare';
import StatTooltip from '../.vitepress/theme/maplestory/components/StatTooltip';
import SurveyCard from '../.vitepress/theme/maplestory/components/SurveyCard';
import type { DashboardData } from '../.vitepress/theme/maplestory/types';

vi.mock('../.vitepress/theme/maplestory/services/holyBearService', () => ({
  fetchHolyBearCharacterRank: async () => null,
}));
vi.mock('../.vitepress/theme/maplestory/services/growthService', () => ({
  fetchGrowthHistoryStatus: async () => ({ tracked: false }),
}));
vi.mock('../.vitepress/theme/maplestory/services/nexonService', () => ({
  fetchWeeklyHistory: async () => [],
  getTaiwanDate: () => '2026-12-31',
  fetchCharacterData: async () => ({ ...data, ocid: 'rival' }),
  fetchComparisonSection: async () => ({}),
}));
vi.mock('../.vitepress/theme/maplestory/components/RelatedCharacters', () => ({ default: () => null }));

const data = {
  ocid: 'guild-test', lastUpdated: '2026-12-31',
  basic: {
    character_name: '測試角色', character_class: '英雄', character_level: 280, character_exp_rate: '10',
    world_name: '艾麗亞', character_guild_name: '神將綠水帝國', character_image: '/hero.png',
  },
  stat: { final_stat: [] }, equipment: { item_equipment: [], preset_no: 1 }, ability: {}, hyperStat: {},
  familiar: { familiar_list: [{ familiar_name: '綠水靈', familiar_nickname: '小綠', summoned_flag: 'true' }] },
} as DashboardData;

let host: HTMLElement;
let root: Root;
beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  vi.stubGlobal('matchMedia', () => ({ matches: true }));
  vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} });
  vi.stubGlobal('IntersectionObserver', class { observe() {} unobserve() {} disconnect() {} });
  host = document.body.appendChild(document.createElement('div'));
  root = createRoot(host);
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
  localStorage.clear();
  vi.unstubAllGlobals();
});

it('opens a compact guild roster from a plain profile link and navigates to the filtered member', async () => {
  const master = '會長小熊';
  const longName = 'LongMemberName123456789';
  const members = [master, ...Array.from({ length: 198 }, (_, i) => `團員${i}`), longName];
  const fetchMock = vi.fn()
    .mockResolvedValueOnce(Response.json({ oguild_id: 'test-guild' }))
    .mockResolvedValueOnce(Response.json({ guild_master_name: master, guild_member: members }));
  vi.stubGlobal('fetch', fetchMock);
  localStorage.setItem('maple-feature-tour-v1:started', '1');
  const onSelect = vi.fn();
  await act(async () => root.render(
    <MainDashboard data={data} apiKey="" loading={false} isScanningBest={false}
      getStatVal={() => 1} detailedStats={[]} onSelectCharacter={onSelect} />,
  ));
  const link = host.querySelector<HTMLButtonElement>('[aria-label="查詢公會 神將綠水帝國"]')!;
  expect(link.hasAttribute('data-no-glass')).toBe(true);
  expect(host.querySelector('.maple-growth-note-button[data-no-glass]')).toBeTruthy();
  expect(host.querySelectorAll('.maple-map-scene-control[data-no-glass]')).toHaveLength(2);
  const primary = host.querySelectorAll('.maple-profile-actions button, .maple-tool-grid > button');
  expect(primary).toHaveLength(7);
  for (const button of primary) expect(button.closest('[data-no-glass]')).toBeNull();

  await act(async () => { link.focus(); await vi.dynamicImportSettled(); });
  expect(fetchMock).not.toHaveBeenCalled();
  act(() => link.click());
  expect(document.body.textContent).not.toContain('正在開啟公會查詢');
  expect(document.querySelector('body > [role="status"]')).toBeNull();
  await act(async () => { await vi.dynamicImportSettled(); });
  const modal = document.querySelector('.maple-guild-lookup-modal')!;
  const grid = modal.querySelector('ul')!;
  expect([...grid.classList]).toEqual(expect.arrayContaining([
    'grid', 'grid-cols-2', 'sm:grid-cols-3', 'md:grid-cols-4', 'overflow-x-hidden', 'overflow-y-auto', 'p-1',
  ]));
  const entries = () => Array.from(grid.querySelectorAll<HTMLButtonElement>('.maple-guild-member-btn'));
  const all = entries();
  expect(all).toHaveLength(200);
  expect(all[0].querySelector('[aria-label="會長"]')).toBeTruthy();
  expect(all.at(-1)?.title).toBe(longName);
  expect(all.at(-1)?.querySelector('.truncate')?.textContent).toBe(longName);

  // Match the actual hover selector against the rendered controls, including a positive control.
  const css = postcss.parse(readFileSync('.vitepress/theme/styles/glass-buttons.css', 'utf8'));
  let selector = '';
  css.walkRules(rule => {
    if (rule.some(node => node.type === 'decl' && node.prop === 'transform' && node.value.includes('scale(1.032)'))) {
      selector = rule.selector.replace(':hover', '');
    }
  });
  expect(selector).toBeTruthy();
  expect(primary[0].matches(selector)).toBe(true);
  const headers = modal.querySelectorAll<HTMLButtonElement>('.maple-guild-accordion-btn');
  expect(headers).toHaveLength(2);
  for (const button of [all[0], all.at(-1)!, ...headers]) {
    expect(button.hasAttribute('data-no-glass')).toBe(true);
    expect(button.matches(selector)).toBe(false);
  }
  for (const header of headers) {
    act(() => header.click());
    expect(header.getAttribute('aria-expanded')).toBe('true');
  }

  const filter = grid.closest('section')!.querySelector('select')!;
  const query = grid.closest('section')!.querySelector('input')!;
  act(() => { filter.value = 'master'; filter.dispatchEvent(new Event('change', { bubbles: true })); });
  expect(entries().map(button => button.title)).toEqual([master]);
  act(() => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(query, 'longmember');
    query.dispatchEvent(new Event('input', { bubbles: true }));
  });
  expect(grid.querySelector('.col-span-full')?.textContent).toContain('沒有符合條件');
  act(() => { filter.value = 'all'; filter.dispatchEvent(new Event('change', { bubbles: true })); });
  expect(entries().map(button => button.title)).toEqual([longName]);
  act(() => entries()[0].click());
  expect(entries()[0].getAttribute('aria-pressed')).toBe('true');
  act(() => Array.from(modal.querySelectorAll('button')).find(button => button.textContent === '查詢此角色')!.click());
  expect(onSelect).toHaveBeenCalledWith(longName);
  expect(modal.isConnected).toBe(false);
});

it('keeps the comparison source switch and missing data retry as inline actions', async () => {
  act(() => root.render(<MapleCompare data={data} favorites={['好友']} />));
  const source = host.querySelector<HTMLButtonElement>('.mt-source button')!;
  expect(source.hasAttribute('data-no-glass')).toBe(true);
  const favorites = host.querySelector<HTMLSelectElement>('[aria-label="收藏玩家"]')!;
  act(() => { favorites.value = '好友'; favorites.dispatchEvent(new Event('change', { bubbles: true })); });
  await act(async () => favorites.form!.requestSubmit());
  await act(async () => Array.from(host.querySelectorAll('button')).find(button => button.textContent === 'HEXA 核心')!.click());
  expect(host.querySelector('[role="status"] button[data-no-glass]')?.textContent).toBe('重新載入');
});

it('keeps familiar names and small survey, history and tooltip controls free of glass', () => {
  localStorage.setItem('maple:exp-goal', JSON.stringify({ logs: [{ date: '2026-12-31', current: '10' }] }));
  act(() => root.render(<>
    <Familiar data={data} />
    <ExpGoalTool />
    <StatTooltip label="STR" value="100" breakdown={{ sections: [] }} />
    <SurveyCard source="result" />
  </>));
  for (const selector of [
    '.maple-familiar-name-btn', '[aria-label="刪除 2026-12-31 紀錄"]',
    '.maple-survey-stars button', '.maple-survey-dialog .maple-survey-close',
  ]) {
    const controls = host.querySelectorAll(selector);
    expect(controls.length, selector).toBeGreaterThan(0);
    for (const control of controls) expect(control.hasAttribute('data-no-glass'), selector).toBe(true);
  }
  act(() => host.querySelector<HTMLButtonElement>('.maple-familiar-name-btn')!.focus());
  expect(document.querySelector('[role="tooltip"]')?.textContent).toContain('綠水靈');
  act(() => host.querySelector<HTMLButtonElement>('.maple-stat-trigger')!.click());
  expect(document.querySelector('button[aria-label="關閉來源分析"][data-no-glass]')).toBeTruthy();
});
