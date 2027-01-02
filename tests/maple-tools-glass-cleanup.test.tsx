// @vitest-environment jsdom
import { readFileSync } from 'node:fs';
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import CashSkillsPanel from '../.vitepress/theme/maplestory/components/CashSkillsPanel';
import LinkSkillPanel from '../.vitepress/theme/maplestory/components/LinkSkillPanel';
import MapleCheckup from '../.vitepress/theme/maplestory/components/MapleCheckup';
import MapleTasks from '../.vitepress/theme/maplestory/components/MapleTasks';
import SkillSearchPanel from '../.vitepress/theme/maplestory/components/SkillSearchPanel';
import type { DashboardData, EquipmentItem } from '../.vitepress/theme/maplestory/types';

const skill = (skill_name: string, skill_level: number) => ({
  skill_name, skill_level, skill_description: '', skill_effect: '', skill_icon: '',
});

const data: DashboardData = {
  ocid: 'glass-test',
  lastUpdated: '2026-12-31',
  basic: {
    character_name: '測試角色', character_class: '英雄', character_level: 280, character_exp: 0,
    world_name: '測試世界', character_gender: '男', character_class_level: '6',
    character_guild_name: '', character_image: '', character_exp_rate: '0',
  },
  stat: { date: null, character_class: '英雄', final_stat: [], remain_ap: 0 },
  ability: { date: null, ability_grade: '', ability_info: [], remain_fame: 0 },
  hyperStat: { character_class: '英雄', hyper_stat_preset_1: [], hyper_stat_preset_1_remain_point: 0 },
  equipment: {
    date: null, character_gender: '男', character_class: '英雄', preset_no: 1, title: null,
    item_equipment: [
      { item_name: '測試帽', item_equipment_slot: '帽子', scroll_upgradable_count: '1' },
      { item_name: '測試鞋', item_equipment_slot: '鞋子', scroll_upgradable_count: '2' },
    ] as EquipmentItem[],
  },
  skill4: {
    date: '2026-12-31', character_class: '英雄', character_skill_grade: '4',
    character_skill: [skill('測試技能', 10)],
  },
  linkSkill: {
    preset_no: 1,
    character_owned_link_skill: skill('自身技能', 2),
    character_link_skill: [skill('舊技能', 2), skill('共用技能', 1)],
    character_link_skill_preset_2: [skill('新技能', 2), skill('共用技能', 3)],
  },
  cashItemEquipment: {
    cash_item_equipment_base: [{ cash_item_name: '點裝帽', skill_info: [{ skill_name: '光環' }] }],
  } as unknown as DashboardData['cashItemEquipment'],
};

let host: HTMLElement;
let root: ReturnType<typeof createRoot>;

beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} });
  document.body.innerHTML = '<div id="maplestory-root"><section class="maple-dashboard maple-tools" data-no-glass><div class="mt-content"></div></section></div>';
  host = document.querySelector('.mt-content')!;
  root = createRoot(host);
});

afterEach(() => {
  act(() => root.unmount());
  document.body.replaceChildren();
  localStorage.clear();
  vi.unstubAllGlobals();
});

function button(label: string) {
  const target = Array.from(host.querySelectorAll('button')).find(el => el.textContent?.trim() === label);
  expect(target, label).toBeDefined();
  return target!;
}

function clickTextAction(label: string) {
  const target = button(label);
  expect(target.hasAttribute('data-no-glass')).toBe(true);
  expect([...target.classList]).toEqual(expect.arrayContaining(['min-h-8', 'px-2', 'py-1']));
  act(() => target.click());
}

describe('角色工具子元件', () => {
  it('keeps the search icons above both fields and the job skill list clear of clipping', () => {
    act(() => root.render(<><SkillSearchPanel data={data} /><LinkSkillPanel data={data} /></>));
    const fields = host.querySelectorAll('input[type="search"]');
    expect(fields).toHaveLength(2);
    for (const field of fields) {
      const icon = field.closest('label')!.querySelector('svg.lucide-search')!;
      expect([...icon.classList]).toEqual(expect.arrayContaining([
        'absolute', 'z-10', 'pointer-events-none', 'text-[var(--dash-ink)]',
      ]));
      expect(icon.getAttribute('class')).not.toMatch(/\b(hidden|invisible|opacity-0)\b/);
    }
    const panel = host.querySelector('[aria-label="已查詢角色技能搜尋"]')!;
    const list = panel.querySelector('ul')!;
    expect(list.querySelector('li')?.textContent).toContain('測試技能');
    for (const el of [panel, list]) {
      expect(el.className).not.toMatch(/overflow(?:-[xy])?-(?:clip|hidden)/);
    }
  });

  it('preserves each preset difference border and matching status text without the generic fill class', () => {
    act(() => root.render(<LinkSkillPanel data={data} />));
    act(() => button('預設 2').click());
    const rows = host.querySelectorAll<HTMLElement>('[aria-label="預設差異比對"] li');
    expect(rows).toHaveLength(3);
    for (const [label, color] of [
      ['新增', 'var(--hb-success)'],
      ['移除', 'var(--hb-error)'],
      ['等級變化 Lv.1 → Lv.3', 'var(--dash-cyan)'],
    ]) {
      const row = Array.from(rows).find(el => el.textContent?.includes(label))!;
      expect(row.style.borderColor).toBe(color);
      expect(row.classList.contains('bg-[var(--dash-fill)]')).toBe(false);
      const badge = Array.from(row.querySelectorAll('span')).find(el => el.textContent === label)!;
      expect(badge.style.color).toBe(color);
      expect(badge.closest('button, [role="button"]')).toBeNull();
    }
  });

  it('restores one ignored checkup issue and then all remaining issues', () => {
    act(() => root.render(<MapleCheckup data={data} />));
    act(() => button('忽略此項').click());
    act(() => button('忽略此項').click());
    expect(host.textContent).toContain('已忽略項目（2）');
    clickTextAction('恢復');
    expect(button('忽略此項').closest('li')?.textContent).toContain('測試帽');
    expect(button('恢復').closest('li')?.textContent).toContain('測試鞋');
    clickTextAction('全部恢復');
    expect(host.textContent).toContain('2 項提醒');
    expect(host.textContent).not.toContain('已忽略項目');
  });

  it('allows a long BOSS name to wrap with padding and restores its checkbox after reset', () => {
    act(() => root.render(<MapleTasks data={data} />));
    const add = button('守護天使綠水靈');
    expect([...add.querySelector('span')!.classList]).toEqual(expect.arrayContaining(['whitespace-normal', 'py-1']));
    act(() => add.click());
    expect(host.querySelectorAll('.mt2-roster-toggle[data-no-glass]')).toHaveLength(2);
    expect(host.querySelectorAll('.mt2-icon-btn[data-no-glass]')).toHaveLength(4);
    const checkbox = () => host.querySelector<HTMLInputElement>('.mt2-task-label input[type="checkbox"]')!;
    act(() => checkbox().click());
    expect(checkbox().checked).toBe(true);
    clickTextAction('重設勾選');
    expect(checkbox().checked).toBe(false);
    clickTextAction('復原上一步');
    expect(checkbox().checked).toBe(true);
  });
});

describe('角色工具共用樣式', () => {
  const components = '.vitepress/theme/maplestory/components';

  it('opts out of glass on the tools section and its dashboard dialog', () => {
    const tools = readFileSync(`${components}/MapleTools.tsx`, 'utf8');
    const dashboard = readFileSync(`${components}/MainDashboard.tsx`, 'utf8');
    expect(tools.match(/<section\b[^>]*aria-label="角色工具"[^>]*>/)?.[0]).toContain('data-no-glass');
    expect(dashboard.match(/<dialog\b[^>]*ref=\{toolsDialog\}[^>]*>/)?.[0]).toContain('data-no-glass');
  });

  it('excludes the Tailwind input background from the global paint layer', () => {
    const css = readFileSync('.vitepress/theme/style.css', 'utf8');
    act(() => root.render(<><style>{css}</style><input className="bg-[var(--vp-c-bg)]" /></>));
    const input = getComputedStyle(host.querySelector('input')!);
    expect(input.transform).toBe('none');
    expect(input.contain).not.toContain('paint');
  });

  it('leaves the tooltip heading block-level and information badges free of button shadows', () => {
    const css = readFileSync(`${components}/mapleTools.css`, 'utf8');
    host.style.setProperty('--hb-button-edge', '0px 2px 4px black');
    act(() => root.render(<>
      <style>{css}</style>
      <div className="maple-equipment-tooltip"><div className="text-center"><h3>裝備</h3></div></div>
      <LinkSkillPanel data={data} />
      <CashSkillsPanel data={data} />
    </>));
    expect(getComputedStyle(host.querySelector('.maple-equipment-tooltip h3')!).display).toBe('block');
    for (const label of ['目前穿戴', '使用中預設 1', '自身']) {
      const badge = Array.from(host.querySelectorAll('span')).find(el => el.textContent === label)!;
      expect(badge.closest('button, [role="button"]')).toBeNull();
      expect(getComputedStyle(badge).boxShadow).toMatch(/\bnone$/);
    }
  });
});
