// @vitest-environment jsdom
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import CharacterDetails from '../.vitepress/theme/maplestory/components/CharacterDetails';
import {
  resolveUnionArtifactCrystalUrl, resolveUnionArtifactGradeUrl, resolveUnionBadgeUrl,
} from '../.vitepress/theme/maplestory/data/unionAssets';
import type { DashboardData } from '../.vitepress/theme/maplestory/types';

const cdn = 'https://cdn.holybear.tw/union';

it('依台版名稱解析全部 25 階聯盟徽章，接受不同空白與階段後綴', () => {
  const tiers = ['新手戰地聯盟', '老手戰地聯盟', '大師戰地聯盟', '宗師戰地聯盟', '總司令聯盟'];
  tiers.forEach((tier, index) => {
    for (let step = 1; step <= 5; step++) {
      const file = String(index * 5 + step).padStart(2, '0');
      const url = `${cdn}/badges/grade-${file}.png`;
      expect(resolveUnionBadgeUrl(`${tier} ${step}`)).toBe(url);
      expect(resolveUnionBadgeUrl(`${tier}${step}`)).toBe(url);
      expect(resolveUnionBadgeUrl(` ${tier}　${step} 階段 `)).toBe(url);
    }
  });
  for (const grade of [null, '', '聯盟', '總司令戰地聯盟 2', '總司令聯盟 0', '宗師戰地聯盟 6', '新手戰地聯盟 11']) {
    expect(resolveUnionBadgeUrl(grade)).toBeNull();
  }
});

it('九種水晶依 WZ 共用原圖、小圖及停用圖，搭配等級標記共 78 張', () => {
  const names = ['菇菇寶貝', '綠水靈', '刺菇菇', '木妖', '石巨人', '巴洛古', '殘暴炎魔', '粉豆', '拉圖斯'];
  const urls = new Set<string | null>();
  for (let level = 1; level <= 5; level++) {
    names.forEach((name, index) => {
      const base = `${cdn}/artifact/crystal-0${index + 1}`;
      const full = resolveUnionArtifactCrystalUrl(`水晶：${name}`, level, true);
      const small = resolveUnionArtifactCrystalUrl(` 水晶 : ${name} `, level, true, 'small');
      const disabled = resolveUnionArtifactCrystalUrl(name, level, false);
      expect(full).toBe(`${base}-lv${level === 1 || level === 5 ? level : 2}.png`);
      expect(small).toBe(`${base}-small-lv${level <= 2 ? 1 : level <= 4 ? 3 : 5}.png`);
      expect(disabled).toBe(`${base}-disabled.png`);
      expect(resolveUnionArtifactCrystalUrl(name, level, true)).toBe(full);
      urls.add(full).add(small).add(disabled);
    });
    for (const variant of ['enabled', 'small', 'disabled'] as const) {
      const grade = resolveUnionArtifactGradeUrl(level, variant);
      expect(grade).toBe(`${cdn}/artifact/grade-${variant}-${level}.png`);
      urls.add(grade);
    }
  }
  expect(urls.size).toBe(78);
});

it('不推測未知名稱或無效等級，未啟用欄位可用停用圖', () => {
  for (const name of [null, '', '水晶：', '水晶：藍菇菇', '藍菇菇', '未知水晶']) {
    expect(resolveUnionArtifactCrystalUrl(name, 3, true)).toBeNull();
    expect(resolveUnionArtifactCrystalUrl(name, 3, false)).toBeNull();
  }
  for (const level of [0, -1, 1.5, 6, NaN]) {
    expect(resolveUnionArtifactCrystalUrl('木妖', level, true)).toBeNull();
    expect(resolveUnionArtifactGradeUrl(level, 'small')).toBeNull();
  }
  expect(resolveUnionArtifactCrystalUrl('木妖', 0, false)).toBe(cdn + '/artifact/crystal-04-disabled.png');
});

describe('角色詳情的聯盟與神器', () => {
  let host: HTMLElement;
  let root: Root;
  const render = (grade: string, level = 4) => {
    const data = {
      union: { union_grade: grade, union_level: 11000, date: null },
      unionArtifact: {
        union_artifact_crystal: [
          { name: '水晶：拉圖斯', level, validity_flag: '0', crystal_option_name_1: '傷害' },
          { name: '粉豆', level: 5, validity_flag: '1' },
          { name: '水晶：未知', level: 3 },
          { name: '木妖', level: 0 },
        ],
      },
    } as DashboardData;
    act(() => root.render(<CharacterDetails data={data} apiKey="" />));
  };
  const badge = () => host.querySelector<HTMLImageElement>('.maple-rs-head img[src*="/badges/"]');
  const cards = () => host.querySelectorAll<HTMLElement>('.maple-rs-crystal-item');
  const crystal = (i: number) => cards()[i].querySelector<HTMLImageElement>('img.maple-rs-crystal-img');
  beforeEach(() => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} });
    host = document.body.appendChild(document.createElement('div'));
    root = createRoot(host);
  });
  afterEach(() => {
    act(() => root.unmount());
    host.remove();
    vi.unstubAllGlobals();
  });

  it('依 API 名稱與過期旗標配圖，補齊空位時不重複已顯示的水晶', () => {
    render('總司令聯盟 2階段');
    expect(badge()?.src).toBe(cdn + '/badges/grade-22.png');
    expect(badge()?.alt).toBe('總司令聯盟 2階段');
    expect(badge()?.width).toBe(64);
    expect(cards()).toHaveLength(9);
    expect(crystal(0)?.src).toBe(cdn + '/artifact/crystal-09-lv2.png');
    expect(crystal(0)?.srcset).toContain('crystal-09-small-lv3.png 1x');
    expect(crystal(1)?.src).toBe(cdn + '/artifact/crystal-08-disabled.png');
    expect(cards()[1].textContent).toContain('已過期');
    expect(crystal(2)).toBeNull();
    expect(cards()[2].textContent).toContain('水晶：未知');
    expect(crystal(3)?.src).toBe(cdn + '/artifact/crystal-04-disabled.png');
    expect(cards()[3].textContent).toContain('未啟用');
    expect(crystal(4)?.src).toBe(cdn + '/artifact/crystal-01-disabled.png');
    expect(host.querySelectorAll('img[src*="/crystal-09-"]')).toHaveLength(1);
    for (const img of host.querySelectorAll('img[src*="/union/"]')) {
      expect(img.getAttribute('loading')).toBe('lazy');
      expect(img.getAttribute('decoding')).toBe('async');
    }
  });

  it('載入失敗時移除破圖並保留文字，新階級與新水晶等級仍可顯示', () => {
    render('總司令聯盟 2');
    const marker = cards()[0].querySelector<HTMLImageElement>('img[src*="/grade-small-4"]')!;
    act(() => { marker.dispatchEvent(new Event('error')); });
    expect(marker.style.display).toBe('none');
    expect(crystal(0)).toBeTruthy();
    act(() => {
      badge()!.dispatchEvent(new Event('error'));
      crystal(0)!.dispatchEvent(new Event('error'));
    });
    expect(badge()).toBeNull();
    expect(host.textContent).toContain('總司令聯盟 2');
    expect(crystal(0)).toBeNull();
    expect(cards()[0].querySelector('svg')).toBeTruthy();
    expect(cards()[0].textContent).toContain('水晶：拉圖斯 Lv.4傷害');
    render('宗師戰地聯盟 3', 5);
    expect(badge()?.src).toBe(cdn + '/badges/grade-18.png');
    expect(crystal(0)?.src).toBe(cdn + '/artifact/crystal-09-lv5.png');
    render('未知聯盟');
    expect(badge()).toBeNull();
    expect(host.textContent).toContain('未知聯盟');
  });
});
