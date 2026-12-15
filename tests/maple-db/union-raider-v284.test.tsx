// @vitest-environment jsdom
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import UnionRaiderSection from '../../.vitepress/theme/maplestory/components/UnionRaiderSection';
import { getActiveUnionStats } from '../../.vitepress/theme/maplestory/services/unionRaider';
import type { CharacterUnionRaider } from '../../.vitepress/theme/maplestory/types';

const legacyPayload: CharacterUnionRaider = {
  date: null,
  use_preset_no: 1,
  union_raider_stat: ['增加爆擊機率 5%'],
  union_occupied_stat: ['增加攻擊力 15'],
  union_raider_preset_1: {
    union_occupied_stat: ['增加攻擊力 15'],
    union_raider_stat: ['增加爆擊機率 4%'],
    union_block: [],
    union_inner_stat: [],
  },
};
let container: HTMLDivElement;
let root: ReturnType<typeof createRoot>;

beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  container = document.createElement('div');
  root = createRoot(container);
});

afterEach(() => {
  act(() => root.unmount());
  vi.unstubAllGlobals();
});

describe('V284 union raider display', () => {
  it('stays hidden while the current Taiwan response only has pre-V284 records', () => {
    act(() => root.render(<UnionRaiderSection unionRaider={legacyPayload} />));
    expect(container.innerHTML).toBe('');
    expect(getActiveUnionStats(legacyPayload)).toBeNull();
  });

  it('switches to preset 10 without changing automatic attack member effects', () => {
    const raider: CharacterUnionRaider = {
      ...legacyPayload,
      union_state_stat: ['增加INT 75'],
      union_state_stat_preset: [
        { preset_no: 1, union_state_stat: ['增加INT 75'] },
        { preset_no: 10, union_state_stat: ['增加爆擊傷害 20%'] },
      ],
      union_max_point: 250,
    };
    act(() => root.render(<UnionRaiderSection unionRaider={raider} />));
    expect(container.textContent).toContain('增加INT 75');
    expect(getActiveUnionStats(raider)).toEqual(['增加INT 75']);
    act(() => container.querySelector<HTMLButtonElement>('button[aria-label="預設 10"]')?.click());
    expect(container.textContent).toContain('增加爆擊傷害 20%');
    expect(container.textContent).toContain('增加爆擊機率 5%');
    expect(container.textContent).not.toContain('增加INT 75');
    expect(container.textContent).not.toContain('增加爆擊機率 4%');
  });

  it('stays hidden for a character without union raider data', () => {
    const union = { date: null, union_grade: null, union_level: null };
    act(() => root.render(<UnionRaiderSection union={union} />));
    expect(container.innerHTML).toBe('');
  });

  it('keeps old occupation effects available on dates before V284', () => {
    const history = { ...legacyPayload, date: '2026-12-01T00:00+08:00' };
    act(() => root.render(<UnionRaiderSection unionRaider={history} />));
    expect(container.querySelectorAll('button')).toHaveLength(5);
    expect(container.textContent).toContain('舊版佔領加成');
    expect(container.textContent).toContain('增加攻擊力 15');
    expect(getActiveUnionStats(history)).toEqual(['增加攻擊力 15']);
  });
});
