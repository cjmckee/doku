import type { ComponentChildren } from 'preact';
import { useEffect, useRef } from 'preact/hooks';

export const Art = ({ s, class: c }: { s: string; class?: string }) => <span class={'art ' + (c ?? '')} dangerouslySetInnerHTML={{ __html: s }} />;

/** A panel over the page. The page behind it can't be reached until it closes. */
export function Sheet({ label, close, children, class: c }: { label: string; close?: () => void; children: ComponentChildren; class?: string }) {
  const at = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const was = document.activeElement as HTMLElement | null; at.current?.focus({ preventScroll: true });
    return () => was?.focus?.({ preventScroll: true });
  }, []);
  const key = (e: KeyboardEvent) => {
    if (e.key === 'Escape') close?.();
    if (e.key !== 'Tab') return;
    const all = [...at.current!.querySelectorAll<HTMLElement>('button:not([tabindex="-1"]),a,textarea')], first = all[0], last = all.at(-1);
    if (e.shiftKey && (document.activeElement === first || document.activeElement === at.current)) { e.preventDefault(); last?.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first?.focus(); }
  };
  return <div class="shade" onClick={e => { if (e.target === e.currentTarget) close?.(); }}>
    <div class={'sheet ' + (c ?? '')} role="dialog" aria-modal="true" aria-label={label} tabIndex={-1} ref={at} onKeyDown={key}>{children}</div>
  </div>;
}
