import { useVisibleMotion } from './useVisibleMotion';
import React from 'react';
import './powerMotion.css';
import { formatMapleBigNumber } from '../services/shareCard';

const decimal = new Intl.NumberFormat('zh-TW');

export default function PowerTicker({ value, grouped = false }: {
  value: string | number;
  grouped?: boolean;
}) {
  const target = Number(String(value).replaceAll(',', ''));
  const format = grouped ? decimal.format : formatMapleBigNumber;
  const label = format(target);
  const visual = React.useRef<HTMLElement>(null);
  const visible = useVisibleMotion(visual);
  const previous = React.useRef(0);

  React.useLayoutEffect(() => {
    const node = visual.current!;
    if (!visible) return;
    const start = previous.current;
    previous.current = Number.isFinite(target) ? target : 0;
    node.textContent = label;
    if (!Number.isFinite(target) || start === target ||
        window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const began = performance.now();
    let frame: number;
    function tick(now: number) {
      const t = Math.min(1, Math.max(0, now - began) / 450);
      previous.current = t === 1 ? target : Math.round(target + (start - target) * (1 - t) ** 3);
      node.textContent = format(previous.current);
      if (t < 1) frame = requestAnimationFrame(tick);
    }
    tick(began);
    return () => cancelAnimationFrame(frame);
  }, [visible, target, format, label]);

  return <><bdi className="maple-power-label">{label}</bdi><bdi ref={visual} aria-hidden="true" className="maple-power-ticker">{label}</bdi></>;
}
