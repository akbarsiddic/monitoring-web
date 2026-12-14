import type { ReactNode } from 'react';

export default function Card({ children, className }: { children: ReactNode; className?: string }) {
    return (
        <div className={`rounded-xl border border-ink-700 bg-ink-850 p-4 sm:p-5 ${className ?? ''}`}>{children}</div>
    );
}
