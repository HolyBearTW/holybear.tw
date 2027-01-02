// @vitest-environment jsdom
import fs from 'node:fs';
import path from 'node:path';
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import Familiar, { formatFamiliarOption, getFamiliarGridClass, inferFamiliarGrade } from '../.vitepress/theme/maplestory/components/Familiar';
import { FAMILIAR_UI_ASSETS, getFamiliarGradeIndex, resolveFamiliarGradeUi, resolveFamiliarMedia } from '../.vitepress/theme/maplestory/data/familiarAssets';
import type { CharacterFamiliar, DashboardData, FamiliarInfo } from '../.vitepress/theme/maplestory/types';

const cdn = 'https://cdn.holybear.tw/familiars';
const uiCdn = `${cdn}/ui`;
const finalDamage = (value: string) => ({ option_name: '最終傷害 (%)', option_value: value });

it.each([
  ['子剛', 2871763, 9970832],
  ['殺人鯨(軍團長)', 2871658, 9970703],
  ['賽蓮(太陽神聖女)', 2871709, 9970754],
  ['露希妲(櫻花處)', 2871723, 9970772],
  ['咖凌(解決師)', 2871746, 9970818],
  ['希拉(赤紅女皇)', 2871785, 9970844],
  ['上忍', 2871741, 9970813],
  ['上級忍者', 2871741, 9970813],
  ['黑化拉尼亞', 2870862, 9970228],
])('resolves the TWMS card and full sprite for %s', (name, iconId, largeId) => {
  const media = { matchedBy: 'name', iconUrl: `${cdn}/icons/${iconId}.png`, spriteUrl: `${cdn}/large/${largeId}.webp` };
  expect(resolveFamiliarMedia(name)).toEqual(media);
  expect(resolveFamiliarMedia(` ${name}萌獸 `)).toEqual(media);
});

it('checks exact aliases before trimming the suffix, prioritizes looks, and never guesses missing images', () => {
  expect(resolveFamiliarMedia('威爾').spriteUrl).toBe(cdn + '/large/9970262.webp');
  expect(resolveFamiliarMedia('威爾萌獸').spriteUrl).toBe(cdn + '/large/9970338.webp');
  expect(resolveFamiliarMedia('綠水靈', '嫩寶')).toEqual({
    matchedBy: 'look', iconUrl: cdn + '/icons/2870000.png', spriteUrl: cdn + '/large/9970000.webp',
  });
  expect(resolveFamiliarMedia('綠水靈 萌獸', '未知外型')).toEqual({
    matchedBy: 'name', iconUrl: cdn + '/icons/2870008.png', spriteUrl: cdn + '/large/9970008.webp',
  });
  expect(resolveFamiliarMedia('未知萌獸', null)).toEqual({ matchedBy: 'none', iconUrl: null, spriteUrl: null });
  expect(resolveFamiliarMedia('constructor', '__proto__')).toEqual(resolveFamiliarMedia());
  expect(resolveFamiliarMedia('aa5')).toEqual(resolveFamiliarMedia());
});

it.each([
  ['最終傷害 (%)', '2.5', '最終傷害', '+2.5%'],
  ['物理攻擊力（％）', '+5％', '物理攻擊力', '+5%'],
  ['STR%', '14%%', 'STR', '+14%'],
  ['魔法攻擊力', '-3', '魔法攻擊力', '-3'],
  ['暈眩效果', '攻擊時有 12% 機率發動', '暈眩效果', '攻擊時有 12% 機率發動'],
  ['攻擊時有一定的機率發動一定等級的暈眩效果', '12 / 3', '暈眩效果', '12% 機率 · Lv.3'],
])('formats %s with value %s', (option_name, option_value, label, value) => {
  expect(formatFamiliarOption({ option_name, option_value })).toMatchObject({ label, value });
});

it.each([
  ['false', 'not link', '20', '傳說'],
  ['false', 'not link', '10', '罕見'],
  ['false', 'not link', '8', '稀有'],
  ['false', 'not link', '2', '普通'],
  ['true', 'not link', '25', '傳說'],
  ['true', 'not link', '12', '罕見'],
  ['true', 'not link', '10', '稀有'],
  ['false', '1', '2', '傳說'],
  ['false', '2', '1', '罕見'],
  ['true', 'vip', '2.5', '傳說'],
  ['true', '3', '+1.5%', '罕見'],
  ['true', '3', '2', '階級未知'],
  ['false', 'not link', '3', '階級未知'],
])('uses the correct final damage table (special %s, slot %s, value %s)', (familiar_special_flag, slot_id, value, grade) => {
  expect(inferFamiliarGrade({ familiar_special_flag, slot_id, option: [finalDamage(value)] })).toBe(grade);
});

it('uses full summoned values, distinguishes flat and percentage stats, and rejects conflicts and raw grade fields', () => {
  expect(inferFamiliarGrade({ summoned_flag: 'true', slot_id: '1', option: [finalDamage('20')] })).toBe('傳說');
  expect(inferFamiliarGrade({ option: [{ option_name: '全屬性 (%)', option_value: '10' }] })).toBe('傳說');
  expect(inferFamiliarGrade({ option: [{ option_name: '全屬性', option_value: '10' }] })).toBe('罕見');
  expect(inferFamiliarGrade({ option: [{ option_name: '暈眩效果', option_value: '9 / 3' }] })).toBe('罕見');
  expect(inferFamiliarGrade({ option: [finalDamage('10'), finalDamage('20')] })).toBe('階級未知');
  expect(inferFamiliarGrade({ option_level: 5, familiar_grade: '傳說', option: [{ option_name: '未知效果', option_value: '20' }] })).toBe('階級未知');
});

describe('familiar previews and links', () => {
  let host: HTMLElement;
  let root: Root;
  const render = (familiar: CharacterFamiliar, lastUpdated = '2026-12-25') => {
    act(() => root.render(<Familiar data={{ familiar, lastUpdated } as DashboardData} />));
  };
  const slot = (id: string) => host.querySelector<HTMLElement>('[data-slot-id="' + id + '"]')!;
  const detail = () => document.querySelector<HTMLElement>('[role="tooltip"]');
  const trigger = () => host.querySelector<HTMLButtonElement>('.maple-familiar-card button')!;
  const special: FamiliarInfo = {
    familiar_name: '綠水靈', familiar_nickname: '小綠', look_name: '嫩寶', familiar_special_flag: 'true',
    skill_name: '閃電', summoned_flag: 'true', option: [finalDamage('25'), finalDamage('25'), finalDamage('25')],
  };
  beforeEach(() => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    host = document.body.appendChild(document.createElement('div'));
    root = createRoot(host);
  });
  afterEach(() => {
    act(() => root.unmount());
    host.remove();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });

  it('joins same-name cards only by slot ID, keeps all four slots in order, and shows three real options', () => {
    render({
      familiar_info: [
        { familiar_name: '綠水靈', familiar_nickname: '乙', slot_id: '2', option: [finalDamage('1')] },
        { familiar_name: '綠水靈', familiar_nickname: '甲', slot_id: '1', option: [finalDamage('2'), finalDamage('2'), finalDamage('2')] },
      ],
      familiar_link_slot: [
        { slot_id: 'vip', active_flag: 'false', familiar_name: '嫩寶', expire_date: '2026-12-26T10:00+08:00' },
        { slot_id: '2', active_flag: 'false', familiar_name: '綠水靈', expire_date: '2026-12-24T23:59+08:00' },
        { slot_id: '1', active_flag: 'true', familiar_name: '綠水靈', expire_date: '2026-12-23' },
      ],
    });
    expect([...host.querySelectorAll('.maple-familiar-slot-title')].map(el => el.textContent)).toEqual(['羈絆 1', '羈絆 2', '羈絆 3', 'VIP']);
    expect(slot('1').textContent).toContain('啟用中');
    expect(slot('1').textContent).toContain('甲');
    expect(slot('1').querySelectorAll('.maple-familiar-option')).toHaveLength(3);
    expect(slot('1').textContent).toContain('+2%');
    expect(slot('2').textContent).toContain('已過期');
    expect(slot('2').textContent).toContain('乙');
    expect(slot('2').textContent).toContain('+1%');
    expect(slot('3').textContent).toContain('未配置');
    expect(slot('vip').textContent).toContain('未啟用');
    expect(slot('vip').textContent).toContain('嫩寶');
    expect(slot('vip').querySelector('img')?.src).toBe(cdn + '/icons/2870000.png');
    act(() => slot('2').querySelector('button')!.click());
    expect(detail()?.textContent).toContain('乙');
    expect(detail()?.textContent).not.toContain('推算 ·');
    expect(detail()?.querySelector<HTMLImageElement>('.maple-familiar-symbol-img')?.src).toBe(`${uiCdn}/symbol-3.png`);
    expect(detail()?.querySelector<HTMLImageElement>('.maple-familiar-grade-banner-img')?.src).toBe(`${uiCdn}/tooltip-grade-3.png`);
  });

  it('uses the Taiwan clock today, midnight for historical snapshots, and supports slot-only data', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2027-01-01T16:30:00Z'));
    const data = { familiar_link_slot: [
      { slot_id: 'vip', familiar_name: '嫩寶', active_flag: 'false', expire_date: '2027-01-02T00:15:00' },
      { slot_id: '1', familiar_name: '紅寶', active_flag: 'false', expire_date: '2027-01-01T16:45Z' },
      { slot_id: '2', familiar_name: '藍寶', active_flag: 'false', expire_date: '2027-01-01T00:00:00+08:00' },
    ] };
    render(data, '2027-01-01');
    expect(slot('vip').textContent).toContain('未啟用');
    expect(slot('2').textContent).toContain('未啟用');
    render(data, '2027-01-02');
    expect(slot('vip').textContent).toContain('已過期');
    expect(slot('1').textContent).toContain('未啟用');
    expect(slot('2').textContent).toContain('已過期');
  });

  it('loads the sprite only on demand, pins on click, supports keyboard and outside dismissal, and clamps to the viewport', () => {
    vi.stubGlobal('innerWidth', 360);
    vi.stubGlobal('innerHeight', 500);
    render({ familiar_list: [special] });
    expect(host.textContent).toContain('外型：嫩寶');
    expect(document.querySelector('img[src*="/large/"]')).toBeNull();
    const button = trigger();
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
      return this === button ? new DOMRect(300, 10, 60, 280) : new DOMRect(0, 0, 312, 380);
    });
    expect([...host.querySelectorAll('button')].every(b => b.hasAttribute('data-no-glass'))).toBe(true);
    act(() => { button.dispatchEvent(new MouseEvent('mouseover', { bubbles: true })); });
    expect(detail()?.querySelector('img')?.src).toBe(cdn + '/large/9970000.webp');
    expect(detail()?.textContent).toContain('小綠「綠水靈」外型：嫩寶');
    expect(detail()?.textContent).toContain('閃電');
    expect(detail()?.textContent).not.toContain('推算 ·');
    expect(detail()?.querySelector<HTMLImageElement>('.maple-familiar-symbol-img')?.src).toBe(`${uiCdn}/symbol-7.png`);
    expect(detail()?.querySelector<HTMLImageElement>('.maple-familiar-grade-banner-img')?.src).toBe(`${uiCdn}/tooltip-grade-7.png`);
    expect(detail()?.querySelectorAll('.maple-familiar-option')).toHaveLength(3);
    expect(detail()?.style.left).toBe('36px');
    expect(detail()?.style.top).toBe('108px');
    act(() => { button.dispatchEvent(new MouseEvent('mouseout', { bubbles: true })); });
    expect(detail()).toBeNull();
    act(() => button.focus());
    expect(detail()?.id).toBe(button.getAttribute('aria-describedby'));
    act(() => button.click());
    act(() => { button.dispatchEvent(new MouseEvent('mouseout', { bubbles: true })); });
    expect(detail()).toBeTruthy();
    act(() => { document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' })); });
    expect(detail()).toBeNull();
    act(() => button.click());
    expect(detail()).toBeTruthy();
    act(() => document.body.click());
    expect(detail()).toBeNull();
    expect(button.getAttribute('aria-expanded')).toBe('false');
  });

  it('removes failed images, shows paws for missing assets, and labels fallback art', () => {
    render({ familiar_info: [{ ...special, familiar_name: '子剛', look_name: '未知外型' }] });
    const icon = trigger().querySelector<HTMLImageElement>('.maple-familiar-media-img')!;
    expect(icon.src).toBe(cdn + '/icons/2871763.png');
    expect(icon.getAttribute('loading')).toBe('lazy');
    expect(icon.getAttribute('decoding')).toBe('async');
    expect(icon.alt).toBe('');
    act(() => { icon.dispatchEvent(new Event('error')); });
    expect(trigger().querySelector('.maple-familiar-media-img')).toBeNull();
    expect(trigger().querySelector('.maple-familiar-art svg')).toBeTruthy();

    const edge = trigger().querySelector<HTMLImageElement>('.maple-familiar-card-edge')!;
    expect(edge.src).toBe(`${uiCdn}/card-edge-special-4.png`);
    act(() => { edge.dispatchEvent(new Event('error')); });
    expect(trigger().querySelector('.maple-familiar-card-edge')).toBeNull();

    act(() => trigger().click());
    expect(detail()?.textContent).toContain('此外型尚無圖資，顯示原始萌獸');
    const largeImg = detail()!.querySelector<HTMLImageElement>('.maple-familiar-media-img')!;
    expect(largeImg.src).toBe(cdn + '/large/9970832.webp');
    act(() => { largeImg.dispatchEvent(new Event('error')); });
    expect(detail()?.querySelector('.maple-familiar-media-img')).toBeNull();
    expect(detail()?.querySelector('.maple-familiar-art svg')).toBeTruthy();

    const symbolImg = detail()!.querySelector<HTMLImageElement>('.maple-familiar-symbol-img')!;
    expect(symbolImg.src).toBe(`${uiCdn}/symbol-7.png`);
    act(() => { symbolImg.dispatchEvent(new Event('error')); });
    expect(detail()?.querySelector('.maple-familiar-symbol-img')).toBeNull();
    expect(detail()?.querySelector('.maple-familiar-symbol-corner')?.textContent).toContain('傳說');

    const bannerImg = detail()!.querySelector<HTMLImageElement>('.maple-familiar-grade-banner-img')!;
    expect(bannerImg.src).toBe(`${uiCdn}/tooltip-grade-7.png`);
    act(() => { bannerImg.dispatchEvent(new Event('error')); });
    expect(detail()?.querySelector('.maple-familiar-grade-banner-img')).toBeNull();
    expect(detail()?.querySelector('.maple-familiar-grade-banner-fallback')?.textContent).toBe('特別萌獸 · 傳說');

    act(() => document.body.click());
    render({ familiar_info: [{ familiar_name: '未知萌獸', summoned_flag: 'true' }] });
    expect(trigger().querySelector('.maple-familiar-media-img')).toBeNull();
    expect(trigger().querySelector('.maple-familiar-art svg')).toBeTruthy();
  });

  it('keeps summoned and active links first, scores the remaining cards, and toggles the important filter', () => {
    render({
      familiar_info: [
        { familiar_name: '一般', option: [finalDamage('2')] },
        { familiar_name: '雙攻', option: Array(2).fill({ option_name: '物理攻擊力 (%)', option_value: '4' }) },
        { familiar_name: '終傷', option: [finalDamage('20')] },
        { familiar_name: '羈絆', slot_id: '1', option: [finalDamage('1')] },
        { familiar_name: '召喚', summoned_flag: 'true' },
      ],
      familiar_link_slot: [{ slot_id: '1', active_flag: 'true' }],
    });
    const names = () => [...host.querySelectorAll('.maple-familiar-card strong')].map(el => el.textContent);
    expect(names()).toEqual(['召喚', '羈絆', '終傷', '雙攻']);
    const toggle = host.querySelector<HTMLButtonElement>('.maple-familiar-toggle-btn')!;
    act(() => toggle.click());
    expect(names()).toEqual(['召喚', '羈絆', '終傷', '雙攻', '一般']);
    act(() => toggle.click());
    expect(names()).toHaveLength(4);
  });

  it('renders official empty link slots, VIP gold overlay, and silent error fallbacks', () => {
    render({
      familiar_link_slot: [
        { slot_id: '1', active_flag: 'false', familiar_name: null },
        { slot_id: '2', active_flag: 'false', familiar_name: null, expire_date: '2026-12-20' },
        { slot_id: 'vip', active_flag: 'false', familiar_name: null },
      ],
    });
    const slot1EmptyImg = slot('1').querySelector<HTMLImageElement>('.maple-familiar-slot-empty-bg')!;
    expect(slot1EmptyImg.src).toBe(FAMILIAR_UI_ASSETS.linkSlotEmpty);
    expect(slot('1').textContent).toContain('尚未放入萌獸');

    const slot2LockedImg = slot('2').querySelector<HTMLImageElement>('.maple-familiar-slot-empty-bg')!;
    expect(slot2LockedImg.src).toBe(FAMILIAR_UI_ASSETS.linkSlotLocked);

    const vipEmptyImg = slot('vip').querySelector<HTMLImageElement>('.maple-familiar-slot-empty-bg')!;
    const vipMarkImg = slot('vip').querySelector<HTMLImageElement>('.maple-familiar-slot-vip-mark')!;
    expect(vipEmptyImg.src).toBe(FAMILIAR_UI_ASSETS.linkSlotEmpty);
    expect(vipMarkImg.src).toBe(FAMILIAR_UI_ASSETS.linkSlotVipMark);

    act(() => {
      vipEmptyImg.dispatchEvent(new Event('error'));
      vipMarkImg.dispatchEvent(new Event('error'));
    });
    expect(slot('vip').querySelector('.maple-familiar-slot-empty-fallback.is-vip')).toBeTruthy();
    expect(slot('vip').querySelector('.maple-familiar-vip-fallback-tag')?.textContent).toBe('VIP');

    render({
      familiar_info: [{ familiar_name: '嫩寶', slot_id: 'vip', option: [finalDamage('2')] }],
      familiar_link_slot: [{ slot_id: 'vip', active_flag: 'true', familiar_name: '嫩寶' }],
    });
    expect(slot('vip').querySelector<HTMLImageElement>('.maple-familiar-card-vip-mark')?.src).toBe(FAMILIAR_UI_ASSETS.linkSlotVipMark);
  });

  it('maps grade indices, official symbols, banners, and card edges for normal and special familiars', () => {
    expect(getFamiliarGradeIndex('普通', false)).toBe(0);
    expect(getFamiliarGradeIndex('特殊', false)).toBe(1);
    expect(getFamiliarGradeIndex('稀有', false)).toBe(2);
    expect(getFamiliarGradeIndex('罕見', false)).toBe(3);
    expect(getFamiliarGradeIndex('傳說', false)).toBe(4);
    expect(getFamiliarGradeIndex('稀有', true)).toBe(5);
    expect(getFamiliarGradeIndex('罕見', true)).toBe(6);
    expect(getFamiliarGradeIndex('傳說', true)).toBe(7);
    expect(getFamiliarGradeIndex('階級未知', false)).toBeNull();

    expect(resolveFamiliarGradeUi('罕見', false)).toEqual({
      index: 3,
      symbolUrl: `${uiCdn}/symbol-3.png`,
      tooltipGradeUrl: `${uiCdn}/tooltip-grade-3.png`,
      cardEdgeUrl: `${uiCdn}/card-edge-normal-3.png`,
    });
    expect(resolveFamiliarGradeUi('傳說', true)).toEqual({
      index: 7,
      symbolUrl: `${uiCdn}/symbol-7.png`,
      tooltipGradeUrl: `${uiCdn}/tooltip-grade-7.png`,
      cardEdgeUrl: `${uiCdn}/card-edge-special-4.png`,
    });
    expect(resolveFamiliarGradeUi('階級未知', false)).toEqual({
      index: null,
      symbolUrl: null,
      tooltipGradeUrl: null,
      cardEdgeUrl: null,
    });

    render({ familiar_info: [{ familiar_name: '子剛', familiar_special_flag: 'true', look_name: '嫩寶', option: [finalDamage('25')] }] });
    act(() => trigger().click());
    expect(detail()?.querySelector<HTMLImageElement>('.maple-familiar-symbol-img')?.src).toBe(`${uiCdn}/symbol-7.png`);
    expect(detail()?.querySelector<HTMLImageElement>('.maple-familiar-tooltip-mask')?.src).toBe(FAMILIAR_UI_ASSETS.tooltipMask);
    expect(detail()?.querySelector<HTMLImageElement>('.maple-familiar-appearance-bg')?.src).toBe(FAMILIAR_UI_ASSETS.tooltipAppearance);
    expect(detail()?.querySelector<HTMLImageElement>('.maple-familiar-grade-banner-img')?.src).toBe(`${uiCdn}/tooltip-grade-7.png`);
  });

  it('uses 5-column desktop grid and preserves clean light-mode card & original-size detail styling', () => {
    expect(getFamiliarGridClass(0)).toBe('grid-cols-1');
    expect(getFamiliarGridClass(1)).toBe('grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5');
    expect(getFamiliarGridClass(2)).toBe('grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5');
    expect(getFamiliarGridClass(5)).toBe('grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5');

    const makeCards = (count: number) => Array.from({ length: count }, (_, idx) => ({
      familiar_name: '綠水靈',
      familiar_nickname: `萌獸${idx + 1}`,
      summoned_flag: 'true',
    }));

    render({ familiar_info: makeCards(2) });
    expect(host.querySelector('.maple-familiar-cards')?.className).toContain('grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5');

    render({ familiar_info: makeCards(5) });
    expect(host.querySelector('.maple-familiar-cards')?.className).toContain('grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5');

    const css = fs.readFileSync(path.resolve(process.cwd(), '.vitepress/theme/maplestory/components/modals.css'), 'utf8');
    const familiarSection = css.slice(css.indexOf('8. Familiar Section'), css.indexOf('9. Exported Character Share Card'));
    expect(familiarSection).not.toContain('--hb-button-edge');
    expect(familiarSection).toContain('--familiar-card: rgba(246, 252, 254, 0.92)');
    expect(familiarSection).toContain('rgba(8, 105, 125, 0.22)');
    expect(familiarSection).toContain('rgba(8, 130, 155, 0.08)');
    expect(familiarSection).toContain('width: min(329px, calc(100vw - 20px))');
    expect(familiarSection).toContain('max-width: 280px');
    expect(familiarSection).toContain('max-height: 240px');
    expect(familiarSection).toContain('image-rendering: pixelated');
    expect(familiarSection).toContain('width: 24px');
    expect(familiarSection).toContain('height: 32px');
  });
});
