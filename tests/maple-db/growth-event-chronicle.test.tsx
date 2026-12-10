// @vitest-environment jsdom
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { GrowthEventChronicle, PermanentBackfillHint } from '../../.vitepress/theme/maplestory/components/CharacterGrowthHistory';
import type { GrowthHistoryEvent } from '../../.vitepress/theme/maplestory/services/growthTypes';

const events = (count: number, start: string): GrowthHistoryEvent[] => Array.from({ length: count }, (_, index) => ({
  date: `${start}-${String(index + 1).padStart(2, '0')}`,
  type: 'level',
  from: String(index),
  to: String(index + 1),
}));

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

describe('growth event chronicle pagination', () => {
  it('shows five records per page and moves to an older page', () => {
    const onStep = vi.fn();
    act(() => root.render(
      <GrowthEventChronicle
        events={events(5, '2026-12')}
        page={1}
        pageInput="1"
        total={6}
        totalPages={2}
        loading={false}
        onPageInput={() => undefined}
        onSubmitPage={(event) => event.preventDefault()}
        onStep={onStep}
      />,
    ));
    expect(container.querySelectorAll('article')).toHaveLength(5);
    expect(container.textContent).toContain('共 6 筆・第 1 / 2 頁');
    expect(container.textContent).toContain('最新');
    act(() => container.querySelectorAll('button')[2]?.click());
    expect(onStep).toHaveBeenCalledWith(2);
  });

  it('keeps the latest badge off older pages', () => {
    act(() => root.render(
      <GrowthEventChronicle
        events={events(1, '2025-10')}
        page={2}
        pageInput="2"
        total={6}
        totalPages={2}
        loading={false}
        onPageInput={() => undefined}
        onSubmitPage={(event) => event.preventDefault()}
        onStep={() => undefined}
      />,
    ));
    expect(container.textContent).not.toContain('最新');
    expect(container.querySelector<HTMLButtonElement>('button')?.disabled).toBe(false);
    expect(container.querySelectorAll('button')[2]?.disabled).toBe(true);
  });

  it('explains the permanent backfill conditions from the overview hint', () => {
    act(() => root.render(<PermanentBackfillHint />));
    expect(container.textContent).toContain('永久回補說明');
    expect(container.textContent).not.toContain('付款成功畫面');
    act(() => container.querySelector('button')?.click());
    expect(container.textContent).toContain('永久回補條件');
    expect(container.textContent).toContain('贊助');
    expect(container.textContent).toContain('PayPal');
    expect(container.textContent).toContain('付款成功畫面或確認信');
    expect(container.querySelector('a[href="/sponsor"]')).not.toBeNull();
  });
});
