import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Eraser, Grid3x3, RotateCcw, Type, Undo2 } from 'lucide-react';
import './modals.css';

const GRID_SIZE = 9;
const MAX_CUSTOM_CHARS = 2;
const MAX_HISTORY = 50;
const STORAGE_KEY = 'maple:midnight-chaser';

const ink = 'var(--mm-ink, var(--dash-ink, #16323d))';
const muted = 'var(--mm-muted, var(--dash-muted, #47626d))';
const cyan = 'var(--mm-cyan, var(--dash-cyan, #00687c))';
const line = 'var(--mm-line, var(--dash-line, #08697d33))';
const fill = 'var(--mm-surface-sub, var(--dash-fill, #e8f5f7))';
const surface = 'var(--mm-surface, var(--vp-c-bg, #f7fcfc))';
const elevated = 'var(--mm-surface-elevated, #ffffff)';
const cyanSoft = 'var(--mm-cyan-soft, var(--dash-glow, #dff4f7))';
const inputBg = 'var(--mm-input-bg, var(--dash-fill, #ffffff))';
const danger = 'var(--mm-danger, #b4233b)';
const warn = 'var(--mm-warn, var(--dash-amber, #934900))';
const warnBg = 'var(--mm-warn-bg, #fef6e4)';

const CELL_NAMES = ['左上', '上中', '右上', '左中', '正中', '右中', '左下', '下中', '右下'] as const;

const PRESET_MARKS = [
  { id: '音樂盒', label: '音樂盒', hint: '音樂盒' },
  { id: '珠寶盒', label: '珠寶盒', hint: '珠寶盒' },
  { id: '鏡子', label: '鏡子', hint: '鏡子' },
  { id: '衣櫃', label: '衣櫃', hint: '衣櫃' },
  { id: '床', label: '床', hint: '床' },
  { id: '雕像', label: '雕像', hint: '雕像' },
  { id: '沙發', label: '沙發', hint: '沙發' },
  { id: '落地鐘', label: '落地鐘', hint: '落地鐘' },
  { id: '鋼琴', label: '鋼琴', hint: '鋼琴' },
] as const;

type PresetId = (typeof PRESET_MARKS)[number]['id'];
type MarkKind = 'empty' | 'preset' | 'custom';
type BrushMode = 'cycle' | 'erase' | 'preset' | 'custom';

interface CellMark {
  label: string;
  kind: MarkKind;
  tone: string;
}

interface BoardState {
  cells: CellMark[];
}

interface BrushState {
  mode: BrushMode;
  presetId: PresetId | null;
}

const EMPTY_MARK: CellMark = { label: '', kind: 'empty', tone: '' };

const PRESET_TONES: Record<PresetId, string> = {
  音樂盒: 'musicbox',
  珠寶盒: 'jewelbox',
  鏡子: 'mirror',
  衣櫃: 'wardrobe',
  床: 'bed',
  雕像: 'statue',
  沙發: 'sofa',
  落地鐘: 'clock',
  鋼琴: 'piano',
};

const PRESET_BY_LABEL = new Map(PRESET_MARKS.map((item) => [item.label, item]));

const CYCLE_ORDER: CellMark[] = [
  EMPTY_MARK,
  ...PRESET_MARKS.map((item) => ({
    label: item.label,
    kind: 'preset' as const,
    tone: PRESET_TONES[item.id],
  })),
];

const EMPTY_BOARD: BoardState = {
  cells: Array.from({ length: GRID_SIZE }, () => ({ ...EMPTY_MARK })),
};

const cloneBoard = (board: BoardState): BoardState => ({
  cells: board.cells.map((cell) => ({ ...cell })),
});

const clipCustomLabel = (raw: string): string => Array.from(raw.replace(/\s+/g, '')).slice(0, MAX_CUSTOM_CHARS).join('');

const marksEqual = (a: CellMark, b: CellMark): boolean => a.label === b.label && a.kind === b.kind;

const nextCycleMark = (current: CellMark): CellMark => {
  if (current.kind === 'custom') return { ...EMPTY_MARK };
  const index = CYCLE_ORDER.findIndex((item) => item.label === current.label && item.kind === current.kind);
  const next = CYCLE_ORDER[(index + 1) % CYCLE_ORDER.length] ?? EMPTY_MARK;
  return { ...next };
};

const isTypingTarget = (target: EventTarget | null): boolean => {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target.isContentEditable;
};

const sanitizeCell = (raw: unknown): CellMark => {
  if (!raw || typeof raw !== 'object') return { ...EMPTY_MARK };
  const record = raw as { label?: unknown; kind?: unknown };
  const label = typeof record.label === 'string' ? record.label.trim() : '';
  if (!label) return { ...EMPTY_MARK };

  const preset = PRESET_BY_LABEL.get(label as PresetId);
  if (preset) {
    return { label: preset.label, kind: 'preset', tone: PRESET_TONES[preset.id] };
  }

  if (record.kind === 'custom') {
    const custom = clipCustomLabel(label);
    if (custom) return { label: custom, kind: 'custom', tone: 'custom' };
  }

  return { ...EMPTY_MARK };
};

const sanitizeBoard = (raw: unknown): BoardState => {
  const source = raw && typeof raw === 'object' && Array.isArray((raw as { cells?: unknown }).cells)
    ? (raw as { cells: unknown[] }).cells
    : Array.isArray(raw)
      ? raw
      : null;
  if (!source) return cloneBoard(EMPTY_BOARD);
  return {
    cells: Array.from({ length: GRID_SIZE }, (_, index) => sanitizeCell(source[index])),
  };
};

const loadBoard = (): BoardState => {
  if (typeof localStorage === 'undefined') return cloneBoard(EMPTY_BOARD);
  try {
    return sanitizeBoard(JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null'));
  } catch {
    return cloneBoard(EMPTY_BOARD);
  }
};

const saveBoard = (board: BoardState): void => {
  if (typeof localStorage === 'undefined') return;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({
      cells: board.cells.map((cell) => ({ label: cell.label, kind: cell.kind })),
    }));
  } catch {
    /* ignore storage errors */
  }
};

export default function MidnightChaserTool() {
  const [board, setBoard] = useState<BoardState>(() => cloneBoard(EMPTY_BOARD));
  const [history, setHistory] = useState<BoardState[]>([]);
  const [brush, setBrush] = useState<BrushState>({ mode: 'cycle', presetId: null });
  const [customDraft, setCustomDraft] = useState('');
  const [selectedCell, setSelectedCell] = useState(0);
  const [status, setStatus] = useState('格子預設空白。可先選筆刷再點格子，或直接點格子循環標記。');
  const [hydrated, setHydrated] = useState(false);
  const rootRef = useRef<HTMLElement>(null);
  const customInputRef = useRef<HTMLInputElement>(null);
  const composingRef = useRef(false);
  const boardRef = useRef(board);
  const historyRef = useRef(history);
  boardRef.current = board;
  historyRef.current = history;

  const customLabel = clipCustomLabel(customDraft);
  const filledCount = board.cells.filter((cell) => cell.kind !== 'empty').length;

  useEffect(() => {
    const restored = loadBoard();
    setBoard(restored);
    setHydrated(true);
    if (restored.cells.some((cell) => cell.kind !== 'empty')) {
      setStatus('已還原上次的九宮格標記。');
    }
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    saveBoard(board);
  }, [board, hydrated]);

  const pushHistory = useCallback((snapshot: BoardState) => {
    setHistory((prev) => [...prev.slice(-(MAX_HISTORY - 1)), cloneBoard(snapshot)]);
  }, []);

  const commitBoard = useCallback((next: BoardState, message: string) => {
    pushHistory(boardRef.current);
    setBoard(next);
    setStatus(message);
  }, [pushHistory]);

  const applyMarkToCell = useCallback((index: number, mark: CellMark, message: string) => {
    const prev = boardRef.current;
    if (marksEqual(prev.cells[index] ?? EMPTY_MARK, mark)) {
      setSelectedCell(index);
      return;
    }
    pushHistory(prev);
    const cells = prev.cells.map((cell, cellIndex) => (cellIndex === index ? { ...mark } : cell));
    setBoard({ cells });
    setSelectedCell(index);
    setStatus(message);
  }, [pushHistory]);

  const resolveBrushMark = useCallback((): CellMark | null => {
    if (brush.mode === 'erase') return { ...EMPTY_MARK };
    if (brush.mode === 'preset' && brush.presetId) {
      return { label: brush.presetId, kind: 'preset', tone: PRESET_TONES[brush.presetId] };
    }
    if (brush.mode === 'custom') {
      if (!customLabel) return null;
      return { label: customLabel, kind: 'custom', tone: 'custom' };
    }
    return null;
  }, [brush, customLabel]);

  const paintCell = useCallback((index: number) => {
    const current = board.cells[index] ?? EMPTY_MARK;
    if (brush.mode === 'cycle') {
      const next = nextCycleMark(current);
      applyMarkToCell(
        index,
        next,
        next.kind === 'empty'
          ? `${CELL_NAMES[index]} 已清空。`
          : `${CELL_NAMES[index]} 標記為「${next.label}」。`,
      );
      return;
    }

    const stamp = resolveBrushMark();
    if (!stamp) {
      setStatus('請先輸入 1–2 字的文字標記，再點格子填入。');
      customInputRef.current?.focus();
      return;
    }

    if (marksEqual(current, stamp)) {
      applyMarkToCell(index, { ...EMPTY_MARK }, `${CELL_NAMES[index]} 已清除「${current.label}」。`);
      return;
    }

    applyMarkToCell(
      index,
      stamp,
      stamp.kind === 'empty'
        ? `${CELL_NAMES[index]} 已清空。`
        : `${CELL_NAMES[index]} 已填入「${stamp.label}」。`,
    );
  }, [applyMarkToCell, board.cells, brush.mode, resolveBrushMark]);

  const undo = useCallback(() => {
    const prev = historyRef.current;
    const last = prev[prev.length - 1];
    if (!last) {
      setStatus('目前沒有可復原的步驟。');
      return;
    }
    setHistory(prev.slice(0, -1));
    setBoard(cloneBoard(last));
    setStatus('已復原上一步。');
  }, []);

  const resetCells = useCallback(() => {
    const alreadyClear = board.cells.every((cell) => cell.kind === 'empty');
    if (alreadyClear) {
      setStatus('九宮格已是空白。');
      return;
    }
    commitBoard(cloneBoard(EMPTY_BOARD), '已重設九宮格。');
  }, [board.cells, commitBoard]);

  const resetAll = useCallback(() => {
    const alreadyClear = board.cells.every((cell) => cell.kind === 'empty');
    if (alreadyClear && brush.mode === 'cycle' && !customDraft) {
      setStatus('目前已是空白狀態。');
      return;
    }
    if (!alreadyClear) {
      commitBoard(cloneBoard(EMPTY_BOARD), '已清空九宮格。');
    } else {
      setStatus('已清空九宮格。');
    }
    setBrush({ mode: 'cycle', presetId: null });
    setCustomDraft('');
    setSelectedCell(0);
  }, [board.cells, brush.mode, commitBoard, customDraft]);

  useEffect(() => {
    const node = rootRef.current;
    if (!node) return;

    const onKeyDown = (event: KeyboardEvent) => {
      if (isTypingTarget(event.target)) {
        if (event.key === 'Escape') {
          (event.target as HTMLElement).blur();
        }
        return;
      }

      const key = event.key;
      if ((event.ctrlKey || event.metaKey) && (key === 'z' || key === 'Z')) {
        event.preventDefault();
        undo();
        return;
      }
      if (event.ctrlKey || event.metaKey || event.altKey) return;

      if (key >= '1' && key <= '9') {
        event.preventDefault();
        paintCell(Number(key) - 1);
        return;
      }

      if (key === 'ArrowLeft' || key === 'ArrowRight' || key === 'ArrowUp' || key === 'ArrowDown') {
        event.preventDefault();
        setSelectedCell((prev) => {
          const row = Math.floor(prev / 3);
          const col = prev % 3;
          if (key === 'ArrowLeft') return row * 3 + ((col + 2) % 3);
          if (key === 'ArrowRight') return row * 3 + ((col + 1) % 3);
          if (key === 'ArrowUp') return ((row + 2) % 3) * 3 + col;
          return ((row + 1) % 3) * 3 + col;
        });
        return;
      }

      if (key === 'Enter' || key === ' ') {
        event.preventDefault();
        paintCell(selectedCell);
        return;
      }

      if (key === 'Backspace' || key === 'Delete') {
        event.preventDefault();
        applyMarkToCell(selectedCell, { ...EMPTY_MARK }, `${CELL_NAMES[selectedCell]} 已清空。`);
        return;
      }

      if (key === 'Escape') {
        event.preventDefault();
        setBrush({ mode: 'cycle', presetId: null });
        setStatus('筆刷已改回循環標記。');
      }
    };

    node.addEventListener('keydown', onKeyDown);
    return () => node.removeEventListener('keydown', onKeyDown);
  }, [applyMarkToCell, paintCell, selectedCell, undo]);

  const brushHint = useMemo(() => {
    if (brush.mode === 'cycle') return '目前筆刷：循環。點格子會依序切換空白與九種家具。';
    if (brush.mode === 'erase') return '目前筆刷：清空。點格子會清除該格標記。';
    if (brush.mode === 'custom') {
      return customLabel
        ? `目前筆刷：文字「${customLabel}」。點格子填入；再點同一標記可清除。`
        : '目前筆刷：文字標記。請先輸入 1–2 字。';
    }
    return `目前筆刷：「${brush.presetId}」。點格子填入；再點同一標記可清除。`;
  }, [brush, customLabel]);

  return (
    <section
      ref={rootRef}
      tabIndex={0}
      aria-labelledby="midnight-chaser-tool-title"
      className="midnight-chaser-tool box-border w-full max-w-full min-w-0 space-y-4 overflow-x-hidden p-0 text-sm outline-none"
      style={{ color: ink }}
    >
      <style>{`
        .midnight-chaser-tool .mc-tone-musicbox { background: #f4e4c8; color: #7a4b12; border-color: #d7b27a; }
        .midnight-chaser-tool .mc-tone-jewelbox { background: #f8dce8; color: #9d174d; border-color: #e3a0bf; }
        .midnight-chaser-tool .mc-tone-mirror { background: #d9f3f6; color: #0b6474; border-color: #7ec8d3; }
        .midnight-chaser-tool .mc-tone-wardrobe { background: #dcefe6; color: #0f6a4a; border-color: #86c4aa; }
        .midnight-chaser-tool .mc-tone-bed { background: #dce8fb; color: #1d4f91; border-color: #8fb0e0; }
        .midnight-chaser-tool .mc-tone-statue { background: #ece7df; color: #5c4a32; border-color: #c4b49a; }
        .midnight-chaser-tool .mc-tone-sofa { background: #f8e0d2; color: #9a4316; border-color: #e0a888; }
        .midnight-chaser-tool .mc-tone-clock { background: #fbf0c8; color: #8a5a00; border-color: #e0c56a; }
        .midnight-chaser-tool .mc-tone-piano { background: #e7e0fb; color: #5b3aa8; border-color: #b3a4e4; }
        .midnight-chaser-tool .mc-tone-custom { background: #f3e8ff; color: #6d28d9; border-color: #c4b5fd; }
        html.dark .midnight-chaser-tool .mc-tone-musicbox { background: rgba(180, 120, 40, 0.28); color: #f6d7a4; border-color: rgba(246, 215, 164, 0.45); }
        html.dark .midnight-chaser-tool .mc-tone-jewelbox { background: rgba(219, 39, 119, 0.22); color: #f9a8d4; border-color: rgba(249, 168, 212, 0.42); }
        html.dark .midnight-chaser-tool .mc-tone-mirror { background: rgba(14, 116, 144, 0.32); color: #a5f3fc; border-color: rgba(103, 232, 249, 0.42); }
        html.dark .midnight-chaser-tool .mc-tone-wardrobe { background: rgba(16, 185, 129, 0.2); color: #a7f3d0; border-color: rgba(110, 231, 183, 0.4); }
        html.dark .midnight-chaser-tool .mc-tone-bed { background: rgba(59, 130, 246, 0.24); color: #bfdbfe; border-color: rgba(147, 197, 253, 0.45); }
        html.dark .midnight-chaser-tool .mc-tone-statue { background: rgba(120, 96, 64, 0.28); color: #e7d7be; border-color: rgba(231, 215, 190, 0.42); }
        html.dark .midnight-chaser-tool .mc-tone-sofa { background: rgba(234, 88, 12, 0.22); color: #fdba74; border-color: rgba(253, 186, 116, 0.42); }
        html.dark .midnight-chaser-tool .mc-tone-clock { background: rgba(202, 138, 4, 0.24); color: #fde68a; border-color: rgba(253, 230, 138, 0.42); }
        html.dark .midnight-chaser-tool .mc-tone-piano { background: rgba(124, 58, 237, 0.24); color: #ddd6fe; border-color: rgba(196, 181, 253, 0.42); }
        html.dark .midnight-chaser-tool .mc-tone-custom { background: rgba(139, 92, 246, 0.24); color: #ddd6fe; border-color: rgba(196, 181, 253, 0.45); }
      `}</style>

      <header className="min-w-0 space-y-1">
        <h2 id="midnight-chaser-tool-title" className="m-0 flex items-center gap-2 text-lg font-extrabold tracking-tight sm:text-xl">
          <Grid3x3 size={20} aria-hidden="true" style={{ color: cyan }} />
          午夜追擊者小幫手
        </h2>
        <p className="m-0 text-xs leading-relaxed sm:text-sm" style={{ color: muted }}>
          供夢之都拉契爾恩「午夜追擊者」遊玩時，用 3×3 九宮格手動記錄各房間家具。
        </p>
      </header>

      <p
        className="m-0 rounded-xl px-3 py-2 text-xs font-semibold leading-relaxed"
        style={{ background: warnBg, color: warn, border: '1px solid var(--mm-warn-line, rgba(138, 75, 0, 0.32))' }}
      >
        此工具為純前端手動標記輔助，不會讀取遊戲畫面、不會連線 API，也不會寫入資料庫。格子內容請依你在遊戲中看到的家具自行填入。
      </p>

      <section
        className="min-w-0 space-y-3 rounded-2xl p-3 sm:p-4"
        style={{ border: `1px solid ${line}`, background: surface }}
      >
        <div className="flex min-w-0 flex-wrap items-center justify-between gap-2">
          <div className="min-w-0">
            <h3 className="m-0 text-base font-extrabold">操作</h3>
            <p className="m-0 mt-0.5 text-xs" style={{ color: muted }}>
              已標記 {filledCount}／9 格 · 可復原 {history.length} 步
            </p>
          </div>
          <div className="flex min-w-0 flex-wrap gap-1.5">
            <button
              type="button"
              className="inline-flex min-h-11 items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold"
              style={{ border: `1px solid ${line}`, background: fill, color: ink }}
              onClick={undo}
              disabled={history.length === 0}
            >
              <Undo2 size={14} aria-hidden="true" />
              復原上一步
            </button>
            <button
              type="button"
              className="inline-flex min-h-11 items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold"
              style={{ border: `1px solid ${line}`, background: fill, color: ink }}
              onClick={resetCells}
            >
              <RotateCcw size={14} aria-hidden="true" />
              重設格子
            </button>
            <button
              type="button"
              className="inline-flex min-h-11 items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold"
              style={{ border: `1px solid ${line}`, background: fill, color: danger }}
              onClick={resetAll}
            >
              重設全部（清空）
            </button>
          </div>
        </div>
        <p className="m-0 text-xs leading-relaxed" style={{ color: muted }} aria-live="polite">
          {status}
        </p>
      </section>

      <section
        className="min-w-0 space-y-3 rounded-2xl p-3 sm:p-4"
        style={{ border: `1px solid ${line}`, background: surface }}
      >
        <div className="min-w-0">
          <h3 className="m-0 text-base font-extrabold">標記筆刷</h3>
          <p className="m-0 mt-0.5 text-xs leading-relaxed" style={{ color: muted }}>
            {brushHint}
          </p>
        </div>

        <div className="flex min-w-0 flex-wrap gap-1.5" role="group" aria-label="筆刷模式">
          <button
            type="button"
            aria-pressed={brush.mode === 'cycle'}
            className="min-h-11 min-w-[4.5rem] flex-1 rounded-xl px-3 py-2 text-sm font-bold sm:flex-none"
            style={{
              border: `1px solid ${brush.mode === 'cycle' ? cyan : line}`,
              background: brush.mode === 'cycle' ? cyanSoft : fill,
              color: brush.mode === 'cycle' ? cyan : ink,
            }}
            onClick={() => {
              setBrush({ mode: 'cycle', presetId: null });
              setStatus('已切換為循環標記。');
            }}
          >
            循環
          </button>
          <button
            type="button"
            aria-pressed={brush.mode === 'erase'}
            className="inline-flex min-h-11 min-w-[4.5rem] flex-1 items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-sm font-bold sm:flex-none"
            style={{
              border: `1px solid ${brush.mode === 'erase' ? cyan : line}`,
              background: brush.mode === 'erase' ? cyanSoft : fill,
              color: brush.mode === 'erase' ? cyan : ink,
            }}
            onClick={() => {
              setBrush({ mode: 'erase', presetId: null });
              setStatus('已切換為清空筆刷。');
            }}
          >
            <Eraser size={14} aria-hidden="true" />
            清空
          </button>
          <button
            type="button"
            aria-pressed={brush.mode === 'custom'}
            className="inline-flex min-h-11 min-w-[5.5rem] flex-1 items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-sm font-bold sm:flex-none"
            style={{
              border: `1px solid ${brush.mode === 'custom' ? cyan : line}`,
              background: brush.mode === 'custom' ? cyanSoft : fill,
              color: brush.mode === 'custom' ? cyan : ink,
            }}
            onClick={() => {
              setBrush({ mode: 'custom', presetId: null });
              setStatus('已切換為文字標記。請輸入 1–2 字後點格子。');
              customInputRef.current?.focus();
            }}
          >
            <Type size={14} aria-hidden="true" />
            文字標記
          </button>
        </div>

        <div className="grid min-w-0 grid-cols-3 gap-1.5" role="group" aria-label="家具筆刷">
          {PRESET_MARKS.map((item) => {
            const selected = brush.mode === 'preset' && brush.presetId === item.id;
            return (
              <button
                key={item.id}
                type="button"
                aria-pressed={selected}
                aria-label={item.hint}
                className={`mc-tone-${PRESET_TONES[item.id]} min-h-11 rounded-xl px-2 py-2 text-xs font-extrabold sm:text-sm`}
                style={{
                  borderWidth: 1,
                  borderStyle: 'solid',
                  outline: selected ? `2px solid ${cyan}` : 'none',
                  outlineOffset: 1,
                }}
                onClick={() => {
                  setBrush({ mode: 'preset', presetId: item.id });
                  setStatus(`已選擇家具筆刷「${item.label}」。`);
                }}
              >
                {item.label}
              </button>
            );
          })}
        </div>

        <label className="block min-w-0 text-xs font-bold" style={{ color: muted }}>
          自訂文字（1–2 字）
          <input
            ref={customInputRef}
            type="text"
            inputMode="text"
            maxLength={8}
            value={customDraft}
            placeholder="例如：瓶、箱"
            className="mt-1 block h-11 w-full min-w-0 rounded-[10px] px-3 text-sm font-bold outline-none"
            style={{ border: `1px solid ${line}`, background: inputBg, color: ink }}
            onCompositionStart={() => {
              composingRef.current = true;
            }}
            onCompositionEnd={(event) => {
              composingRef.current = false;
              const next = clipCustomLabel(event.currentTarget.value);
              setCustomDraft(next);
              if (next) setBrush({ mode: 'custom', presetId: null });
            }}
            onChange={(event) => {
              if (composingRef.current) {
                setCustomDraft(event.target.value);
                return;
              }
              const next = clipCustomLabel(event.target.value);
              setCustomDraft(next);
              if (next) setBrush({ mode: 'custom', presetId: null });
            }}
          />
        </label>
      </section>

      <section
        className="min-w-0 space-y-3 rounded-2xl p-3 sm:p-4"
        style={{ border: `1px solid ${line}`, background: surface }}
      >
        <div className="min-w-0">
          <h3 className="m-0 text-base font-extrabold">九宮格</h3>
          <p className="m-0 mt-0.5 text-xs leading-relaxed" style={{ color: muted }}>
            每間房間僅有一件家具，用來記住哪一格是哪件家具。
          </p>
        </div>

        <div
          className="mx-auto grid w-full max-w-[22rem] grid-cols-3 gap-1.5 sm:max-w-[26rem] sm:gap-2"
          role="grid"
          aria-label="午夜追擊者九宮格標記"
        >
          {board.cells.map((cell, index) => {
            const selected = selectedCell === index;
            const toneClass = cell.kind === 'empty' ? '' : `mc-tone-${cell.tone}`;
            return (
              <button
                key={CELL_NAMES[index]}
                type="button"
                role="gridcell"
                aria-label={`${CELL_NAMES[index]}${cell.label ? `，標記 ${cell.label}` : '，空白'}`}
                aria-selected={selected}
                className={`${toneClass} relative flex aspect-square min-h-[4.75rem] min-w-0 flex-col items-center justify-center rounded-2xl px-1 py-2 text-center`}
                style={{
                  border: `2px solid ${selected ? cyan : line}`,
                  background: cell.kind === 'empty' ? elevated : undefined,
                  color: cell.kind === 'empty' ? muted : undefined,
                  boxShadow: 'none',
                }}
                onClick={() => paintCell(index)}
              >
                <span className="text-[10px] font-bold leading-none sm:text-[11px]" style={{ color: muted }}>
                  {CELL_NAMES[index]}
                </span>
                <span
                  className="mt-1 max-w-full px-0.5 text-sm font-black leading-tight sm:text-base"
                  style={{ color: cell.kind === 'empty' ? muted : undefined }}
                >
                  {cell.label || '·'}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      <section
        className="min-w-0 space-y-2 rounded-2xl p-3 sm:p-4"
        style={{ border: `1px solid ${line}`, background: fill }}
      >
        <h3 className="m-0 text-base font-extrabold">快速鍵提示</h3>
        <p className="m-0 text-xs leading-relaxed" style={{ color: muted }}>
          純滑鼠或觸控也能完成全部操作。若使用鍵盤，請先點一下本工具區域再按鍵。
        </p>
        <ul className="m-0 grid list-none grid-cols-1 gap-1.5 p-0 text-xs sm:grid-cols-2" style={{ color: ink }}>
          <li className="rounded-lg px-2 py-1.5" style={{ background: elevated, border: `1px solid ${line}` }}>1–9：標記對應格子</li>
          <li className="rounded-lg px-2 py-1.5" style={{ background: elevated, border: `1px solid ${line}` }}>方向鍵：移動選取格</li>
          <li className="rounded-lg px-2 py-1.5" style={{ background: elevated, border: `1px solid ${line}` }}>Enter／空白鍵：套用目前筆刷</li>
          <li className="rounded-lg px-2 py-1.5" style={{ background: elevated, border: `1px solid ${line}` }}>Backspace／Delete：清空選取格</li>
          <li className="rounded-lg px-2 py-1.5" style={{ background: elevated, border: `1px solid ${line}` }}>Ctrl+Z：復原上一步</li>
          <li className="rounded-lg px-2 py-1.5" style={{ background: elevated, border: `1px solid ${line}` }}>Esc：筆刷改回循環</li>
        </ul>
      </section>
    </section>
  );
}
