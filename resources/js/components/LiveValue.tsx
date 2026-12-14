import type { LiveValue as LiveValueData, SampleStatus } from '../types';
import { formatNumber } from '../lib/format';

interface Props {
    value?: LiveValueData | null;
    unit?: string;
    decimals?: number;
    className?: string;
}

function reason(status: SampleStatus): string {
    switch (status) {
        case 'STALE':
            return 'Stale — value has not updated recently';
        case 'OFFLINE':
            return 'Offline — device is not reporting';
        case 'BAD':
            return 'Bad — value outside min/max or scaling failed';
        case 'UNCERTAIN':
            return 'Uncertain — read could not be verified';
        case 'GOOD':
            return 'Good';
    }
}

export default function LiveValue({ value, unit, decimals = 1, className }: Props) {
    if (!value || value.s !== 'GOOD' || typeof value.v !== 'number' || !Number.isFinite(value.v)) {
        const status: SampleStatus = value?.s ?? 'OFFLINE';
        return (
            <span className={className ?? ''} title={reason(status)} aria-label={reason(status)}>
                <span aria-hidden="true">—</span>
            </span>
        );
    }

    const number = formatNumber(value.v, decimals);

    return (
        <span className={className ?? ''}>
            {number}
            {unit ? <span className="ml-1 text-xs opacity-60">{unit}</span> : null}
        </span>
    );
}
