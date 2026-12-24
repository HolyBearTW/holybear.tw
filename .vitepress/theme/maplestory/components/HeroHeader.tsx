import { GlassButton } from '@zakisheriff/liquid-glass';
import { Settings } from 'lucide-react';
import { mapleAsset } from '../assets';
import './heroHeader.css';
import './homePage.css';

interface HeroHeaderProps {
  compact: boolean;
  onShowKeySettings: () => void;
}

export default function HeroHeader({ compact, onShowKeySettings }: HeroHeaderProps) {
  return (
    <header className={`maple-landscape${compact ? ' is-compact' : ''}`}>
      <a href="/maplestory" className="maple-home-link" aria-label="返回新楓之谷戰力分析首頁">
        <img src={mapleAsset('Maple_Icon.webp')} width="44" height="44" alt="" />
        <div>
          <span>MAPLESTORY · TMS</span>
          <h1>新楓之谷戰力分析</h1>
          {!compact && <p>輸入角色名稱，即可查看戰力、能力值與裝備</p>}
        </div>
      </a>
      <GlassButton icon={<Settings size={18} aria-hidden="true" />} type="button" onClick={onShowKeySettings} aria-label="AI 與 API 設定" title="AI 與 API 設定">
        設定
      </GlassButton>
    </header>
  );
}
