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
});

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

it.each(['button', 'backdrop', 'Escape'])('gates %s on beforeClose and finishes only the dialog exit animation once', (source) => {
  vi.useFakeTimers();
  vi.stubGlobal('matchMedia', (query: string) => ({ matches: query.includes('no-preference') }));
  const beforeClose = vi.fn().mockReturnValueOnce(false).mockReturnValue(true);
  const onClose = vi.fn();
  act(() => root.render(
    <GlassModalDialog beforeClose={beforeClose} onClose={onClose}>
      <GlassModalCloseButton label="關閉" />
    </GlassModalDialog>,
  ));
  const dialog = document.querySelector('dialog')!;
  dialog.getAnimations = () => [];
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
  vi.advanceTimersByTime(160);
  expect(onClose).not.toHaveBeenCalled();
  dialog.dispatchEvent(end('maple-glass-exit'));
  expect(onClose).toHaveBeenCalledOnce();
  vi.advanceTimersByTime(100);
  expect(onClose).toHaveBeenCalledOnce();
});

it('cancels a pending exit on external close and falls back to the timer if animationend is missing', () => {
  vi.useFakeTimers();
  vi.stubGlobal('matchMedia', () => ({ matches: true }));
  const onClose = vi.fn();
  const render = (open: boolean) => act(() => root.render(
    <GlassModalDialog open={open} onClose={onClose}>工具</GlassModalDialog>,
  ));
  render(true);
  const dialog = document.querySelector('dialog')!;
  dialog.getAnimations = () => [];
  dialog.click();
  render(false);
  render(true);
  expect(dialog.dataset.closing).toBeUndefined();
  vi.advanceTimersByTime(180);
  expect(onClose).not.toHaveBeenCalled();
  dialog.click();
  vi.advanceTimersByTime(179);
  expect(onClose).not.toHaveBeenCalled();
  vi.advanceTimersByTime(1);
  expect(onClose).toHaveBeenCalledOnce();
});

it('closes immediately when reduced motion is enabled even with animation support', () => {
  vi.stubGlobal('matchMedia', (query: string) => ({ matches: query.includes(': reduce') }));
  const onClose = vi.fn();
  act(() => root.render(<GlassModalDialog onClose={onClose}>工具</GlassModalDialog>));
  const dialog = document.querySelector('dialog')!;
  dialog.getAnimations = () => [];
  dialog.click();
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
