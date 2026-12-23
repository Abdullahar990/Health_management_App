import { CircleAlert, Moon } from 'lucide-react';

// The solid message used for empty, error and asleep states.
export function Note({ role, title, icon: Icon, children }) {
    return (
        <div className="note" role={role}>
            {Icon && <Icon className="icon" aria-hidden="true" />}
            <div>
                {title && <strong>{title}</strong>}
                {children}
            </div>
        </div>
    );
}

export const ErrorNote = ({ children }) => <Note role="alert" icon={CircleAlert}>{children}</Note>;
export const AsleepNote = ({ children }) => <Note role="status" icon={Moon}>{children}</Note>;

export function Skeleton({ label, count = 3 }) {
    return (
        <div className="grid" role="status">
            <span className="sr-only">{label}</span>
            {Array.from({ length: count }, (_, i) => <div key={i} className="skeleton" aria-hidden="true" />)}
        </div>
    );
}
