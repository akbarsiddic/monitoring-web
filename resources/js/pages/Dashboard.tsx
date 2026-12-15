import { Link } from '@inertiajs/react';
import AlarmBadge from '../components/AlarmBadge';
import Card from '../components/Card';
import DeviceCard from '../components/DeviceCard';
import EmptyState from '../components/EmptyState';
import LastUpdated from '../components/LastUpdated';
import PageHeader from '../components/PageHeader';
import { useLive } from '../hooks/useLive';
import Authenticated from '../layouts/Authenticated';
import { formatRelative } from '../lib/format';
import type { Alarm, DeviceSummary, PageComponent } from '../types';

interface Props {
    devices: DeviceSummary[];
    alarms: Alarm[];
}

const Dashboard: PageComponent<Props> = ({ devices, alarms }) => {
    const { live, paused, setPaused, lastUpdated, history } = useLive(1000);

    const openAlarms = alarms.filter((alarm) => alarm.state !== 'cleared');

    return (
        <>
            <PageHeader
                title="Overview"
                subtitle="Fleet health at a glance"
                actions={<LastUpdated at={lastUpdated} paused={paused} onTogglePause={() => setPaused(!paused)} />}
            />

            {devices.length === 0 ? (
                <EmptyState title="No devices" hint="Devices appear here once they are configured." />
            ) : (
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
                    {devices.map((device) => {
                        const primaryTag = device.tags.filter((tag) => !tag.hidden).sort((a, b) => a.sort - b.sort)[0];
                        const sparkline = primaryTag ? history[`${device.key}:${primaryTag.key}`] : undefined;
                        return (
                            <DeviceCard
                                key={device.id}
                                device={device}
                                live={live?.devices?.[device.key]}
                                sparkline={sparkline}
                            />
                        );
                    })}
                </div>
            )}

            <section className="mt-8">
                <div className="mb-3 flex items-center justify-between">
                    <h2 className="text-sm font-semibold uppercase tracking-wide text-gray-400">Open alarms</h2>
                    <Link href="/alarms" className="text-xs font-medium text-cyan-400 hover:text-cyan-300">
                        View all →
                    </Link>
                </div>

                {openAlarms.length === 0 ? (
                    <Card className="border-dashed">
                        <p className="text-sm text-gray-500">No open alarms.</p>
                    </Card>
                ) : (
                    <ul className="flex flex-col gap-2">
                        {openAlarms.slice(0, 8).map((alarm) => (
                            <li
                                key={alarm.id}
                                className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-lg border border-ink-700 bg-ink-850 px-4 py-3"
                            >
                                <AlarmBadge severity={alarm.severity} />
                                <span className="min-w-0 flex-1 truncate text-sm text-gray-200">{alarm.message}</span>
                                <span className="font-mono text-xs text-gray-500">
                                    {alarm.device_key}
                                    {alarm.tag_key ? ` / ${alarm.tag_key}` : ''}
                                </span>
                                <span className="text-xs text-gray-500">{formatRelative(alarm.raised_at)}</span>
                            </li>
                        ))}
                    </ul>
                )}
            </section>
        </>
    );
};

Dashboard.layout = (page) => <Authenticated>{page}</Authenticated>;

export default Dashboard;
