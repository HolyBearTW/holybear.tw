import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { CheckSquare, Link2, PawPrint, Sparkles, Square } from 'lucide-react';
import { CharacterFamiliar, DashboardData, FamiliarInfo, FamiliarLinkSlot, FamiliarOption } from '../types';
import './modals.css';

interface FamiliarProps {
  data: DashboardData;
}

interface FamiliarNameTooltipProps {
  displayName: string;
  originalName: string;
}

const FamiliarNameTooltip: React.FC<FamiliarNameTooltipProps> = ({ displayName, originalName }) => {
  const [isOpen, setIsOpen] = useState(false);
  const [isHovered, setIsHovered] = useState(false);
  const tooltipRef = useRef<HTMLDivElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const [tooltipStyle, setTooltipStyle] = useState<React.CSSProperties>({ visibility: 'hidden' });

  const showTooltip = isOpen || isHovered;

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (isOpen && containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };

    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }

    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [isOpen]);

  useLayoutEffect(() => {
    if (!showTooltip) return;

    const updatePosition = () => {
      if (!tooltipRef.current || !containerRef.current) return;
      const tooltipEl = tooltipRef.current;
      const containerEl = containerRef.current;
      const containerRect = containerEl.getBoundingClientRect();
      const tooltipRect = tooltipEl.getBoundingClientRect();
      const vw = Math.min(window.innerWidth, document.documentElement.clientWidth || window.innerWidth);
      const vh = Math.min(window.innerHeight, document.documentElement.clientHeight || window.innerHeight);
      const padding = 10;
      const width = Math.min(220, vw - padding * 2);
      const height = tooltipRect.height || 64;
      const left = Math.max(
        padding,
        Math.min(vw - width - padding, containerRect.left + containerRect.width / 2 - width / 2),
      );
      const hasRoomAbove = containerRect.top >= height + 12;
      const top = hasRoomAbove
        ? containerRect.top - height - 8
        : Math.min(vh - height - padding, containerRect.bottom + 8);

      setTooltipStyle({ top: Math.max(padding, top), left, width, visibility: 'visible' });
    };

    updatePosition();
    const frame = window.requestAnimationFrame(updatePosition);
    window.addEventListener('resize', updatePosition);
    window.addEventListener('scroll', updatePosition, true);
    return () => {
      window.cancelAnimationFrame(frame);
      window.removeEventListener('resize', updatePosition);
      window.removeEventListener('scroll', updatePosition, true);
    };
  }, [showTooltip]);

  return (
    <>
      <div
        ref={containerRef}
        className={`relative min-w-0 max-w-full ${showTooltip ? 'z-[100]' : 'z-0'}`}
      >
        <button
          type="button"
          data-no-glass=""
          onClick={(event) => {
            event.stopPropagation();
            setIsOpen(value => !value);
          }}
          onMouseEnter={() => setIsHovered(true)}
          onMouseLeave={() => setIsHovered(false)}
          onFocus={() => setIsHovered(true)}
          onBlur={() => setIsHovered(false)}
          className="maple-familiar-name-btn min-w-0 max-w-full cursor-help truncate border-b border-dashed text-left text-base font-bold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2"
          aria-expanded={showTooltip}
        >
          {displayName}
        </button>

      </div>
      {showTooltip && typeof document !== 'undefined' && createPortal(
        <div
          ref={tooltipRef}
          style={tooltipStyle}
          className="maple-familiar-name-tooltip pointer-events-none fixed z-[20000] max-w-[calc(100vw-20px)] p-3 text-left animate-in fade-in zoom-in-95 duration-150"
          role="tooltip"
        >
          <div className="maple-ui-accent text-[11px] font-bold tracking-wide">原始萌獸名稱</div>
          <div className="maple-ui-title mt-1 break-words text-sm font-bold leading-tight">{originalName}</div>
        </div>,
        document.body,
      )}
    </>
  );
};

const Familiar: React.FC<FamiliarProps> = ({ data }) => {
  const fam = data.familiar as CharacterFamiliar | undefined;
  const [showAllFamiliars, setShowAllFamiliars] = useState(false);
  const characterClass = data.basic?.character_class || '';
  const isDemonAvenger = characterClass.includes('惡魔復仇者');
  const familiarList =
    fam?.familiar_list ||
    fam?.familiar_info ||
    [];
  const linkSlots = fam?.familiar_link_slot || [];
  const finalStats = data.stat?.final_stat || [];

  const formatSlot = (slotId?: string) => {
    if (!slotId) return '未連結';
    if (slotId === 'vip') return 'VIP';
    if (slotId === 'not link') return '未連結';
    return `羈絆 ${slotId}`;
  };

  const formatDate = (value?: string) => {
    if (!value) return '-';
    return value.split('T')[0];
  };

  const isActiveLinkedFamiliar = (familiar: FamiliarInfo) => {
    if (!familiar.slot_id) return false;
    return linkSlots.some(slot => slot.slot_id === familiar.slot_id && slot.active_flag === 'true');
  };

  const getFamiliarUsageMeta = (familiar: FamiliarInfo) => {
    const isSummoned = familiar.summoned_flag === 'true';
    const isLinked = familiar.slot_id !== undefined && familiar.slot_id !== null && familiar.slot_id !== '' && familiar.slot_id !== 'not link';
    const isActiveLinked = isActiveLinkedFamiliar(familiar);

    return {
      isSummoned,
      isLinked,
      isActiveLinked,
      isUsing: isSummoned,
    };
  };

  const parseOptionValue = (value?: string | null) => {
    if (!value) return Number.NEGATIVE_INFINITY;
    const matched = String(value).match(/-?\d+(?:\.\d+)?/);
    return matched ? Number(matched[0]) : Number.NEGATIVE_INFINITY;
  };

  const getFinalStatValue = (statName: string) => {
    const stat = finalStats.find(item => item.stat_name === statName);
    if (!stat) return Number.NEGATIVE_INFINITY;
    return parseOptionValue(stat.stat_value);
  };

  const focusedMainStat = [
    { label: 'STR', value: getFinalStatValue('STR') },
    { label: 'DEX', value: getFinalStatValue('DEX') },
    { label: 'INT', value: getFinalStatValue('INT') },
    { label: 'LUK', value: getFinalStatValue('LUK') },
  ].sort((left, right) => right.value - left.value)[0]?.label;

  const isExcludedThresholdOption = (option: FamiliarOption) => {
    const optionName = option.option_name || '';
    const optionValue = option.option_value || '';
    const normalizedText = `${optionName} ${optionValue}`.replace(/\s+/g, '');
    const isRecoveryOption =
      (
        normalizedText.includes('秒內') ||
        normalizedText.includes('攻擊時')
      ) && (
        normalizedText.includes('恢復HP') ||
        normalizedText.includes('恢復MP') ||
        normalizedText.includes('恢復HP/MP')
      );
    const isLowValueStatOption =
      optionName.includes('MaxHP') ||
      optionName.includes('MaxMP') ||
      optionName.includes('防禦力');

    return (
      optionName.includes('效果') ||
      isRecoveryOption ||
      isLowValueStatOption
    );
  };

  const getWhitelistedPotentialWeight = (option: FamiliarOption) => {
    const optionName = option.option_name || '';
    const optionValue = option.option_value || '';
    const normalizedText = `${optionName} ${optionValue}`.replace(/\s+/g, '').toUpperCase();

    if (
      normalizedText.includes('最終傷害') ||
      normalizedText.includes('BOSS傷害') ||
      normalizedText.includes('攻擊BOSS怪物時傷害') ||
      normalizedText.includes('無視防禦') ||
      normalizedText.includes('無視怪物防禦率')
    ) {
      return 6;
    }

    if (
      normalizedText.includes('爆擊傷害') ||
      normalizedText.includes('爆傷')
    ) {
      return 5;
    }

    if (
      normalizedText.includes('爆擊率') ||
      normalizedText.includes('物理攻擊力%') ||
      normalizedText.includes('魔法攻擊力%') ||
      normalizedText.includes('攻擊力%') ||
      normalizedText.includes('魔力%') ||
      normalizedText.includes('加持持續時間') ||
      normalizedText.includes('被動技能增加')
    ) {
      return 4;
    }

    if (
      normalizedText.includes('全屬性%') ||
      normalizedText.includes('所有屬性%')
    ) {
      return focusedMainStat ? 4 : 3;
    }

    if (
      normalizedText.includes('STR%') ||
      normalizedText.includes('DEX%') ||
      normalizedText.includes('INT%') ||
      normalizedText.includes('LUK%') ||
      (isDemonAvenger && normalizedText.includes('HP%'))
    ) {
      if (focusedMainStat && normalizedText.includes(`${focusedMainStat}%`)) {
        return 5;
      }

      return 3;
    }

    return 0;
  };

  const getFamiliarPotentialScore = (familiar: FamiliarInfo) => {
    const options = Array.isArray(familiar.option) ? familiar.option : [];

    return options.reduce((total, option) => {
      if (isExcludedThresholdOption(option)) {
        return total;
      }

      const weight = getWhitelistedPotentialWeight(option);
      if (weight <= 0) {
        return total;
      }

      const value = parseOptionValue(option.option_value);
      if (!Number.isFinite(value)) {
        return total;
      }

      return total + Math.max(value, 0) * weight;
    }, 0);
  };

  const sortedFamiliarList = [...familiarList].sort((left, right) => {
    const leftMeta = getFamiliarUsageMeta(left);
    const rightMeta = getFamiliarUsageMeta(right);

    const leftUsageScore = (leftMeta.isUsing ? 100 : 0) + (leftMeta.isSummoned ? 10 : 0) + (leftMeta.isActiveLinked ? 5 : 0) + (leftMeta.isLinked ? 1 : 0);
    const rightUsageScore = (rightMeta.isUsing ? 100 : 0) + (rightMeta.isSummoned ? 10 : 0) + (rightMeta.isActiveLinked ? 5 : 0) + (rightMeta.isLinked ? 1 : 0);

    if (leftUsageScore !== rightUsageScore) {
      return rightUsageScore - leftUsageScore;
    }

    const leftPotentialScore = getFamiliarPotentialScore(left);
    const rightPotentialScore = getFamiliarPotentialScore(right);

    if (leftPotentialScore !== rightPotentialScore) {
      return rightPotentialScore - leftPotentialScore;
    }

    return (left.familiar_name || left.familiar_nickname || '').localeCompare(right.familiar_name || right.familiar_nickname || '', 'zh-Hant');
  });

  const shouldShowPotential = (familiar: FamiliarInfo, options: FamiliarOption[]) => {
    const { isSummoned, isLinked } = getFamiliarUsageMeta(familiar);

    if (isSummoned || isLinked) {
      return true;
    }

    // 兩條以上相同的重要戰鬥類型，即使單條數值較低也直接列入顯示。
    const optionTexts = options
      .filter(option => !isExcludedThresholdOption(option))
      .map(option => `${option.option_name || ''}${option.option_value || ''}`.replace(/\s+/g, ''));
    const categoryCounts = {
      finalDamage: optionTexts.filter(text => text.includes('最終傷害') || text.includes('終傷')).length,
      physicalAttack: optionTexts.filter(text => text.includes('物理攻擊力') || (text.includes('攻擊力') && !text.includes('魔法攻擊力'))).length,
      magicAttack: optionTexts.filter(text => text.includes('魔法攻擊力') || text.includes('魔力')).length,
      ignoreDefense: optionTexts.filter(text => text.includes('無視怪物防禦率') || text.includes('無視防禦率') || text.includes('無視防禦')).length,
      buffDuration: optionTexts.filter(text => text.includes('加持技能持續時間') || text.includes('加持持續時間')).length,
    };

    if (Object.values(categoryCounts).some(count => count >= 2)) {
      return true;
    }

    return options.some(option => !isExcludedThresholdOption(option) && parseOptionValue(option.option_value) >= 10);
  };

  const visibleFamiliarList = sortedFamiliarList.filter(familiar => {
    const options = Array.isArray(familiar.option) ? familiar.option : [];
    return shouldShowPotential(familiar, options);
  });
  const displayedFamiliarList = showAllFamiliars ? sortedFamiliarList : visibleFamiliarList;

  const renderOption = (option: FamiliarOption, idx: number) => {
    const label = option.option_name || `選項 ${option.option_no ?? idx + 1}`;
    const value = option.option_value || '-';

    return (
      <div key={`${label}-${idx}`} className="maple-familiar-option flex items-center justify-between gap-3 px-3 py-2 text-xs">
        <span className="maple-familiar-option-label">{label}</span>
        <span className="maple-familiar-option-value font-mono font-bold">{value}</span>
      </div>
    );
  };

  const renderLinkSlot = (slot: FamiliarLinkSlot, idx: number) => {
    const active = slot.active_flag === 'true';
    const isVip = slot.slot_id === 'vip';

    return (
      <div key={`${slot.slot_id || 'slot'}-${idx}`} className={`maple-familiar-slot ${active ? 'is-active' : ''} ${isVip ? 'is-vip' : ''} p-3`}>
        <div className="mb-2 flex items-center justify-between gap-3">
          <div className="maple-familiar-slot-title flex items-center gap-2 text-sm font-bold">
            <Link2 className="h-4 w-4 shrink-0" />
            <span>{formatSlot(slot.slot_id)}</span>
          </div>
          <span className={`maple-familiar-slot-status ${active ? 'is-active' : ''} rounded-full px-2 py-0.5 text-[11px] font-bold`}>
            {active ? '啟用中' : '未啟用'}
          </span>
        </div>
        <div className="maple-ui-muted space-y-1 text-xs">
          <div>連結萌獸: <span className="maple-ui-title font-semibold">{slot.familiar_name || '未配置'}</span></div>
          <div>截止日期: <span className="maple-ui-title">{formatDate(slot.expire_date)}</span></div>
        </div>
      </div>
    );
  };

  const renderFamiliarCard = (familiar: FamiliarInfo, idx: number) => {
    const originalName = familiar.familiar_name || '未知萌獸';
    const nickname = familiar.familiar_nickname;
    const displayName = nickname || originalName;
    const hasCustomName = Boolean(nickname && nickname !== originalName);
    const options = Array.isArray(familiar.option) ? familiar.option : [];
    const { isLinked, isUsing } = getFamiliarUsageMeta(familiar);
    const isSpecial = familiar.familiar_special_flag === 'true';

    return (
      <div
        key={`${displayName}-${idx}`}
        className={`maple-familiar-card ${isSpecial ? 'is-special' : ''} relative overflow-visible p-4 transition-colors`}
      >
        <div className="mb-4 flex items-start justify-between gap-3">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2 min-w-0 overflow-visible">
              {hasCustomName ? (
                <FamiliarNameTooltip displayName={displayName} originalName={originalName} />
              ) : (
                <div className="maple-ui-title min-w-0 max-w-full truncate text-base font-bold">
                  {displayName}
                </div>
              )}
              {isSpecial && (
                <span className="maple-ui-badge-warn maple-familiar-special-badge shrink-0 rounded-full px-2 py-0.5 text-[11px] font-bold">
                  傲天
                </span>
              )}
              {isUsing && (
                <span className="maple-ui-badge-ok maple-familiar-summoned-badge shrink-0 rounded-full px-2 py-0.5 text-[11px] font-bold">
                  召喚中
                </span>
              )}
              {isLinked && (
                <span className="maple-ui-badge-pink maple-familiar-linked-badge shrink-0 rounded-full px-2 py-0.5 text-[11px] font-bold">
                  已放入{formatSlot(familiar.slot_id)}
                </span>
              )}
            </div>
          </div>
        </div>

        {isSpecial && (
          <div className="mb-4 grid grid-cols-1 gap-3">
            <div className="maple-familiar-special-box p-3">
              <div className="maple-ui-warn mb-1.5 flex items-center gap-2 text-xs font-bold">
                <Sparkles className="h-4 w-4" />
                額外技能
              </div>
              <div className="maple-ui-title text-xs">
                {familiar.skill_name || '無技能資料'}
              </div>
            </div>
          </div>
        )}

        <div className="space-y-2">
          <div className="maple-ui-muted text-xs font-bold">萌獸潛能</div>
          {options.length > 0 ? options.map(renderOption) : (
            <div className="maple-familiar-empty px-3 py-4 text-center text-xs">
              無萌獸潛能資料
            </div>
          )}
        </div>
      </div>
    );
  };

  if (!fam || !Array.isArray(familiarList) || familiarList.length === 0) {
    return (
      <div className="maple-result-surface maple-ui-panel maple-familiar-section p-6 w-full min-w-0">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <span className="maple-familiar-title-icon flex-shrink-0"><PawPrint className="w-5 h-5" /></span>
            <h3 className="maple-familiar-title text-lg font-bold">萌獸資訊</h3>
          </div>
          <span className="maple-ui-muted text-xs">Familiar</span>
        </div>
        <div className="maple-familiar-empty text-sm text-center py-6">
          無萌獸資料
        </div>
      </div>
    );
  }

  return (
    <div className="maple-result-surface maple-ui-panel maple-familiar-section p-6 w-full min-w-0">
      <div className="mb-4 flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div className="flex items-center gap-2">
          <span className="maple-familiar-title-icon flex-shrink-0"><PawPrint className="w-5 h-5" /></span>
          <h3 className="maple-familiar-title text-lg font-bold">萌獸資訊</h3>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <button
            type="button"
            onClick={() => setShowAllFamiliars(value => !value)}
            className={`maple-familiar-toggle-btn ${showAllFamiliars ? 'is-active' : ''} text-xs font-semibold px-2.5 py-1 flex items-center gap-1.5 transition-colors`}
          >
            {showAllFamiliars ? <CheckSquare className="h-3.5 w-3.5" /> : <Square className="h-3.5 w-3.5" />}
            {showAllFamiliars ? `顯示全部 ${familiarList.length} 隻` : `顯示 ${visibleFamiliarList.length} / ${familiarList.length} 隻`}
          </button>
        </div>
      </div>

      <div className="mb-6 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {linkSlots.length > 0 ? linkSlots.map(renderLinkSlot) : (
          <div className="maple-familiar-empty px-4 py-5 text-center text-sm sm:col-span-2 xl:col-span-4">
            無萌獸羈絆資料
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
        {displayedFamiliarList.length > 0 ? displayedFamiliarList.map(renderFamiliarCard) : (
          <div className="maple-familiar-empty px-4 py-8 text-center text-sm sm:col-span-2 lg:col-span-3 xl:col-span-5">
            沒有符合顯示條件的萌獸
          </div>
        )}
      </div>
    </div>
  );
};

export default Familiar;
