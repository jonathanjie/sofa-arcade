import { createPortal } from "react-dom";
import { useLayoutEffect, useRef, type ReactNode } from "react";

interface Props {
  label: string;
  className: string;
  onClose: () => void;
  children: ReactNode;
}

/** Native modality keeps keyboard and touch interaction inside the active tool. */
export function DeskDialog({ label, className, onClose, children }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    // A modal makes the desk inert, but a swipe at either end of the paper
    // can still scroll the page behind it on a phone.
    const { documentElement, body, activeElement } = dialog.ownerDocument;
    const rootOverflow = documentElement.style.overflow;
    const bodyOverflow = body.style.overflow;
    documentElement.style.overflow = body.style.overflow = "hidden";
    dialog.showModal();
    return () => {
      dialog.close();
      documentElement.style.overflow = rootOverflow;
      body.style.overflow = bodyOverflow;
      // React may have detached the dialog before the browser can restore focus.
      if (activeElement instanceof HTMLElement) activeElement.focus({ preventScroll: true });
    };
  }, []);

  return createPortal(
    <dialog
      ref={ref}
      aria-label={label}
      className={className}
      onCancel={event => { event.preventDefault(); onClose(); }}
      onClick={event => {
        if (event.target !== event.currentTarget) return;
        const { top, right, bottom, left } = event.currentTarget.getBoundingClientRect();
        if (event.clientX < left || event.clientX > right || event.clientY < top || event.clientY > bottom) onClose();
      }}
    >
      {children}
    </dialog>, document.body
  );
}
