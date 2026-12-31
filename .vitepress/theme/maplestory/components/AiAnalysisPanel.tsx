import React from 'react';
import { Crown, Star, Wand2, Sparkles, Loader2, AlertTriangle, RefreshCw, ArrowRight, Settings } from 'lucide-react';
import { renderAiMarkdown } from '../utils/aiMarkdown';
import { getAiModelOption, isCompatibleAiModel, isOpenAiModel } from '../data/aiModels';
import './modals.css';

interface AiAnalysisPanelProps {
  aiResultRef: React.RefObject<HTMLDivElement>;
  analyzing: boolean;
  aiAnalysis: string | null;
  error: string | null;
  dropRateWarningData?: { drop: number; meso: number } | null;
  isHighScore: boolean;
  elapsedTime: number;
  progressMessage: string;
  handleAiAnalyze: (overrideIgnoreWarnings?: boolean) => void;
  geminiModel: string;
  onShowKeySettings: () => void;
  setDropRateWarningData: (data: { drop: number; meso: number } | null) => void;
}

const getModelDisplayName = (id: string) => {
  return getAiModelOption(id)?.label || id;
};

const getEstimatedWaitTime = (id: string) => {
  return getAiModelOption(id)?.estimatedWait || '15~45';
};

const AiAnalysisPanel: React.FC<AiAnalysisPanelProps> = ({
  aiResultRef,
  analyzing,
  aiAnalysis,
  error,
  dropRateWarningData,
  isHighScore,
  elapsedTime,
  progressMessage,
  handleAiAnalyze,
  geminiModel,
  onShowKeySettings,
  setDropRateWarningData,
}) => {
  return (
    <>
      <div
        ref={aiResultRef}
        className={`maple-result-surface maple-ui-panel maple-ai-result-panel relative scroll-mt-24 transition-colors p-5 mt-6 ${isHighScore ? 'is-high-score' : ''} ${!analyzing && !aiAnalysis && !error?.includes('AI') && !dropRateWarningData ? 'hidden' : 'block'}`}
      >
        <h3 className={`maple-ai-result-heading relative font-bold text-base mb-3 flex items-center justify-between border-b pb-2.5 ${isHighScore ? 'is-high-score' : ''}`}>
          <div className="flex items-center gap-2 relative z-10">
            {isHighScore ? <Crown className="w-5 h-5 shrink-0" /> : <Wand2 className="w-5 h-5 shrink-0" />}
            <span className="relative">
              {isHighScore ? 'AI 權威戰力評鑑 (突破極限)' : 'AI 角色分析報告'}
            </span>
          </div>
          {isHighScore && (
            <div className="flex gap-0.5 opacity-85" aria-hidden="true">
              {[...Array(5)].map((_, i) => (
                <Star key={i} className="w-3.5 h-3.5" fill="currentColor" />
              ))}
            </div>
          )}
        </h3>

        {analyzing ? (
          <div className="maple-ai-analyzing flex flex-col items-center py-16">
            <Loader2 className="maple-ui-accent w-10 h-10 animate-spin mb-4" />
            <p className="maple-ui-title font-semibold">AI 正在分析裝備與數據...</p>
            <p className="maple-ui-accent text-xs mt-2 font-bold tracking-wide flex items-center gap-1">
              <Sparkles className="w-3 h-3" />
              正在使用 {getModelDisplayName(geminiModel)}
            </p>
            {progressMessage && (
              <p className="maple-ui-warn text-xs mt-1.5 font-semibold">
                {progressMessage}
              </p>
            )}
            <p className="maple-ai-analyzing-pill text-sm mt-3 font-mono px-4 py-1.5 rounded-full">
              已耗時: <span className="maple-ui-accent font-bold">{elapsedTime}</span> 秒 <span className="mx-1 opacity-50">|</span> 預計等待: {getEstimatedWaitTime(geminiModel)} 秒
            </p>
          </div>
        ) : dropRateWarningData ? (
          <div className="maple-ai-warning p-5 mb-4 animate-in fade-in slide-in-from-bottom-2">
            <h4 className="font-bold text-lg mb-2 flex items-center gap-2">
              <AlertTriangle className="w-5 h-5 shrink-0" />
              檢測到您目前穿著練功/打寶裝備
            </h4>
            <p className="mb-4 text-sm leading-relaxed">
              系統偵測到您的掉寶率為 <span className="maple-ui-warn font-bold">{dropRateWarningData.drop}%</span> /
              楓幣率為 <span className="maple-ui-warn font-bold">{dropRateWarningData.meso}%</span>，已超過打王裝備的合理判斷範圍 (150%)。
              <br /><br />
              <span className="maple-ui-muted text-xs">
                註：已自動扣除豪華真實符文與神器的預估被動數值，但數值仍過高。
                這會導致戰力評估失準，建議更換為全輸出的『打王裝備 (Bossing Gear)』後再重新進行分析。
              </span>
            </p>
            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => setDropRateWarningData(null)}
                className="maple-ui-btn maple-ai-warning-cancel px-4 py-2 text-sm font-semibold"
              >
                取消 (更換裝備)
              </button>
              <button
                type="button"
                onClick={() => handleAiAnalyze(true)}
                className="maple-ui-btn-warn maple-ai-warning-continue px-4 py-2 text-sm font-bold flex items-center gap-2"
              >
                仍然繼續分析
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        ) : (
          <>
            {error && (error.includes('AI') || error.includes('Quota')) ? (
              <div className="maple-ai-error p-4 text-sm mb-4">
                <div
                  className="leading-relaxed [&>p]:mb-2 [&>ul]:list-disc [&>ul]:pl-5 [&>a]:underline [&>a]:font-bold"
                  dangerouslySetInnerHTML={{
                    __html: renderAiMarkdown(error),
                  }}
                />
              </div>
            ) : aiAnalysis ? (
              <div
                className="maple-ai-markdown text-sm leading-relaxed ai-markdown-content"
                dangerouslySetInnerHTML={{
                  __html: renderAiMarkdown(aiAnalysis),
                }}
              />
            ) : null}

            <div className="maple-ai-actions mt-4 pt-3 border-t flex flex-wrap gap-2 justify-between items-center">
              <span className="maple-ui-muted text-xs">
                Generated by {isCompatibleAiModel(geminiModel) ? '自訂相容服務' : isOpenAiModel(geminiModel) ? 'OpenAI GPT' : 'Google Gemini'}
              </span>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleAiAnalyze()}
                  disabled={analyzing}
                  className="maple-ai-retry-button text-xs font-semibold flex items-center gap-1.5 transition-colors px-2.5 py-1.5 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${analyzing ? 'animate-spin' : ''}`} />
                  重新分析
                </button>

                <button
                  type="button"
                  onClick={onShowKeySettings}
                  aria-haspopup="dialog"
                  className="maple-ai-settings-button text-xs font-semibold flex items-center gap-1.5 transition-colors px-2.5 py-1.5"
                >
                  <Settings className="w-3.5 h-3.5" />
                  設定模型 / API Key
                </button>
              </div>
            </div>
          </>
        )}
      </div>
    </>
  );
};

export default AiAnalysisPanel;
