import React, { useEffect, useState } from 'react';
import { Shield } from 'lucide-react';
import type { CharacterUnion, CharacterUnionRaider } from '../types';
import { getActiveUnionStats, getLegacyUnionPreset, isLegacyUnionSnapshot, LEGACY_UNION_PRESET_COUNT, UNION_STAT_PRESET_COUNT } from '../services/unionRaider';

interface UnionRaiderSectionProps {
  union?: CharacterUnion;
  unionRaider?: CharacterUnionRaider;
}

const EffectList = ({ effects, emptyText }: { effects: string[]; emptyText: string }) => effects.length ? (
  <ul className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
    {effects.map((effect, index) => (
      <li key={effect + index} className="maple-union-stat rounded-lg border border-slate-800 bg-[#0d1117]/75 px-3 py-2 text-xs leading-5 text-slate-300">
        {effect}
      </li>
    ))}
  </ul>
) : (
  <p className="rounded-lg border border-dashed border-slate-700 px-3 py-5 text-center text-xs text-slate-500">{emptyText}</p>
);

const UnionRaiderSection = ({ union, unionRaider }: UnionRaiderSectionProps) => {
  const legacy = Boolean(unionRaider && isLegacyUnionSnapshot(unionRaider));
  const activePreset = Number(unionRaider?.use_preset_no) || null;
  const activeStats = getActiveUnionStats(unionRaider);
  const presets = Array.from({ length: legacy ? LEGACY_UNION_PRESET_COUNT : UNION_STAT_PRESET_COUNT }, (_, index) => {
    const number = index + 1;
    if (legacy && unionRaider) {
      const record = getLegacyUnionPreset(unionRaider, number);
      if (record?.union_occupied_stat?.length || record?.union_raider_stat?.length || record?.union_block?.length) {
        return { number, stats: record.union_occupied_stat ?? [] };
      }
    }
    const stats = unionRaider?.union_state_stat_preset?.find(preset => preset.preset_no === number)?.union_state_stat
      ?? (number === activePreset ? activeStats : null);
    return { number, stats };
  });
  const initialPreset = presets.find(preset => preset.number === activePreset && preset.stats !== null)?.number
    ?? presets.find(preset => preset.stats !== null)?.number ?? null;
  const [selectedPreset, setSelectedPreset] = useState(initialPreset);

  useEffect(() => setSelectedPreset(initialPreset), [initialPreset, unionRaider]);

  if (!union && !unionRaider) return null;

  const stats = presets.find(preset => preset.number === selectedPreset)?.stats
    ?? (selectedPreset === null ? activeStats : null);
  const memberEffects = legacy && unionRaider && selectedPreset !== null
    ? getLegacyUnionPreset(unionRaider, selectedPreset)?.union_raider_stat ?? []
    : unionRaider?.union_raider_stat ?? [];
  const hasModernStats = activeStats !== null || unionRaider?.union_state_stat_preset != null;

  return (
    <section className="maple-result-surface maple-union-raider w-full rounded-xl border border-slate-800 bg-[#161b22] p-5 shadow-inner sm:p-6">
      <div className="mb-5 flex items-center gap-2">
        <Shield className="h-5 w-5 text-yellow-500" />
        <h3 className="text-lg font-bold text-slate-200">聯盟戰地</h3>
      </div>

      <dl className="mb-5 grid grid-cols-2 gap-3 sm:grid-cols-3">
        {[
          ['聯盟階級', union?.union_grade ?? '尚無資料'],
          ['聯盟等級', union?.union_level == null ? '尚無資料' : 'Lv.' + union.union_level.toLocaleString()],
          ...(unionRaider?.union_max_point != null ? [['聯盟點數', unionRaider.union_max_point.toLocaleString()]] : []),
        ].map(([label, value]) => (
          <div key={label} className="maple-union-summary rounded-lg border border-slate-800 bg-[#0d1117]/70 px-3 py-2.5">
            <dt className="text-[11px] text-slate-500">{label}</dt>
            <dd className="mt-1 text-sm font-bold text-slate-200">{value}</dd>
          </div>
        ))}
      </dl>

      <div className="grid gap-5">
        <div className="maple-union-panel rounded-xl border border-slate-800 bg-slate-900/35 p-4">
          <h4 className="mb-3 text-sm font-bold text-slate-200">{legacy ? '舊版佔領加成' : '聯盟數值'}</h4>
          <div role="group" aria-label="聯盟預設" className="mb-3 flex flex-wrap items-center gap-1.5">
            {presets.map(({ number, stats: presetStats }) => (
              <button
                key={number}
                type="button"
                disabled={presetStats === null}
                aria-label={'預設 ' + number + (number === activePreset && presetStats !== null ? '（套用中）' : '')}
                aria-pressed={number === selectedPreset}
                onClick={() => setSelectedPreset(number)}
                className={'maple-union-preset relative flex h-8 w-8 items-center justify-center rounded-md border text-sm font-bold transition-colors ' + (
                  number === selectedPreset ? 'is-current border-indigo-400 bg-indigo-600 text-white'
                    : 'border-slate-700 bg-slate-800 text-slate-300 hover:bg-slate-700 disabled:cursor-not-allowed disabled:border-slate-800 disabled:text-slate-600'
                )}
              >
                {number}
                {number === activePreset && presetStats !== null && (
                  <span className="maple-union-live-dot absolute -right-0.5 -top-0.5 h-2 w-2 rounded-full border border-slate-900 bg-green-400" />
                )}
              </button>
            ))}
          </div>
          <EffectList effects={stats ?? []} emptyText={stats === null
            ? (legacy ? '目前查不到這組舊版佔領紀錄。' : '台版官方目前尚未提供這個角色的聯盟數值預設資料。')
            : '這組預設沒有聯盟數值效果。'} />
        </div>

        <div className="maple-union-panel rounded-xl border border-slate-800 bg-slate-900/35 p-4">
          <h4 className="mb-2 text-sm font-bold text-slate-200">{legacy ? '舊版攻擊隊員效果' : '攻擊隊員效果'}</h4>
          {!legacy && (
            <p className="mb-3 text-xs leading-5 text-slate-500">
              B 級以上的角色會自動套用攻擊隊員效果，切換聯盟數值預設時，這些效果也會保留。
              {!hasModernStats && memberEffects.length > 0 && ' 目前顯示台版官方仍可查到的舊版效果紀錄。'}
            </p>
          )}
          <EffectList effects={memberEffects} emptyText="官方目前沒有可顯示的攻擊隊員效果。" />
        </div>
      </div>
    </section>
  );
};

export default UnionRaiderSection;
