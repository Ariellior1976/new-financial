import { useEffect, type RefObject } from 'react';

/**
 * Close a dialog on Escape, but only when it is the topmost .modal-overlay
 * (the full chart and the AI profile can open on top of the security card).
 * Bubble phase on purpose: glossary popovers and the glossary panel catch Escape
 * in the capture phase and stop it, so one press closes only the popover.
 */
export function useEscapeClose(overlayRef: RefObject<HTMLElement | null>, onClose: () => void, active = true) {
  useEffect(() => {
    if (!active) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      const overlays = document.querySelectorAll('.modal-overlay');
      if (overlays[overlays.length - 1] !== overlayRef.current) return;
      onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [overlayRef, onClose, active]);
}
