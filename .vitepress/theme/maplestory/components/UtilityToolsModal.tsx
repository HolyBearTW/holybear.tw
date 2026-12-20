import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { BookOpen, Box, Coins, Dices, Gem, Grid3x3, Hexagon, Shield, ShieldOff, Sparkles, Swords, Target, TrendingUp, Wrench, X } from 'lucide-react';
import MesoSplitTool from './MesoSplitTool';
import MesoGoalTool from './MesoGoalTool';
import ExpGoalTool from './ExpGoalTool';
import IedCalculatorTool from './IedCalculatorTool';
import HexaTableTool from './HexaTableTool';
import CubeRateTool from './CubeRateTool';
import JobRandomizerTool from './JobRandomizerTool';
import NameRandomizerTool from './NameRandomizerTool';
import OfficialExtrasTool from './OfficialExtrasTool';
import SymbolCalcTool from './SymbolCalcTool';
import MidnightChaserTool from './MidnightChaserTool';
import BossDatabaseModal from './BossDatabaseModal';
import GuildLookupModal from './GuildLookupModal';
import './modals.css';

export type UtilityToolKey = 'meso' | 'meso-goal' | 'exp' | 'ied' | 'hexa' | 'cube' | 'extras' | 'symbol' | 'midnight' | 'job' | 'name';

const TOOL_TABS = [
  { key: 'meso', label: '楓幣分帳', icon: Coins, basis: '純算術試算，所有金額與手續費皆由使用者依遊戲畫面自行填入（不寫死拍賣費率）' },
  { key: 'meso-goal', label: '楓幣目標', icon: Target, basis: '純算術試算（每週收入 ÷ 7 換算日均），所有金額由使用者自行填入，無假設結晶石或市場價格' },
  { key: 'exp', label: '每日經驗', icon: TrendingUp, basis: '純算術估算，不含未核實之各等級經驗表，請依遊戲內實際數值填入' },
  { key: 'ied', label: '無視防禦', icon: ShieldOff, basis: '標準確定乘法 1 − Π(1 − sᵢ)；目標防禦率需自行填入（不預設個別 BOSS 防禦率）' },
  { key: 'hexa', label: 'HEXA 查表', icon: Hexagon, basis: '來源：台服官方 HEXA 系統分級消耗表（eventAdId=9913）；不含尚未公布之第 3 技能核心' },
  { key: 'cube', label: '方塊機率', icon: Box, basis: '來源：台服官方 beanfun 機率型道具說明（eventAdId=8421／8422／8630／8420）；不含未公告保底與未公布方塊' },
  { key: 'extras', label: '官方機率', icon: BookOpen, basis: '來源：台服官方 beanfun 星火／魔法靈氣／寵物強化箱／圖騰卷軸／潛能等級限制公開頁' },
  { key: 'symbol', label: '符文計算', icon: Gem, basis: '沿用站內已核實顆數公式；台服官方未公布逐級楓幣表，故不推測楓幣' },
  { key: 'midnight', label: '午夜追擊者', icon: Grid3x3, basis: '純前端九宮格記憶標記，不讀取遊戲畫面、不呼叫 API' },
  { key: 'job', label: '職業抽選', icon: Dices, basis: '來源：站內台服職業立繪對照表 JOB_ARTWORK_MAPPING（共 55 職）' },
  { key: 'name', label: '暱稱抽選', icon: Sparkles, basis: '純前端本地元素庫隨機組合（零 AI Token、零 API／零 D1 消耗）；職業／BOSS／怪物取自站內 JOB_ARTWORK_MAPPING、BOSS_HEALTH_DATA 與 forestMonsters，不含遊戲內重名與禁字驗證' },
] as const;

export default function UtilityToolsModal({
  onClose,
  initialTab = 'meso',
  onSelectCharacter,
}: {
  onClose: () => void;
  initialTab?: UtilityToolKey;
  onSelectCharacter?: (name: string) => void;
}) {
  const [tab, setTab] = useState<UtilityToolKey>(initialTab);
  const [showBossDb, setShowBossDb] = useState(false);
  const [showGuildLookup, setShowGuildLookup] = useState(false);
  const dialogRef = useRef<HTMLDivElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (showBossDb || showGuildLookup) return;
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
  }, [onClose, showBossDb, showGuildLookup]);

  if (showBossDb) {
    return <BossDatabaseModal onClose={() => setShowBossDb(false)} />;
  }

  if (showGuildLookup) {
    return (
      <GuildLookupModal
        onClose={() => setShowGuildLookup(false)}
        onSelectCharacter={onSelectCharacter ? (name) => {
          setShowGuildLookup(false);
          onClose();
          onSelectCharacter(name);
        } : undefined}
      />
    );
  }

  const activeBasis = TOOL_TABS.find(item => item.key === tab)?.basis;

  if (typeof document === 'undefined') return null;

  return createPortal((
    <div
      className="maple-ui-backdrop fixed inset-0 z-[10020] flex items-center justify-center p-3 sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-labelledby="maple-utility-tools-title"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        ref={dialogRef}
        className="maple-ui-modal flex max-h-[92dvh] w-full max-w-[1040px] flex-col overflow-hidden"
      >
        <header className="maple-ui-header flex shrink-0 items-start justify-between gap-3 border-b px-4 py-3.5 sm:px-5">
          <div className="flex min-w-0 items-start gap-3">
            <span className="maple-ui-icon-badge mt-0.5 inline-flex h-10 w-10 shrink-0 items-center justify-center" aria-hidden="true">
              <Wrench size={20} />
            </span>
            <div className="min-w-0">
              <h2 id="maple-utility-tools-title" className="maple-ui-title m-0 text-lg font-extrabold leading-tight">
                楓之谷實用工具箱
              </h2>
              <p className="maple-ui-subtitle m-0 mt-1 text-xs">
                免查角色即可使用的試算、查表與公會查詢工具（零 D1 消耗；數值僅採官方／可核實來源或純算術）
              </p>
            </div>
          </div>
          <button
            ref={closeButtonRef}
            type="button"
            onClick={onClose}
            aria-label="關閉實用工具箱"
            className="maple-ui-btn-close inline-flex h-9 w-9 shrink-0 items-center justify-center p-0"
          >
            <X size={18} aria-hidden="true" />
          </button>
        </header>

        <nav
          aria-label="選擇實用工具"
          className="flex shrink-0 flex-wrap items-center gap-1.5 border-b px-4 py-2.5 sm:px-5"
          style={{ borderColor: 'var(--mm-line)', background: 'var(--mm-surface-sub)' }}
        >
          {TOOL_TABS.map(({ key, label, icon: Icon }) => {
            const active = tab === key;
            return (
              <button
                key={key}
                type="button"
                aria-pressed={active}
                onClick={() => setTab(key)}
                className={active
                  ? 'maple-ui-btn-primary inline-flex items-center gap-1.5 px-3 py-2 text-xs font-bold sm:text-sm'
                  : 'maple-ui-btn inline-flex items-center gap-1.5 px-3 py-2 text-xs font-bold sm:text-sm'}
              >
                <Icon size={16} aria-hidden="true" />
                {label}
              </button>
            );
          })}
          <div className="ml-auto flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setShowGuildLookup(true)}
              className="maple-ui-btn inline-flex items-center gap-1.5 px-3 py-2 text-xs font-bold sm:text-sm"
              aria-haspopup="dialog"
            >
              <Shield size={16} aria-hidden="true" />
              公會查詢
            </button>
            <button
              type="button"
              onClick={() => setShowBossDb(true)}
              className="maple-ui-btn inline-flex items-center gap-1.5 px-3 py-2 text-xs font-bold sm:text-sm"
              aria-haspopup="dialog"
            >
              <Swords size={16} aria-hidden="true" />
              BOSS 資料庫
            </button>
          </div>
        </nav>

        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-4 sm:p-5">
          {tab === 'meso' && <MesoSplitTool />}
          {tab === 'meso-goal' && <MesoGoalTool />}
          {tab === 'exp' && <ExpGoalTool />}
          {tab === 'ied' && <IedCalculatorTool />}
          {tab === 'hexa' && <HexaTableTool />}
          {tab === 'cube' && <CubeRateTool />}
          {tab === 'extras' && <OfficialExtrasTool />}
          {tab === 'symbol' && <SymbolCalcTool />}
          {tab === 'midnight' && <MidnightChaserTool />}
          {tab === 'job' && <JobRandomizerTool />}
          {tab === 'name' && <NameRandomizerTool />}
        </div>

        {activeBasis && (
          <footer
            className="shrink-0 border-t px-4 py-2 text-[11px] leading-relaxed sm:px-5"
            style={{ borderColor: 'var(--mm-line)', background: 'var(--mm-surface-sub)', color: 'var(--mm-muted)' }}
          >
            數據依據：{activeBasis}
          </footer>
        )}
      </div>
    </div>
  ), document.body);
}
