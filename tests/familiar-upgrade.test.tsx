// @vitest-environment jsdom
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import Familiar, { formatFamiliarOption, inferFamiliarGrade } from '../.vitepress/theme/maplestory/components/Familiar';
import { resolveFamiliarMedia } from '../.vitepress/theme/maplestory/data/familiarAssets';
import type { CharacterFamiliar, DashboardData, FamiliarInfo } from '../.vitepress/theme/maplestory/types';

const api = 'https://maplestory.io/api/TWMS/256';
const finalDamage = (value: string) => ({ option_name: '最終傷害 (%)', option_value: value });

it('resolves the exact look first, falls back to the original or a card, and never guesses a missing image', () => {
  expect(resolveFamiliarMedia('綠水靈', '嫩寶')).toEqual({
    matchedBy: 'look', iconUrl: api + '/item/2870000/icon', spriteUrl: api + '/mob/100000/icon',
  });
  expect(resolveFamiliarMedia('綠水靈萌獸', '子剛')).toEqual({
    matchedBy: 'name', iconUrl: api + '/item/2870008/icon', spriteUrl: api + '/mob/100006/icon',
  });
  expect(resolveFamiliarMedia('綠水靈', '黑化拉尼亞')).toEqual({
    matchedBy: 'look', iconUrl: api + '/item/2870862/icon', spriteUrl: api + '/item/2870862/icon',
  });
  expect(resolveFamiliarMedia('子剛', null)).toEqual({ matchedBy: 'none', iconUrl: null, spriteUrl: null });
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
    expect(slot('vip').querySelector('img')?.src).toBe(api + '/item/2870000/icon');
    act(() => slot('2').querySelector('button')!.click());
    expect(detail()?.textContent).toContain('乙');
    expect(detail()?.textContent).toContain('推算 · 罕見');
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
    expect(document.querySelector('img[src*="/mob/"]')).toBeNull();
    const button = trigger();
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
      return this === button ? new DOMRect(300, 10, 60, 280) : new DOMRect(0, 0, 312, 380);
    });
    expect([...host.querySelectorAll('button')].every(b => b.hasAttribute('data-no-glass'))).toBe(true);
    act(() => { button.dispatchEvent(new MouseEvent('mouseover', { bubbles: true })); });
    expect(detail()?.querySelector('img')?.src).toBe(api + '/mob/100000/icon');
    expect(detail()?.textContent).toContain('小綠「綠水靈」外型：嫩寶');
    expect(detail()?.textContent).toContain('閃電');
    expect(detail()?.textContent).toContain('推算 · 傳說');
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
    render({ familiar_info: [{ ...special, look_name: '子剛' }] });
    const icon = trigger().querySelector('img')!;
    expect(icon.getAttribute('loading')).toBe('lazy');
    expect(icon.getAttribute('decoding')).toBe('async');
    expect(icon.alt).toBe('');
    act(() => { icon.dispatchEvent(new Event('error')); });
    expect(trigger().querySelector('img')).toBeNull();
    expect(trigger().querySelector('.maple-familiar-art svg')).toBeTruthy();
    act(() => trigger().click());
    expect(detail()?.textContent).toContain('此外型尚無圖資，顯示原始萌獸');
    act(() => { detail()!.querySelector('img')!.dispatchEvent(new Event('error')); });
    expect(detail()?.querySelector('img')).toBeNull();
    expect(detail()?.querySelector('.maple-familiar-art svg')).toBeTruthy();
    act(() => document.body.click());
    render({ familiar_info: [{ familiar_name: '子剛', summoned_flag: 'true' }] });
    expect(trigger().querySelector('img')).toBeNull();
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
});
