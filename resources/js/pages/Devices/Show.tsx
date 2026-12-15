import Card from '../../components/Card';
import EmptyState from '../../components/EmptyState';
import LastUpdated from '../../components/LastUpdated';
import LiveValue from '../../components/LiveValue';
import PageHeader from '../../components/PageHeader';
import Sparkline from '../../components/Sparkline';
import StatusBadge from '../../components/StatusBadge';
import { useLive } from '../../hooks/useLive';
import Authenticated from '../../layouts/Authenticated';
import { formatAbsoluteJakarta } from '../../lib/format';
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
    group: string;
    keys: string[];
}

const SUMMARY_SLOTS: SummarySlot[] = [
    { label: 'UAN', group: 'Voltage', keys: ['uan', 'van'] },
    { label: 'UBN', group: 'Voltage', keys: ['ubn', 'vbn'] },
    { label: 'UCN', group: 'Voltage', keys: ['ucn', 'vcn'] },
    { label: 'IA', group: 'Current', keys: ['ia'] },
    { label: 'IB', group: 'Current', keys: ['ib'] },
    { label: 'IC', group: 'Current', keys: ['ic'] },
    { label: 'Psum', group: 'Power', keys: ['psum', 'p'] },
    { label: 'F', group: 'Frequency', keys: ['f', 'freq'] },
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
    const primaryTag = visibleTags[0];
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
            <PageHeader
                title={device.name}
                subtitle={device.key}
                actions={
                    <LastUpdated
                        at={lastUpdated ?? deviceLive?.last_seen ?? device.last_seen_at}
                        paused={paused}
                        onTogglePause={() => setPaused(!paused)}
                    />
                }
            />

            <div className="mb-6 flex flex-wrap items-center gap-3 text-sm">
                <StatusBadge status={status} />
                <span className="font-mono text-xs text-gray-500">{device.driver}</span>
                <span className="font-mono text-xs text-gray-500">{device.transport}</span>
                <span className="text-xs text-gray-500">poll {device.poll_interval_ms} ms</span>
                <span className="text-xs text-gray-500">
                    last seen {device.last_seen_at ? formatAbsoluteJakarta(device.last_seen_at) : '—'}
                </span>
            </div>

            {device.driver === 'acrel_amc' ? (
                <Card className="mb-6">
                    <h2 className="mb-4 text-sm font-semibold uppercase tracking-wide text-gray-400">
                        Three-phase summary
                    </h2>
                    <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                        {SUMMARY_SLOTS.map((slot) => {
                            const tag = matchTag(tags, slot.keys);
                            const value = lookupLive(deviceLive, tag);
                            const series: SeriesPoint[] = tag ? (sparkline[tag.key] ?? []) : [];
                            return (
                                <div key={slot.label} className="rounded-lg border border-ink-700 bg-ink-800 p-3">
                                    <div className="mb-1 flex items-center justify-between gap-2">
                                        <span className="text-[11px] uppercase tracking-wide text-gray-500">
                                            {slot.label}
                                        </span>
                                        <StatusBadge status={value?.s ?? deviceLive?.status ?? device.status} />
                                    </div>
                                    <LiveValue
                                        value={value}
                                        unit={tag?.unit}
                                        decimals={tag?.decimals}
                                        className="font-mono text-lg tabular-nums text-gray-100"
                                    />
                                    {series.length > 0 ? <Sparkline data={series} height={32} /> : null}
                                </div>
                            );
                        })}
                    </div>
                </Card>
            ) : null}

            {primaryTag ? (
                <Card className="mb-6">
                    <div className="mb-2 flex items-center justify-between">
                        <div>
                            <h2 className="text-sm font-semibold text-gray-100">{primaryTag.name}</h2>
                            <p className="text-xs text-gray-500">last 5 minutes</p>
                        </div>
                        <LiveValue
                            value={primaryValue}
                            unit={primaryTag.unit}
                            decimals={primaryTag.decimals}
                            className="font-mono text-xl tabular-nums text-gray-100"
                        />
                    </div>
                    <Sparkline data={primarySpark} height={80} />
                </Card>
            ) : null}

            {groups.size === 0 ? (
                <EmptyState title="No tags" hint="This device has no configured tags." />
            ) : (
                <div className="flex flex-col gap-6">
                    {[...groups.entries()].map(([group, groupTags]) => (
                        <section key={group}>
                            <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-gray-400">
                                {group}
                            </h2>
                            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
                                {groupTags.map((tag) => {
                                    const value = lookupLive(deviceLive, tag);
                                    return (
                                        <div
                                            key={tag.id}
                                            className="flex items-center justify-between gap-3 rounded-lg border border-ink-700 bg-ink-850 px-4 py-3"
                                        >
                                            <div className="min-w-0">
                                                <p className="truncate text-sm font-medium text-gray-200">{tag.name}</p>
                                                <p className="truncate font-mono text-xs text-gray-500">{tag.key}</p>
                                            </div>
                                            <div className="flex flex-col items-end gap-1">
                                                <LiveValue
                                                    value={value}
                                                    unit={tag.unit}
                                                    decimals={tag.decimals}
                                                    className="font-mono text-base tabular-nums text-gray-100"
                                                />
                                                <StatusBadge status={value?.s ?? deviceLive?.status ?? device.status} />
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        </section>
                    ))}
                </div>
            )}
        </>
    );
};

DevicesShow.layout = (page) => <Authenticated>{page}</Authenticated>;

export default DevicesShow;
