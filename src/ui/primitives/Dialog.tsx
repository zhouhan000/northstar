import {
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
  type RefObject,
} from 'react';
import { Button } from './controls';

const focusable = 'button, a, input, select, textarea, [tabindex], summary';

interface DialogProps {
  title: string;
  children: ReactNode;
  onClose: () => void;
  dirty?: boolean;
  busy?: boolean;
  footer?: ReactNode | ((requestClose: () => void) => ReactNode);
  returnFocusTo?: RefObject<HTMLElement | null>;
  submitFormId?: string;
}

export function Dialog({
  title,
  children,
  onClose,
  dirty = false,
  busy = false,
  footer,
  returnFocusTo,
  submitFormId,
}: DialogProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const returnFocus = useRef<HTMLElement | null>(null);
  const confirmButton = useRef<HTMLDivElement>(null);
  const [confirmingExit, setConfirmingExit] = useState(false);
  const label = useId();
  useLayoutEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    returnFocus.current =
      returnFocusTo?.current ??
      (document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null);
    dialog.showModal();
    const first =
      dialog.querySelector<HTMLElement>('[data-autofocus]') ??
      dialog.querySelector<HTMLElement>('h2');
    first?.focus({ preventScroll: true });
    return () => {
      dialog.close();
      const opener = returnFocus.current;
      if (opener?.isConnected) opener.focus();
    };
  }, [returnFocusTo]);
  useLayoutEffect(() => {
    if (confirmingExit) confirmButton.current?.querySelector('button')?.focus();
  }, [confirmingExit]);

  function requestClose() {
    if (busy) return;
    if (dirty) setConfirmingExit(true);
    else onClose();
  }

  function trap(event: KeyboardEvent<HTMLDialogElement>) {
    if ((event.target as HTMLElement).closest('dialog') !== event.currentTarget)
      return;
    if (
      submitFormId &&
      !busy &&
      !confirmingExit &&
      event.key === 'Enter' &&
      !event.nativeEvent.isComposing &&
      (event.ctrlKey || event.metaKey)
    ) {
      event.preventDefault();
      const form = document.getElementById(submitFormId);
      if (form instanceof HTMLFormElement) form.requestSubmit();
    }
    if (event.key !== 'Tab') return;
    const items = [
      ...event.currentTarget.querySelectorAll<HTMLElement>(focusable),
    ].filter(
      (item) =>
        !item.closest('[hidden]') &&
        !item.matches(':disabled, input[type="hidden"], a:not([href])') &&
        (item.tabIndex >= 0 || item.tagName === 'SUMMARY') &&
        (item.getClientRects().length > 0 ||
          event.currentTarget.getClientRects().length === 0),
    );
    const first = items[0];
    const last = items.at(-1);
    if (!first || !last) return;
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  }

  return (
    <dialog
      ref={ref}
      className="dialog"
      aria-labelledby={label}
      onCancel={(event) => {
        event.stopPropagation();
        event.preventDefault();
        requestClose();
      }}
      onKeyDown={trap}
      onPointerDown={(event) => {
        if (event.target === event.currentTarget) requestClose();
      }}
    >
      <div className="dialog__surface">
        <div className="dialog__handle" aria-hidden="true" />
        <header className="dialog__header">
          <h2 id={label} tabIndex={-1}>
            {title}
          </h2>
          <Button
            variant="text"
            onClick={requestClose}
            disabledReason={busy ? '正在处理' : undefined}
          >
            关闭
          </Button>
        </header>
        <div className="dialog__body" hidden={confirmingExit}>
          {children}
        </div>
        {footer && !confirmingExit && (
          <footer className="dialog__footer">
            {typeof footer === 'function' ? footer(requestClose) : footer}
          </footer>
        )}
        {confirmingExit && (
          <div className="dialog__body stack" ref={confirmButton}>
            <p>放弃未提交的修改？</p>
            <div className="actions">
              <Button
                variant="secondary"
                onClick={() => {
                  setConfirmingExit(false);
                  requestAnimationFrame(() => {
                    const target =
                      ref.current?.querySelector<HTMLElement>(
                        '[data-autofocus]',
                      ) ?? ref.current?.querySelector<HTMLElement>('h2');
                    target?.focus({ preventScroll: true });
                  });
                }}
              >
                继续编辑
              </Button>
              <Button variant="confirm-danger" onClick={onClose}>
                放弃修改
              </Button>
            </div>
          </div>
        )}
      </div>
    </dialog>
  );
}

export const Sheet = Dialog;
