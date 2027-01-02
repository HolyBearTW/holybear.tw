import React, { useEffect, useRef, useState } from 'react';
import PureLiquidSegmented from '../../fuwari/components/PureLiquidSegmented';
import './mapleTabs.css';

type TabKey = string | number;
interface Props<T extends TabKey> {
  label: string;
  tabs: readonly { key: T; label: React.ReactNode; id?: string }[];
  value: T;
  onChange: (key: T) => void;
  controls?: string;
  minSlot?: number;
  className?: string;
}

export default function MapleTabs<T extends TabKey>({
  label, tabs, value, onChange, controls, minSlot = 108, className = '',
}: Props<T>) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const [overflows, setOverflows] = useState(false);
  const minWidth = tabs.length * minSlot + 8;

  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const check = () => {
      // 僅在容器寬度真的小於分頁總寬時才啟用橫向捲動，平時維持 overflow: visible 避免裁切抬升的液態透鏡
      setOverflows(el.clientWidth > 0 && minWidth > el.clientWidth + 1);
    };
    check();
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(check);
    ro.observe(el);
    return () => ro.disconnect();
  }, [minWidth]);

  return (
    <div ref={wrapRef} className={`maple-tab-scroll ${overflows ? 'is-scrollable ' : ''}${className}`.trim()}>
      <PureLiquidSegmented
        scrollable={overflows}
        aria-label={label}
        controls={controls}
        tabIds={controls ? tabs.map(tab => tab.id) : undefined}
        options={tabs.map(tab => tab.label)}
        value={tabs.findIndex(tab => tab.key === value)}
        onChange={index => onChange(tabs[index].key)}
        style={{ minWidth }}
      />
    </div>
  );
}
