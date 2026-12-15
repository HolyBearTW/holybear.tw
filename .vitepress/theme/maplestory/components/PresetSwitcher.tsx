import React from 'react';
import { Info } from 'lucide-react';
import './equipment.css';

interface PresetSwitcherProps {
  currentPreset: number;
  onPresetChange: (p: number) => void;
  activePresetNo?: number | string;
  label?: string;
  showBase?: boolean; // 新增控制開關：是否顯示 0
  extraControls?: React.ReactNode;
  className?: string;
}

const PresetSwitcher: React.FC<PresetSwitcherProps> = ({ 
  currentPreset, 
  onPresetChange, 
  activePresetNo,
  label = "預設",
  showBase = false, // 預設不顯示 0，只有時裝才開啟
  extraControls,
  className = ''
}) => {
  const activeNum = activePresetNo ? parseInt(String(activePresetNo)) : 0;
  
  // 根據 showBase 決定按鈕列表
  const buttons = showBase ? [0, 1, 2, 3] : [1, 2, 3];

  return (
    <div className={`maple-preset-switcher ${className}`.trim()}>
      <div className="maple-preset-row">
        
        {/* Left Side: Label and Badge/Extra */}
        <div className="maple-preset-meta">
            {/* Label */}
            <span className="maple-preset-label">{label}切換</span>

            {activeNum > 0 ? (
              <span className="maple-preset-active-badge">
                <span className="maple-preset-active-dot" aria-hidden="true"></span>
                <span>預設 {activeNum}</span>
              </span>
            ) : null}

            {/* Extra Controls */}
            {extraControls && <div className="maple-preset-extra">{extraControls}</div>}
        </div>

        {/* Right Side: Buttons */}
        <div className="maple-preset-buttons" role="group" aria-label={`${label}切換`}>
            {buttons.map((num) => {
              const isLive = (activeNum === num) || (num === 0 && !activeNum && showBase);
              const isCurrent = currentPreset === num;
              const baseTitle = num === 0 ? "當前實際穿戴 (Base)" : `預設 ${num}`;
              return (
                <button
                  key={num}
                  type="button"
                  onClick={() => onPresetChange(num)}
                  aria-pressed={isCurrent}
                  className={`maple-preset-button ${isCurrent ? 'is-current' : ''}`}
                  title={isLive ? `${baseTitle}（目前生效）` : baseTitle}
                >
                  {num === 0 ? "0" : num}
                  {/* 綠點邏輯：
                      1. 如果 activeNum 存在且等於 num -> 亮燈
                      2. 如果是時裝(0)且沒有 activeNum -> 視為 0 生效 -> 亮燈
                  */}
                  {isLive && (
                    <span className="maple-preset-live-dot" aria-hidden="true"></span>
                  )}
                </button>
              );
            })}
        </div>
      </div>
      
      {/* 提示警語 */}
      {(currentPreset !== activeNum && !(currentPreset === 0 && !activeNum)) && (
        <div className="maple-preset-warning animate-in fade-in slide-in-from-top-1">
          <Info className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <p>您正在查看非生效中的預設，僅供參考。</p>
        </div>
      )}
    </div>
  );
};

export default PresetSwitcher;
