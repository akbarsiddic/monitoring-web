import { Head, Link } from '@inertiajs/react';
import { AlertTriangle, ArrowRight, CircleCheck } from 'lucide-react';
import AlarmBadge from '../components/AlarmBadge';
import DeviceCard from '../components/DeviceCard';
import LastUpdated from '../components/LastUpdated';
import { Badge } from '../components/ui/badge';
import { Card } from '../components/ui/card';
import { EmptyState, PageHeader } from '../components/ui/primitives';
import { useLive } from '../hooks/useLive';
import Authenticated from '../layouts/Authenticated';
import { formatRelative } from '../lib/format';
import { deviceInsight } from '../lib/insight';
import type { Alarm, DeviceSummary, LiveSnapshot, PageComponent } from '../types';

interface Props {
    devices: DeviceSummary[];
    alarms: Alarm[];
    live?: LiveSnapshot | null;
}

const Dashboard: PageComponent<Props> = ({ devices, alarms, live: initialLive }) => {
    const { live, history, paused, setPaused, lastUpdated } = useLive(1000, initialLive ?? null);

    const deviceLive = (key: string) => live?.devices?.[key] ?? null;
    const sparklineFor = (key: string) => {
        const tags = devices.find((device) => device.key === key)?.tags ?? [];
        const first = tags.filter((tag) => !tag.hidden && tag.unit !== '').sort((a, b) => a.sort - b.sort)[0];
        return first ? (history[`${key}:${first.key}`] ?? []) : [];
    };

    const online = devices.filter((device) => (deviceLive(device.key)?.status ?? device.status) === 'online').length;

    const insights = devices.map((device) =>
        deviceInsight(
            deviceLive(device.key),
            device.tags,
            deviceLive(device.key)?.status ?? device.status,
            device.poll_interval_ms,
        ),
    );
    const idle = insights.filter((insight) => insight.tone === 'idle').length;
    const attention = insights.filter((insight) => insight.tone === 'warn' || insight.tone === 'bad').length;

    const fleetParts = [`${online} of ${devices.length} devices online`];
    if (idle > 0) fleetParts.push(`${idle} idle (no load)`);
    if (attention > 0) fleetParts.push(`${attention} need attention`);
    if (alarms.length > 0) fleetParts.push(`${alarms.length} open alarm${alarms.length === 1 ? '' : 's'}`);
    else fleetParts.push('no open alarms');

    return (
        <>
            <Head title="Overview" />

            <PageHeader title="Overview" description={fleetParts.join(' · ')}>
                <LastUpdated at={lastUpdated} paused={paused} onTogglePause={() => setPaused(!paused)} />
            </PageHeader>

            {devices.length === 0 ? (
                <EmptyState
                    title="No devices yet"
                    hint="Add a device from the Devices page, or start with the simulator to see live values without hardware."
                    action={
                        <Link
                            href="/simulator"
                            className="inline-flex h-9 items-center gap-1.5 rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground shadow-xs hover:bg-primary/90"
                        >
                            Start with the simulator
                            <ArrowRight className="size-4" />
                        </Link>
                    }
                />
            ) : (
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
                    {devices.map((device) => (
                        <DeviceCard
                            key={device.id}
                            device={device}
                            live={deviceLive(device.key)}
                            sparkline={sparklineFor(device.key)}
                        />
                    ))}
                </div>
            )}

            <div className="mt-8 flex items-center justify-between">
                <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">Open alarms</h2>
                <Link href="/alarms" className="text-sm font-medium text-primary hover:underline">
                    View all →
                </Link>
            </div>

            <Card className="mt-3 py-0">
                {alarms.length === 0 ? (
                    <div className="flex items-center gap-3 px-6 py-6">
                        <CircleCheck className="size-5 text-success" />
                        <div>
                            <p className="text-sm font-medium">No open alarms</p>
                            <p className="text-xs text-muted-foreground">Every device is within its thresholds.</p>
                        </div>
                    </div>
                ) : (
                    <ul className="divide-y">
                        {alarms.slice(0, 5).map((alarm) => (
                            <li key={alarm.id} className="flex flex-wrap items-center gap-3 px-6 py-3">
                                <AlarmBadge severity={alarm.severity} />
                                <span className="line-clamp-2 min-w-0 flex-1 text-sm lg:line-clamp-1">
                                    {alarm.message}
                                </span>
                                <Badge variant="muted" className="font-mono">
                                    {alarm.device_key}
                                </Badge>
                                <span className="text-xs text-muted-foreground">{formatRelative(alarm.raised_at)}</span>
                            </li>
                        ))}
                    </ul>
                )}
            </Card>

            {alarms.length > 0 ? (
                <p className="mt-3 flex items-center gap-1.5 text-xs text-muted-foreground">
                    <AlertTriangle className="size-3.5" />
                    Acknowledging an alarm keeps it visible until the value returns to normal.
                </p>
            ) : null}
        </>
    );
};

Dashboard.layout = (page) => <Authenticated>{page}</Authenticated>;

export default Dashboard;
