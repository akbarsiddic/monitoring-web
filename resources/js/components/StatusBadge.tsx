import type { ReactElement } from 'react';
import type { DeviceStatus, SampleStatus } from '../types';

type BadgeStatus = SampleStatus | DeviceStatus;

interface Meta {
    label: string;
    classes: string;
    icon: ReactElement;
}

const GOOD_ICON = (
    <svg viewBox="0 0 20 20" fill="currentColor" className="h-3.5 w-3.5" aria-hidden="true">
        <path
            fillRule="evenodd"
            d="M10 18a8 8 0 1 0 0-16 8 8 0 0 0 0 16Zm3.707-9.293a1 1 0 0 0-1.414-1.414L9 10.586 7.707 9.293a1 1 0 0 0-1.414 1.414l2 2a1 1 0 0 0 1.414 0l4-4Z"
            clipRule="evenodd"
        />
    </svg>
);

const STALE_ICON = (
    <svg viewBox="0 0 20 20" fill="currentColor" className="h-3.5 w-3.5" aria-hidden="true">
        <path
            fillRule="evenodd"
            d="M10 18a8 8 0 1 0 0-16 8 8 0 0 0 0 16Zm1-12a1 1 0 1 0-2 0v4a1 1 0 0 0 .293.707l2.828 2.829a1 1 0 1 0 1.415-1.415L11 9.586V6Z"
            clipRule="evenodd"
        />
    </svg>
);

const OFF_ICON = (
    <svg viewBox="0 0 20 20" fill="currentColor" className="h-3.5 w-3.5" aria-hidden="true">
        <path
            fillRule="evenodd"
            d="M10 18a8 8 0 1 0 0-16 8 8 0 0 0 0 16ZM8.707 7.293a1 1 0 0 0-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 1 0 1.414 1.414L10 11.414l1.293 1.293a1 1 0 0 0 1.414-1.414L11.414 10l1.293-1.293a1 1 0 0 0-1.414-1.414L10 8.586 8.707 7.293Z"
            clipRule="evenodd"
        />
    </svg>
);

const BAD_ICON = (
    <svg viewBox="0 0 20 20" fill="currentColor" className="h-3.5 w-3.5" aria-hidden="true">
        <path
            fillRule="evenodd"
            d="M8.485 2.495c.673-1.167 2.357-1.167 3.03 0l6.28 10.875c.673 1.167-.17 2.625-1.516 2.625H3.72c-1.347 0-2.189-1.458-1.515-2.625L8.485 2.495ZM10 6a1 1 0 0 1 1 1v3a1 1 0 1 1-2 0V7a1 1 0 0 1 1-1Zm0 8a1 1 0 1 0 0 2 1 1 0 0 0 0-2Z"
            clipRule="evenodd"
        />
    </svg>
);

const UNCERTAIN_ICON = (
    <svg viewBox="0 0 20 20" fill="currentColor" className="h-3.5 w-3.5" aria-hidden="true">
        <path
            fillRule="evenodd"
            d="M18 10a8 8 0 1 1-16 0 8 8 0 0 1 16 0ZM8.94 6.94a.75.75 0 1 1 1.061 1.061 3 3 0 1 0 3.021 5.01 1 1 0 1 1-1.031 1.716 5 5 0 1 1-3.051-7.787Z"
            clipRule="evenodd"
        />
    </svg>
);

const META: Record<BadgeStatus, Meta> = {
    GOOD: {
        label: 'Good',
        classes: 'bg-good/10 text-good ring-good/30',
        icon: GOOD_ICON,
    },
    online: {
        label: 'Online',
        classes: 'bg-good/10 text-good ring-good/30',
        icon: GOOD_ICON,
    },
    STALE: {
        label: 'Stale',
        classes: 'bg-stale/10 text-stale ring-stale/30',
        icon: STALE_ICON,
    },
    stale: {
        label: 'Stale',
        classes: 'bg-stale/10 text-stale ring-stale/30',
        icon: STALE_ICON,
    },
    OFFLINE: {
        label: 'Offline',
        classes: 'bg-offline/10 text-offline ring-offline/30',
        icon: OFF_ICON,
    },
    offline: {
        label: 'Offline',
        classes: 'bg-offline/10 text-offline ring-offline/30',
        icon: OFF_ICON,
    },
    BAD: {
        label: 'Bad',
        classes: 'bg-bad/10 text-bad ring-bad/30',
        icon: BAD_ICON,
    },
    UNCERTAIN: {
        label: 'Uncertain',
        classes: 'bg-uncertain/10 text-uncertain ring-uncertain/30',
        icon: UNCERTAIN_ICON,
    },
};

export default function StatusBadge({ status, className }: { status: BadgeStatus; className?: string }) {
    const meta = META[status] ?? META.UNCERTAIN;
    return (
        <span
            className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset ${meta.classes} ${
                className ?? ''
            }`}
        >
            {meta.icon}
            {meta.label}
        </span>
    );
}
