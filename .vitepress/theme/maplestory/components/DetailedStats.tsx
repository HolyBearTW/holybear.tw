import { TextAction } from './TextAction';
import React, { memo, useRef, useState } from 'react';
import { ChevronDown, Search, X } from 'lucide-react';
import type { DashboardData } from '../types';
import { getStatBreakdown } from '../services/statCalculator';
import StatTooltip from './StatTooltip';

interface Stat {
  key: string;
  label: string;
  suffix?: string;
  format?: (value: string | number) => string;
}

interface Props {
  data: DashboardData | null;
  detailedStats: Stat[];
  getStatVal: (key: string) => string | number;
}

// Contiguous groups preserve the order supplied by useCharacterStats.
const groupStarts = new Map([
  ['狀態異常耐性', '防禦與移動'],
  ['STR', '基本能力'],
  ['AP配點STR', 'AP 配點'],
  ['道具掉落率', '獲得與技能效果'],
]);

const normalize = (text: string) => text.normalize('NFKC').toLowerCase().replace(/\s/g, '');

const StatRow = memo(function StatRow({ data, stat, getStatVal }: Omit<Props, 'detailedStats'> & { stat: Stat }) {
  const value = getStatVal(stat.key);
  return <StatTooltip label={stat.label} value={stat.format ? stat.format(value) : value}
    suffix={stat.suffix} breakdown={getStatBreakdown(data, stat.key)} />;
});

export default function DetailedStats({ data, detailedStats, getStatVal }: Props) {
  const [query, setQuery] = useState('');
  const [collapsed, setCollapsed] = useState<string[]>([]);
  const [searchCollapsed, setSearchCollapsed] = useState<string[]>([]);
  const input = useRef<HTMLInputElement>(null);
  const term = normalize(query);
  const groups = new Map<string, Stat[]>();
  let title = '攻擊與爆擊';
  let count = 0;
  for (const stat of detailedStats) {
    title = groupStarts.get(stat.key) ?? title;
    if (term && ![title, stat.label, stat.key].some(text => normalize(text).includes(term))) continue;
    if (!groups.has(title)) groups.set(title, []);
    groups.get(title)!.push(stat);
    count++;
  }

  function search(value: string) {
    setQuery(value);
    setSearchCollapsed([]);
  }

  function clear() {
    search('');
    input.current?.focus();
  }

  const hidden = term ? searchCollapsed : collapsed;
  const toggle = term ? setSearchCollapsed : setCollapsed;
  return <>
    <div className="maple-detail-toolbar">
      <h3>詳細屬性 <small aria-live="polite">{count} 項</small></h3>
      <div className="maple-detail-search">
        <Search size={15} aria-hidden />
        <input ref={input} type="search" aria-label="搜尋詳細屬性" placeholder="搜尋屬性或分類"
          value={query} onChange={event => search(event.target.value)}
          onKeyDown={event => {
            if (event.key === 'Escape' && query && !event.nativeEvent.isComposing) {
              event.preventDefault();
              clear();
            }
          }} />
        {query && <TextAction aria-label="清除搜尋" onClick={clear}><X size={16} /></TextAction>}
      </div>
    </div>
    {Array.from(groups, ([name, stats]) => {
      const open = !hidden.includes(name);
      return <div key={name} className="maple-detail-group">
        <TextAction className="maple-detail-toggle" aria-expanded={open}
          onClick={() => toggle(open ? [...hidden, name] : hidden.filter(item => item !== name))}>
          <ChevronDown size={16} aria-hidden />{name}<small>{stats.length}</small>
        </TextAction>
        {open && <div className="maple-detail-grid">
          {stats.map(stat => <StatRow key={stat.key} stat={stat} data={data} getStatVal={getStatVal} />)}
        </div>}
      </div>;
    })}
    {!count && <div className="maple-detail-empty">
      找不到符合的屬性
      {query && <TextAction onClick={clear}>清除搜尋</TextAction>}
    </div>}
  </>;
}
