import React, { useLayoutEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import './modals.css';

const GlassModalCloseContext = React.createContext<(() => void) | null>(null);
const EXIT_DURATION = 200;

function canAnimate(dialog: HTMLDialogElement) {
  return typeof dialog.animate === 'function' &&
    !document.documentElement.classList.contains('holy-bear-constrained-device') &&
    !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
}

function playMotion(dialog: HTMLDialogElement, source: HTMLElement | null | undefined, closing: boolean) {
  const button = window.innerWidth >= 640 && dialog.dataset.variant !== 'sheet' ? source : null;
  const from = button?.getBoundingClientRect();
  const box = from && dialog.getBoundingClientRect();
  if (!from?.width || !from.height || !box?.width || !box.height ||
      button?.checkVisibility?.({ opacityProperty: true, visibilityProperty: true }) === false) {
    dialog.dataset.motion = 'css';
    return null;
  }

  dialog.dataset.motion = 'flip';
  const dx = from.left + from.width / 2 - box.left - box.width / 2;
  const dy = from.top + from.height / 2 - box.top - box.height / 2;
  const transform = `translate(${dx}px,${dy}px) scale(${from.width / box.width},${from.height / box.height})`;
  const collapsed = { opacity: 0, transform };
  const expanded = { opacity: 1, transform: 'none' };
  return dialog.animate(closing ? [expanded, collapsed] : [collapsed, expanded], {
    duration: closing ? EXIT_DURATION : 320,
    easing: closing ? 'ease-in' : 'cubic-bezier(.2, .82, .24, 1)',
    fill: closing ? 'forwards' : 'backwards',
  });
}

export function useGlassModalClose() {
  return React.useContext(GlassModalCloseContext)!;
}

export function GlassModalCloseButton({ label, className = 'p-2', size = 20 }: {
  label: string;
  className?: string;
  size?: number;
}) {
  const requestClose = useGlassModalClose();
  return (
    <button type="button" data-no-glass="" className={`maple-ui-btn-close ${className}`} aria-label={label} onClick={requestClose}>
      <X size={size} aria-hidden="true" />
    </button>
  );
}

export interface GlassModalDialogProps {
  open?: boolean;
  sourceRef?: React.RefObject<HTMLElement | null>;
  onClose: () => void;
  beforeClose?: () => boolean;
  ariaLabel?: string;
  ariaLabelledBy?: string;
  maxWidth?: string;
  panelClassName?: string;
  dialogClassName?: string;
  bodyClassName?: string;
  variant?: 'tool' | 'sheet';
  children: React.ReactNode;
}

export function GlassModalDialog({
  open = true, sourceRef, onClose, beforeClose, ariaLabel, ariaLabelledBy, maxWidth,
  panelClassName = '', dialogClassName = '', bodyClassName = '', variant = 'tool', children,
}: GlassModalDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const motion = useRef<Animation | null>(null);
  const closeTimer = useRef<number | undefined>(undefined);

  useLayoutEffect(() => {
    const dialog = dialogRef.current;
    if (!open || !dialog) return;

    if (dialog.showModal) dialog.showModal();
    else dialog.open = true;

    let frame: number | undefined;
    if (canAnimate(dialog)) {
      // Give heavy tool content a layout frame before starting either animation clock.
      dialog.dataset.motion = 'pending';
      frame = window.requestAnimationFrame(() => {
        frame = window.requestAnimationFrame(() => {
          if (dialog.dataset.closing) return;
          motion.current = playMotion(dialog, sourceRef?.current, false);
          if (motion.current) motion.current.onfinish = () => { motion.current = null; };
        });
      });
    }

    return () => {
      if (frame !== undefined) window.cancelAnimationFrame(frame);
      motion.current?.cancel();
      motion.current = null;
      window.clearTimeout(closeTimer.current);
      closeTimer.current = undefined;
      delete dialog.dataset.closing;
      delete dialog.dataset.motion;
      if (dialog.close) dialog.close();
      else dialog.open = false;
    };
  }, [open, sourceRef]);

  if (typeof document === 'undefined') return null;

  const finishClose = () => {
    if (closeTimer.current === undefined) return;
    window.clearTimeout(closeTimer.current);
    closeTimer.current = undefined;
    onClose();
  };

  const requestClose = () => {
    const dialog = dialogRef.current!;
    if (dialog.dataset.closing || beforeClose?.() === false) return;
    if (!canAnimate(dialog)) {
      onClose();
      return;
    }

    motion.current?.cancel();
    dialog.dataset.closing = 'true';
    motion.current = playMotion(dialog, sourceRef?.current, true);
    if (motion.current) motion.current.onfinish = finishClose;
    closeTimer.current = window.setTimeout(finishClose, EXIT_DURATION + 60);
  };

  return createPortal(
    <dialog
      ref={dialogRef}
      className={`maple-ui-modal maple-glass-dialog ${dialogClassName}`.trim()}
      data-no-glass=""
      data-variant={variant}
      style={{ '--maple-dialog-max': maxWidth } as React.CSSProperties}
      aria-label={ariaLabel}
      aria-labelledby={ariaLabelledBy}
      aria-modal="true"
      onAnimationEnd={event => {
        if (event.target === event.currentTarget && event.animationName === 'maple-glass-exit') finishClose();
      }}
      onCancel={event => {
        event.preventDefault();
        requestClose();
      }}
      onClick={event => {
        if (event.target === event.currentTarget) requestClose();
      }}
    >
      <GlassModalCloseContext.Provider value={requestClose}>
        <div className={`maple-glass-panel ${panelClassName}`.trim()}>
          <div className={`maple-glass-body ${bodyClassName}`.trim()}>{children}</div>
        </div>
      </GlassModalCloseContext.Provider>
    </dialog>,
    document.body,
  );
}

export default GlassModalDialog;
