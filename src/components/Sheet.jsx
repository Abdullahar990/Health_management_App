'use client';
import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';

// A modal <dialog>: the browser traps focus in it. It is open for as long as it is mounted.
export default function Sheet({ title, onClose, children }) {
    const ref = useRef(null);
    const titleId = useId();
    const closing = useRef(false);
    // Only a press that begins outside closes: selecting text may end outside, and the sheet has a rim.
    const outside = useRef(false);
    // Once only: Chrome can fire both `cancel` and `close` for one Esc, which would go back twice.
    const close = () => {
        if (closing.current) return;
        closing.current = true;
        onClose();
    };

    useLayoutEffect(() => {
        const dialog = ref.current;
        const opener = document.activeElement;
        dialog.showModal();
        // React's autoFocus runs before the dialog is open, so it is done here.
        // On the title, so a screen reader says where you are and no button gets a ring after a click.
        (dialog.querySelector('[data-focus]') ?? dialog.querySelector('h2')).focus();
        return () => {
            dialog.close();
            if (opener?.isConnected) opener.focus({ preventScroll: true });
            // The database can fall asleep meanwhile, and a button that is off takes no focus.
            if (document.activeElement !== opener) {
                const heading = document.querySelector('main h1');
                heading?.setAttribute('tabindex', '-1');
                heading?.focus({ preventScroll: true });
            }
        };
    }, []);

    // A new step (hotel to confirm) removes the button that had focus.
    useEffect(() => {
        const dialog = ref.current;
        if (!dialog.contains(document.activeElement)) dialog.querySelector('h2').focus();
    }, [title]);

    return (
        <dialog ref={ref} className="sheet glass" data-refract aria-labelledby={titleId}
            onCancel={(e) => { e.preventDefault(); close(); }}
            onClose={(e) => { if (!e.currentTarget.open && e.currentTarget.isConnected) close(); }}
            onPointerDown={(e) => {
              const r = e.currentTarget.getBoundingClientRect();
              outside.current = e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
            }}
            onClick={(e) => { if (outside.current && e.target === e.currentTarget) close(); }}>
            <div className="sheet-scroll">
                <div className="sheet-head">
                    <h2 id={titleId} tabIndex={-1}>{title}</h2>
                    <button type="button" className="icon-btn" aria-label="Close" onClick={close}><X className="icon" aria-hidden="true" /></button>
                </div>
                {children}
            </div>
        </dialog>
    );
}

export function ConfirmSheet({ title, children, action, onConfirm, onClose }) {
    const [busy, setBusy] = useState(false);
    const confirm = async () => {
        setBusy(true);
        await onConfirm();
    };
    return (
        <Sheet title={title} onClose={onClose}>
            <div className="sheet-copy">{children}</div>
            <div className="sheet-actions">
                <button type="button" className="btn btn-plain" data-focus onClick={onClose}>Keep it</button>
                <button type="button" className="btn btn-primary" disabled={busy} onClick={confirm}>{action}</button>
            </div>
        </Sheet>
    );
}
