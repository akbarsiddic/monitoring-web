import type { AlarmSeverity } from '../types';

interface Meta {
    label: string;
    classes: string;
}

const META: Record<AlarmSeverity, Meta> = {
    info: { label: 'Info', classes: 'bg-sky-500/10 text-sky-300 ring-sky-500/30' },
    warning: { label: 'Warning', classes: 'bg-amber-500/10 text-amber-300 ring-amber-500/30' },
    critical: { label: 'Critical', classes: 'bg-red-500/10 text-red-300 ring-red-500/30' },
};

function SeverityIcon({ severity }: { severity: AlarmSeverity }) {
    if (severity === 'critical') {
        return (
            <svg viewBox="0 0 20 20" fill="currentColor" className="h-3.5 w-3.5" aria-hidden="true">
                <path
                    fillRule="evenodd"
                    d="M8.485 2.495c.673-1.167 2.357-1.167 3.03 0l6.28 10.875c.673 1.167-.17 2.625-1.516 2.625H3.72c-1.347 0-2.189-1.458-1.515-2.625L8.485 2.495ZM10 6a1 1 0 0 1 1 1v3a1 1 0 1 1-2 0V7a1 1 0 0 1 1-1Zm0 8a1 1 0 1 0 0 2 1 1 0 0 0 0-2Z"
                    clipRule="evenodd"
                />
            </svg>
        );
    }
    if (severity === 'warning') {
        return (
            <svg viewBox="0 0 20 20" fill="currentColor" className="h-3.5 w-3.5" aria-hidden="true">
                <path
                    fillRule="evenodd"
                    d="M8.485 2.495c.673-1.167 2.357-1.167 3.03 0l6.28 10.875c.673 1.167-.17 2.625-1.516 2.625H3.72c-1.347 0-2.189-1.458-1.515-2.625L8.485 2.495ZM10 6a1 1 0 0 1 1 1v3a1 1 0 1 1-2 0V7a1 1 0 0 1 1-1Zm0 8a1 1 0 1 0 0 2 1 1 0 0 0 0-2Z"
                    clipRule="evenodd"
                />
            </svg>
        );
    }
    return (
        <svg viewBox="0 0 20 20" fill="currentColor" className="h-3.5 w-3.5" aria-hidden="true">
            <path
                fillRule="evenodd"
                d="M18 10a8 8 0 1 1-16 0 8 8 0 0 1 16 0Zm-7-4a1 1 0 1 1 2 0 1 1 0 0 1-2 0ZM9 9a1 1 0 0 0 0 2h1v3a1 1 0 0 0 2 0V9a1 1 0 0 0-1-1H9Z"
                clipRule="evenodd"
            />
        </svg>
    );
}

export default function AlarmBadge({
    severity,
    count,
    className,
}: {
    severity: AlarmSeverity;
    count?: number;
    className?: string;
}) {
    const meta = META[severity] ?? META.info;
    return (
        <span
            className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset ${meta.classes} ${
                className ?? ''
            }`}
        >
            <SeverityIcon severity={severity} />
            {count !== undefined ? (
                <span>
                    {count} {meta.label}
                </span>
            ) : (
                meta.label
            )}
        </span>
    );
}
