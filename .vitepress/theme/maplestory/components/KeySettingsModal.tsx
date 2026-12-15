import React from 'react';
import { createPortal } from 'react-dom';
import { ExternalLink, Settings, X } from 'lucide-react';
import { isCompatibleAiModel } from '../data/aiModels';
import type { AiModelOption } from '../data/aiModels';
import './modals.css';

interface KeySettingsModalProps {
  show: boolean;
  onClose: () => void;
  geminiKey: string | null;
  setGeminiKey: (key: string | null) => void;
  openAiKey: string | null;
  setOpenAiKey: (key: string | null) => void;
  compatibleAiKey: string | null;
  setCompatibleAiKey: (key: string | null) => void;
  compatibleAiBaseUrl: string;
  setCompatibleAiBaseUrl: (url: string) => void;
  compatibleAiModel: string;
  setCompatibleAiModel: (model: string) => void;
  geminiModel: string;
  setGeminiModel: (model: string) => void;
  modelOptions: AiModelOption[];
  modelSyncStatus: Partial<Record<'google' | 'openai', 'loading' | 'ok' | 'failed'>>;
}

const KeySettingsModal: React.FC<KeySettingsModalProps> = ({
  show,
  onClose,
  geminiKey,
  setGeminiKey,
  openAiKey,
  setOpenAiKey,
  compatibleAiKey,
  setCompatibleAiKey,
  compatibleAiBaseUrl,
  setCompatibleAiBaseUrl,
  compatibleAiModel,
  setCompatibleAiModel,
  geminiModel,
  setGeminiModel,
  modelOptions,
  modelSyncStatus,
}) => {
  React.useEffect(() => {
    if (!show) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [show, onClose]);

  if (!show) return null;

  const modal = (
    <div
      className="maple-ui-backdrop fixed inset-0 z-[10020] flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="maple-key-settings-title"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        className="maple-ui-modal maple-key-settings-modal max-w-md w-full max-h-[90vh] overflow-y-auto p-6 relative"
        style={{ '--mm-modal-max': '28rem' } as React.CSSProperties}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="關閉 AI 設定"
          className="maple-ui-btn-close maple-key-settings-close absolute right-4 top-4 p-1.5"
        >
          <X className="w-5 h-5" />
        </button>
        <h2 id="maple-key-settings-title" className="maple-ui-title text-xl font-bold mb-4 flex items-center gap-2 pr-8">
          <Settings className="maple-ui-accent w-5 h-5 shrink-0" /> 設定 AI Key
        </h2>
        <div className="space-y-4 mb-6">
          <div>
            <label className="maple-ui-label block text-xs font-bold mb-1 uppercase">Google Gemini API Key</label>
            <input
              type="password"
              value={geminiKey || ''}
              placeholder="貼上您的 Gemini API Key..."
              className="maple-ui-input w-full p-3 text-sm outline-none"
              onChange={(e) => {
                const val = e.target.value.trim();
                setGeminiKey(val || null);
                if (val) localStorage.setItem('gemini_api_key', val);
                else localStorage.removeItem('gemini_api_key');
              }}
            />
            <p className="maple-ui-muted mt-1.5 text-xs leading-relaxed">
              還沒有金鑰？前往{' '}
              <a href="https://aistudio.google.com/app/apikey" target="_blank" rel="noopener noreferrer" className="maple-ui-link inline-flex items-center gap-1 font-semibold">
                Google AI Studio 建立 Gemini API Key <ExternalLink className="w-3 h-3" />
              </a>
            </p>
          </div>
          <div>
            <label className="maple-ui-label block text-xs font-bold mb-1 uppercase">OpenAI API Key（GPT 模型）</label>
            <input
              type="password"
              value={openAiKey || ''}
              placeholder="貼上您的 OpenAI API Key..."
              className="maple-ui-input w-full p-3 text-sm outline-none"
              onChange={(e) => {
                const val = e.target.value.trim();
                setOpenAiKey(val || null);
                if (val) localStorage.setItem('openai_api_key', val);
                else localStorage.removeItem('openai_api_key');
              }}
            />
            <p className="maple-ui-muted mt-1.5 text-xs leading-relaxed">
              GPT 模型使用 OpenAI API Key（不是 ChatGPT 登入密碼）。前往{' '}
              <a href="https://platform.openai.com/api-keys" target="_blank" rel="noopener noreferrer" className="maple-ui-link inline-flex items-center gap-1 font-semibold">
                OpenAI Platform 建立 OpenAI API Key <ExternalLink className="w-3 h-3" />
              </a>
              ；是否產生費用依帳戶現有試用、贈送或預付額度為準。
            </p>
          </div>
          <div>
            <label className="maple-ui-label block text-xs font-bold mb-1 uppercase">AI 模型</label>
            <select
              value={geminiModel}
              onChange={(e) => {
                setGeminiModel(e.target.value);
                localStorage.setItem('gemini_model', e.target.value);
              }}
              className="maple-ui-select w-full p-3 text-sm outline-none"
            >
              <optgroup label="Google Gemini">
                {modelOptions.filter(option => option.provider === 'google').map(option => (
                  <option key={option.id} value={option.id}>{option.label}</option>
                ))}
              </optgroup>
              <optgroup label="OpenAI GPT（依 API 額度計費）">
                {modelOptions.filter(option => option.provider === 'openai').map(option => (
                  <option key={option.id} value={option.id}>{option.label}</option>
                ))}
              </optgroup>
              <optgroup label="其他服務">
                {modelOptions.filter(option => option.provider === 'compatible').map(option => (
                  <option key={option.id} value={option.id}>{option.label}</option>
                ))}
              </optgroup>
            </select>
            <p className="maple-ui-muted mt-1.5 text-xs" aria-live="polite">
              {(['google', 'openai'] as const).filter(provider => provider === 'google' ? geminiKey : openAiKey).map(provider => (
                <span key={provider} className="mr-3">
                  {provider === 'google' ? 'Gemini' : 'GPT'}：{modelSyncStatus[provider] === 'ok' ? '已同步帳號模型' : modelSyncStatus[provider] === 'failed' ? '同步失敗，使用現有清單' : '正在同步模型…'}
                </span>
              ))}
            </p>
          </div>
          {isCompatibleAiModel(geminiModel) && (
            <div className="maple-ui-subcard p-4 space-y-4">
              <div>
                <h3 className="maple-ui-accent text-sm font-bold">自訂相容服務</h3>
                <p className="maple-ui-muted mt-1 text-xs leading-relaxed">
                  可使用第三方服務提供的 GPT、Claude、Gemini 或其他模型；服務需支援 OpenAI 相容的 Chat Completions 格式。
                </p>
              </div>
              <div>
                <label className="maple-ui-label block text-xs font-bold mb-1 uppercase">Base URL</label>
                <input
                  type="url"
                  value={compatibleAiBaseUrl}
                  placeholder="https://example.com/v1"
                  spellCheck={false}
                  className="maple-ui-input w-full p-3 text-sm outline-none"
                  onChange={(e) => {
                    const val = e.target.value.trim();
                    setCompatibleAiBaseUrl(val);
                    if (val) localStorage.setItem('compatible_ai_base_url', val);
                    else localStorage.removeItem('compatible_ai_base_url');
                  }}
                />
                <p className="maple-ui-muted mt-1.5 text-xs">
                  填服務提供的 HTTPS API 位址；系統會自動接上 <code>/chat/completions</code>。
                </p>
              </div>
              <div>
                <label className="maple-ui-label block text-xs font-bold mb-1 uppercase">模型 ID</label>
                <input
                  type="text"
                  value={compatibleAiModel}
                  placeholder="例如：provider-model-id"
                  spellCheck={false}
                  className="maple-ui-input w-full p-3 text-sm outline-none"
                  onChange={(e) => {
                    const val = e.target.value.trim();
                    setCompatibleAiModel(val);
                    if (val) localStorage.setItem('compatible_ai_model', val);
                    else localStorage.removeItem('compatible_ai_model');
                  }}
                />
              </div>
              <div>
                <label className="maple-ui-label block text-xs font-bold mb-1 uppercase">第三方服務 API Key</label>
                <input
                  type="password"
                  value={compatibleAiKey || ''}
                  placeholder="貼上第三方服務提供的 API Key..."
                  autoComplete="off"
                  className="maple-ui-input w-full p-3 text-sm outline-none"
                  onChange={(e) => {
                    const val = e.target.value.trim();
                    setCompatibleAiKey(val || null);
                    if (val) localStorage.setItem('compatible_ai_api_key', val);
                    else localStorage.removeItem('compatible_ai_api_key');
                  }}
                />
              </div>
              <p className="maple-ui-warn text-xs leading-relaxed">
                金鑰會由目前瀏覽器直接傳送到你填寫的服務，請只使用你信任的 HTTPS 網址。
              </p>
            </div>
          )}
        </div>
        <p className="maple-ui-muted mb-4 text-xs leading-relaxed">
          API Key 只會儲存在目前瀏覽器的本機儲存空間；請勿在公用裝置輸入或將金鑰分享給他人。
        </p>
        <div className="flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="maple-ui-btn-primary maple-key-settings-done px-5 py-2 text-sm font-bold"
          >
            完成
          </button>
        </div>
      </div>
    </div>
  );

  return typeof document !== 'undefined' ? createPortal(modal, document.body) : modal;
};

export default KeySettingsModal;
