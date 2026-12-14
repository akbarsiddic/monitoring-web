import { Link } from '@inertiajs/react';
import type { DeviceLive, DeviceSummary, SeriesPoint } from '../types';
import LiveValue from './LiveValue';
import Sparkline from './Sparkline';
import StatusBadge from './StatusBadge';

interface Props {
    device: DeviceSummary;
    live?: DeviceLive | null;
    sparkline?: SeriesPoint[];
}

export default function DeviceCard({ device, live, sparkline }: Props) {
    const status = live?.status ?? device.status;
    const keyTags = [...device.tags]
        .filter((tag) => !tag.hidden)
        .sort((a, b) => a.sort - b.sort)
        .slice(0, 4);

    return (
        <Link
            href={`/devices/${device.id}`}
            className="group flex flex-col gap-3 rounded-xl border border-ink-700 bg-ink-850 p-4 transition-colors hover:border-cyan-500/40 hover:bg-ink-800"
        >
            <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                    <h3 className="truncate text-sm font-semibold text-gray-100">{device.name}</h3>
                    <p className="mt-0.5 truncate font-mono text-xs text-gray-500">{device.key}</p>
                </div>
                <StatusBadge status={status} />
            </div>

            {keyTags.length > 0 ? (
                <div className="grid grid-cols-2 gap-x-3 gap-y-1.5">
                    {keyTags.map((tag) => (
                        <div key={tag.id} className="flex min-w-0 flex-col">
                            <span className="truncate text-[11px] text-gray-500">{tag.name}</span>
                            <LiveValue
                                value={live?.tags[tag.key]}
                                unit={tag.unit}
                                decimals={tag.decimals}
                                className="font-mono text-sm tabular-nums text-gray-100"
                            />
                        </div>
                    ))}
                </div>
            ) : (
                <p className="text-xs text-gray-600">No tags configured</p>
            )}

            <Sparkline data={sparkline ?? []} height={40} />
        </Link>
    );
}
