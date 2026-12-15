import { DeviceStatusBadge } from './StatusBadge';
import { formatAbsoluteJakarta, formatRelative } from '../lib/format';
import type { DeviceStatus } from '../types';

export default function DeviceMeta({
    status,
    driver,
    transport,
    pollIntervalMs,
    lastSeen,
}: {
    status: DeviceStatus;
    driver: string;
    transport: string;
    pollIntervalMs: number;
    lastSeen: string | null;
}) {
    return (
        <div className="mb-6 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
            <DeviceStatusBadge status={status} />
            <span className="font-mono text-xs text-muted-foreground">{driver}</span>
            <span className="font-mono text-xs text-muted-foreground">{transport}</span>
            <span className="text-xs text-muted-foreground">poll {pollIntervalMs} ms</span>
            <span className="text-xs text-muted-foreground" title={formatAbsoluteJakarta(lastSeen)}>
                last seen {lastSeen ? formatRelative(lastSeen) : '—'}
            </span>
        </div>
    );
}
