import { useEffect, useMemo, useState } from 'react';
import { CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import Card from '../../components/Card';
import EmptyState from '../../components/EmptyState';
import PageHeader from '../../components/PageHeader';
import Authenticated from '../../layouts/Authenticated';
import { formatEpochJakarta, formatNumber } from '../../lib/format';
import { getJson } from '../../lib/http';
import type { DeviceRef, PageComponent, Series, SeriesResponse, TagRef } from '../../types';

interface Props {
    devices: DeviceRef[];
    tags: TagRef[];
}

type Agg = 'auto' | 'raw' | '1m' | '1h';
type RangePreset = '15m' | '1h' | '6h' | '24h' | '7d' | 'custom';

const RANGE_PRESETS: Array<{ value: RangePreset; label: string }> = [
    { value: '15m', label: '15m' },
    { value: '1h', label: '1h' },
    { value: '6h', label: '6h' },
    { value: '24h', label: '24h' },
    { value: '7d', label: '7d' },
    { value: 'custom', label: 'Custom' },
];

const AGG_OPTIONS: Array<{ value: Agg; label: string }> = [
    { value: 'auto', label: 'Auto' },
    { value: 'raw', label: 'Raw' },
    { value: '1m', label: '1 min' },
    { value: '1h', label: '1 hour' },
];

const PALETTE = ['#22d3ee', '#a78bfa', '#34d399', '#fbbf24', '#fb7185', '#60a5fa', '#f472b6', '#4ade80'];

const inputClass =
    'rounded-lg border border-ink-600 bg-ink-800 px-3 py-2 text-sm text-gray-100 placeholder:text-gray-600 focus:border-cyan-500 focus:outline-none focus:ring-1 focus:ring-cyan-500';

function decimalsFor(name: string, tags: TagRef[]): number {
    const tag = tags.find((t) => name.startsWith(t.name));
    return tag?.decimals ?? 2;
}

function computeRange(preset: RangePreset, customFrom: string, customTo: string): { from: number; to: number } {
    const to = Date.now();
    switch (preset) {
        case '15m':
            return { from: to - 15 * 60 * 1000, to };
        case '1h':
            return { from: to - 60 * 60 * 1000, to };
        case '6h':
            return { from: to - 6 * 60 * 60 * 1000, to };
        case '24h':
            return { from: to - 24 * 60 * 60 * 1000, to };
        case '7d':
            return { from: to - 7 * 24 * 60 * 60 * 1000, to };
        case 'custom':
            return {
                from: customFrom ? new Date(customFrom).getTime() : to - 60 * 60 * 1000,
                to: customTo ? new Date(customTo).getTime() : to,
            };
    }
}

function mergeSeries(series: Series[]): Array<Record<string, number | null>> {
    const rows = new Map<number, Record<string, number | null>>();
    for (const item of series) {
        const key = `tag_${item.tag_id}`;
        for (const [ts, value] of item.points) {
            const row = rows.get(ts) ?? { ts };
            row[key] = value;
            rows.set(ts, row);
        }
    }
    return [...rows.values()].sort((a, b) => (a.ts as number) - (b.ts as number));
}

function energyDelta(series: Series | undefined): { last: number; first: number; delta: number } | null {
    if (!series) return null;
    const values = series.points.map((point) => point[1]).filter((v): v is number => v !== null);
    if (values.length < 2) return null;
    const first = values[0];
    const last = values[values.length - 1];
    return { first, last, delta: last - first };
}

const HistoryIndex: PageComponent<Props> = ({ devices, tags }) => {
    const [selectedTags, setSelectedTags] = useState<number[]>([]);
    const [agg, setAgg] = useState<Agg>('auto');
    const [preset, setPreset] = useState<RangePreset>('1h');
    const [customFrom, setCustomFrom] = useState('');
    const [customTo, setCustomTo] = useState('');
    const [series, setSeries] = useState<Series[] | null>(null);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const tagById = useMemo(() => new Map(tags.map((tag) => [tag.id, tag])), [tags]);

    const { from, to } = useMemo(() => computeRange(preset, customFrom, customTo), [preset, customFrom, customTo]);

    const selectedKey = selectedTags.join(',');

    useEffect(() => {
        if (selectedTags.length === 0) {
            setSeries(null);
            return;
        }
        let cancelled = false;
        setLoading(true);
        setError(null);
        const url = `/api/series?tags=${selectedKey}&from=${from}&to=${to}&agg=${agg}&format=json`;
        getJson<SeriesResponse>(url)
            .then((res) => {
                if (!cancelled) setSeries(res.series ?? []);
            })
            .catch((err: unknown) => {
                if (!cancelled) setError(err instanceof Error ? err.message : 'Failed to load series');
            })
            .finally(() => {
                if (!cancelled) setLoading(false);
            });
        return () => {
            cancelled = true;
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [selectedKey, from, to, agg]);

    const rows = useMemo(() => (series ? mergeSeries(series) : []), [series]);

    const selectedTagRefs = selectedTags.map((id) => tagById.get(id)).filter((tag): tag is TagRef => tag !== undefined);

    const energyTags = selectedTagRefs.filter((tag) => /wh$/i.test(tag.unit));

    const unitGroups = new Map<string, TagRef[]>();
    for (const tag of selectedTagRefs) {
        const unit = tag.unit || 'value';
        unitGroups.set(unit, [...(unitGroups.get(unit) ?? []), tag]);
    }

    const csvUrl = selectedTags.length
        ? `/api/series?tags=${selectedKey}&from=${from}&to=${to}&agg=${agg}&format=csv`
        : null;

    const toggleTag = (id: number) => {
        setSelectedTags((prev) => (prev.includes(id) ? prev.filter((t) => t !== id) : [...prev, id]));
    };

    return (
        <>
            <PageHeader title="History" subtitle="Trend selected tags over time" />

            <Card className="mb-6">
                <div className="flex flex-col gap-4">
                    <div>
                        <p className="mb-2 text-sm font-medium text-gray-300">Tags</p>
                        {devices.length === 0 ? (
                            <p className="text-sm text-gray-500">No devices.</p>
                        ) : (
                            <div className="flex flex-col gap-3">
                                {devices.map((device) => {
                                    const deviceTags = tags.filter((tag) => tag.device_id === device.id);
                                    if (deviceTags.length === 0) return null;
                                    return (
                                        <div key={device.id}>
                                            <p className="mb-1 font-mono text-xs text-gray-500">{device.name}</p>
                                            <div className="flex flex-wrap gap-2">
                                                {deviceTags.map((tag) => (
                                                    <label
                                                        key={tag.id}
                                                        className={`inline-flex cursor-pointer items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-medium transition-colors ${
                                                            selectedTags.includes(tag.id)
                                                                ? 'border-cyan-500/50 bg-cyan-500/10 text-cyan-300'
                                                                : 'border-ink-600 bg-ink-800 text-gray-400 hover:bg-ink-700'
                                                        }`}
                                                    >
                                                        <input
                                                            type="checkbox"
                                                            className="h-3.5 w-3.5 rounded border-ink-600 bg-ink-800 text-cyan-500"
                                                            checked={selectedTags.includes(tag.id)}
                                                            onChange={() => toggleTag(tag.id)}
                                                        />
                                                        {tag.name}
                                                        {tag.unit ? (
                                                            <span className="text-gray-500">({tag.unit})</span>
                                                        ) : null}
                                                    </label>
                                                ))}
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        )}
                    </div>

                    <div className="flex flex-wrap items-end gap-4">
                        <div>
                            <p className="mb-1 text-sm font-medium text-gray-300">Range</p>
                            <div className="flex flex-wrap gap-1">
                                {RANGE_PRESETS.map((option) => (
                                    <button
                                        key={option.value}
                                        type="button"
                                        onClick={() => setPreset(option.value)}
                                        className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                                            preset === option.value
                                                ? 'bg-cyan-500 text-ink-950'
                                                : 'bg-ink-800 text-gray-300 hover:bg-ink-700'
                                        }`}
                                    >
                                        {option.label}
                                    </button>
                                ))}
                            </div>
                        </div>

                        {preset === 'custom' ? (
                            <div className="flex flex-wrap items-end gap-3">
                                <div>
                                    <label htmlFor="from" className="mb-1 block text-xs text-gray-500">
                                        From
                                    </label>
                                    <input
                                        id="from"
                                        type="datetime-local"
                                        className={inputClass}
                                        value={customFrom}
                                        onChange={(e) => setCustomFrom(e.target.value)}
                                    />
                                </div>
                                <div>
                                    <label htmlFor="to" className="mb-1 block text-xs text-gray-500">
                                        To
                                    </label>
                                    <input
                                        id="to"
                                        type="datetime-local"
                                        className={inputClass}
                                        value={customTo}
                                        onChange={(e) => setCustomTo(e.target.value)}
                                    />
                                </div>
                            </div>
                        ) : null}

                        <div>
                            <p className="mb-1 text-sm font-medium text-gray-300">Aggregation</p>
                            <select className={inputClass} value={agg} onChange={(e) => setAgg(e.target.value as Agg)}>
                                {AGG_OPTIONS.map((option) => (
                                    <option key={option.value} value={option.value}>
                                        {option.label}
                                    </option>
                                ))}
                            </select>
                        </div>

                        {csvUrl ? (
                            <a
                                href={csvUrl}
                                download={`series-${from}-${to}.csv`}
                                className="rounded-md border border-ink-600 bg-ink-800 px-3 py-2 text-sm font-medium text-gray-300 hover:bg-ink-700"
                            >
                                Export CSV
                            </a>
                        ) : null}
                    </div>
                </div>
            </Card>

            {selectedTags.length === 0 ? (
                <EmptyState title="Select one or more tags" hint="Choose tags above to plot their history." />
            ) : error ? (
                <EmptyState title="Failed to load series" hint={error} />
            ) : loading ? (
                <Card className="flex h-72 items-center justify-center">
                    <p className="text-sm text-gray-500">Loading…</p>
                </Card>
            ) : (
                [...unitGroups.entries()].map(([unit, groupTags]) => (
                    <Card key={unit} className="mb-6">
                        <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-gray-400">
                            {groupTags.map((tag) => tag.name).join(', ')}
                            {unit !== 'value' ? <span className="text-cyan-400"> ({unit})</span> : null}
                        </h2>
                        <div className="h-56 w-full sm:h-72">
                            <ResponsiveContainer width="100%" height="100%">
                                <LineChart data={rows} margin={{ top: 8, right: 12, bottom: 8, left: 0 }}>
                                    <CartesianGrid stroke="#1a2330" strokeDasharray="3 3" />
                                    <XAxis
                                        dataKey="ts"
                                        type="number"
                                        domain={['dataMin', 'dataMax']}
                                        tickFormatter={(value: number) => formatEpochJakarta(value)}
                                        stroke="#4b5563"
                                        tick={{ fill: '#9ca3af', fontSize: 11 }}
                                        minTickGap={48}
                                    />
                                    <YAxis stroke="#4b5563" tick={{ fill: '#9ca3af', fontSize: 11 }} width={56} />
                                    <Tooltip
                                        contentStyle={{
                                            backgroundColor: '#131a23',
                                            border: '1px solid #1a2330',
                                            borderRadius: 8,
                                            color: '#e5e7eb',
                                        }}
                                        labelFormatter={(value) => formatEpochJakarta(Number(value))}
                                        formatter={(value, name) => [
                                            typeof value === 'number'
                                                ? formatNumber(value, decimalsFor(String(name), selectedTagRefs))
                                                : '—',
                                            String(name),
                                        ]}
                                    />
                                    <Legend wrapperStyle={{ color: '#9ca3af', fontSize: 12 }} />
                                    {groupTags.map((tag) => (
                                        <Line
                                            key={tag.id}
                                            type="monotone"
                                            dataKey={`tag_${tag.id}`}
                                            name={`${tag.name}${tag.unit ? ` (${tag.unit})` : ''}`}
                                            stroke={
                                                PALETTE[
                                                    selectedTagRefs.findIndex((t) => t.id === tag.id) % PALETTE.length
                                                ]
                                            }
                                            strokeWidth={1.5}
                                            dot={false}
                                            connectNulls={false}
                                            isAnimationActive={false}
                                        />
                                    ))}
                                </LineChart>
                            </ResponsiveContainer>
                        </div>
                    </Card>
                ))
            )}

            {energyTags.length > 0 && series ? (
                <Card>
                    <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-gray-400">Energy summary</h2>
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                        {energyTags.map((tag) => {
                            const item = series.find((s) => s.tag_id === tag.id);
                            const delta = energyDelta(item);
                            return (
                                <div key={tag.id} className="rounded-lg border border-ink-700 bg-ink-800 p-3">
                                    <p className="text-sm font-medium text-gray-200">{tag.name}</p>
                                    <p className="font-mono text-lg tabular-nums text-gray-100">
                                        {delta ? `${formatNumber(delta.delta, tag.decimals)} ${tag.unit}` : '—'}
                                    </p>
                                    {delta ? (
                                        <p className="mt-1 text-xs text-gray-500">
                                            {formatNumber(delta.first, tag.decimals)} →{' '}
                                            {formatNumber(delta.last, tag.decimals)} {tag.unit}
                                        </p>
                                    ) : null}
                                </div>
                            );
                        })}
                    </div>
                </Card>
            ) : null}
        </>
    );
};

HistoryIndex.layout = (page) => <Authenticated>{page}</Authenticated>;

export default HistoryIndex;
