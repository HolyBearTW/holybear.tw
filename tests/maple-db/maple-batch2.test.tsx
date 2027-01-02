// @vitest-environment jsdom
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { DashboardData } from '../../.vitepress/theme/maplestory/types';
import { JOB_ARTWORK_MAPPING } from '../../.vitepress/theme/maplestory/jobArtwork';
import MapleSymbols from '../../.vitepress/theme/maplestory/components/MapleSymbols';
import MentorshipPanel from '../../.vitepress/theme/maplestory/components/MentorshipPanel';
import CashSkillsPanel from '../../.vitepress/theme/maplestory/components/CashSkillsPanel';
import LinkSkillPanel from '../../.vitepress/theme/maplestory/components/LinkSkillPanel';
import SkillSearchPanel from '../../.vitepress/theme/maplestory/components/SkillSearchPanel';
import JobRandomizerTool from '../../.vitepress/theme/maplestory/components/JobRandomizerTool';
import NameRandomizerTool from '../../.vitepress/theme/maplestory/components/NameRandomizerTool';
import MesoGoalTool from '../../.vitepress/theme/maplestory/components/MesoGoalTool';
import CubeRateTool from '../../.vitepress/theme/maplestory/components/CubeRateTool';
import OfficialExtrasTool from '../../.vitepress/theme/maplestory/components/OfficialExtrasTool';
import SymbolCalcTool from '../../.vitepress/theme/maplestory/components/SymbolCalcTool';
import MidnightChaserTool from '../../.vitepress/theme/maplestory/components/MidnightChaserTool';
import BossDatabaseModal from '../../.vitepress/theme/maplestory/components/BossDatabaseModal';
import GuildLookupModal from '../../.vitepress/theme/maplestory/components/GuildLookupModal';
import UtilityToolsModal from '../../.vitepress/theme/maplestory/components/UtilityToolsModal';
import MapleTools from '../../.vitepress/theme/maplestory/components/MapleTools';
import { getStatBreakdown } from '../../.vitepress/theme/maplestory/services/statCalculator';

const mounted: Array<() => void> = [];

function mount(node: React.ReactElement) {
  const container = document.createElement('div');
  document.body.append(container);
  const root = createRoot(container);
  act(() => root.render(node));
  const unmount = () => {
    act(() => root.unmount());
    container.remove();
  };
  mounted.push(unmount);
  return { container, root, render: (next: React.ReactElement) => act(async () => root.render(next)), unmount };
}

function setInputValue(input: HTMLInputElement | HTMLSelectElement, value: string) {
  const proto = input instanceof HTMLSelectElement ? HTMLSelectElement.prototype : HTMLInputElement.prototype;
  Object.getOwnPropertyDescriptor(proto, 'value')!.set!.call(input, value);
  input.dispatchEvent(new Event(input instanceof HTMLSelectElement ? 'change' : 'input', { bubbles: true }));
}

function makeData(overrides: Partial<DashboardData> = {}): DashboardData {
  return {
    ocid: 'ocid-batch2-test',
    lastUpdated: '2026-12-05',
    basic: {
      character_name: '測試角色',
      character_level: 280,
      character_class: '英雄',
      world_name: '艾麗亞',
      character_image: '',
    },
    stat: {
      final_stat: [{ stat_name: '戰鬥力', stat_value: '100,000' }],
      remain_ap: 0,
    },
    ability: { remain_fame: 0 },
    hyperStat: {},
    equipment: { item_equipment: [] },
    itemEquipment: { item_equipment: [] },
    symbolEquipment: { symbol: [] },
    hexaMatrix: { character_hexa_core_equipment: [] },
    ...overrides,
  } as DashboardData;
}

beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} });
  localStorage.clear();
});

afterEach(() => {
  while (mounted.length > 0) mounted.pop()?.();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  localStorage.clear();
});

describe('MapleSymbols max-level remaining counts', () => {
  it('computes verified arcane and sacred remaining counts without estimating mesos', async () => {
    const view = mount(<MapleSymbols data={makeData({
      symbolEquipment: {
        symbol: [
          {
            symbol_name: '祕法符文：消逝的旅途',
            symbol_level: 1,
            symbol_growth_count: 2,
            symbol_require_growth_count: 12,
          },
          {
            symbol_name: '真實符文：賽爾尼溫',
            symbol_level: 1,
            symbol_growth_count: 4,
            symbol_require_growth_count: 29,
          },
          {
            symbol_name: '祕法符文：啾啾艾爾蘭',
            symbol_level: 20,
            symbol_growth_count: 0,
            symbol_require_growth_count: 411,
          },
        ],
      } as DashboardData['symbolEquipment'],
    })} />);
    await act(async () => {});

    // 祕法總計 2,679 - 2 = 2,677；真實總計 4,565 - 4 = 4,561
    expect(view.container.textContent).toContain('2,677');
    expect(view.container.textContent).toContain('4,561');
    expect(view.container.textContent).toContain('不估算楓幣金額');

    const dailyInput = view.container.querySelector<HTMLInputElement>('input[aria-label="祕法符文：消逝的旅途每日取得"]')!;
    await act(async () => setInputValue(dailyInput, '20'));
    // ceil(2677 / 20) = 134 天
    expect(view.container.textContent).toContain('約 134 天');
  });
});

describe('MentorshipPanel', () => {
  it('renders mentorship stat rows and empty fallback', async () => {
    const emptyView = mount(<MentorshipPanel data={makeData()} />);
    await act(async () => {});
    expect(emptyView.container.textContent).toContain('目前查詢未包含師徒能力加成資料');

    const view = mount(<MentorshipPanel data={makeData({
      stat: {
        final_stat: [],
        remain_ap: 0,
        mentorship_stat: [
          { stat_name: '師徒等級', stat_value: '5' },
          { stat_name: 'BOSS怪物傷害', stat_value: '10.00' },
        ],
      } as unknown as DashboardData['stat'],
    })} />);
    await act(async () => {});
    expect(view.container.textContent).toContain('師徒等級');
    expect(view.container.textContent).toContain('BOSS怪物傷害');
    expect(view.container.textContent).toContain('10.00');
  });
});

describe('CashSkillsPanel', () => {
  it('scans cash preset arrays, hides permanent expiry, and renders empty state inside a card', async () => {
    const emptyView = mount(<CashSkillsPanel data={makeData({
      cashItemEquipment: { cash_item_equipment_base: [] } as unknown as DashboardData['cashItemEquipment'],
    })} />);
    await act(async () => {});
    expect(emptyView.container.querySelector('section h3')?.textContent).toBe('點裝附加技能');
    expect(emptyView.container.textContent).toContain('目前穿戴的點裝沒有附加技能資料');

    const view = mount(<CashSkillsPanel data={makeData({
      cashItemEquipment: {
        cash_item_equipment_base: [
          {
            cash_item_name: '永久技能帽',
            cash_item_equipment_part: '帽子',
            cash_item_equipment_slot: '帽子',
            date_expire: '2078-12-31T00:00:00+08:00',
            skill_info: [{ skill_name: '魅力光環', skill_level: 2 }],
          },
        ],
        additional_cash_item_equipment_preset_2: [
          {
            cash_item_name: '限時披風',
            cash_item_equipment_part: '披風',
            date_expire: '2026-12-30',
            skills: ['疾風步'],
          },
        ],
      } as unknown as DashboardData['cashItemEquipment'],
    })} />);
    await act(async () => {});
    expect(view.container.textContent).toContain('永久技能帽');
    expect(view.container.textContent).toContain('魅力光環');
    expect(view.container.textContent).toContain('Lv.2');
    expect(view.container.textContent).not.toContain('2078-12-31');
    expect(view.container.textContent).toContain('附加預設 2');
    expect(view.container.textContent).toContain('疾風步');
    expect(view.container.textContent).toContain('到期 2026-12-30');
    expect(view.container.querySelector('details')).toBeNull();
  });
});

describe('LinkSkillPanel', () => {
  it('pages supplied link skills locally and resets the page on search or preset change', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    const entries = Array.from({ length: 8 }, (_, i) => ({ skill_name: '傳授技能' + (i + 1), skill_level: 2 }));
    const view = mount(<LinkSkillPanel data={makeData({
      linkSkill: { character_link_skill: entries, character_link_skill_preset_2: entries },
    } as Partial<DashboardData>)} />);
    const preset = view.container.querySelector('[aria-label="傳授技能預設"]')!;
    const next = () => Array.from(preset.querySelectorAll('button')).find(b => b.textContent === '下一頁')!;
    expect(preset.querySelectorAll('li')).toHaveLength(6);
    await act(async () => next().click());
    expect(preset.querySelectorAll('li')).toHaveLength(2);
    const second = Array.from(preset.querySelectorAll('button')).find(b => b.textContent?.includes('預設 2'))!;
    await act(async () => second.click());
    expect(preset.querySelectorAll('li')).toHaveLength(6);
    await act(async () => next().click());
    const input = view.container.querySelector<HTMLInputElement>('input[type=search]')!;
    await act(async () => setInputValue(input, '傳授技能8'));
    expect(preset.querySelectorAll('li')).toHaveLength(1);
    expect(preset.textContent).toContain('傳授技能8');
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('fetches on demand with caching, differentiates 404 codes, and diffs presets', async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(Response.json({ error: { code: 'unknown_nexon_route' } }, { status: 404 }))
      .mockResolvedValueOnce(Response.json({
        preset_no: 1,
        character_owned_link_skill: { skill_name: '自我傳授', skill_level: 2, skill_effect: '傷害 +10%' },
        character_link_skill: [
          { skill_name: '精靈祝福', skill_level: 2, skill_effect: '經驗 +15%' },
          { skill_name: '幻獸師', skill_level: 1, skill_effect: '爆率 +7%' },
        ],
        character_link_skill_preset_1: [
          { skill_name: '精靈祝福', skill_level: 2, skill_effect: '經驗 +15%' },
          { skill_name: '幻獸師', skill_level: 1, skill_effect: '爆率 +7%' },
        ],
        character_link_skill_preset_2: [
          { skill_name: '精靈祝福', skill_level: 3, skill_effect: '經驗 +20%' },
          { skill_name: '破風使者', skill_level: 2, skill_effect: '全屬性 +10%' },
        ],
      }));
    vi.stubGlobal('fetch', fetchMock);

    const view = mount(<LinkSkillPanel data={makeData({ ocid: 'ocid-link-1' })} />);
    await act(async () => {});
    expect(view.container.textContent).toContain('傳授技能代理路徑尚未部署或暫時無法取得');

    const retry = Array.from(view.container.querySelectorAll('button')).find(b => b.textContent?.includes('重試'))!;
    await act(async () => retry.click());
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(view.container.textContent).toContain('自我傳授');
    expect(view.container.textContent).toContain('精靈祝福');

    const preset2Tab = Array.from(view.container.querySelectorAll('button[role="tab"]')).find(b => b.textContent?.includes('預設 2'))!;
    await act(async () => preset2Tab.click());
    expect(view.container.textContent).toContain('預設差異比對');
    expect(view.container.textContent).toContain('新增');
    expect(view.container.textContent).toContain('移除');
    expect(view.container.textContent).toContain('Lv.2 → Lv.3');

    // 重新掛載相同 ocid|date 應直接命中快取，不重抓
    view.unmount();
    const cachedView = mount(<LinkSkillPanel data={makeData({ ocid: 'ocid-link-1' })} />);
    await act(async () => {});
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(cachedView.container.textContent).toContain('自我傳授');
  });
});

describe('SkillSearchPanel', () => {
  it('prompts in lightweight mode and filters/paginates full skills', async () => {
    const emptyView = mount(<SkillSearchPanel data={makeData()} />);
    await act(async () => {});
    expect(emptyView.container.textContent).toContain('目前僅載入工具輕量資料');

    const manySkills = Array.from({ length: 65 }, (_, i) => ({
      skill_name: `測試招式 ${i + 1}`,
      skill_level: 10,
      skill_effect: i === 64 ? '特殊終極效果' : '一般效果',
    }));
    const view = mount(<SkillSearchPanel data={makeData({
      skill4: { character_skill: manySkills },
      skill6: { character_skill: [{ skill_name: '起源斬擊', skill_level: 30, skill_effect: '無敵' }] },
    } as Partial<DashboardData>)} />);
    await act(async () => {});
    const button = (label: string) => Array.from(view.container.querySelectorAll('button')).find(b => b.textContent?.startsWith(label))!;
    const page = view.container.querySelector<HTMLSelectElement>('select')!;
    expect(view.container.textContent).toContain('符合 66 筆，顯示第 1～6 筆');
    expect(button('上一頁').disabled).toBe(true);
    await act(async () => button('下一頁').click());
    expect(view.container.querySelectorAll('li')).toHaveLength(6);
    expect(view.container.textContent).toContain('顯示第 7～12 筆');
    await act(async () => setInputValue(page, '11'));
    expect(button('下一頁').disabled).toBe(true);
    expect(view.container.textContent).toContain('起源斬擊');
    await act(async () => button('4 轉').click());
    expect(view.container.textContent).toContain('符合 65 筆，顯示第 1～6 筆');
    await act(async () => button('下一頁').click());
    const search = view.container.querySelector<HTMLInputElement>('input[type="search"]')!;
    await act(async () => setInputValue(search, '特殊終極'));
    expect(view.container.textContent).toContain('符合 1 筆');
    expect(view.container.textContent).toContain('測試招式 65');
    expect(view.container.querySelector('select')).toBeNull();
    await act(async () => button('6 轉').click());
    expect(view.container.textContent).toContain('沒有符合的技能');
    await act(async () => setInputValue(search, ''));
    expect(view.container.textContent).toContain('起源斬擊');
  });
});

describe('JobRandomizerTool', () => {
  it('draws unique jobs from the verified 55-job mapping and persists history', async () => {
    const totalJobs = Object.keys(JOB_ARTWORK_MAPPING).length;
    const view = mount(<JobRandomizerTool />);
    await act(async () => {});
    expect(view.container.textContent).toContain(`共 ${totalJobs} 個職業`);

    const btn3 = Array.from(view.container.querySelectorAll('button')).find(b => b.textContent?.includes('連抽 3'))!;
    await act(async () => btn3.click());
    const drawBtn = Array.from(view.container.querySelectorAll('button')).find(b => b.textContent?.includes('開始連抽 3 名'))!;
    await act(async () => drawBtn.click());

    const resultNames = Array.from(view.container.querySelectorAll('ol li span:last-child')).slice(0, 3).map(el => el.textContent);
    expect(new Set(resultNames).size).toBe(3);
    expect(localStorage.getItem('maple:job-randomizer-history')).toBeTruthy();

    const clearBtn = Array.from(view.container.querySelectorAll('button')).find(b => b.textContent?.includes('清除紀錄'))!;
    await act(async () => clearBtn.click());
    expect(JSON.parse(localStorage.getItem('maple:job-randomizer-history') ?? '[]')).toEqual([]);
  });
});

describe('NameRandomizerTool', () => {
  it('combines custom fixed prefix, custom elements, length filter, favorites and zero API calls', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    const view = mount(<NameRandomizerTool />);
    await act(async () => {});

    const customOnlyCheckbox = Array.from(view.container.querySelectorAll<HTMLInputElement>('input[type="checkbox"]'))
      .find(el => el.parentElement?.textContent?.includes('僅使用我的自訂詞彙'))!;
    await act(async () => customOnlyCheckbox.click());

    const fixedPrefix = view.container.querySelector<HTMLInputElement>('input[placeholder*="熊熊"]')!;
    const customCore = view.container.querySelector<HTMLTextAreaElement>('textarea[placeholder*="小熊"]')!;
    await act(async () => {
      setInputValue(fixedPrefix, '熊');
      Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')!.set!.call(customCore, '拿鐵, 糰子, 歐蕾');
      customCore.dispatchEvent(new Event('input', { bubbles: true }));
    });

    const fixedCoreBtn = Array.from(view.container.querySelectorAll('button')).find(b => b.textContent?.includes('固定前綴 + 核心'))!;
    await act(async () => fixedCoreBtn.click());
    const drawBtn = Array.from(view.container.querySelectorAll('button')).find(b => b.textContent?.includes('開始抽選 5 個暱稱'))!;
    await act(async () => drawBtn.click());

    // 只有 3 個不重複核心，應誠實提示最多 3 個
    expect(view.container.textContent).toContain('最多只能抽出 3 個不重複暱稱');
    expect(view.container.textContent).toContain('熊拿鐵');
    expect(view.container.textContent).toContain('熊糰子');
    expect(view.container.textContent).toContain('熊歐蕾');
    expect(fetchMock).not.toHaveBeenCalled();

    const favBtn = view.container.querySelector<HTMLButtonElement>('button[aria-label^="收藏 "]')!;
    await act(async () => favBtn.click());
    expect(view.container.textContent).toContain('收藏暱稱（1）');

    // 切回自選元素拼裝，套用一鍵配方並確認楓之谷職業／怪物／BOSS 元素包皆存在
    const slotModeBtn = Array.from(view.container.querySelectorAll('button')).find(b => b.textContent?.includes('自選元素拼裝'))!;
    await act(async () => slotModeBtn.click());
    expect(view.container.textContent).toContain('楓之谷職業');
    expect(view.container.textContent).toContain('楓之谷怪物');
    expect(view.container.textContent).toContain('楓之谷 BOSS');
    const recipeBtn = Array.from(view.container.querySelectorAll('button')).find(b => b.textContent === '簡短英文')!;
    await act(async () => recipeBtn.click());
    expect(view.container.textContent).toContain('自選元素拼裝槽（2 / 4）');
    const drawEnBtn = Array.from(view.container.querySelectorAll('button')).find(b => b.textContent?.includes('開始抽選 5 個暱稱'))!;
    await act(async () => drawEnBtn.click());
    expect(view.container.querySelectorAll('ol li').length).toBeGreaterThanOrEqual(5);

    const jobRecipeBtn = Array.from(view.container.querySelectorAll('button')).find(b => b.textContent === '楓谷職業控')!;
    await act(async () => jobRecipeBtn.click());
    await act(async () => drawEnBtn.click());
    expect(view.container.querySelectorAll('ol li').length).toBeGreaterThanOrEqual(5);
  });
});

describe('MesoGoalTool', () => {
  it('calculates remaining mesos, days, handles zero target/income, and saves to localStorage', async () => {
    const view = mount(<MesoGoalTool />);
    await act(async () => {});

    const inputs = Array.from(view.container.querySelectorAll<HTMLInputElement>('input'));
    const nameInput = inputs[0];
    const targetInput = inputs[1];
    const currentInput = inputs[2];
    const dailyInput = inputs[3];
    const weeklyInput = inputs[4];

    await act(async () => {
      setInputValue(nameInput, '換武器');
      setInputValue(targetInput, '100');
      setInputValue(currentInput, '30');
    });
    expect(view.container.textContent).toContain('70');
    expect(view.container.textContent).toContain('30%');
    expect(view.container.textContent).toMatch(/無法估算|收入合計/);

    await act(async () => {
      setInputValue(dailyInput, '3');
      setInputValue(weeklyInput, '28'); // 28 / 7 = 4 -> 每日合計 7 億 -> 70 / 7 = 10 天
    });
    expect(view.container.textContent).toContain('10 天');

    const saveBtn = Array.from(view.container.querySelectorAll('button')).find(b => b.textContent?.includes('保存'))!;
    await act(async () => saveBtn.click());
    expect(localStorage.getItem('maple:meso-goals')).toContain('換武器');
  });
});

describe('CubeRateTool and verified boss defense', () => {
  it('renders official beanfun cube rates, computes expected pulls, and excludes unpublished cubes', async () => {
    const view = mount(<CubeRateTool />);
    await act(async () => {});
    expect(view.container.textContent).toContain('恢復方塊');
    expect(view.container.textContent).toContain('2.10%');
    expect(view.container.textContent).toContain('47.6 顆');
    expect(view.container.textContent).toContain('可疑的方塊');

    const bonusTab = Array.from(view.container.querySelectorAll('button[role="tab"]')).find(b => b.textContent?.includes('商城附加方塊'))!;
    await act(async () => bonusTab.click());
    const shinyBtn = Array.from(view.container.querySelectorAll('button')).find(b => b.textContent === '閃亮附加方塊')!;
    expect(shinyBtn.hasAttribute('data-no-glass')).toBe(true);
    await act(async () => shinyBtn.click());
    expect(view.container.textContent).toContain('每次 +0.005%');
    expect(view.container.textContent).toContain('未公布保底顆數');

    const familiarTab = Array.from(view.container.querySelectorAll('button[role="tab"]')).find(b => b.textContent?.includes('萌獸方塊'))!;
    await act(async () => familiarTab.click());
    expect(view.container.textContent).toContain('未公布跳框機率');
  });

  it('looks up official main-cube line rates and hides the lookup on the familiar tab', async () => {
    const view = mount(<CubeRateTool />);
    await act(async () => {});

    const mainTab = Array.from(view.container.querySelectorAll('button[role="tab"]')).find(b => b.textContent?.includes('商城主潛方塊'))!;
    await act(async () => mainTab.click());
    expect(view.container.textContent).toContain('各部位詞條出現機率查詢');

    const search = view.container.querySelector<HTMLInputElement>('input[aria-label="關鍵字搜尋詞條、部位或類型"]')!;
    await act(async () => setInputValue(search, 'BOSS'));
    expect(view.container.textContent).toMatch(/8\.89%|6\.52%|4\.44%/);

    const familiarTab = Array.from(view.container.querySelectorAll('button[role="tab"]')).find(b => b.textContent?.includes('萌獸方塊'))!;
    await act(async () => familiarTab.click());
    expect(view.container.textContent).toContain('未公布跳框機率');
    expect(view.container.textContent).not.toContain('各部位詞條出現機率查詢');
  });

  it('shows verified defense rates and leaves disputed bosses as —', async () => {
    mount(<BossDatabaseModal onClose={vi.fn()} />);
    await act(async () => {});
    expect(document.body.textContent).toContain('防禦率僅收錄 MapleKit 與巴哈討論串');
    const search = document.body.querySelector<HTMLInputElement>('input[aria-label="搜尋 BOSS 名稱"]')!;

    await act(async () => setInputValue(search, '卡洛斯'));
    const kalosRows = Array.from(document.body.querySelectorAll('.maple-boss-db-row')).map(el => el.textContent ?? '');
    expect(kalosRows.find(t => t.includes('簡單'))).toContain('330%');
    expect(kalosRows.find(t => t.includes('普通'))).not.toContain('380%');
    expect(kalosRows.find(t => t.includes('混沌'))).toContain('380%');

    await act(async () => setInputValue(search, '瑪麗西亞'));
    const baldRows = Array.from(document.body.querySelectorAll('.maple-boss-db-row')).map(el => el.textContent ?? '');
    expect(baldRows.every(t => !t.includes('380%'))).toBe(true);
  });
});

describe('OfficialExtrasTool', () => {
  it('renders official extra rates for pet boxes and magic aura', async () => {
    const view = mount(<OfficialExtrasTool />);
    await act(async () => {});
    expect(view.container.textContent).toContain('官方機率百科');

    const petTab = Array.from(view.container.querySelectorAll('button[role="tab"]')).find(b => b.textContent?.includes('寵物強化箱'))!;
    await act(async () => petTab.click());
    expect(view.container.textContent).toContain('20%');

    const auraTab = Array.from(view.container.querySelectorAll('button[role="tab"]')).find(b => b.textContent?.includes('魔法靈氣'))!;
    await act(async () => auraTab.click());
    expect(view.container.textContent).toMatch(/1階段|5\.00%/);
  });
});

describe('SymbolCalcTool', () => {
  it('shows arcane 1 to 20 remaining counts without estimating mesos', async () => {
    const view = mount(<SymbolCalcTool />);
    await act(async () => {});
    expect(view.container.textContent).toContain('祕法');
    expect(view.container.textContent).toContain('不推測楓幣');

    const ownedInput = Array.from(view.container.querySelectorAll<HTMLInputElement>('input')).find(input => input.placeholder === '空白視為 0')!;
    await act(async () => setInputValue(ownedInput, '0'));
    expect(view.container.textContent).toMatch(/2679|2,679/);
  });
});

describe('getStatBreakdown null stat values', () => {
  it('does not throw when official MP or STR values are null', () => {
    const data = makeData({
      stat: {
        final_stat: [
          { stat_name: '戰鬥力', stat_value: '100,000' },
          { stat_name: 'STR', stat_value: '4879' },
          { stat_name: 'DEX', stat_value: null },
          { stat_name: 'INT', stat_value: '3336' },
          { stat_name: 'LUK', stat_value: '2905' },
          { stat_name: 'MP', stat_value: null },
          { stat_name: '攻擊力', stat_value: '14332' },
        ],
        remain_ap: 0,
      } as DashboardData['stat'],
      unionRaider: { union_raider_stat: [null] } as unknown as DashboardData['unionRaider'],
    });

    expect(() => getStatBreakdown(data, 'MP')).not.toThrow();
    expect(() => getStatBreakdown(data, 'STR')).not.toThrow();
    expect(() => getStatBreakdown(data, '攻擊力')).not.toThrow();
    expect(getStatBreakdown(data, 'MP')?.sections[0]?.summary).toContain('目前計算總和');
  });
});

describe('MidnightChaserTool', () => {
  it('renders the 3x3 helper title and a 9-cell board', async () => {
    const view = mount(<MidnightChaserTool />);
    await act(async () => {});
    expect(view.container.textContent).toMatch(/午夜追擊者/);
    expect(view.container.textContent).toMatch(/3[x×]3|九宮格/);
    expect(view.container.querySelectorAll('[role="gridcell"]').length).toBe(9);
  });
});

describe('GuildLookupModal', () => {
  it('handles unknown_nexon_route 404, fetches guild roster with cache, and toggles skills without details', async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(Response.json({ error: { code: 'unknown_nexon_route' } }, { status: 404 }))
      .mockResolvedValueOnce(Response.json({ oguild_id: 'oguild-1234567890' }))
      .mockResolvedValueOnce(Response.json({
        guild_name: '熊熊公會',
        world_name: '艾麗亞',
        guild_level: 30,
        guild_fame: 100000,
        guild_point: 50000,
        guild_master_name: '會長小熊',
        guild_member_count: 2,
        guild_member: ['會長小熊', '團員貓貓'],
        guild_skill: [{ skill_name: '公會祝福', skill_level: 10, skill_effect: '攻擊力 +15' }],
        guild_noblesse_skill: [{ skill_name: '老闆殺手', skill_level: 15, skill_effect: 'BOSS 傷 +30%' }],
      }));
    vi.stubGlobal('fetch', fetchMock);
    const onClose = vi.fn();

    const view = mount(<GuildLookupModal onClose={onClose} />);
    await act(async () => {});
    const input = document.body.querySelector<HTMLInputElement>('input[placeholder="輸入公會名稱"]')!;
    await act(async () => setInputValue(input, '熊熊公會'));
    await act(async () => { input.form!.requestSubmit(); });
    expect(document.body.textContent).toContain('公會代理路徑尚未部署，部署後即可查詢');

    await act(async () => { input.form!.requestSubmit(); });
    expect(document.body.textContent).toContain('熊熊公會');
    expect(document.body.textContent).toContain('團員貓貓');
    expect(document.body.querySelector('details')).toBeNull();

    const memberBtn = Array.from(document.body.querySelectorAll('button')).find(b => b.textContent?.includes('團員貓貓'))!;
    await act(async () => memberBtn.click());
    expect(document.body.textContent).toContain('已選取成員：團員貓貓');

    const skillToggle = Array.from(document.body.querySelectorAll('button')).find(b => b.textContent?.includes('公會技能（1）'))!;
    await act(async () => skillToggle.click());
    expect(document.body.textContent).toContain('攻擊力 +15');

    await act(async () => {
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    });
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('calls onSelectCharacter for a selected guild member', async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(Response.json({ oguild_id: 'oguild-select-1' }))
      .mockResolvedValueOnce(Response.json({
        guild_name: '選角公會',
        world_name: '艾麗亞',
        guild_level: 10,
        guild_fame: 1000,
        guild_point: 100,
        guild_master_name: '會長小熊',
        guild_member_count: 2,
        guild_member: ['會長小熊', '團員貓貓'],
        guild_skill: [],
        guild_noblesse_skill: [],
      }));
    vi.stubGlobal('fetch', fetchMock);
    const onSelectCharacter = vi.fn();

    mount(<GuildLookupModal onClose={vi.fn()} onSelectCharacter={onSelectCharacter} />);
    await act(async () => {});
    const input = document.body.querySelector<HTMLInputElement>('input[placeholder="輸入公會名稱"]')!;
    await act(async () => setInputValue(input, '選角公會'));
    await act(async () => { input.form!.requestSubmit(); });
    expect(document.body.textContent).toContain('選角公會');

    const memberBtn = Array.from(document.body.querySelectorAll('button')).find(b => b.textContent?.includes('團員貓貓'))!;
    await act(async () => memberBtn.click());
    const lookupBtn = Array.from(document.body.querySelectorAll('button')).find(b => b.textContent?.includes('查詢此角色'))!;
    await act(async () => lookupBtn.click());
    expect(onSelectCharacter).toHaveBeenCalledWith('團員貓貓');
  });
});

describe('UtilityToolsModal and MapleTools integration', () => {
  it('switches utility tabs with data basis footer and opens guild lookup modal', async () => {
    const onClose = vi.fn();
    mount(<UtilityToolsModal onClose={onClose} />);
    await act(async () => {});
    expect(document.body.textContent).toContain('數據依據：');

    const goalTab = Array.from(document.body.querySelectorAll('button')).find(b => b.textContent?.includes('楓幣目標'))!;
    await act(async () => goalTab.click());
    expect(document.body.textContent).toContain('楓幣存款目標計算機');

    const cubeTab = Array.from(document.body.querySelectorAll('button')).find(b => b.textContent?.includes('方塊機率'))!;
    await act(async () => cubeTab.click());
    expect(document.body.textContent).toContain('官方方塊機率查表');
    expect(document.body.textContent).toContain('eventAdId=8421');

    const jobTab = Array.from(document.body.querySelectorAll('button')).find(b => b.textContent?.includes('職業抽選'))!;
    await act(async () => jobTab.click());
    expect(document.body.textContent).toContain('職業隨機抽選器');
    expect(document.body.textContent).toContain('JOB_ARTWORK_MAPPING');

    const nameTab = Array.from(document.body.querySelectorAll('button')).find(b => b.textContent?.includes('暱稱抽選'))!;
    await act(async () => nameTab.click());
    expect(document.body.textContent).toContain('暱稱隨機抽選器');
    expect(document.body.textContent).toContain('零 AI Token');

    const guildBtn = Array.from(document.body.querySelectorAll('button')).find(b => b.textContent?.includes('公會查詢'))!;
    await act(async () => guildBtn.click());
    expect(document.body.textContent).toContain('公會查詢與成員名冊');

    await act(async () => {
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    });
    expect(onClose).not.toHaveBeenCalled();
    expect(document.body.textContent).toContain('楓之谷實用工具箱');
  });

  it('persists active MapleTools tab and loads LinkSkillPanel only when opening 技能傳授', async () => {
    const fetchMock = vi.fn().mockImplementation((input: string) => {
      if (String(input).includes('link-skill')) {
        return Promise.resolve(Response.json({
          preset_no: 1,
          character_link_skill: [{ skill_name: '傳授測試', skill_level: 2 }],
        }));
      }
      return Promise.resolve(Response.json({
        charisma_level: 100, sensibility_level: 100, insight_level: 100,
        willingness_level: 100, handicraft_level: 100, charm_level: 100,
      }));
    });
    vi.stubGlobal('fetch', fetchMock);
    localStorage.setItem('maple:tools-active-tab', '不存在的分頁');

    const view = mount(<MapleTools data={makeData({ ocid: 'ocid-tab-persist' })} favorites={[]} toolsOnly={false} />);
    await act(async () => {});
    // 預設在角色健檢，只打 propensity，不打 link-skill
    const calledPaths = () => fetchMock.mock.calls.map(([url]) => String(url));
    expect(calledPaths().some(url => url.includes('link-skill'))).toBe(false);
    expect(view.container.textContent).toContain('師徒能力加成分析');
    expect(view.container.textContent).toContain('點裝附加技能');

    const skillTab = Array.from(view.container.querySelectorAll('button')).find(b => b.querySelector('.maple-tab-full')?.textContent === '技能傳授')!;
    await act(async () => skillTab.click());
    expect(localStorage.getItem('maple:tools-active-tab')).toBe('技能傳授');
    expect(calledPaths().some(url => url.includes('link-skill'))).toBe(true);
    expect(view.container.textContent).toContain('傳授測試');
    const skills = view.container.querySelector('[aria-label="已查詢角色技能搜尋"]')!;
    expect(skills.closest('[hidden]')).not.toBeNull();
    const jobButton = Array.from(view.container.querySelectorAll('button')).find(b => b.textContent === '職業技能')!;
    await act(async () => jobButton.click());
    expect(skills.closest('[hidden]')).toBeNull();
    expect(view.container.querySelector('[aria-label="傳授技能配置"]')!.closest('[hidden]')).not.toBeNull();
    expect(calledPaths().filter(url => url.includes('link-skill'))).toHaveLength(1);
    expect(view.container.textContent).toContain('目前僅載入工具輕量資料');
  });
});
