import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Calculator, RotateCcw, Search, Swords, X } from 'lucide-react';
import {
  BOSS_DATA_META,
  BOSS_HEALTH_DATA,
  BOSS_NAMES,
  getBossCombatMultiplier,
  formatBossHp,
  type BossDifficulty,
} from '../calculator/bossDamageCalculator';
import BossIcon from './BossIcon';
import './modals.css';
import './bossDatabase.css';

interface BossDatabaseModalProps {
  onClose: () => void;
}

type DifficultyFilter = '全部' | BossDifficulty;
type ForceFilter = 'all' | 'none' | 'arc' | 'aut';
type SortMode = 'default' | 'hp-desc' | 'hp-asc' | 'level-desc';

type MultiplierTone = 'boost' | 'neutral' | 'penalty' | 'warn' | 'muted';

interface MultiplierText {
  text: string;
  tone: MultiplierTone;
  title?: string;
}

const DIFFICULTY_OPTIONS: DifficultyFilter[] = ['全部', '簡單', '一般', '普通', '困難', '混沌', '極限'];

const FORCE_FILTER_OPTIONS: Array<{ value: ForceFilter; label: string }> = [
  { value: 'all', label: '全部' },
  { value: 'none', label: '無力量需求' },
  { value: 'arc', label: 'ARC' },
  { value: 'aut', label: 'AUT' },
];

const SORT_OPTIONS: Array<{ value: SortMode; label: string }> = [
  { value: 'default', label: '預設順序' },
  { value: 'hp-desc', label: '血量高→低' },
  { value: 'hp-asc', label: '血量低→高' },
  { value: 'level-desc', label: '等級高→低' },
];

const DIFFICULTY_BADGE_CLASS: Record<BossDifficulty, string> = {
  簡單: 'is-easy',
  一般: 'is-normal',
  普通: 'is-normal',
  困難: 'is-hard',
  混沌: 'is-chaos',
  極限: 'is-extreme',
};

interface BaseBossEntry {
  index: number;
  row: (typeof BOSS_HEALTH_DATA)[number];
  baseCombat: ReturnType<typeof getBossCombatMultiplier>;
}

// 僅收錄台服 V284 兩大來源（MapleKit 與巴哈姆特討論串 sn=6427166，核實 134+ 則留言無防禦率質疑）完全一致的項目。
// 排除不一致或缺乏雙重確認者：監視者卡洛斯(普通)、瑪麗西亞、粉豆(混沌)、梅格耐斯(普通/困難)、闇黑龍王、凱伊。
const VERIFIED_BOSS_DEFENSE: Record<string, number> = {
  '尤比太:普通': 380, '尤比太:困難': 380,
  '巴德利斯:普通': 380, '巴德利斯:困難': 380,
  '林波:普通': 380, '林波:困難': 380,
  '貝蘿娜:簡單': 380, '貝蘿娜:普通': 380, '貝蘿娜:困難': 380,
  '燦爛的凶星:普通': 380, '燦爛的凶星:困難': 380,
  '咖凌:簡單': 380, '咖凌:普通': 380, '咖凌:困難': 380, '咖凌:極限': 380,
  '最初的敵對者:簡單': 380, '最初的敵對者:普通': 380, '最初的敵對者:困難': 380, '最初的敵對者:極限': 380,
  '監視者卡洛斯:簡單': 330, '監視者卡洛斯:混沌': 380, '監視者卡洛斯:極限': 380,
  '受選的賽蓮:普通': 380, '受選的賽蓮:困難': 380, '受選的賽蓮:極限': 380,
  '黑魔法師:困難': 300, '黑魔法師:極限': 300,
  '頓凱爾:普通': 300, '頓凱爾:困難': 300,
  '真希拉:普通': 300, '真希拉:困難': 300,
  '戴斯克:普通': 300, '戴斯克:混沌': 300,
  '威爾:簡單': 300, '威爾:普通': 300, '威爾:困難': 300,
  '露希妲:簡單': 300, '露希妲:普通': 300, '露希妲:困難': 300,
  '守護天使綠水靈:普通': 300, '守護天使綠水靈:混沌': 300,
  '戴米安:普通': 300, '戴米安:困難': 300,
  '史烏:普通': 300, '史烏:困難': 300, '史烏:極限': 380,
  '梅琳:普通': 380, '梅琳:困難': 380,
  '濃姬:普通': 100,
  '森蘭丸:普通': 55, '森蘭丸:混沌': 55,
  '拉圖斯:簡單': 50, '拉圖斯:普通': 90, '拉圖斯:混沌': 250,
  '卡翁:普通': 60,
  '西格諾斯:普通': 100,
  '粉豆:普通': 70,
  '梅格耐斯:簡單': 50,
  '阿卡伊農:簡單': 60, '阿卡伊農:普通': 90,
  '凡雷恩:簡單': 50, '凡雷恩:普通': 80, '凡雷恩:困難': 90,
  '貝倫:普通': 55, '貝倫:混沌': 200,
  '血腥皇后:普通': 50, '血腥皇后:混沌': 120,
  '斑斑:普通': 50, '斑斑:混沌': 100,
  '比艾樂:普通': 50, '比艾樂:混沌': 80,
  '希拉:普通': 50, '希拉:困難': 100,
  '殘暴炎魔:簡單': 30, '殘暴炎魔:一般': 40, '殘暴炎魔:混沌': 100,
};

function getVerifiedDefense(name: string, difficulty: BossDifficulty): number | null {
  return VERIFIED_BOSS_DEFENSE[`${name}:${difficulty}`] ?? null;
}

const BASE_ROWS: BaseBossEntry[] = BOSS_HEALTH_DATA.map((row, index) => ({
  index,
  row,
  baseCombat: getBossCombatMultiplier(row, { level: 0, arc: 0, aut: 0 }),
}));

function cleanDigits(value: string, maxLength: number): string {
  return value.replace(/\D/g, '').slice(0, maxLength);
}

function parseNonNegativeInt(value: string): number | null {
  const trimmed = value.trim();
  if (trimmed === '') return null;
  const parsed = Number.parseInt(trimmed, 10);
  if (!Number.isFinite(parsed) || parsed < 0) return null;
  return parsed;
}

function formatMultiplier(value: number): string {
  if (!Number.isFinite(value)) return '—';
  const percent = value * 100;
  return `${percent.toLocaleString('zh-TW', { maximumFractionDigits: 2 })}%`;
}

function toneOfMultiplier(value: number): MultiplierTone {
  if (value > 1) return 'boost';
  if (value < 1) return 'penalty';
  return 'neutral';
}

function renderForceRequirement(forceType: 'arc' | 'aut' | null, forceRequired: number | null) {
  if (forceType === null) {
    return <span className="maple-boss-db-force-badge is-none">無力量需求</span>;
  }
  const label = forceType.toUpperCase();
  const text = forceRequired !== null ? `${label} ${forceRequired}` : `${label} 未公開`;
  return <span className={`maple-boss-db-force-badge is-${forceType}`}>{text}</span>;
}

export default function BossDatabaseModal({ onClose }: BossDatabaseModalProps) {
  const [keyword, setKeyword] = useState('');
  const [difficultyFilter, setDifficultyFilter] = useState<DifficultyFilter>('全部');
  const [forceFilter, setForceFilter] = useState<ForceFilter>('all');
  const [sortMode, setSortMode] = useState<SortMode>('default');
  const [levelInput, setLevelInput] = useState('');
  const [arcInput, setArcInput] = useState('');
  const [autInput, setAutInput] = useState('');
  const dialogRef = useRef<HTMLDivElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    const previousFocused = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    document.body.style.overflow = 'hidden';
    closeButtonRef.current?.focus();

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.stopPropagation();
        onClose();
        return;
      }
      if (event.key !== 'Tab' || !dialogRef.current) return;
      const focusable = Array.from(dialogRef.current.querySelectorAll<HTMLElement>(
        'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
      )).filter((el) => el.offsetParent !== null || el === document.activeElement);
      if (focusable.length === 0) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey) {
        if (document.activeElement === first || !dialogRef.current.contains(document.activeElement)) {
          event.preventDefault();
          last.focus();
        }
      } else if (document.activeElement === last || !dialogRef.current.contains(document.activeElement)) {
        event.preventDefault();
        first.focus();
      }
    };
    document.addEventListener('keydown', handleKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener('keydown', handleKeyDown);
      previousFocused?.focus();
    };
  }, [onClose]);

  const parsedLevel = parseNonNegativeInt(levelInput);
  const parsedArc = parseNonNegativeInt(arcInput);
  const parsedAut = parseNonNegativeInt(autInput);
  const activeLevel = parsedLevel !== null && parsedLevel > 0 ? parsedLevel : null;
  const hasLevel = activeLevel !== null;
  const hasArc = parsedArc !== null;
  const hasAut = parsedAut !== null;
  const hasCalcInput = levelInput !== '' || arcInput !== '' || autInput !== '';

  const filteredRows: BaseBossEntry[] = useMemo(() => {
    const normalizedKeyword = keyword.trim().toLowerCase();
    const list = BASE_ROWS.filter(({ row, baseCombat }) => {
      if (normalizedKeyword && !row.name.toLowerCase().includes(normalizedKeyword)) return false;
      if (difficultyFilter !== '全部' && row.difficulty !== difficultyFilter) return false;
      if (forceFilter === 'none' && baseCombat.forceType !== null) return false;
      if (forceFilter === 'arc' && baseCombat.forceType !== 'arc') return false;
      if (forceFilter === 'aut' && baseCombat.forceType !== 'aut') return false;
      return true;
    });

    if (sortMode === 'default') return list;
    return [...list].sort((a, b) => {
      if (sortMode === 'hp-desc') return b.row.hpTrillion - a.row.hpTrillion || a.index - b.index;
      if (sortMode === 'hp-asc') return a.row.hpTrillion - b.row.hpTrillion || a.index - b.index;
      return b.baseCombat.bossLevel - a.baseCombat.bossLevel
        || b.row.hpTrillion - a.row.hpTrillion
        || a.index - b.index;
    });
  }, [difficultyFilter, forceFilter, keyword, sortMode]);

  const hasActiveFilters = keyword.trim() !== '' || difficultyFilter !== '全部' || forceFilter !== 'all' || sortMode !== 'default';

  const resetFilters = () => {
    setKeyword('');
    setDifficultyFilter('全部');
    setForceFilter('all');
    setSortMode('default');
  };

  const clearCalculator = () => {
    setLevelInput('');
    setArcInput('');
    setAutInput('');
  };

  if (typeof document === 'undefined') return null;

  return createPortal((
    <div
      className="maple-ui-backdrop maple-boss-db-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="maple-boss-db-title"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div ref={dialogRef} className="maple-ui-modal maple-boss-db-modal">
        <header className="maple-ui-header maple-boss-db-header">
          <div className="maple-boss-db-heading">
            <span className="maple-ui-icon-badge maple-boss-db-icon" aria-hidden="true">
              <Swords size={20} />
            </span>
            <div className="maple-boss-db-heading-text">
              <div className="maple-boss-db-title-row">
                <h2 id="maple-boss-db-title" className="maple-ui-title maple-boss-db-title">BOSS 資料庫</h2>
                <span className="maple-boss-db-version">
                  {BOSS_DATA_META.version} · {BOSS_DATA_META.releaseName}（更新日期 {BOSS_DATA_META.updatedAt}）
                </span>
              </div>
              <p className="maple-ui-subtitle maple-boss-db-subtitle">
                無須查詢角色即可檢索 {BOSS_NAMES.length} 位 BOSS、共 {BOSS_HEALTH_DATA.length} 筆難度資料
              </p>
            </div>
          </div>
          <button
            ref={closeButtonRef}
            type="button"
            className="maple-ui-btn-close maple-boss-db-close"
            onClick={onClose}
            aria-label="關閉 BOSS 資料庫"
          >
            <X size={20} aria-hidden="true" />
          </button>
        </header>

        <div className="maple-boss-db-scroll">
          <div className="maple-boss-db-top">
            <p className="maple-boss-db-note" role="note">
              血量／時限／力量需求依台版 V284 整理；防禦率僅收錄 MapleKit 與巴哈討論串（sn=6427166）完全一致且無玩家質疑之項目（共 {Object.keys(VERIFIED_BOSS_DEFENSE).length} 筆，卡洛斯普通／瑪麗西亞／粉豆混沌／梅格耐斯普困／闇黑龍王／凱伊因分歧或未雙重確認暫列 —）。結晶石價格待核實。
            </p>

            <section className="maple-boss-db-controls" aria-label="篩選與排序條件">
              <div className="maple-boss-db-search-row">
                <div className="maple-boss-db-search">
                  <Search className="maple-boss-db-search-icon" aria-hidden="true" />
                  <input
                    type="text"
                    value={keyword}
                    onChange={(event) => setKeyword(event.target.value)}
                    placeholder="搜尋 BOSS 名稱（例如：咖凌、史烏）"
                    aria-label="搜尋 BOSS 名稱"
                    className="maple-ui-input maple-boss-db-search-input"
                  />
                  {keyword && (
                    <button
                      type="button"
                      className="maple-boss-db-search-clear"
                      onClick={() => setKeyword('')}
                      aria-label="清除搜尋文字"
                    >
                      <X size={15} aria-hidden="true" />
                    </button>
                  )}
                </div>

                <label className="maple-boss-db-sort">
                  <span>排序</span>
                  <select
                    value={sortMode}
                    onChange={(event) => setSortMode(event.target.value as SortMode)}
                    className="maple-ui-select maple-boss-db-sort-select"
                  >
                    {SORT_OPTIONS.map((option) => (
                      <option key={option.value} value={option.value}>{option.label}</option>
                    ))}
                  </select>
                </label>
              </div>

              <div className="maple-boss-db-filter-groups">
                <div className="maple-boss-db-filter-row" role="group" aria-label="難度篩選">
                  <span className="maple-boss-db-filter-label">難度</span>
                  {DIFFICULTY_OPTIONS.map((option) => {
                    const active = difficultyFilter === option;
                    return (
                      <button
                        key={option}
                        type="button"
                        aria-pressed={active}
                        onClick={() => setDifficultyFilter(option)}
                        className={`maple-boss-db-chip${active ? ' is-active' : ''}`}
                      >
                        {option}
                      </button>
                    );
                  })}
                </div>

                <div className="maple-boss-db-filter-row" role="group" aria-label="力量類型篩選">
                  <span className="maple-boss-db-filter-label">力量</span>
                  {FORCE_FILTER_OPTIONS.map((option) => {
                    const active = forceFilter === option.value;
                    return (
                      <button
                        key={option.value}
                        type="button"
                        aria-pressed={active}
                        onClick={() => setForceFilter(option.value)}
                        className={`maple-boss-db-chip${active ? ' is-active' : ''}`}
                      >
                        {option.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            </section>

            <section className="maple-boss-db-calc" aria-label="等級與力量倍率試算">
              <div className="maple-boss-db-calc-intro">
                <Calculator size={16} aria-hidden="true" />
                <div>
                  <strong>倍率試算（選填）</strong>
                  <span className="maple-boss-db-calc-hint">
                    輸入等級後即時計算增減傷倍率，ARC／AUT 未填則顯示提示欄位
                  </span>
                </div>
              </div>

              <div className="maple-boss-db-calc-inputs">
                <label className="maple-boss-db-calc-field">
                  <span>等級</span>
                  <input
                    type="text"
                    inputMode="numeric"
                    pattern="[0-9]*"
                    value={levelInput}
                    onChange={(event) => setLevelInput(cleanDigits(event.target.value, 3))}
                    placeholder="如 285"
                    aria-label="試算角色等級"
                    className="maple-ui-input"
                  />
                </label>
                <label className="maple-boss-db-calc-field">
                  <span>ARC</span>
                  <input
                    type="text"
                    inputMode="numeric"
                    pattern="[0-9]*"
                    value={arcInput}
                    onChange={(event) => setArcInput(cleanDigits(event.target.value, 4))}
                    placeholder="如 1320"
                    aria-label="試算 ARC 數值"
                    className="maple-ui-input"
                  />
                </label>
                <label className="maple-boss-db-calc-field">
                  <span>AUT</span>
                  <input
                    type="text"
                    inputMode="numeric"
                    pattern="[0-9]*"
                    value={autInput}
                    onChange={(event) => setAutInput(cleanDigits(event.target.value, 4))}
                    placeholder="如 400"
                    aria-label="試算 AUT 數值"
                    className="maple-ui-input"
                  />
                </label>
                {hasCalcInput && (
                  <button
                    type="button"
                    onClick={clearCalculator}
                    className="maple-ui-btn maple-boss-db-calc-clear"
                  >
                    <RotateCcw size={14} aria-hidden="true" />
                    清空
                  </button>
                )}
              </div>
            </section>

            <div className="maple-boss-db-summary" aria-live="polite">
              <span>
                顯示 <strong>{filteredRows.length}</strong> / {BOSS_HEALTH_DATA.length} 筆
                {hasLevel ? `（已套用 Lv.${parsedLevel}${hasArc ? `・ARC ${parsedArc}` : ''}${hasAut ? `・AUT ${parsedAut}` : ''}）` : ''}
              </span>
              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={resetFilters}
                  className="maple-ui-btn maple-boss-db-reset-btn"
                >
                  <RotateCcw size={13} aria-hidden="true" />
                  重置篩選
                </button>
              )}
            </div>
          </div>

          {filteredRows.length > 0 ? (
            <>
              <div className="maple-boss-db-thead" aria-hidden="true">
                <span>BOSS</span>
                <span>難度</span>
                <span>總血量／各階段公式</span>
                <span>限時</span>
                <span>等級</span>
                <span>力量需求</span>
                <span>防禦</span>
                <span>{hasLevel ? '等級／力量／合計倍率' : '戰鬥倍率（輸入等級試算）'}</span>
              </div>

              <ul className="maple-boss-db-list" aria-label="BOSS 資料清單">
                {filteredRows.map(({ row, baseCombat }) => {
                  const diffClass = DIFFICULTY_BADGE_CLASS[row.difficulty];
                  const combat = activeLevel !== null
                    ? getBossCombatMultiplier(row, {
                        level: activeLevel,
                        arc: parsedArc ?? 0,
                        aut: parsedAut ?? 0,
                      })
                    : null;

                  let levelMult: MultiplierText = { text: '—', tone: 'muted' };
                  let forceMult: MultiplierText = { text: '—', tone: 'muted' };
                  let combinedMult: MultiplierText = { text: '—', tone: 'muted' };

                  if (combat && activeLevel !== null) {
                    const levelKnown = combat.requirementKnown || activeLevel >= 300;
                    levelMult = levelKnown
                      ? { text: formatMultiplier(combat.levelMultiplier), tone: toneOfMultiplier(combat.levelMultiplier) }
                      : { text: '—', tone: 'muted', title: '尚未收錄該 BOSS 等級需求' };

                    if (combat.forceType === null) {
                      forceMult = { text: '無需求', tone: 'muted' };
                      combinedMult = levelKnown
                        ? { text: formatMultiplier(combat.combinedMultiplier), tone: toneOfMultiplier(combat.combinedMultiplier) }
                        : { text: '—', tone: 'muted' };
                    } else if (!combat.forceRequirementKnown) {
                      forceMult = { text: '未公開', tone: 'muted' };
                      combinedMult = { text: '—', tone: 'muted' };
                    } else {
                      const isArc = combat.forceType === 'arc';
                      const hasMatchingForce = isArc ? hasArc : hasAut;
                      if (hasMatchingForce) {
                        forceMult = { text: formatMultiplier(combat.forceMultiplier), tone: toneOfMultiplier(combat.forceMultiplier) };
                        combinedMult = levelKnown
                          ? { text: formatMultiplier(combat.combinedMultiplier), tone: toneOfMultiplier(combat.combinedMultiplier) }
                          : { text: '—', tone: 'muted' };
                      } else {
                        forceMult = { text: isArc ? '填 ARC' : '填 AUT', tone: 'warn' };
                        combinedMult = { text: '—', tone: 'muted' };
                      }
                    }
                  }

                  return (
                    <li key={`${row.name}-${row.difficulty}`} className="maple-boss-db-row">
                      <div className="maple-boss-db-cell-name">
                        <div className="maple-boss-db-name-left">
                          <BossIcon name={row.name} compact />
                          <span className="maple-boss-db-name">{row.name}</span>
                        </div>
                        <span className={`maple-boss-db-diff maple-boss-db-diff-mobile ${diffClass}`}>
                          {row.difficulty}
                        </span>
                      </div>

                      <div className="maple-boss-db-diff-desktop">
                        <span className={`maple-boss-db-diff ${diffClass}`}>{row.difficulty}</span>
                      </div>

                      <div className="maple-boss-db-cell-hp">
                        <div className="maple-boss-db-hp">{formatBossHp(row.hpTrillion)}</div>
                        <div className="maple-boss-db-formula">{row.formula}</div>
                      </div>

                      <div className="maple-boss-db-meta-group">
                        <div className="maple-boss-db-meta-item">
                          <span className="maple-boss-db-meta-label">限時</span>
                          <span>{row.timeLimitMinutes} 分鐘</span>
                        </div>

                        <div className="maple-boss-db-meta-item">
                          <span className="maple-boss-db-meta-label">等級</span>
                          <span>{baseCombat.requirementKnown ? `Lv.${baseCombat.bossLevel}` : '—'}</span>
                        </div>

                        <div className="maple-boss-db-meta-item">
                          {renderForceRequirement(baseCombat.forceType, baseCombat.forceRequired)}
                        </div>

                        <div className="maple-boss-db-meta-item">
                          <span className="maple-boss-db-meta-label">防禦</span>
                          {(() => {
                            const def = getVerifiedDefense(row.name, row.difficulty);
                            return def !== null
                              ? <span title="MapleKit v284 與巴哈討論串一致且無質疑">{def}%</span>
                              : <span title="兩來源不一致或未雙重核實，暫不填入">—</span>;
                          })()}
                        </div>
                      </div>

                      <div className="maple-boss-db-cell-mult">
                        {combat ? (
                          <div className="maple-boss-db-mult-grid">
                            <span className="maple-boss-db-mult-pair" title={levelMult.title}>
                              <span className="maple-boss-db-mult-label">等級</span>
                              <span className={`maple-boss-db-mult-value is-${levelMult.tone}`}>{levelMult.text}</span>
                            </span>
                            <span className="maple-boss-db-mult-pair">
                              <span className="maple-boss-db-mult-label">
                                {combat.forceType ? combat.forceType.toUpperCase() : '力量'}
                              </span>
                              <span className={`maple-boss-db-mult-value is-${forceMult.tone}`}>{forceMult.text}</span>
                            </span>
                            <span className="maple-boss-db-mult-pair">
                              <span className="maple-boss-db-mult-label">合計</span>
                              <span className={`maple-boss-db-mult-value is-${combinedMult.tone}`}>{combinedMult.text}</span>
                            </span>
                          </div>
                        ) : (
                          <span className="maple-boss-db-mult-empty">—</span>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ul>
            </>
          ) : (
            <div className="maple-boss-db-empty">
              <p>找不到符合目前篩選條件的 BOSS。</p>
              <button
                type="button"
                onClick={resetFilters}
                className="maple-ui-btn maple-boss-db-reset-btn"
              >
                <RotateCcw size={13} aria-hidden="true" />
                重置篩選
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  ), document.body);
}
