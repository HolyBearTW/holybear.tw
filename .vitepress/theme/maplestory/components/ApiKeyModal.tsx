import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import { Key, Lock, ExternalLink, Sparkles, Bot } from 'lucide-react';
import './modals.css';

interface ApiKeyModalProps {
  onSave: (nexonKey: string, geminiKey: string, openAiKey: string) => void;
  defaultNexonKey?: string;
  defaultGeminiKey?: string;
  defaultOpenAiKey?: string;
}

const ApiKeyModal: React.FC<ApiKeyModalProps> = ({ onSave, defaultNexonKey = '', defaultGeminiKey = '', defaultOpenAiKey = '' }) => {
  const [nexonKey, setNexonKey] = useState(defaultNexonKey);
  const [geminiKey, setGeminiKey] = useState(defaultGeminiKey);
  const [openAiKey, setOpenAiKey] = useState(defaultOpenAiKey);

  // Gemini Key 即時寫入 localStorage
  const handleGeminiKeyChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setGeminiKey(e.target.value);
    localStorage.setItem('gemini_api_key', e.target.value);
  };

  const handleOpenAiKeyChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setOpenAiKey(e.target.value);
    localStorage.setItem('openai_api_key', e.target.value);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (nexonKey.trim()) {
      onSave(nexonKey.trim(), geminiKey.trim(), openAiKey.trim());
    }
  };

  const modal = (
    <div className="maple-ui-backdrop fixed inset-0 z-[10020] flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-labelledby="maple-api-key-title">
      <div className="maple-ui-modal max-w-md w-full max-h-[90vh] overflow-y-auto p-6" style={{ '--mm-modal-max': '28rem' } as React.CSSProperties}>
        <div className="flex items-center gap-3 mb-4">
          <span className="maple-ui-icon-badge p-2.5"><Key className="w-6 h-6" /></span>
          <h2 id="maple-api-key-title" className="maple-ui-title text-2xl font-bold">需要 API 金鑰</h2>
        </div>
        
        <p className="maple-ui-title mb-6 text-sm leading-relaxed">
          若要查看真實的楓之谷 TW 數據，您需要一組 <strong>Nexon Open API Key</strong>。
          <br />
          <span className="maple-ui-muted text-xs block mt-2">
            所有金鑰只會儲存在目前瀏覽器的本機儲存空間；請勿在公用裝置輸入或將金鑰分享給他人。
          </span>
        </p>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="maple-ui-label block text-sm font-semibold mb-1">
              Nexon Open API Key (必填)
            </label>
            <div className="relative">
              <Lock className="maple-ui-muted absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4" />
              <input
                type="password"
                value={nexonKey}
                onChange={(e) => setNexonKey(e.target.value)}
                placeholder="live_..."
                className="maple-ui-input w-full pl-10 pr-4 py-3 text-sm outline-none transition-colors"
              />
            </div>
          </div>

          <div>
            <label className="maple-ui-label block text-sm font-semibold mb-1">
              Google Gemini API Key (選填)
            </label>
            <div className="relative">
              <Sparkles className="maple-ui-accent absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4" />
              <input
                type="password"
                value={geminiKey}
                onChange={handleGeminiKeyChange}
                placeholder="用於 AI 角色分析功能..."
                className="maple-ui-input w-full pl-10 pr-4 py-3 text-sm outline-none transition-colors"
              />
            </div>
            <p className="maple-ui-muted text-xs mt-1">
              可從 <a href="https://aistudio.google.com/app/apikey" target="_blank" rel="noreferrer" className="maple-ui-link font-semibold">Google AI Studio</a> 免費獲取。
            </p>
          </div>

          <div>
            <label className="maple-ui-label block text-sm font-semibold mb-1">
              OpenAI API Key (選填，使用 GPT 模型時需要)
            </label>
            <div className="relative">
              <Bot className="maple-ui-ok absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4" />
              <input
                type="password"
                value={openAiKey}
                onChange={handleOpenAiKeyChange}
                placeholder="用於 GPT 角色分析功能..."
                className="maple-ui-input w-full pl-10 pr-4 py-3 text-sm outline-none transition-colors"
              />
            </div>
            <p className="maple-ui-muted text-xs mt-1">
              GPT 模型使用 OpenAI API Key（不是 ChatGPT 登入密碼）；可從 <a href="https://platform.openai.com/api-keys" target="_blank" rel="noopener noreferrer" className="maple-ui-link font-semibold">OpenAI Platform</a> 建立。是否產生費用依帳戶現有試用、贈送或預付額度為準。
            </p>
          </div>

          <div className="flex flex-col gap-3">
            <button
              type="submit"
              disabled={!nexonKey}
              className="maple-ui-btn-primary w-full disabled:opacity-50 disabled:cursor-not-allowed font-bold py-3 flex items-center justify-center gap-2"
            >
              進入儀表板
            </button>
          </div>
        </form>

        <div className="maple-ui-divider mt-6 pt-6 border-t text-center">
          <a 
            href="https://openapi.nexon.com/my-application/" 
            target="_blank" 
            rel="noopener noreferrer"
            className="maple-ui-link inline-flex items-center gap-1 text-sm font-semibold"
          >
            前往 Nexon Developers 獲取 API Key <ExternalLink className="w-3 h-3" />
          </a>
        </div>
      </div>
    </div>
  );

  return typeof document !== 'undefined' ? createPortal(modal, document.body) : modal;
};

export default ApiKeyModal;
