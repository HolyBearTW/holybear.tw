import React from 'react';
import { createPortal } from 'react-dom';
import { Calculator, Flame, ImageDown, Loader2, Wand2 } from 'lucide-react';
import type { DashboardData } from '../types';

const CharacterCalculatorModal = React.lazy(() => import('./CharacterCalculatorModal'));
const BossDamageCalculatorModal = React.lazy(() => import('./BossDamageCalculatorModal'));
const CharacterCardModal = React.lazy(() => import('./CharacterCardModal'));

const loadingMessages = {
  card: '正在準備角色圖卡...',
  calculator: '正在開啟計算機...',
  boss: '正在開啟 BOSS 傷害計算機...',
};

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

export function ModalLoading({ children }: { children: React.ReactNode }) {
  // Render outside the profile card's clipping and stacking context.
  return createPortal(
    <div role="status" className="fixed inset-0 z-[10020] flex items-center justify-center bg-black/15">
      <div className="flex items-center gap-2 rounded-full bg-[#161b22] px-4 py-2 text-sm font-bold text-cyan-200">
        <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> {children}
      </div>
    </div>,
    document.body,
  );
}

const CharacterActionModals = React.memo(function CharacterActionModals({
  data, apiKey, characterImage, analyzing, hasAnalysis, onAiAnalyze,
  characterCardButtonRef, aiCheckButtonRef, calculatorButtonRef, bossCalculatorButtonRef,
}: CharacterActionModalsProps) {
  const [active, setActive] = React.useState<keyof typeof loadingMessages | null>(null);
  const trigger = active === 'card' ? characterCardButtonRef
    : active === 'boss' ? bossCalculatorButtonRef : calculatorButtonRef;
  const close = React.useCallback(() => {
    setActive(null);
    trigger.current?.focus({ preventScroll: true });
  }, [trigger]);

  return (
    <>
      <div className="maple-tool-grid">
        <button type="button" ref={characterCardButtonRef} onClick={() => setActive('card')} aria-label={`生成 ${data.basic.character_name} 的角色圖卡`} className="maple-character-card-button w-full py-2.5 bg-violet-600 hover:bg-violet-500 text-white text-sm font-bold rounded-lg flex items-center justify-center gap-2 transition-all shadow-lg shadow-violet-900/20 hover:translate-y-[-1px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-300">
          <ImageDown className="w-4 h-4" aria-hidden="true" />
          生成角色圖卡
        </button>
        <button type="button" ref={aiCheckButtonRef} onClick={onAiAnalyze} disabled={analyzing} className="maple-ai-check-button mt-2.5 w-full py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-bold rounded-lg flex items-center justify-center gap-2 transition-all shadow-lg shadow-indigo-900/20 hover:translate-y-[-1px]">
          {analyzing ? <Loader2 className="w-4 h-4 animate-spin" /> : <Wand2 className="w-4 h-4" />}
          {analyzing ? '分析中，查看結果' : hasAnalysis ? '重新分析' : 'AI 健檢'}
        </button>
        <button type="button" ref={calculatorButtonRef} onClick={() => setActive('calculator')} className="maple-calculator-open-button mt-2.5 w-full py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-bold rounded-lg flex items-center justify-center gap-2 transition-all shadow-lg shadow-emerald-900/20 hover:translate-y-[-1px]">
          <Calculator className="w-4 h-4" />
          戰力計算機
        </button>
        <button type="button" ref={bossCalculatorButtonRef} onClick={() => setActive('boss')} className="maple-boss-calculator-open-button mt-2.5 w-full py-2.5 bg-rose-600 hover:bg-rose-500 text-white text-sm font-bold rounded-lg flex items-center justify-center gap-2 transition-all shadow-lg shadow-rose-900/20 hover:translate-y-[-1px]">
          <Flame className="w-4 h-4" />
          BOSS 傷害計算機
        </button>
      </div>
      {active && (
        <React.Suspense fallback={<ModalLoading>{loadingMessages[active]}</ModalLoading>}>
          {active === 'card' && <CharacterCardModal data={data} characterImage={characterImage} onClose={close} />}
          {active === 'calculator' && <CharacterCalculatorModal data={data} onClose={close} />}
          {active === 'boss' && <BossDamageCalculatorModal data={data} apiKey={apiKey} onClose={close} />}
        </React.Suspense>
      )}
    </>
  );
});

export default CharacterActionModals;
