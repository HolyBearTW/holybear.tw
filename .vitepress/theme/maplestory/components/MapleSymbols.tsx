import React, { useState } from 'react';
import type { DashboardData } from '../types';

// 升級顆數公式交叉核實來源：
// - 祕法符文 Lv.1→20：level^2 + 11（滿級合計 2,679 顆）
// - 真實／豪華真實符文 Lv.1→11：9*level^2 + 20*level（滿級合計 4,565 顆）
// https://maplestorywiki.net/w/Arcane_Symbol:_Vanishing_Journey
// https://maplestorywiki.net/w/Sacred_Symbol:_Cernium
// https://home.gamer.com.tw/artwork.php?sn=5019354
// 註：台服官方未公布逐級楓幣費用表，故此處僅計算已核實之顆數需求，不推測楓幣金額。
function getSymbolRemainingToMax(
  limit: number,
  isArcane: boolean,
  currentLevel: number,
  currentCount: number,
): number | null {
  if (!Number.isInteger(currentLevel) || currentLevel < 1 || currentLevel >= limit) return null;
  if (!Number.isInteger(currentCount) || currentCount < 0) return null;
  let totalRemaining = 0;
  for (let lv = currentLevel; lv < limit; lv += 1) {
    totalRemaining += isArcane ? lv * lv + 11 : 9 * lv * lv + 20 * lv;
  }
  return Math.max(0, totalRemaining - currentCount);
}

export default function MapleSymbols({ data }: { data: DashboardData }) {
  const [daily, setDaily] = useState<Record<string, number>>({});
  const symbols = data.symbolEquipment?.symbol;
  if (!symbols?.length) return <p>這次查詢沒有符文資料。</p>;
  // https://maplestory.nexon.com/Guide/N23GameInformation/Articles/396
  // https://beanfun-event.beanfun.com/EventAD_Mobile/EventAD?eventAdId=10581
  // https://beanfun-event.beanfun.com/EventAD_Mobile/EventAD?eventAdId=17655
  const maxed: typeof symbols = [];
  const growing: typeof symbols = [];
  for (const symbol of symbols) {
    const name = symbol.symbol_name;
    const isArcane = /^[祕秘]法符文/.test(name);
    const isSacred = /^(豪華)?真實符文/.test(name);
    const limit = isArcane ? 20 : isSacred ? 11 : undefined;
    if (limit && Number(symbol.symbol_level) === limit) maxed.push(symbol);
    else growing.push(symbol);
  }
  return <div className="space-y-3 text-sm">
    <strong>已滿等 {maxed.length} / {symbols.length}</strong>
    {growing.length > 0 && <p className="text-[var(--dash-muted)]">輸入每日固定取得量，估算距離下一級與滿級還需要幾天。</p>}
    <div className="mt-symbols">
      {growing.map(({ symbol_name: name, symbol_icon, symbol_level: level, symbol_growth_count: count, symbol_require_growth_count: required }) => {
        const isArcane = /^[祕秘]法符文/.test(name);
        const isSacred = /^(豪華)?真實符文/.test(name);
        const limit = isArcane ? 20 : isSacred ? 11 : undefined;
        const remaining = Number.isInteger(count) && count >= 0 && Number.isInteger(required) && required > 0 ? Math.max(0, required - count) : null;
        const remainingToMax = limit !== undefined && remaining !== null
          ? getSymbolRemainingToMax(limit, isArcane, Number(level), count)
          : null;
        const rate = daily[name];
        const validRate = rate > 0 && Number.isInteger(rate);
        return <section key={name} className="space-y-2 rounded-xl border border-[var(--dash-line)] p-3">
          <strong className="flex items-center gap-2">{symbol_icon && <img width="32" height="32" src={symbol_icon} alt="" />}{name} · Lv.{level ?? '—'}</strong>
          {remaining === null ? <p>缺少有效的下一級需求，無法判定。</p> : <>
            <p>{count} / {required} 顆 · {remaining ? `尚缺 ${remaining} 顆` : '已達所需數量'}</p>
            <progress className="w-full accent-[var(--dash-cyan)]" value={Math.min(count, required)} max={required} aria-label={name} />
            {remainingToMax !== null && limit !== undefined && (
              <p className="text-xs text-[var(--dash-muted)]">
                距滿級（Lv.{limit}）總計尚缺 <strong className="text-[var(--dash-ink)]">{remainingToMax.toLocaleString()}</strong> 顆
                {validRate && remainingToMax > 0 && ` · 約 ${Math.ceil(remainingToMax / rate)} 天`}
              </p>
            )}
            {remaining > 0 && <div className="flex flex-wrap items-center gap-2">
              <label>每日取得 <input type="number" min="1" step="1" aria-label={name + '每日取得'}
                className="w-20 rounded-lg border border-[var(--dash-line)] bg-transparent p-2 text-base"
                onChange={event => setDaily({ ...daily, [name]: event.target.valueAsNumber })} /> 顆</label>
              <output className="font-bold text-[var(--dash-cyan)]">{validRate ? `約 ${Math.ceil(remaining / rate)} 天` : rate == null || Number.isNaN(rate) ? '' : '請填正整數'}</output>
            </div>}
          </>}
        </section>;
      })}
    </div>
    {maxed.length > 0 && <section>
      <h3>已滿等符文（{maxed.length}）</h3>
      <div className="mt-inventory">
        {maxed.map(item => <div key={item.symbol_name}>
          {item.symbol_icon && <img src={item.symbol_icon} alt="" />}
          <span>{item.symbol_name}<small>Lv.{item.symbol_level} · 已滿等{item.symbol_force && ' · 力量 ' + item.symbol_force}</small></span>
        </div>)}
      </div>
    </section>}
    <p className="text-xs text-[var(--dash-muted)]">
      顆數公式依台服與 MapleWiki 交叉核實（祕法 Lv.1→20 合計 2,679 顆、真實／豪華真實 Lv.1→11 合計 4,565 顆）；因台服官方未公布逐級楓幣表，不估算楓幣金額。
    </p>
  </div>;
}
