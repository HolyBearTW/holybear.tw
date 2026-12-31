import React from 'react';
import { createPortal } from 'react-dom';
import { CircleX, ExternalLink, Settings, X } from 'lucide-react';
import { isCompatibleAiModel } from '../data/aiModels';
import type { AiModelOption } from '../data/aiModels';
import './modals.css';

interface KeySettingsModalProps {
  dialogRef: React.RefObject<HTMLDialogElement | null>;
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

function SettingsField({ label, storageKey, value, onValueChange, type, placeholder }: {
  label: string;
  storageKey: string;
  value: string | null;
  onValueChange: (value: string) => void;
  type: 'password' | 'text' | 'url';
  placeholder: string;
}) {
  const input = React.useRef<HTMLInputElement>(null);
  const update = (text: string) => {
    const next = text.trim();
    onValueChange(next);
    if (next) localStorage.setItem(storageKey, next);
    else localStorage.removeItem(storageKey);
  };

  return (
    <>
      <label className="maple-ui-label block text-sm font-semibold mb-1.5" htmlFor={storageKey}>{label}</label>
      <div className="maple-key-field">
        <input ref={input} id={storageKey} type={type} value={value || ''} placeholder={placeholder}
          autoComplete="off" spellCheck={false} onChange={event => update(event.target.value)} />
        {value && (
          <button type="button" data-no-glass aria-label={`清除 ${label}`}
            onClick={() => { update(''); input.current?.focus(); }}>
            <CircleX size={17} />
          </button>
        )}
      </div>
    </>
  );
}

const KeySettingsModal: React.FC<KeySettingsModalProps> = ({
  dialogRef,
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
  const dragStart = React.useRef(0);
  const contentRef = React.useRef<HTMLDivElement>(null);
  const close = () => dialogRef.current?.close();

  // Keep the moving sheet and its fields out of Liquid Glass's page capture loop.
  return createPortal(
    <dialog ref={dialogRef} className="maple-key-settings-modal" aria-labelledby="maple-key-settings-title" closedby="any"
      onToggle={event => { if (event.currentTarget.open) contentRef.current!.scrollTop = 0; }}>
      <div className="maple-key-grab" aria-hidden="true"
        onPointerDown={event => {
          dragStart.current = event.clientY;
          event.currentTarget.setPointerCapture(event.pointerId);
        }}
        onPointerMove={event => {
          if (event.currentTarget.hasPointerCapture(event.pointerId)) {
            dialogRef.current!.style.translate = `0 ${Math.max(0, event.clientY - dragStart.current)}px`;
          }
        }}
        onPointerUp={event => {
          if (event.currentTarget.hasPointerCapture(event.pointerId) && event.clientY - dragStart.current > 60) close();
        }}
        onLostPointerCapture={() => { dialogRef.current!.style.translate = ''; }}
      />
      <div ref={contentRef} className="maple-key-content">
        <button className="maple-key-close" data-no-glass type="button" onClick={close} aria-label="關閉 AI 設定">
          <X size={18} />
        </button>
        <h2 id="maple-key-settings-title" className="maple-ui-title text-xl font-bold mb-4 flex items-center gap-2 pr-8">
          <Settings className="maple-ui-accent w-5 h-5 shrink-0" /> 設定 AI Key
        </h2>
        <div className="space-y-4 mb-6">
          <div>
            <SettingsField label="Google Gemini API Key" storageKey="gemini_api_key"
              type="password"
              value={geminiKey}
              placeholder="貼上您的 Gemini API Key..."
              onValueChange={value => setGeminiKey(value || null)}
            />
            <p className="maple-ui-muted mt-1.5 text-xs leading-relaxed">
              還沒有金鑰？前往{' '}
              <a href="https://aistudio.google.com/app/apikey" target="_blank" rel="noopener noreferrer" className="maple-ui-link inline-flex items-center gap-1 font-semibold">
                Google AI Studio 建立 Gemini API Key <ExternalLink className="w-3 h-3" />
              </a>
            </p>
          </div>
          <div>
            <SettingsField label="OpenAI API Key（GPT 模型）" storageKey="openai_api_key"
              type="password"
              value={openAiKey}
              placeholder="貼上您的 OpenAI API Key..."
              onValueChange={value => setOpenAiKey(value || null)}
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
            <label htmlFor="gemini_model" className="maple-ui-label block text-sm font-semibold mb-1.5">AI 模型</label>
            <select id="gemini_model"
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
                <SettingsField label="Base URL" storageKey="compatible_ai_base_url"
                  type="url"
                  value={compatibleAiBaseUrl}
                  placeholder="https://example.com/v1"
                  onValueChange={setCompatibleAiBaseUrl}
                />
                <p className="maple-ui-muted mt-1.5 text-xs">
                  填服務提供的 HTTPS API 位址；系統會自動接上 <code>/chat/completions</code>。
                </p>
              </div>
              <div>
                <SettingsField label="模型 ID" storageKey="compatible_ai_model"
                  type="text"
                  value={compatibleAiModel}
                  placeholder="例如：provider-model-id"
                  onValueChange={setCompatibleAiModel}
                />
              </div>
              <div>
                <SettingsField label="第三方服務 API Key" storageKey="compatible_ai_api_key"
                  type="password"
                  value={compatibleAiKey}
                  placeholder="貼上第三方服務提供的 API Key..."
                  onValueChange={value => setCompatibleAiKey(value || null)}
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
          <button className="maple-key-done" data-no-glass type="button" onClick={close}>完成</button>
        </div>
      </div>
    </dialog>,
    document.body,
  );
};

export default KeySettingsModal;
