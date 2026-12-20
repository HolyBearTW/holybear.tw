import type { DashboardData, EquipmentItem, ItemOption } from '../types';
import { calculateHexaProgress } from '../services/hexaProgress';

export const comparisonTabs = {
  stat: '能力差距', equipment: '裝備比較', hexaMatrix: 'HEXA 核心',
  symbolEquipment: '符文', union: '戰地聯盟', vMatrix: 'V 矩陣',
};
export type ExtraSection = Exclude<keyof typeof comparisonTabs, 'stat' | 'equipment'>;
export type Metric = { value?: number | null; unit?: string; note?: string; icon?: string; description?: string };

export function comparisonMetrics(data: Partial<DashboardData>, section: ExtraSection) {
  const rows = new Map<string, Metric>();
  if (section === 'symbolEquipment') {
    for (const s of data.symbolEquipment?.symbol ?? []) {
      const note = [];
      if (s.symbol_force != null) note.push('力量 ' + s.symbol_force);
      if (s.symbol_growth_count > 0 && s.symbol_require_growth_count > 0)
        note.push('成長 ' + s.symbol_growth_count + ' / ' + s.symbol_require_growth_count);
      rows.set(s.symbol_name, { value: s.symbol_level, icon: s.symbol_icon, note: note.join(' · ') });
    }
  } else if (section === 'union') {
    const { union, unionArtifact, unionRaider, unionChampion } = data;
    if (union) {
      rows.set('聯盟等級', { value: union.union_level, note: union.union_grade ?? undefined });
      rows.set('神器等級', { value: union.union_artifact_level ?? unionArtifact?.union_artifact_level });
    }
    if (unionRaider?.union_block) rows.set('戰地拼圖數', { value: unionRaider.union_block.length });
    if (unionChampion?.union_champion) rows.set('聯盟冠軍人數', {
      value: unionChampion.union_champion.length,
      note: unionChampion.union_champion.map(c => [c.champion_name, c.champion_grade].join(' ')).join('、'),
    });
    for (const c of unionArtifact?.union_artifact_crystal ?? []) {
      rows.set(c.name, { value: c.level, note: [c.crystal_option_name_1, c.crystal_option_name_2, c.crystal_option_name_3].filter(Boolean).join('、') });
    }
    for (const effect of unionArtifact?.union_artifact_effect ?? []) {
      rows.set('神器效果 · ' + effect.name, { value: effect.level });
    }
    if (unionRaider?.union_occupied_stat?.length) rows.set('拼圖佔領效果', { note: unionRaider.union_occupied_stat.join('、') });
  } else {
    const skills = section === 'hexaMatrix' ? data.skill6 : data.skill5;
    const byName = new Map(skills?.character_skill?.map(s => [s.skill_name, s]));
    const levels = new Map<string, number>();
    const items: [string, Metric][] = [];
    if (section === 'hexaMatrix' && data.hexaMatrix?.character_hexa_core_equipment?.length) {
      const equipCores = data.hexaMatrix.character_hexa_core_equipment;
      const flags = {
        JANUS: equipCores.some(c => /雅努斯|janus/i.test(c.hexa_core_name || '')),
        HECATE: equipCores.some(c => /赫卡忒|hecate/i.test(c.hexa_core_name || '')),
      };
      const result = calculateHexaProgress(data.hexaMatrix, flags);
      rows.set('已投入碎片', { value: result.current, note: '技能進度 ' + result.percent.toFixed(1) + '% · 尚需 ' + result.remainingFragments.toLocaleString() });
      rows.set('已投入靈魂艾爾達', { value: result.currentErda, note: '尚需 ' + result.remainingErda.toLocaleString() });
      for (const core of data.hexaMatrix.character_hexa_core_equipment) {
        const { hexa_core_type: type, hexa_core_name: name, hexa_core_level: value } = core;
        if (Number.isFinite(value)) levels.set(type, (levels.get(type) ?? 0) + value);
        const first = name.split('/')[0].trim();
        const skill = byName.get(first) ?? byName.get('強化' + first);
        items.push([name, { value, note: type, icon: skill?.skill_icon, description: skill?.skill_description }]);
      }
    } else if (section === 'vMatrix') {
      const copies = new Map<string, number>();
      for (const core of data.vMatrix?.character_v_core_equipment ?? []) {
        const { v_core_type: type, v_core_name: name, v_core_level: value } = core;
        if (Number.isFinite(value)) levels.set(type, (levels.get(type) ?? 0) + value);
        const count = (copies.get(name) ?? 0) + 1;
        copies.set(name, count);
        const skill = byName.get(name);
        const note = [type, core.slot_level != null ? '欄位 +' + core.slot_level : '', core.v_core_skill_1, core.v_core_skill_2, core.v_core_skill_3].filter(Boolean).join(' · ');
        items.push([count > 1 ? name + ' #' + count : name, { value, note, icon: skill?.skill_icon, description: skill?.skill_description }]);
      }
    }
    for (const [type, value] of levels) rows.set(type + '總等級', { value });
    for (const [name, metric] of items) rows.set(name, metric);
  }
  return rows;
}

export const optionSources = {
  item_total_option: '總屬性', item_base_option: '基礎', item_add_option: '星火',
  item_etc_option: '卷軸', item_starforce_option: '星力',
} satisfies Partial<Record<keyof EquipmentItem, string>>;
export const optionLabels: Partial<Record<keyof ItemOption, string>> = {
  str: 'STR', dex: 'DEX', int: 'INT', luk: 'LUK', max_hp: 'HP', max_mp: 'MP',
  attack_power: '攻擊力', magic_power: '魔法攻擊力', armor: '防禦力', speed: '移動速度',
  jump: '跳躍力', boss_damage: 'BOSS 傷害%', ignore_monster_armor: '無視防禦%',
  all_stat: '全屬性%', damage: '傷害%', max_hp_rate: 'HP%', max_mp_rate: 'MP%',
};
