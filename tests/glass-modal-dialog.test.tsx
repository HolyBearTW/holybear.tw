// @vitest-environment jsdom
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { renderToString } from 'react-dom/server';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { getBackdropActivity, subscribeBackdropActivity } from '../.vitepress/theme/background/backdropThrottle';
import GlassModalDialog, { GlassModalCloseButton } from '../.vitepress/theme/maplestory/components/GlassModalDialog';

let root: Root;
beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  root = createRoot(document.createElement('div'));
});

afterEach(() => {
  act(() => root.unmount());
  vi.useRealTimers();
  vi.unstubAllGlobals();
  document.documentElement.classList.remove('holy-bear-constrained-device');
});

function mountWithMotion(sourceRef?: React.RefObject<HTMLElement | null>, variant: 'tool' | 'sheet' = 'tool') {
  vi.useFakeTimers();
  const beforeClose = vi.fn(() => true);
  const onClose = vi.fn();
  const render = (open: boolean) => act(() => root.render(
    <GlassModalDialog open={open} sourceRef={sourceRef} variant={variant} beforeClose={beforeClose} onClose={onClose}>
      <GlassModalCloseButton label="關閉" />
    </GlassModalDialog>,
  ));
  render(false);
  const dialog = document.querySelector('dialog')!;
  const enter = { cancel: vi.fn(), onfinish: vi.fn() };
  const exit = { cancel: vi.fn(), onfinish: vi.fn() };
  dialog.animate = vi.fn().mockReturnValueOnce(enter).mockReturnValue(exit);
  dialog.getBoundingClientRect = () => new DOMRect(200, 100, 800, 500);
  render(true);
  return { dialog, enter, exit, beforeClose, onClose, render };
}

it('renders nothing on the server without a document', () => {
  vi.stubGlobal('document', undefined);
  expect(renderToString(<GlassModalDialog onClose={vi.fn()}>工具</GlassModalDialog>)).toBe('');
});

it('opens a body portal by default and supplies the label, width and custom classes without showModal', () => {
  act(() => root.render(
    <GlassModalDialog onClose={vi.fn()} ariaLabelledBy="tool-title" maxWidth="72rem"
      dialogClassName="tool-dialog" panelClassName="tool-panel" bodyClassName="tool-body">
      <h2 id="tool-title">工具</h2>
    </GlassModalDialog>,
  ));
  const dialog = document.querySelector<HTMLDialogElement>('body > dialog.maple-glass-dialog.tool-dialog')!;
  expect(dialog.open).toBe(true);
  expect(dialog.dataset.variant).toBe('tool');
  expect(dialog.getAttribute('aria-labelledby')).toBe('tool-title');
  expect(dialog.style.getPropertyValue('--maple-dialog-max')).toBe('72rem');
  expect(dialog.querySelector('.tool-panel > .tool-body > #tool-title')?.textContent).toBe('工具');
});

it('uses the native modal lifecycle, preserves mounted inputs and closes on unmount', () => {
  const onClose = vi.fn();
  const render = (open: boolean) => act(() => root.render(
    <GlassModalDialog open={open} variant="sheet" ariaLabel="角色" onClose={onClose}>
      <input />
    </GlassModalDialog>,
  ));
  render(false);
  const dialog = document.querySelector('dialog')!;
  expect(dialog.open).toBe(false);
  expect(dialog.dataset.variant).toBe('sheet');
  expect(dialog.getAttribute('aria-label')).toBe('角色');
  dialog.showModal = vi.fn(() => { dialog.open = true; });
  dialog.close = vi.fn(() => { dialog.open = false; });

  render(true);
  dialog.querySelector('input')!.value = '英雄';
  render(true);
  expect(dialog.showModal).toHaveBeenCalledOnce();
  render(false);
  expect(dialog.close).toHaveBeenCalledOnce();
  render(true);
  expect(dialog.showModal).toHaveBeenCalledTimes(2);
  expect(document.querySelector<HTMLInputElement>('dialog input')?.value).toBe('英雄');
  act(() => root.render(null));
  expect(dialog.close).toHaveBeenCalledTimes(2);
  expect(document.querySelector('dialog')).toBeNull();
  expect(onClose).not.toHaveBeenCalled();
});

it('checks beforeClose for both Escape and backdrop clicks, ignoring clicks inside the panel', () => {
  const beforeClose = vi.fn(() => false);
  const onClose = vi.fn();
  act(() => root.render(
    <GlassModalDialog beforeClose={beforeClose} onClose={onClose}>
      <button type="button">儲存</button>
    </GlassModalDialog>,
  ));
  const dialog = document.querySelector('dialog')!;
  dialog.querySelector('button')!.click();
  dialog.querySelector<HTMLElement>('.maple-glass-panel')!.click();
  expect(beforeClose).not.toHaveBeenCalled();

  const cancel = new Event('cancel', { cancelable: true });
  dialog.dispatchEvent(cancel);
  expect(cancel.defaultPrevented).toBe(true);
  dialog.click();
  expect(beforeClose).toHaveBeenCalledTimes(2);
  expect(onClose).not.toHaveBeenCalled();
  expect(dialog.open).toBe(true);

  beforeClose.mockReturnValue(true);
  dialog.click();
  expect(onClose).toHaveBeenCalledOnce();
  dialog.dispatchEvent(new Event('cancel', { cancelable: true }));
  expect(onClose).toHaveBeenCalledTimes(2);
});

it('waits for layout, expands from the source and closes back to its current bounds only after approval', () => {
  const source = document.createElement('button');
  source.getBoundingClientRect = () => new DOMRect(20, 50, 160, 50);
  const { dialog, enter, exit, beforeClose, onClose } = mountWithMotion({ current: source });
  expect(dialog.dataset.motion).toBe('pending');
  vi.advanceTimersToNextFrame();
  expect(dialog.animate).not.toHaveBeenCalled();
  vi.advanceTimersToNextFrame();
  expect(dialog.dataset.motion).toBe('flip');
  const expanded = { opacity: 1, transform: 'none' };
  expect(dialog.animate).toHaveBeenCalledWith([
    { opacity: 0, transform: 'translate(-500px,-275px) scale(0.2,0.1)' }, expanded,
  ], expect.objectContaining({ duration: 320, easing: 'cubic-bezier(.2, .82, .24, 1)' }));
  enter.onfinish();

  const close = dialog.querySelector('button')!;
  beforeClose.mockReturnValueOnce(false);
  close.click();
  expect(dialog.dataset.closing).toBeUndefined();
  expect(dialog.animate).toHaveBeenCalledOnce();
  expect(onClose).not.toHaveBeenCalled();

  source.getBoundingClientRect = () => new DOMRect(40, 80, 160, 50);
  close.click();
  expect(dialog.dataset.closing).toBe('true');
  expect(dialog.animate).toHaveBeenLastCalledWith([
    expanded, { opacity: 0, transform: 'translate(-480px,-245px) scale(0.2,0.1)' },
  ], expect.objectContaining({ duration: 200, easing: 'ease-in' }));
  vi.advanceTimersByTime(200);
  expect(onClose).not.toHaveBeenCalled();
  exit.onfinish();
  expect(onClose).toHaveBeenCalledOnce();
  vi.advanceTimersByTime(60);
  expect(onClose).toHaveBeenCalledOnce();
});

it('cancels pending frames on external close and falls back to the timer for an interrupted FLIP', () => {
  const source = document.createElement('button');
  source.getBoundingClientRect = () => new DOMRect(30, 30, 100, 50);
  const { dialog, enter, exit, onClose, render } = mountWithMotion({ current: source });
  vi.advanceTimersToNextFrame();
  render(false);
  vi.advanceTimersToNextFrame();
  expect(dialog.animate).not.toHaveBeenCalled();
  expect(dialog.dataset.motion).toBeUndefined();
  render(true);
  vi.advanceTimersByTime(40);
  dialog.dispatchEvent(new Event('cancel', { cancelable: true }));
  expect(enter.cancel).toHaveBeenCalledOnce();
  expect(dialog.animate).toHaveBeenCalledTimes(2);
  vi.advanceTimersByTime(259);
  expect(onClose).not.toHaveBeenCalled();
  vi.advanceTimersByTime(1);
  expect(onClose).toHaveBeenCalledOnce();
  render(false);
  expect(exit.cancel).toHaveBeenCalledOnce();
});

it.each(['mobile', 'sheet', 'hidden'])('uses CSS for a %s dialog or source instead of FLIP', (mode) => {
  const source = document.createElement('button');
  source.getBoundingClientRect = () => new DOMRect(10, 20, mode === 'hidden' ? 0 : 120, 50);
  if (mode === 'mobile') vi.stubGlobal('innerWidth', 639);
  const { dialog, onClose } = mountWithMotion({ current: source }, mode === 'sheet' ? 'sheet' : 'tool');
  vi.advanceTimersByTime(40);
  expect(dialog.dataset.motion).toBe('css');
  dialog.click();
  expect(dialog.dataset.closing).toBe('true');
  expect(dialog.animate).not.toHaveBeenCalled();
  expect(onClose).not.toHaveBeenCalled();
});

it.each(['button', 'backdrop', 'Escape'])('gates %s on beforeClose and finishes only the dialog CSS exit once', (source) => {
  const { dialog, beforeClose, onClose } = mountWithMotion();
  vi.advanceTimersByTime(40);
  expect(dialog.dataset.motion).toBe('css');
  beforeClose.mockReturnValueOnce(false);
  const button = dialog.querySelector('button')!;
  const request = () => {
    if (source === 'button') button.click();
    else if (source === 'backdrop') dialog.click();
    else dialog.dispatchEvent(new Event('cancel', { cancelable: true }));
  };
  // React registers the WebKit event in JSDOM, which lacks window.AnimationEvent.
  const endType = 'AnimationEvent' in window ? 'animationend' : 'webkitAnimationEnd';
  const end = (animationName: string) => Object.assign(new Event(endType, { bubbles: true }), { animationName });

  request();
  expect(dialog.dataset.closing).toBeUndefined();
  expect(onClose).not.toHaveBeenCalled();
  request();
  expect(dialog.dataset.closing).toBe('true');
  expect(dialog.open).toBe(true);
  request();
  expect(beforeClose).toHaveBeenCalledTimes(2);
  button.dispatchEvent(end('maple-glass-exit'));
  dialog.dispatchEvent(end('maple-glass-enter'));
  dialog.dispatchEvent(end('maple-glass-backdrop-exit'));
  vi.advanceTimersByTime(200);
  expect(dialog.animate).not.toHaveBeenCalled();
  expect(onClose).not.toHaveBeenCalled();
  dialog.dispatchEvent(end('maple-glass-exit'));
  expect(onClose).toHaveBeenCalledOnce();
  vi.advanceTimersByTime(100);
  expect(onClose).toHaveBeenCalledOnce();
});

it('cancels a pending exit on external close and falls back to the timer if animationend is missing', () => {
  const { dialog, onClose, render } = mountWithMotion();
  vi.advanceTimersByTime(40);
  dialog.click();
  render(false);
  render(true);
  expect(dialog.dataset.closing).toBeUndefined();
  vi.advanceTimersByTime(260);
  expect(onClose).not.toHaveBeenCalled();
  dialog.click();
  vi.advanceTimersByTime(259);
  expect(onClose).not.toHaveBeenCalled();
  vi.advanceTimersByTime(1);
  expect(onClose).toHaveBeenCalledOnce();
});

it.each(['reduced', 'constrained'])('skips entry and closes immediately with %s motion', (mode) => {
  vi.stubGlobal('matchMedia', (query: string) => ({ matches: mode === 'reduced' && query.includes(': reduce') }));
  if (mode === 'constrained') document.documentElement.classList.add('holy-bear-constrained-device');
  const source = document.createElement('button');
  source.getBoundingClientRect = () => new DOMRect(30, 30, 100, 50);
  const { dialog, onClose } = mountWithMotion({ current: source });
  vi.advanceTimersByTime(40);
  expect(dialog.dataset.motion).toBeUndefined();
  dialog.click();
  expect(dialog.animate).not.toHaveBeenCalled();
  expect(dialog.dataset.closing).toBeUndefined();
  expect(onClose).toHaveBeenCalledOnce();
});

it('pauses the background only while open and resumes it even when the closed dialog stays mounted', async ({ onTestFinished }) => {
  onTestFinished(subscribeBackdropActivity(vi.fn()));
  function Tool() {
    const [open, setOpen] = React.useState(true);
    return <GlassModalDialog open={open} onClose={() => setOpen(false)}>工具</GlassModalDialog>;
  }
  await act(async () => root.render(<Tool />));
  expect(getBackdropActivity().paused).toBe(true);
  const dialog = document.querySelector('dialog')!;
  await act(async () => dialog.click());
  expect(dialog.isConnected).toBe(true);
  expect(dialog.open).toBe(false);
  expect(getBackdropActivity().paused).toBe(false);
});
