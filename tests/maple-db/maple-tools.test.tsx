// @vitest-environment jsdom
import { Blob as NodeBlob } from 'node:buffer';
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, expect, it, vi } from 'vitest';
import MapleTools from '../../.vitepress/theme/maplestory/components/MapleTools';
import { useMapleSearch } from '../../.vitepress/theme/maplestory/hooks/useMapleSearch';
import { fetchPreviousWeekBasic } from '../../.vitepress/theme/maplestory/services/nexonService';

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  localStorage.clear();
  history.replaceState(null, '', location.pathname);
});

it('uses only the tool endpoints, reuses the result and anchors history to the selected day', async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  // jsdom does not calculate element geometry or intersections.
  class LayoutObserver {
    observe() {}
    unobserve() {}
    disconnect() {}
  }
  vi.stubGlobal('IntersectionObserver', LayoutObserver);
  vi.stubGlobal('ResizeObserver', LayoutObserver);
  vi.useFakeTimers();
  const urls: URL[] = [];
  vi.stubGlobal('fetch', async (input: string) => {
    const url = new URL(input, location.href);
    urls.push(url);
    const responses: Record<string, unknown> = {
      id: { ocid: 'tools-test' },
      basic: { character_name: '測試角' },
      stat: { final_stat: [{ stat_name: '戰鬥力', stat_value: '123,456' }], remain_ap: 0 },
      'item-equipment': { item_equipment: [{ item_name: '帽子', item_equipment_slot: '帽子', date_expire: '2026-12-08T17:00:00Z',
        ...url.searchParams.get('date') === '2026-12-04'
          ? { starforce: '22', potential_option_grade: '罕見', additional_potential_option_grade: '特殊' }
          : { starforce: '17', potential_option_grade: '傳說', additional_potential_option_grade: '稀有' },
      }] },
      'pet-equipment': {
        pet_1_name: '小熊', pet_1_date_expire: '2078-12-31T00:00:00+08:00',
        pet_2_name: '小鹿', pet_2_date_expire: '2079-01-01T00:00:00+08:00',
        pet_3_name: '小貓', pet_3_date_expire: '2026-12-10',
      },
      'cashitem-equipment': { cash_item_equipment_base: [
        { cash_item_name: '點裝帽', cash_item_equipment_slot: '帽子', date_expire: '2078-12-31' },
        { cash_item_name: '帽子內襯', cash_item_equipment_slot: '帽子', date_option_expire: '2078-12-31' },
      ] },
      'symbol-equipment': { symbol: [
        { symbol_name: '甲', symbol_growth_count: 3, symbol_require_growth_count: 10 },
        { symbol_name: '祕法符文', symbol_level: 20, symbol_growth_count: 0, symbol_require_growth_count: 411 },
        { symbol_name: '真實符文：賽爾尼溫', symbol_level: 11, symbol_growth_count: 0, symbol_require_growth_count: 1309 },
        { symbol_name: '豪華真實符文：塔拉哈特', symbol_level: 11, symbol_growth_count: 0, symbol_require_growth_count: 1309 },
        { symbol_name: '豪華真實符文：基爾德拉', symbol_level: 9, symbol_growth_count: 0, symbol_require_growth_count: 909 },
        { symbol_name: '乙', symbol_growth_count: null, symbol_require_growth_count: 10 },
      ] },
      'union-artifact': { union_artifact_remain_ap: 42, union_artifact_crystal: [
        { name: '水晶：木妖', date_expire: '2026-12-10T03:42Z' },
        { name: '水晶：綠水靈', date_expire: '2026-12-10T11:42+08:00' },
        { name: '水晶：菇菇寶貝', date_expire: null },
      ] },
      propensity: {
        charisma_level: 100, sensibility_level: 80, insight_level: 70,
        willingness_level: 60, handicraft_level: 50, charm_level: 20,
      },
      hexamatrix: { character_hexa_core_equipment: [
        { hexa_core_name: '測試核心', hexa_core_type: '強化核心', hexa_core_level: 8 },
        { hexa_core_name: '隱藏刀VI/生者必滅', hexa_core_type: '精通核心', hexa_core_level: 10 },
      ] },
      skill: { character_skill: [
        { skill_name: '強化測試核心', skill_icon: '/boost.png' },
        { skill_name: '隱藏刀VI', skill_icon: '/blade.png' },
      ] },
    };
    return Response.json(responses[url.pathname.split('/').pop()!] ?? {});
  });
  let search!: ReturnType<typeof useMapleSearch>;
  function TestApp({ other = false }) {
    search = useMapleSearch('', () => {}, () => {});
    const data = search.data;
    if (!data) return null;
    const selected = other ? {
      ...data, ocid: 'other', basic: { ...data.basic, character_name: '分身' },
      stat: { ...data.stat, final_stat: [{ stat_name: '戰鬥力', stat_value: '123000' }] },
    } : data;
    return <MapleTools data={selected} favorites={search.favorites} toolsOnly={search.toolsOnly} />;
  }
  const container = document.createElement('div');
  document.body.append(container);
  const root = createRoot(container);
  await act(async () => root.render(<TestApp />));
  await act(async () => search.setSelectedDate('2026-12-05'));
  await act(async () => {
    const result = search.handleSearch(undefined, '測試角', { lightweight: true });
    await vi.runAllTimersAsync();
    await result;
  });
  expect(urls).toHaveLength(12);
  expect(urls.every(url => url.pathname.startsWith('/api/nexon/'))).toBe(true);
  expect(urls.slice(1).every(url => url.searchParams.get('date') === '2026-12-05')).toBe(true);
  expect(urls.at(-1)?.pathname).toBe('/api/nexon/character/propensity');
  expect(container.textContent).toContain('剩 4 天');
  expect(container.textContent).toContain('神器 AP42');
  const click = async (label: string) => {
    await act(async () => Array.from(container.querySelectorAll('button'))
      .find(b => (b.querySelector('.maple-tab-full') ?? b).textContent === label)!.click());
  };
  expect(location.hash).toBe('#tools/' + encodeURIComponent('測試角'));
  expect(container.textContent).toContain('永久寵物小熊小鹿');
  expect(container.textContent).toContain('小貓');
  expect(container.textContent).not.toContain('2078-12-31 · 永久');
  expect(container.textContent).toContain('永久內襯（1）');
  expect(container.textContent).toContain('聯盟神器 · 2 顆水晶');
  expect(container.textContent).toContain('2026-12-10 11:42 到期');
  expect(container.querySelector('details')).toBeNull();
  expect(container.textContent).not.toContain('2079-01-01');
  expect(container.textContent).toContain('2078-12-31 到期');
  await click('符文進度');
  expect(container.textContent).toContain('尚缺 7 顆');
  expect(container.textContent).toContain('無法判定');
  expect(container.textContent).not.toContain('尚缺 411 顆');
  expect(container.textContent).toContain('已滿等 3 / 6');
  expect(container.textContent).not.toContain('尚缺 1309 顆');
  expect(container.textContent).toContain('尚缺 909 顆');
  const input = container.querySelector('input')!;
  await act(async () => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, '3');
    input.dispatchEvent(new Event('input', { bubbles: true }));
  });
  expect(container.textContent).toContain('約 3 天');
  await click('HEXA 資源');
  expect(container.textContent).toContain('測試核心');
  const bar = container.querySelector<HTMLProgressElement>('.mt-hexa-summary progress')!;
  expect(bar.value).toBeGreaterThan(0);
  const total = bar.max;
  await act(async () => container.querySelector<HTMLInputElement>('.mt-hexa-summary input')!.click());
  expect(bar.max).toBeLessThan(total);
  expect(container.querySelectorAll('.mt-budget input')).toHaveLength(4);
  expect(container.querySelector('.mt-budget output')).toBeNull();
  await click('自訂目標');
  expect(container.querySelectorAll('.mt-budget input')).toHaveLength(6);
  const [target, owned, daily] = container.querySelectorAll<HTMLInputElement>('.mt-budget input');
  const fill = async (field: HTMLInputElement, value: string) => act(async () => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(field, value);
    field.dispatchEvent(new Event('input', { bubbles: true }));
  });
  await fill(target, '4538');
  await fill(owned, '0');
  expect(container.querySelector('.mt-budget output')).toBeNull();
  await fill(daily, '100');
  expect(container.querySelector('.mt-budget output')?.textContent).toBe('約 46 天');
  await fill(owned, '4000');
  expect(container.querySelector('.mt-budget output')?.textContent).toBe('尚缺 538 · 約 6 天');
  await fill(owned, '4538');
  expect(container.querySelector('.mt-budget output')?.textContent).toBe('數量已足夠');
  await click('使用滿級需求');
  expect(urls[12].searchParams.get('character_skill_grade')).toBe('6');
  expect(urls[12].searchParams.get('date')).toBe('2026-12-05');
  expect(Array.from(container.querySelectorAll('.mt-cores img'), img => img.getAttribute('src'))).toEqual(['/boost.png', '/blade.png']);
  await click('角色健檢');
  await click('HEXA 資源');
  expect(urls).toHaveLength(13);
  await click('角色比較');
  expect(container.textContent).toContain('123,456');
  expect(container.querySelector('table')).toBeNull();
  expect(container.querySelector('input[aria-label="比較對象"]')).not.toBeNull();
  await act(async () => search.setFavorites(['測試角', '好友']));
  const favorites = container.querySelector<HTMLSelectElement>('select[aria-label="收藏玩家"]')!;
  expect(Array.from(favorites.options, option => option.value)).toEqual(['', '測試角', '好友']);
  await click('手動輸入');
  expect(container.querySelector('input[aria-label="比較對象"]')).not.toBeNull();
  await click('從收藏選擇');
  await act(async () => {
    const select = container.querySelector<HTMLSelectElement>('select[aria-label="收藏玩家"]')!;
    select.value = '測試角';
    select.dispatchEvent(new Event('change', { bubbles: true }));
  });
  expect(urls).toHaveLength(13);
  const date = container.querySelector<HTMLInputElement>('input[type=date]')!;
  await act(async () => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(date, '2026-12-04');
    date.dispatchEvent(new Event('input', { bubbles: true }));
  });
  await act(async () => {
    date.form!.requestSubmit();
    await vi.runAllTimersAsync();
  });
  expect(urls.slice(13).map(url => url.pathname)).toEqual([
    '/api/nexon/character/basic', '/api/nexon/character/stat', '/api/nexon/character/item-equipment',
  ]);
  expect(container.querySelector('thead')!.textContent).toMatch(/2026-12-05.*2026-12-04/);
  expect(container.querySelector('.mt-versus')!.textContent).toContain('平手');
  expect(container.querySelector('.mt-crown')).toBeNull();
  expect(container.querySelectorAll('tbody tr:first-child .mt-track span')).toHaveLength(2);
  await act(async () => container.querySelector<HTMLElement>('[aria-label="只看差異"]')!.click());
  expect(container.querySelector('tbody')!.textContent).toContain('沒有不同的項目');
  expect(container.querySelector('.mt-versus')!.textContent).toContain('平手');
  await click('裝備比較');
  expect(container.querySelector('tbody')!.textContent).toContain('帽子');
  expect(container.querySelector('tbody th')!.textContent).toContain('2 : 1');
  expect(container.querySelector('tbody td:first-child [aria-label="帽子強化領先"]')).not.toBeNull();
  await click('能力差距');
  await act(async () => root.render(<TestApp other />));
  expect(container.querySelector('thead')!.textContent).toMatch(/分身.*測試角/);
  await act(async () => container.querySelector<HTMLElement>('[aria-label="只看差異"]')!.click());
  expect(container.querySelector('tbody tr')!.textContent).toContain('+456');
  expect(container.querySelectorAll('tbody tr')).toHaveLength(1);
  expect(container.querySelector('.mt-versus')!.textContent).toContain('0 : 1');
  expect(container.querySelector('thead th:last-child .mt-crown')).not.toBeNull();
  expect(container.querySelector('tbody tr:first-child td:last-child [aria-label="戰鬥力領先"]')).not.toBeNull();
  expect(container.querySelectorAll('tbody .mt-crown')).toHaveLength(1);
  await act(async () => container.querySelector<HTMLButtonElement>('thead button')!.click());
  await act(async () => root.render(<TestApp />));
  await click('我的功課');
  expect(container.textContent).toContain('每週任務');
  expect(urls).toHaveLength(16);
  await click('史烏');
  expect(container.querySelectorAll('input[type=checkbox]')).toHaveLength(1);
  await act(async () => container.querySelector<HTMLButtonElement>('button[aria-label="刪除史烏"]')!.click());
  await click('復原上一步');
  expect(localStorage.getItem('maple:tasks:tools-test:Boss')).toContain('史烏');
  await act(async () => container.querySelector<HTMLButtonElement>('button[aria-label="刪除史烏"]')!.click());
  const task = container.querySelector<HTMLInputElement>('input[name="task"]')!;
  task.value = '測試每日';
  await act(async () => { task.form!.requestSubmit(); });
  expect(localStorage.getItem('maple:tasks:tools-test:每日任務')).toContain('測試每日');
  const weekly = container.querySelector<HTMLInputElement>('input[aria-label="每週任務名稱"]')!;
  weekly.value = '測試每週';
  await act(async () => { weekly.form!.requestSubmit(); });
  const checks = () => Array.from(container.querySelectorAll<HTMLInputElement>('input[type="checkbox"]'));
  for (const box of checks()) await act(async () => box.click());
  await act(async () => root.render(<TestApp other />));
  expect(checks()).toHaveLength(0);
  await act(async () => root.render(<TestApp />));
  expect(checks().map(box => box.checked)).toEqual([true, true]);
  await click('重設勾選');
  await click('角色健檢');
  await click('我的功課');
  expect(checks().map(box => box.checked)).toEqual([false, true]);
  expect(container.textContent).toContain('測試每日');
  const upload = container.querySelector<HTMLInputElement>('input[type=file]')!;
  const importFile = async (content: string) => {
    Object.defineProperty(upload, 'files', { configurable: true, value: [{ text: async () => content }] });
    await act(async () => upload.dispatchEvent(new Event('change', { bubbles: true })));
  };
  await importFile('{}');
  expect(container.textContent).toContain('格式不符');
  await importFile(JSON.stringify({ version: 1, character: '分身', tasks: {
    每日任務: [{ name: '測試每日', done: true }], 每週任務: [], Boss: [{ name: '威爾', done: true }],
  } }));
  expect(checks()).toHaveLength(2);
  await click('確認匯入');
  expect(checks().map(box => box.checked)).toEqual([false, true, true]);
  const download = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
  const createURL = vi.fn((_blob: NodeBlob) => 'blob:tasks');
  vi.stubGlobal('Blob', NodeBlob);
  vi.stubGlobal('URL', class extends URL {
    static createObjectURL = createURL;
    static revokeObjectURL = vi.fn();
  });
  await click('匯出');
  expect(download).toHaveBeenCalledOnce();
  download.mockRestore();
  const backup = await createURL.mock.calls[0][0].text();
  expect(JSON.parse(backup).character).toBe('測試角');
  expect(backup).not.toContain('tools-test');
  await click('怪物公園');
  expect(checks()).toHaveLength(4);
  await importFile(backup);
  container.querySelector<HTMLSelectElement>('select[name=mode]')!.value = 'replace';
  await click('確認匯入');
  expect(checks().map(box => box.checked)).toEqual([false, true, true]);
  await fetchPreviousWeekBasic(search.data!);
  expect(urls.at(-1)?.searchParams.get('date')).toBe('2026-11-28');
  urls.length = 0;
  await act(async () => {
    const result = search.handleSearch(undefined, '測試角', { skipHistoryPush: true });
    await vi.runAllTimersAsync();
    await result;
  });
  expect(search.toolsOnly).toBe(false);
  expect(urls.filter(url => url.pathname.startsWith('/api/nexon/'))).toHaveLength(29);
  expect(urls.filter(url => url.pathname.endsWith('/character/basic'))).toHaveLength(1);
  expect(urls.filter(url => url.pathname.startsWith('/api/characters/'))).toHaveLength(1);
  const full = search.data;
  urls.length = 0;
  await act(async () => search.handleSearch(undefined, '測試角', { lightweight: true }));
  expect(search.toolsOnly).toBe(true);
  expect(location.hash).toMatch(/^#tools\//);
  await act(async () => search.handleSearch(undefined, '測試角'));
  expect(search.toolsOnly).toBe(false);
  expect(location.hash).toBe('#' + encodeURIComponent('測試角'));
  expect(search.data).toBe(full);
  expect(urls).toHaveLength(0);
  await act(async () => root.unmount());
  container.remove();
});
