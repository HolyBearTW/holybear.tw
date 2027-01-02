import React from 'react';
import { Calculator, Flame, ImageDown, Loader2, Wand2 } from 'lucide-react';
import type { DashboardData } from '../types';

function lazyModal<Props extends object>(importModal: () => Promise<{ default: React.ComponentType<Props> }>) {
  let request: ReturnType<typeof importModal> | undefined;
  let ready = false;
  const load = () => request ??= importModal().then(module => {
    ready = true;
    return module;
  });
  return {
    Dialog: React.lazy(load),
    get ready() { return ready; },
    preload: () => load().catch(() => { request = undefined; }),
  };
}

const modals = {
  card: lazyModal(() => import('./CharacterCardModal')),
  calculator: lazyModal(() => import('./CharacterCalculatorModal')),
  boss: lazyModal(() => import('./BossDamageCalculatorModal')),
};
type ModalName = keyof typeof modals;

interface CharacterActionModalsProps {
  data: DashboardData;
  apiKey: string;
  characterImage: string;
  analyzing: boolean;
  hasAnalysis: boolean;
  onAiAnalyze?: () => void;
  characterCardButtonRef: React.RefObject<HTMLButtonElement | null>;
  aiCheckButtonRef: React.RefObject<HTMLButtonElement | null>;
  calculatorButtonRef: React.RefObject<HTMLButtonElement | null>;
  bossCalculatorButtonRef: React.RefObject<HTMLButtonElement | null>;
}

export const { Dialog: GuildLookupModal, preload: preloadGuildLookup } = lazyModal(() => import('./GuildLookupModal'));

const CharacterActionModals = React.memo(function CharacterActionModals({
  data, apiKey, characterImage, analyzing, hasAnalysis, onAiAnalyze,
  characterCardButtonRef, aiCheckButtonRef, calculatorButtonRef, bossCalculatorButtonRef,
}: CharacterActionModalsProps) {
  const [active, setActive] = React.useState<ModalName | null>(null);
  const [busy, setBusy] = React.useState<ModalName | null>(null);
  const [failed, setFailed] = React.useState(false);
  const cancelPending = React.useRef<(() => void) | null>(null);
  const hasGuild = Boolean(data.basic.character_guild_name);

  React.useEffect(() => {
    const { connection } = navigator as Navigator & { connection?: { saveData: boolean } };
    if (connection?.saveData) return;

    let cancelled = false;
    const preload = async () => {
      for (const modal of Object.values(modals)) {
        if (cancelled) return;
        await modal.preload();
      }
      if (!cancelled && hasGuild) await preloadGuildLookup();
    };
    const idle = typeof window.requestIdleCallback === 'function';
    const handle = idle ? window.requestIdleCallback(preload) : window.setTimeout(preload, 600);
    return () => {
      cancelled = true;
      if (idle) window.cancelIdleCallback(handle);
      else window.clearTimeout(handle);
    };
  }, [hasGuild]);

  React.useEffect(() => () => cancelPending.current?.(), []);

  const open = async (name: ModalName) => {
    setFailed(false);
    const modal = modals[name];
    if (!modal.ready) {
      const timer = window.setTimeout(() => setBusy(name), 180);
      // 等待下載時，下一次按鈕操作優先，包括由外層儀表板管理的「角色工具」。
      const cancel = (event?: MouseEvent) => {
        if (event && !(event.target instanceof Element && event.target.closest('button'))) return;
        window.clearTimeout(timer);
        document.removeEventListener('click', cancel, true);
        cancelPending.current = null;
        if (event) setBusy(null);
      };
      cancelPending.current = cancel;
      document.addEventListener('click', cancel, true);
      const loaded = await modal.preload();
      if (cancelPending.current !== cancel) return;
      cancel();
      setBusy(null);
      if (!loaded) {
        setFailed(true);
        return;
      }
    }
    // React.lazy 首次讀取已完成的 Promise 仍可能暫停一輪，保留原畫面直到彈窗可繪製。
    React.startTransition(() => setActive(name));
  };

  const modalButton = (name: ModalName) => ({
    'aria-haspopup': 'dialog' as const,
    'aria-busy': busy === name || undefined,
    onPointerEnter: modals[name].preload,
    onFocus: modals[name].preload,
    onClick: () => open(name),
  });
  const spinner = <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />;
  const trigger = active === 'card' ? characterCardButtonRef
    : active === 'boss' ? bossCalculatorButtonRef : calculatorButtonRef;
  const close = React.useCallback(() => {
    setActive(null);
    trigger.current?.focus({ preventScroll: true });
  }, [trigger]);

  return (
    <>
      <div className="maple-tool-grid">
        <button type="button" ref={characterCardButtonRef} {...modalButton('card')} aria-label={`生成 ${data.basic.character_name} 的角色圖卡`} className="maple-character-card-button w-full py-2.5 bg-violet-600 hover:bg-violet-500 text-white text-sm font-bold rounded-lg flex items-center justify-center gap-2 transition-all shadow-lg shadow-violet-900/20 hover:translate-y-[-1px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-300">
          {busy === 'card' ? spinner : <ImageDown className="w-4 h-4" aria-hidden="true" />}
          生成角色圖卡
        </button>
        <button type="button" ref={aiCheckButtonRef} onClick={onAiAnalyze} disabled={analyzing} className="maple-ai-check-button mt-2.5 w-full py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-bold rounded-lg flex items-center justify-center gap-2 transition-all shadow-lg shadow-indigo-900/20 hover:translate-y-[-1px]">
          {analyzing ? spinner : <Wand2 className="w-4 h-4" />}
          {analyzing ? '分析中，查看結果' : hasAnalysis ? '重新分析' : 'AI 健檢'}
        </button>
        <button type="button" ref={calculatorButtonRef} {...modalButton('calculator')} className="maple-calculator-open-button mt-2.5 w-full py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-bold rounded-lg flex items-center justify-center gap-2 transition-all shadow-lg shadow-emerald-900/20 hover:translate-y-[-1px]">
          {busy === 'calculator' ? spinner : <Calculator className="w-4 h-4" aria-hidden="true" />}
          戰力計算機
        </button>
        <button type="button" ref={bossCalculatorButtonRef} {...modalButton('boss')} className="maple-boss-calculator-open-button mt-2.5 w-full py-2.5 bg-rose-600 hover:bg-rose-500 text-white text-sm font-bold rounded-lg flex items-center justify-center gap-2 transition-all shadow-lg shadow-rose-900/20 hover:translate-y-[-1px]">
          {busy === 'boss' ? spinner : <Flame className="w-4 h-4" aria-hidden="true" />}
          BOSS 傷害計算機
        </button>
      </div>
      {failed && <p role="alert" className="mt-2 text-sm">工具載入失敗，請再試一次。</p>}
      <React.Suspense fallback={null}>
        {active === 'card' && <modals.card.Dialog data={data} characterImage={characterImage} sourceRef={characterCardButtonRef} onClose={close} />}
        {active === 'calculator' && <modals.calculator.Dialog data={data} sourceRef={calculatorButtonRef} onClose={close} />}
        {active === 'boss' && <modals.boss.Dialog data={data} apiKey={apiKey} sourceRef={bossCalculatorButtonRef} onClose={close} />}
      </React.Suspense>
    </>
  );
});

export default CharacterActionModals;
