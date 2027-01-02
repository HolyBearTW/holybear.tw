import { TextAction } from './TextAction';
import React, { useId, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Pin, X } from 'lucide-react';
import type { StatBreakdown } from '../services/statCalculator';
import './statTooltip.css';

interface StatTooltipProps {
  label: string;
  value?: string | number;
  suffix?: string;
  breakdown?: StatBreakdown | null;
  children?: React.ReactNode;
}

function StatSource({ label, children, breakdown }: StatTooltipProps & { breakdown: StatBreakdown }) {
  const id = useId();
  const trigger = useRef<HTMLButtonElement>(null);
  const card = useRef<HTMLDivElement>(null);
  const [mode, setMode] = useState<'closed' | 'preview' | 'pinned'>('closed');
  const pinned = mode === 'pinned';
  const visible = mode !== 'closed';

  function dismiss() {
    setMode('closed');
    trigger.current?.focus({ preventScroll: true });
  }

  useLayoutEffect(() => {
    const anchor = trigger.current;
    const popup = card.current;
    if (!visible || !anchor || !popup) return;

    const position = () => {
      const rect = anchor.getBoundingClientRect();
      const { innerWidth: width, innerHeight: height } = window;
      if (rect.bottom < 0 || rect.top > height || rect.right < 0 || rect.left > width) {
        setMode('closed');
        return;
      }
      const margin = 12;
      const gap = 9;
      const above = rect.top - margin - gap;
      const below = height - rect.bottom - margin - gap;
      const top = above >= popup.scrollHeight + 2 || above > below;
      const center = rect.left + rect.width / 2;
      const left = Math.max(margin, Math.min(center - popup.offsetWidth / 2, width - popup.offsetWidth - margin));
      popup.dataset.side = top ? 'top' : 'bottom';
      popup.style.setProperty('--anchor', Math.max(16, Math.min(center - left, popup.offsetWidth - 16)) + 'px');
      Object.assign(popup.style, {
        left: left + 'px',
        top: top ? 'auto' : rect.bottom + gap + 'px',
        bottom: top ? height - rect.top + gap + 'px' : 'auto',
        maxHeight: Math.max(0, top ? above : below) + 'px',
      });
    };

    const outside = (event: Event) => {
      const target = event.target as Node;
      if (!anchor.contains(target) && !popup.contains(target)) setMode('closed');
    };
    const keydown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      if (popup.contains(document.activeElement)) dismiss();
      else setMode('closed');
    };
    function scroll(event: Event) {
      if (event.target !== popup) position();
    }

    position();
    const observer = new ResizeObserver(position);
    observer.observe(anchor);
    observer.observe(popup);
    document.addEventListener('pointerdown', outside, true);
    document.addEventListener('focusin', outside);
    document.addEventListener('keydown', keydown);
    window.addEventListener('resize', position);
    window.addEventListener('scroll', scroll, true);
    return () => {
      observer.disconnect();
      document.removeEventListener('pointerdown', outside, true);
      document.removeEventListener('focusin', outside);
      document.removeEventListener('keydown', keydown);
      window.removeEventListener('resize', position);
      window.removeEventListener('scroll', scroll, true);
    };
  }, [visible]);

  useLayoutEffect(() => {
    if (pinned) card.current?.focus({ preventScroll: true });
  }, [pinned]);

  return <>
    <TextAction ref={trigger} className="maple-stat-trigger"
      aria-label={label + ' ' + React.Children.toArray(children).join('') + ' 來源分析'}
      aria-haspopup="dialog" aria-expanded={pinned} aria-controls={visible ? id : undefined}
      aria-describedby={mode === 'preview' ? id : undefined}
      onPointerEnter={event => {
        if (event.pointerType === 'mouse' && !document.querySelector('.maple-stat-tooltip[role="dialog"]')) setMode('preview');
      }}
      onPointerLeave={() => { if (!pinned) setMode('closed'); }}
      onClick={() => setMode(pinned ? 'closed' : 'pinned')}>
      {children}
    </TextAction>
    {visible && createPortal(
      <div ref={card} id={id} role={pinned ? 'dialog' : 'tooltip'} tabIndex={-1}
        aria-label={label + '來源分析'} className="maple-stat-tooltip">
        <div className="maple-stat-heading">
          <div><strong>{label}</strong><b>{children}</b></div>
          {pinned ? <TextAction aria-label="關閉來源分析" className="hover:opacity-75" onClick={dismiss}><X size={17} /></TextAction>
            : <span><Pin size={12} />點擊固定</span>}
        </div>
        {breakdown.sections.map((section, index) => (
          <div className="maple-stat-section" key={index}>
            {section.title && <strong>{section.title}</strong>}
            {section.items.map((item, i) => (
              <div key={i}><span>{item.label}</span><b>{item.value}</b></div>
            ))}
            {section.summary && <aside>{section.summary}</aside>}
          </div>
        ))}
      </div>, document.body)}
  </>;
}

export default function StatTooltip({ label, value, suffix, breakdown, children }: StatTooltipProps) {
  const content = children ?? String(value ?? '') + (suffix ?? '');
  const output = breakdown
    ? <StatSource label={label} breakdown={breakdown}>{content}</StatSource>
    : content;
  if (children != null) return <>{output}</>;
  return <div className="flex justify-between items-center">
    <span className="text-slate-500">{label}</span>
    <span className="text-slate-300 font-mono">{output}</span>
  </div>;
}
