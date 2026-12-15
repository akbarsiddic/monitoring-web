import { Link } from '@inertiajs/react';
import { ArrowUpRight } from 'lucide-react';
import { deviceInsight } from '../lib/insight';
import { cn } from '../lib/utils';
import type { DeviceLive, DeviceSummary, SeriesPoint } from '../types';
import { Card } from './ui/card';
import { DeviceStatusBadge } from './StatusBadge';
import LiveValue from './LiveValue';
import Sparkline from './Sparkline';

export default function DeviceCard({
    device,
    live,
    sparkline,
}: {
    device: DeviceSummary;
    live?: DeviceLive | null;
    sparkline?: SeriesPoint[];
}) {
    const status = live?.status ?? device.status;
    const insight = deviceInsight(live, device.tags, status, device.poll_interval_ms);
    const keyTags = [...device.tags]
        .filter((tag) => !tag.hidden && tag.unit !== '')
        .sort((a, b) => a.sort - b.sort)
        .slice(0, 4);

    return (
        <Link href={`/devices/${device.id}`} className="group block focus:outline-none">
            <Card className="gap-4 py-5 transition-shadow group-hover:shadow-md group-focus-visible:ring-[3px] group-focus-visible:ring-ring/30">
                <div className="flex items-start justify-between gap-3 px-5">
                    <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                            <h3 className="truncate font-semibold leading-tight">{device.name}</h3>
                            <ArrowUpRight className="size-4 shrink-0 text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100" />
                        </div>
                        <p className="mt-1 truncate font-mono text-xs text-muted-foreground">{device.key}</p>
                    </div>
                    <DeviceStatusBadge status={status} />
                </div>

                <div className="flex items-start gap-2 px-5">
                    <span
                        className={cn(
                            'mt-1.5 size-1.5 shrink-0 rounded-full',
                            insight.tone === 'ok' && 'bg-success',
                            insight.tone === 'idle' && 'bg-info',
                            insight.tone === 'warn' && 'bg-warning',
                            insight.tone === 'bad' && 'bg-destructive',
                        )}
                        aria-hidden="true"
                    />
                    <p className="text-sm leading-snug text-muted-foreground">
                        <span className="font-medium text-foreground">{insight.headline}</span>
                        {insight.tone === 'ok' && insight.summary ? ` · ${insight.summary}` : null}
                    </p>
                </div>

                {keyTags.length > 0 ? (
                    <div className="grid grid-cols-2 gap-x-4 gap-y-3 px-5">
                        {keyTags.map((tag) => (
                            <div key={tag.id} className="flex min-w-0 flex-col gap-0.5">
                                <span className="truncate text-xs text-muted-foreground">{tag.name}</span>
                                <LiveValue
                                    live={live?.tags[tag.key]}
                                    unit={tag.unit}
                                    decimals={tag.decimals}
                                    size="sm"
                                />
                            </div>
                        ))}
                    </div>
                ) : (
                    <p className="px-5 text-sm text-muted-foreground">No tags configured</p>
                )}

                <div className="px-2">
                    <Sparkline data={sparkline ?? []} height={44} />
                </div>
            </Card>
        </Link>
    );
}
