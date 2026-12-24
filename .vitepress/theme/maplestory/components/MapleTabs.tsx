import React from 'react';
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
  return (
    <div className={`maple-tab-scroll ${className}`}>
      <PureLiquidSegmented
        scrollable
        aria-label={label}
        controls={controls}
        tabIds={controls ? tabs.map(tab => tab.id) : undefined}
        options={tabs.map(tab => tab.label)}
        value={tabs.findIndex(tab => tab.key === value)}
        onChange={index => onChange(tabs[index].key)}
        style={{ minWidth: tabs.length * minSlot + 8 }}
      />
    </div>
  );
}
