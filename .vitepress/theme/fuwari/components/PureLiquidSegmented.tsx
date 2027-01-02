import React, { useEffect, useRef, useState } from 'react';
import { createSpring, SPRINGS, useRefraction } from '@zakisheriff/liquid-glass';

export interface PureLiquidSegmentedProps {
  options: React.ReactNode[];
  tabIds?: (string | undefined)[];
  controls?: string;
  scrollable?: boolean;
  value: number;
  onChange?: (index: number) => void;
  'aria-label'?: string;
  className?: string;
  style?: React.CSSProperties;
}

export default function PureLiquidSegmented({
  options,
  tabIds,
  controls,
  scrollable,
  value,
  onChange,
  'aria-label': ariaLabel,
  className,
  style,
}: PureLiquidSegmentedProps) {
  const trackRef = useRef<HTMLDivElement>(null);
  const lensRef = useRef<HTMLSpanElement>(null);
  const count = Math.max(1, options.length);
  const safeValue = Math.max(0, Math.min(count - 1, value));
  const [lifted, setLifted] = useState(false);

  // Keep the displacement map at the lifted size. Only the background passes through it.
  useRefraction(lensRef, {
    kind: 'lens', bezel: 6, stretch: 0.65, strength: 0.85,
    zoom: 1.05, dispersion: 0, prism: false,
  });

  const xSpringRef = useRef<ReturnType<typeof createSpring> | null>(null);
  const liftSpringRef = useRef<ReturnType<typeof createSpring> | null>(null);
  const draggingRef = useRef(false);
  const pointerIdRef = useRef<number | null>(null);
  const startXRef = useRef(0);
  const startScroll = useRef(0);
  const scrollFrame = useRef(0);
  const startPosRef = useRef(safeValue);
  const movedRef = useRef(false);
  const onChangeRef = useRef(onChange);
  const valueRef = useRef(safeValue);
  onChangeRef.current = onChange;
  valueRef.current = safeValue;

  useEffect(() => {
    const track = trackRef.current!;
    const lens = lensRef.current!;
    const labels = track.querySelectorAll<HTMLButtonElement>('.pure-liquid-seg__btn');
    let slot = 0;
    let height = 30;
    let growX = 18;
    let growY = 18;
    const pad = 3;
    const squash = createSpring(0, { stiffness: 440, damping: 30 }, paint);
    const x = createSpring(valueRef.current, { stiffness: 520, damping: 36 }, (_, velocity) => {
      squash.set(Math.min(0.16, Math.abs(velocity * slot) / 4500));
      paint();
    });
    const lift = createSpring(0, SPRINGS.press, (height) => {
      if (!draggingRef.current && height < 0.02) setLifted(false);
      paint();
    });
    xSpringRef.current = x;
    liftSpringRef.current = lift;

    function paint() {
      const h = Math.max(0, lift.value);
      const stretch = squash.value * h;
      const sx = (slot + growX * h) / (slot + growX) + stretch;
      const sy = (height + growY * h) / (height + growY) - stretch * 0.5;
      const offsetX = pad - growX / 2;
      lens.style.transform = `translate3d(${x.value * slot + offsetX}px, 0, 0) scale(${sx}, ${sy})`;
      lens.style.setProperty('--drop-lift', String(h));
      lens.style.setProperty('--glint', (24 + 52 * x.value / Math.max(1, count - 1)) + '%');
      labels.forEach((label, index) => {
        const coverage = Math.max(0, 1 - Math.abs(index - x.value));
        label.style.setProperty('--coverage', String(coverage));
        label.style.transform = `scale(${1 + 0.08 * h * coverage})`;
      });
    }

    const ro = new ResizeObserver(() => {
      if (!track.clientWidth || !track.clientHeight) return;
      slot = (track.clientWidth - pad * 2) / count;
      height = track.clientHeight - pad * 2;
      // 依單格寬高動態調整水滴膨脹量，讓寬格與小格按住浮起都四邊對稱飽滿
      growY = Math.round(Math.max(14, Math.min(22, height * 0.36)));
      growX = Math.round(Math.max(growY, Math.min(30, slot * 0.14)));
      lens.style.height = (height + growY) + 'px';
      lens.style.top = (pad - growY / 2) + 'px';
      lens.style.width = (slot + growX) + 'px';
      paint();
    });
    ro.observe(track);
    return () => {
      cancelAnimationFrame(scrollFrame.current);
      ro.disconnect();
      x.stop();
      lift.stop();
      squash.stop();
    };
  }, [count]);

  useEffect(() => {
    if (!draggingRef.current) {
      xSpringRef.current?.set(safeValue);
      if (scrollable) {
        const track = trackRef.current!;
        const viewport = track.parentElement!;
        const slot = (track.clientWidth - 6) / count;
        const left = safeValue * slot;
        if (left < viewport.scrollLeft || left + slot + 8 > viewport.scrollLeft + viewport.clientWidth) {
          viewport.scrollLeft = left + slot / 2 - viewport.clientWidth / 2;
        }
      }
    }
  }, [safeValue, scrollable, count]);

  const rubberBand = (raw: number) => {
    if (raw < 0) return -Math.tanh(-raw * 1.4) * 0.22;
    if (raw > count - 1) return (count - 1) + Math.tanh((raw - (count - 1)) * 1.4) * 0.22;
    return raw;
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (draggingRef.current || !e.isPrimary || e.button !== 0) return;
    const track = trackRef.current;
    if (!track) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    pointerIdRef.current = e.pointerId;
    draggingRef.current = true;
    movedRef.current = false;
    startXRef.current = e.clientX;
    startScroll.current = scrollable ? track.parentElement!.scrollLeft : 0;

    const rect = track.getBoundingClientRect();
    const pad = 3;
    const slotW = Math.max(1, (track.clientWidth - pad * 2) / count);
    const hitIdx = Math.max(0, Math.min(count - 1, Math.floor((e.clientX - rect.left - track.clientLeft - pad) / slotW)));
    startPosRef.current = hitIdx;
    xSpringRef.current?.tune({ stiffness: 520, damping: 36 });
    xSpringRef.current?.set(hitIdx);
    setLifted(true);
    liftSpringRef.current?.tune(SPRINGS.press);
    liftSpringRef.current?.set(1);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!draggingRef.current || pointerIdRef.current !== e.pointerId) return;
    const track = trackRef.current;
    if (!track) return;
    const dx = e.clientX - startXRef.current;
    if (Math.abs(dx) > 4) movedRef.current = true;
    const slotW = Math.max(1, (track.clientWidth - 6) / count);
    const viewport = track.parentElement!;
    const clientX = e.clientX;
    cancelAnimationFrame(scrollFrame.current);
    function follow() {
      if (scrollable && movedRef.current && viewport.scrollWidth > viewport.clientWidth) {
        const rect = viewport.getBoundingClientRect();
        const edge = Math.min(40, slotW / 3);
        const speed = Math.min(0, clientX - rect.left - edge) + Math.max(0, clientX - rect.right + edge);
        const before = viewport.scrollLeft;
        viewport.scrollLeft += Math.max(-12, Math.min(12, speed / 3));
        if (viewport.scrollLeft !== before) scrollFrame.current = requestAnimationFrame(follow);
      }
      const scroll = scrollable ? viewport.scrollLeft - startScroll.current : 0;
      xSpringRef.current?.set(rubberBand(startPosRef.current + (dx + scroll) / slotW));
    }
    follow();
  };

  const finishDrag = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!draggingRef.current || pointerIdRef.current !== e.pointerId) return;
    draggingRef.current = false;
    cancelAnimationFrame(scrollFrame.current);
    pointerIdRef.current = null;
    if (scrollable && e.type !== 'pointerup') {
      e.currentTarget.parentElement!.scrollLeft = startScroll.current;
    }
    const slot = (e.currentTarget.clientWidth - 6) / count;
    const scroll = scrollable ? e.currentTarget.parentElement!.scrollLeft - startScroll.current : 0;
    const distance = movedRef.current ? (e.clientX - startXRef.current + scroll) / slot : 0;
    const nextIdx = e.type !== 'pointerup' ? valueRef.current
      : Math.max(0, Math.min(count - 1, Math.round(startPosRef.current + distance)));

    liftSpringRef.current?.tune({ stiffness: 360, damping: 32 });
    liftSpringRef.current?.set(0);
    xSpringRef.current?.tune({ stiffness: 300, damping: 24 });
    xSpringRef.current?.set(nextIdx);
    if (nextIdx !== valueRef.current) {
      onChangeRef.current?.(nextIdx);
    }
  };

  return (
    <div
      ref={trackRef}
      role="tablist"
      aria-label={ariaLabel}
      className={['pure-liquid-seg', lifted ? 'is-lifted' : '', className].filter(Boolean).join(' ')}
      style={style}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={finishDrag}
      onPointerCancel={finishDrag}
      onLostPointerCapture={finishDrag}
    >
      <div className="pure-liquid-seg__items">
        {options.map((label, idx) => (
          <button
            key={idx}
            type="button"
            role="tab"
            id={tabIds?.[idx]}
            aria-controls={controls}
            aria-selected={idx === safeValue}
            tabIndex={idx === safeValue ? 0 : -1}
            className={['pure-liquid-seg__btn', idx === safeValue ? 'is-active' : ''].filter(Boolean).join(' ')}
            onKeyDown={(e) => {
              if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
              e.preventDefault();
              const next = (idx + (e.key === 'ArrowRight' ? 1 : -1) + count) % count;
              trackRef.current?.querySelectorAll('button')[next].focus();
              onChangeRef.current?.(next);
            }}
            onClick={e => { if (e.detail === 0) onChangeRef.current?.(idx); }}
          >
            {label}
          </button>
        ))}
      </div>
      <span ref={lensRef} className="pure-liquid-seg__lens" aria-hidden="true" />
    </div>
  );
}
