'use client';
import { createContext, useCallback, useContext, useEffect, useState } from 'react';

const ToastContext = createContext(null);
export const useToast = () => useContext(ToastContext);

export default function ToastProvider({ children }) {
    const [state, setState] = useState({ message: '', open: false });
    const toast = useCallback((message) => setState({ message, open: true }), []);
    useEffect(() => {
        if (!state.open) return;
        const timer = setTimeout(() => setState((old) => ({ ...old, open: false })), 3200);
        return () => clearTimeout(timer);
    }, [state]);
    return (
        <ToastContext.Provider value={toast}>
            {children}
            <div className="toast glass" role="status" hidden={!state.open}>{state.message}</div>
        </ToastContext.Provider>
    );
}
