// @vitest-environment jsdom
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { buildNexonProxyTarget } from '../functions/_shared/nexon-proxy';
import { fetchCharacterData, getTaiwanDate } from '../.vitepress/theme/maplestory/services/nexonService';
import SkillSearchPanel from '../.vitepress/theme/maplestory/components/SkillSearchPanel';

const ocid = 'abcdefghijklmnop';
const regular = ['0', '1', '2', '3', '4', '5', '6'];
const hyper = ['hyperpassive', 'hyperactive'];
const allGrades = [...regular, '1.5', '2.5', ...hyper];
const nextEffects: Record<string, string> = {
  '1.5': '傷害 120%\\n持續 4 秒',
  '2.5': ' 傷害 100%\r\n持續 3 秒 ',
  hyperactive: ' ',
};

describe('NEXON skill grade validation', () => {
  const proxy = (grade: string) => {
    const url = new URL('https://holybear.tw/api/nexon/character/skill');
    url.searchParams.set('ocid', ocid);
    url.searchParams.set('character_skill_grade', grade);
    return buildNexonProxyTarget('character/skill', url);
  };

  it.each(allGrades)('forwards %s unchanged', grade => {
    const target = proxy(grade);
    expect(target.pathname).toBe('/maplestorytw/v1/character/skill');
    expect(target.searchParams.get('character_skill_grade')).toBe(grade);
  });

  it.each(['7', '99', '1.2', 'hyper', '01', '2.50', 'HyperActive', ' 1.5', 'hyperpassive ', ''])(
    'rejects "%s" with invalid_skill_grade', grade => {
      expect(() => proxy(grade)).toThrow(expect.objectContaining({ status: 400, code: 'invalid_skill_grade' }));
    },
  );
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

async function loadCharacter(job: string, {
  mode = 'full', advancement = '6', date = '2026-12-01', failedGrade = '',
}: { mode?: 'full' | 'tools' | 'compare'; advancement?: string; date?: string; failedGrade?: string } = {}) {
  vi.useFakeTimers();
  const urls: URL[] = [];
  vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL) => {
    const url = new URL(String(input), 'https://holybear.tw');
    urls.push(url);
    if (url.pathname.endsWith('/id')) return Response.json({ ocid });
    if (url.pathname.endsWith('/character/basic')) {
      return Response.json({ character_name: job, character_class: job, character_class_level: advancement, date });
    }
    if (url.pathname.endsWith('/character/skill')) {
      const grade = url.searchParams.get('character_skill_grade') ?? '';
      if (grade === failedGrade) return new Response(null, { status: 404 });
      return Response.json({
        date, character_class: job, character_skill_grade: grade,
        character_skill: [{
          skill_name: '招式 ' + grade, skill_level: 1, skill_description: '', skill_icon: '',
          skill_effect: '傷害 100%\\n持續 3 秒',
          skill_effect_next: nextEffects[grade] ?? null,
        }],
      });
    }
    return new Response(null, { status: 404 });
  }));

  const pending = fetchCharacterData(job, '', date, mode);
  await vi.runAllTimersAsync();
  const data = await pending;
  vi.useRealTimers();
  expect(urls.filter(url => url.pathname.endsWith('/character/basic'))).toHaveLength(1);
  const requests = urls.filter(url => url.pathname.endsWith('/character/skill'));
  const grades = requests.map(url => url.searchParams.get('character_skill_grade')).sort();
  return { data, requests, grades };
}

describe('full dashboard skills', () => {
  it.each(['影武者', 'Dual Blade'])('loads all grades once for %s on the selected date', async job => {
    const { data, requests, grades } = await loadCharacter(job);
    expect(grades).toEqual([...allGrades].sort());
    expect(requests.every(url => url.searchParams.get('date') === '2026-12-01'
      && url.searchParams.get('ocid') === ocid)).toBe(true);
    expect(data.skill1_5).toMatchObject({
      character_skill_grade: '1.5', character_skill: [{ skill_effect_next: '傷害 120%\\n持續 4 秒' }],
    });
    expect(data.skill2_5?.character_skill_grade).toBe('2.5');
    expect(data.skillHyperPassive?.character_skill_grade).toBe('hyperpassive');
    expect(data.skillHyperActive?.character_skill_grade).toBe('hyperactive');
    expect(data.skill5?.character_skill_grade).toBe('5');
    expect(data.skill6?.character_skill_grade).toBe('6');
  });

  it('skips half grades for other classes and keeps later groups aligned after a failed request', async () => {
    const { data, requests, grades } = await loadCharacter('暗影神偷', {
      advancement: '4', date: getTaiwanDate(), failedGrade: 'hyperpassive',
    });
    expect(grades).toEqual([...regular, ...hyper].sort());
    expect(requests.every(url => !url.searchParams.has('date'))).toBe(true);
    expect(data.skillHyperPassive).toBeUndefined();
    expect(data.skillHyperActive?.character_skill_grade).toBe('hyperactive');
    expect(data.skill6?.character_skill_grade).toBe('6');
  });

  it('omits hyper skills before fourth job', async () => {
    expect((await loadCharacter('英雄', { advancement: '3' })).grades).toEqual(regular);
  });

  it('keeps the original requests if both job and advancement are missing', async () => {
    expect((await loadCharacter('', { advancement: '' })).grades).toEqual(regular);
  });

  it('still fetches hyper skills for a known job without an advancement field', async () => {
    expect((await loadCharacter('主教', { advancement: '' })).grades).toEqual([...regular, ...hyper].sort());
  });

  it.each(['tools', 'compare'] as const)('keeps %s free of automatic skill requests', async mode => {
    expect((await loadCharacter('影武者', { mode })).requests).toHaveLength(0);
  });
});

describe('SkillSearchPanel', () => {
  let host: HTMLDivElement;
  let root: Root;
  beforeEach(() => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} });
    host = document.createElement('div');
    document.body.appendChild(host);
    root = createRoot(host);
  });
  afterEach(() => {
    act(() => root.unmount());
    host.remove();
  });

  it('filters all four new groups and only shows distinct, non-empty next effects', async () => {
    const { data } = await loadCharacter('影武者');
    act(() => root.render(<SkillSearchPanel data={data} />));
    const track = host.querySelector('.maple-tab-scroll .pure-liquid-seg[aria-label="轉職篩選"]')!;
    const tabs = Array.from(track.querySelectorAll<HTMLButtonElement>('[role="tab"]'));
    expect(tabs).toHaveLength(12);
    for (const [label, grade] of [
      ['1.5 轉', '1.5'], ['2.5 轉', '2.5'], ['超技能被動', 'hyperpassive'], ['超技能主動', 'hyperactive'],
    ]) {
      const tab = tabs.find(button => button.textContent?.startsWith(label))!;
      act(() => tab.click());
      expect(tab.getAttribute('aria-selected')).toBe('true');
      expect(host.querySelectorAll('li')).toHaveLength(1);
      const card = host.querySelector('li')!;
      expect(card.querySelector('strong')?.textContent).toBe('招式 ' + grade);
      expect(card.textContent).toContain(label);
      if (grade === '1.5') {
        expect(card.textContent).toContain('傷害 100%\n持續 3 秒');
        expect(card.textContent).toContain('下一等級效果');
        expect(card.textContent).toContain('傷害 120%\n持續 4 秒');
      } else {
        expect(card.textContent).not.toContain('下一等級效果');
      }
    }
    act(() => tabs[0].click());
    const input = host.querySelector<HTMLInputElement>('input[type="search"]')!;
    act(() => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, '120%');
      input.dispatchEvent(new Event('input', { bubbles: true }));
    });
    expect(host.querySelectorAll('li')).toHaveLength(1);
    expect(host.querySelector('li strong')?.textContent).toBe('招式 1.5');
  });

  it('omits absent and empty half-grade groups from the tabs', async () => {
    const { data } = await loadCharacter('英雄');
    const emptyGroup = { ...data.skill1!, character_skill_grade: '1.5', character_skill: [] };
    act(() => root.render(<SkillSearchPanel data={{ ...data, skill1_5: emptyGroup }} />));
    const track = host.querySelector('[aria-label="轉職篩選"]')!;
    expect(track.textContent).not.toMatch(/1\.5 轉|2\.5 轉/);
    expect(track.textContent).toContain('超技能被動');
    expect(track.textContent).toContain('超技能主動');
  });
});
