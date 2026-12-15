import { Head, Link } from '@inertiajs/react';
import { Pencil } from 'lucide-react';
import DeviceInsightCard from '../../components/DeviceInsightCard';
import DeviceMeta from '../../components/DeviceMeta';
import LastUpdated from '../../components/LastUpdated';
import LiveValue from '../../components/LiveValue';
import Sparkline from '../../components/Sparkline';
import StatusBadge from '../../components/StatusBadge';
import { Button } from '../../components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '../../components/ui/card';
import { EmptyState, PageHeader } from '../../components/ui/primitives';
import { useLive } from '../../hooks/useLive';
import Authenticated from '../../layouts/Authenticated';
import { formatAbsoluteJakarta } from '../../lib/format';
import { deviceInsight } from '../../lib/insight';
import type {
    DeviceLive,
    DeviceSummary,
    LiveSnapshot,
    LiveValue as LiveValueData,
    PageComponent,
    SeriesPoint,
    SparklineData,
    Tag,
} from '../../types';

interface Props {
    device: DeviceSummary;
    tags: Tag[];
    live: LiveSnapshot;
    sparkline: SparklineData;
}

interface SummarySlot {
    label: string;
    keys: string[];
}

const SUMMARY_SLOTS: SummarySlot[] = [
    { label: 'UAN', keys: ['uan', 'van'] },
    { label: 'UBN', keys: ['ubn', 'vbn'] },
    { label: 'UCN', keys: ['ucn', 'vcn'] },
    { label: 'IA', keys: ['ia'] },
    { label: 'IB', keys: ['ib'] },
    { label: 'IC', keys: ['ic'] },
    { label: 'P total', keys: ['psum', 'p'] },
    { label: 'Frequency', keys: ['f', 'freq'] },
];

function matchTag(tags: Tag[], keys: string[]): Tag | undefined {
    const lower = keys.map((k) => k.toLowerCase());
    return tags.find((tag) => lower.includes(tag.key.toLowerCase()));
}

function lookupLive(live: DeviceLive | null | undefined, tag?: Tag): LiveValueData | null | undefined {
    if (!live || !tag) return undefined;
    const key = Object.keys(live.tags).find((k) => k.toLowerCase() === tag.key.toLowerCase());
    return key ? live.tags[key] : undefined;
}

const DevicesShow: PageComponent<Props> = ({ device, tags, live, sparkline }) => {
    const { live: polled, paused, setPaused, lastUpdated } = useLive(1000, live);
    const deviceLive = polled?.devices?.[device.key] ?? null;
    const status = deviceLive?.status ?? device.status;

    const visibleTags = tags.filter((tag) => !tag.hidden).sort((a, b) => a.sort - b.sort);
    const primaryTag = visibleTags.find((tag) => tag.unit !== '') ?? visibleTags[0];
    const primaryValue = lookupLive(deviceLive, primaryTag);
    const primarySpark = primaryTag ? (sparkline[primaryTag.key] ?? []) : [];

    const groups = new Map<string, Tag[]>();
    for (const tag of visibleTags) {
        const group = groups.get(tag.display_group) ?? [];
        group.push(tag);
        groups.set(tag.display_group, group);
    }

    return (
        <>
            <Head title={device.name} />

            <PageHeader title={device.name} description={device.key}>
                <LastUpdated
                    at={lastUpdated ?? deviceLive?.last_seen ?? device.last_seen_at}
                    paused={paused}
                    onTogglePause={() => setPaused(!paused)}
                />
                <Button variant="outline" size="sm" asChild>
                    <Link href={`/devices/${device.id}/edit`}>
                        <Pencil />
                        Edit
                    </Link>
                </Button>
            </PageHeader>

            <DeviceMeta
                status={status}
                driver={device.driver}
                transport={device.transport}
                pollIntervalMs={device.poll_interval_ms}
                lastSeen={device.last_seen_at}
            />

            <DeviceInsightCard insight={deviceInsight(deviceLive, tags, status, device.poll_interval_ms)} />

            {device.driver === 'acrel_amc' ? (
                <Card className="mb-6 gap-4">
                    <CardHeader>
                        <CardTitle className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                            Three-phase summary
                        </CardTitle>
                    </CardHeader>
                    <CardContent>
                        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                            {SUMMARY_SLOTS.map((slot) => {
                                const tag = matchTag(tags, slot.keys);
                                const value = lookupLive(deviceLive, tag);
                                const series: SeriesPoint[] = tag ? (sparkline[tag.key] ?? []) : [];

                                return (
                                    <div
                                        key={slot.label}
                                        className="flex flex-col gap-1 rounded-lg border bg-muted/40 p-3"
                                    >
                                        <span className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
                                            {slot.label}
                                        </span>
                                        <div className="flex items-baseline justify-between gap-2">
                                            <LiveValue
                                                live={value}
                                                unit={tag?.unit ?? ''}
                                                decimals={tag?.decimals ?? 1}
                                            />
                                            <StatusBadge
                                                status={value?.s ?? (status === 'online' ? 'UNCERTAIN' : 'OFFLINE')}
                                            />
                                        </div>
                                        {series.length > 0 ? <Sparkline data={series} height={30} /> : null}
                                    </div>
                                );
                            })}
                        </div>
                    </CardContent>
                </Card>
            ) : null}

            {primaryTag ? (
                <Card className="mb-6 gap-2">
                    <CardHeader>
                        <CardTitle className="text-sm">{primaryTag.name}</CardTitle>
                        <p className="text-xs text-muted-foreground">last 5 minutes</p>
                        <div className="col-start-2 row-start-1 justify-self-end">
                            <LiveValue
                                live={primaryValue}
                                unit={primaryTag.unit}
                                decimals={primaryTag.decimals}
                                size="lg"
                            />
                        </div>
                    </CardHeader>
                    <CardContent>
                        <Sparkline data={primarySpark} height={90} />
                    </CardContent>
                </Card>
            ) : null}

            {groups.size === 0 ? (
                <EmptyState title="No tags" hint="This device has no configured tags." />
            ) : (
                <div className="flex flex-col gap-8">
                    {[...groups.entries()].map(([group, groupTags]) => (
                        <section key={group}>
                            <h2 className="mb-3 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                                {group}
                            </h2>
                            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
                                {groupTags.map((tag) => {
                                    const value = lookupLive(deviceLive, tag);

                                    return (
                                        <div
                                            key={tag.id}
                                            className="flex items-center justify-between gap-3 rounded-lg border bg-card px-4 py-3"
                                        >
                                            <div className="min-w-0">
                                                <p className="truncate text-sm font-medium">{tag.name}</p>
                                                <p className="truncate font-mono text-xs text-muted-foreground">
                                                    {tag.key}
                                                </p>
                                            </div>
                                            <div className="flex flex-col items-end gap-1">
                                                <LiveValue live={value} unit={tag.unit} decimals={tag.decimals} />
                                                <StatusBadge status={value?.s ?? 'UNCERTAIN'} />
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        </section>
                    ))}
                </div>
            )}

            <p className="mt-8 text-xs text-muted-foreground">
                Last seen {device.last_seen_at ? formatAbsoluteJakarta(device.last_seen_at) : '—'} ·{' '}
                <Link href="/devices" className="text-primary hover:underline">
                    all devices
                </Link>
            </p>
        </>
    );
};

DevicesShow.layout = (page) => <Authenticated>{page}</Authenticated>;

export default DevicesShow;
