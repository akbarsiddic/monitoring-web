import { CircleDashed, CircleHelp, CircleX, Clock3, WifiOff, CheckCircle2 } from 'lucide-react';
import type { SampleStatus } from '../types';
import { Badge } from './ui/badge';

const META: Record<
    SampleStatus,
    { label: string; variant: 'success' | 'warning' | 'destructive' | 'muted'; Icon: typeof CheckCircle2 }
> = {
    GOOD: { label: 'Good', variant: 'success', Icon: CheckCircle2 },
    STALE: { label: 'Stale', variant: 'warning', Icon: Clock3 },
    OFFLINE: { label: 'Offline', variant: 'destructive', Icon: WifiOff },
    BAD: { label: 'Bad', variant: 'destructive', Icon: CircleX },
    UNCERTAIN: { label: 'Uncertain', variant: 'muted', Icon: CircleHelp },
};

export default function StatusBadge({ status, title }: { status: SampleStatus; title?: string }) {
    const meta = META[status] ?? { label: status, variant: 'muted' as const, Icon: CircleDashed };
    const { Icon } = meta;

    return (
        <Badge variant={meta.variant} title={title}>
            <Icon />
            {meta.label}
        </Badge>
    );
}

export function DeviceStatusBadge({ status }: { status: 'online' | 'stale' | 'offline' }) {
    const map = {
        online: { label: 'Online', variant: 'success' as const, Icon: CheckCircle2 },
        stale: { label: 'Stale', variant: 'warning' as const, Icon: Clock3 },
        offline: { label: 'Offline', variant: 'destructive' as const, Icon: WifiOff },
    } as const;
    const meta = map[status] ?? map.offline;
    const { Icon } = meta;

    return (
        <Badge variant={meta.variant}>
            <Icon />
            {meta.label}
        </Badge>
    );
}
