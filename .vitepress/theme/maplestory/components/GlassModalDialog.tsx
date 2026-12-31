import React, { useLayoutEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import './modals.css';

const GlassModalCloseContext = React.createContext<(() => void) | null>(null);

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
  open = true, onClose, beforeClose, ariaLabel, ariaLabelledBy, maxWidth,
  panelClassName = '', dialogClassName = '', bodyClassName = '', variant = 'tool', children,
}: GlassModalDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const closeTimer = useRef<number | undefined>(undefined);

  useLayoutEffect(() => {
    const dialog = dialogRef.current;
    if (!open || !dialog) return;

    if (dialog.showModal) dialog.showModal();
    else dialog.open = true;

    return () => {
      window.clearTimeout(closeTimer.current);
      closeTimer.current = undefined;
      delete dialog.dataset.closing;
      if (dialog.close) dialog.close();
      else dialog.open = false;
    };
  }, [open]);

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
    if (!dialog.getAnimations || !window.matchMedia?.('(prefers-reduced-motion: no-preference)').matches) {
      onClose();
      return;
    }

    dialog.dataset.closing = 'true';
    closeTimer.current = window.setTimeout(finishClose, 180);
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
