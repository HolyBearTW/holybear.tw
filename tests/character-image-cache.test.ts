// @vitest-environment jsdom
import { act, createElement as h, Fragment, Profiler, useLayoutEffect } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useFullCharacterImage, type CharacterFigure } from '../.vitepress/theme/maplestory/hooks/useFullCharacterImage';
import ExpGoalTool from '../.vitepress/theme/maplestory/components/ExpGoalTool';
import expSource from '../.vitepress/theme/maplestory/components/ExpGoalTool.tsx?raw';
import BossDatabaseModal from '../.vitepress/theme/maplestory/components/BossDatabaseModal';
import { BOSS_HEALTH_DATA } from '../.vitepress/theme/maplestory/calculator/bossDamageCalculator';

let host: HTMLDivElement;
let root: Root;

beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  host = document.createElement('div');
  document.body.append(host);
  root = createRoot(host);
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
  localStorage.clear();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

function Figure({ source, report }: { source?: string; report: (figure?: CharacterFigure) => void }) {
  const figure = useFullCharacterImage(source);
  useLayoutEffect(() => { report(figure); });
  return null;
}

describe('useFullCharacterImage', () => {
  const images: HTMLImageElement[] = [];
  const pixels = new Uint8ClampedArray(500 * 500 * 4);
  pixels[(230 * 500 + 240) * 4 + 3] = 255;
  pixels[(290 * 500 + 258) * 4 + 3] = 255;
  const scan = vi.fn(() => ({ data: pixels }));

  beforeEach(() => {
    images.length = 0;
    scan.mockClear();
    vi.stubGlobal('Image', function () {
      const image = document.createElement('img');
      images.push(image);
      return image;
    });
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({
      drawImage: vi.fn(), getImageData: scan,
    } as unknown as CanvasRenderingContext2D);
    vi.spyOn(HTMLCanvasElement.prototype, 'toDataURL').mockImplementation(() => 'crop-' + scan.mock.calls.length);
  });

  async function finish(image: HTMLImageElement, event = 'load') {
    await act(async () => { image.dispatchEvent(new Event(event)); });
  }

  it('shares pending work and supplies the crop on the first commit of a new card', async () => {
    const source = '/avatar?action=A01';
    const grid = vi.fn();
    const card = vi.fn();
    act(() => root.render(h(Fragment, null, h(Figure, { source, report: grid }), h(Figure, { source, report: card }))));
    expect(images).toHaveLength(1);
    expect(images[0].src).toContain('action=A01&width=500&height=500');
    await finish(images[0]);
    const crop = { src: 'crop-1', width: 19, centerX: 10, belowFeet: 3 };
    expect(grid).toHaveBeenLastCalledWith(crop);
    expect(card).toHaveBeenLastCalledWith(crop);

    const reopened = vi.fn();
    act(() => root.render(h(Figure, { key: 'reopened', source, report: reopened })));
    expect(reopened.mock.calls).toEqual([[crop]]);
    expect(images).toHaveLength(1);
    expect(HTMLCanvasElement.prototype.getContext).toHaveBeenCalledOnce();
    expect(scan).toHaveBeenCalledExactlyOnceWith(0, 0, 500, 500);
    expect(HTMLCanvasElement.prototype.toDataURL).toHaveBeenCalledOnce();
  });

  it('updates on appearance changes, ignores late loads and retries failed downloads', async () => {
    const report = vi.fn();
    const render = (source?: string) => act(() => root.render(h(Figure, { source, report })));
    render('/change?action=A01');
    render('/change?action=A06');
    await finish(images[1]);
    await finish(images[0]);
    expect(report).toHaveBeenLastCalledWith(expect.objectContaining({ src: 'crop-1' }));
    render('/change?action=A01');
    expect(report).toHaveBeenLastCalledWith(expect.objectContaining({ src: 'crop-2' }));
    render('/retry');
    expect(report).toHaveBeenLastCalledWith(undefined);
    await finish(images[2], 'error');
    expect(report).toHaveBeenLastCalledWith({ src: '/retry', width: 96, centerX: 48, belowFeet: 10 });
    render();
    expect(report).toHaveBeenLastCalledWith(undefined);
    render('/retry');
    await finish(images[3]);
    expect(report).toHaveBeenLastCalledWith(expect.objectContaining({ src: 'crop-3' }));
  });

  it('evicts the least recently used crop when the 16 slots are full', async () => {
    const report = vi.fn();
    const show = (id: number) => act(() => root.render(h(Figure, { source: '/lru/' + id, report })));
    for (let i = 0; i < 16; i++) {
      show(i);
      await finish(images[i]);
    }
    show(0);
    show(16);
    await finish(images[16]);
    show(0);
    expect(images).toHaveLength(17);
    show(1);
    expect(images).toHaveLength(18);
    await finish(images[17]);
  });
});

it('uses a native reset dialog and only clears saved progress after confirmation', () => {
  expect(expSource).not.toContain('@zakisheriff/liquid-glass');
  vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} });
  const saved = { currentPercent: '37.5', logs: [{ id: '1', date: '2026-12-15', current: '37.5' }] };
  localStorage.setItem('maple:exp-goal', JSON.stringify(saved));
  const outerKey = vi.fn();
  act(() => root.render(h('div', { onKeyDown: outerKey }, h(ExpGoalTool))));
  expect(host.querySelector('.lg-paint')).toBeNull();
  const reset = host.querySelector<HTMLButtonElement>('button[data-no-glass][aria-haspopup="dialog"]')!;
  const dialog = host.querySelector('dialog')!;
  const [cancel, confirm] = dialog.querySelectorAll<HTMLButtonElement>('button[data-no-glass]');
  const current = host.querySelector<HTMLInputElement>('[placeholder="例如 37.5"]')!;
  for (const dismiss of [
    () => cancel.click(),
    () => dialog.click(),
    () => cancel.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })),
  ]) {
    act(() => reset.click());
    expect(dialog.open).toBe(true);
    act(() => { dismiss(); });
    expect(dialog.open).toBe(false);
    expect(current.value).toBe('37.5');
    expect(host.textContent).toContain('2026-12-15');
  }
  expect(outerKey).not.toHaveBeenCalled();

  dialog.showModal = vi.fn(() => { dialog.open = true; });
  dialog.close = vi.fn(() => { dialog.open = false; });
  act(() => reset.click());
  expect(dialog.showModal).toHaveBeenCalledOnce();
  act(() => confirm.click());
  expect(dialog.close).toHaveBeenCalledOnce();
  expect(current.value).toBe('');
  expect(host.textContent).toContain('已重置本機紀錄');
  expect(JSON.parse(localStorage.getItem('maple:exp-goal')!)).toMatchObject({ currentPercent: '', logs: [] });
});

it('mounts BOSS rows in batches and searches and sorts across the full dataset', () => {
  const counts: number[] = [];
  const rows = () => Array.from(document.querySelectorAll('.maple-boss-db-row'));
  act(() => root.render(h(Profiler, {
    id: 'boss',
    onRender: () => { counts.push(rows().length); },
  }, h(BossDatabaseModal, { onClose: vi.fn() }))));
  expect(counts[0]).toBe(20);
  expect(counts.at(-1)).toBe(BOSS_HEALTH_DATA.length);
  expect(counts.slice(1).every((count, i) => count - counts[i] <= 20)).toBe(true);

  const search = document.querySelector<HTMLInputElement>('[aria-label="搜尋 BOSS 名稱"]')!;
  const sort = document.querySelector<HTMLSelectElement>('.maple-boss-db-sort-select')!;
  const keyword = '殘暴炎魔';
  act(() => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(search, keyword);
    search.dispatchEvent(new Event('input', { bubbles: true }));
    sort.value = 'hp-asc';
    sort.dispatchEvent(new Event('change', { bubbles: true }));
  });
  const expected = BOSS_HEALTH_DATA.filter(row => row.name.includes(keyword)).sort((a, b) => a.hpTrillion - b.hpTrillion);
  expect(rows().map(row => row.querySelector('.maple-boss-db-formula')!.textContent)).toEqual(expected.map(row => row.formula));
  for (const selector of ['.maple-boss-db-diff-mobile', '.maple-boss-db-diff-desktop']) {
    expect(rows().map(row => row.querySelector(selector)!.textContent)).toEqual(expected.map(row => row.difficulty));
  }
  const easy = Array.from(document.querySelectorAll<HTMLButtonElement>('[aria-label="難度篩選"] button'))
    .find(button => button.textContent === '簡單')!;
  act(() => easy.click());
  expect(rows()).toHaveLength(1);
  expect(rows()[0].querySelector('.maple-boss-db-diff-desktop')!.textContent).toBe('簡單');
});
