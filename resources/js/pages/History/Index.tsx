import { Head } from '@inertiajs/react';
import { CalendarRange, Download, LineChart as LineChartIcon } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Button } from '../../components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '../../components/ui/card';
import { Field, Label, Select } from '../../components/ui/input';
import { EmptyState, PageHeader } from '../../components/ui/primitives';
import Authenticated from '../../layouts/Authenticated';
import { formatEpochJakarta, formatNumber } from '../../lib/format';
import { getJson } from '../../lib/http';
import { cn } from '../../lib/utils';
import type { DeviceRef, PageComponent, Series, SeriesResponse, TagRef } from '../../types';

interface Props {
    devices: DeviceRef[];
    tags: TagRef[];
}

type RangePreset = '15m' | '1h' | '6h' | '24h' | '7d' | 'custom';
type Agg = 'auto' | 'raw' | '1m' | '1h';

const RANGE_PRESETS: { value: RangePreset; label: string }[] = [
    { value: '15m', label: '15m' },
    { value: '1h', label: '1h' },
    { value: '6h', label: '6h' },
    { value: '24h', label: '24h' },
    { value: '7d', label: '7d' },
    { value: 'custom', label: 'Custom' },
];

const AGG_OPTIONS: { value: Agg; label: string }[] = [
    { value: 'auto', label: 'Auto' },
    { value: 'raw', label: 'Raw' },
    { value: '1m', label: '1 minute' },
    { value: '1h', label: '1 hour' },
];

const PALETTE = [
    'var(--color-chart-1)',
    'var(--color-chart-2)',
    'var(--color-chart-3)',
    'var(--color-chart-4)',
    'var(--color-chart-5)',
    'var(--color-chart-6)',
];

function computeRange(preset: RangePreset, customFrom: string, customTo: string): { from: number; to: number } {
    const to = Date.now();
    const minus = (minutes: number) => ({ from: to - minutes * 60 * 1000, to });

    switch (preset) {
        case '15m':
            return minus(15);
        case '1h':
            return minus(60);
        case '6h':
            return minus(6 * 60);
        case '24h':
            return minus(24 * 60);
        case '7d':
            return minus(7 * 24 * 60);
        default:
            return {
                from: customFrom ? new Date(customFrom).getTime() : to - 60 * 60 * 1000,
                to: customTo ? new Date(customTo).getTime() : to,
            };
    }
}

function mergeSeries(series: Series[]): Record<string, number | null>[] {
    const byTs = new Map<number, Record<string, number | null>>();

    for (const item of series) {
        for (const [ts, value] of item.points) {
            const row = byTs.get(ts) ?? { ts };
            row[`tag_${item.tag_id}`] = value;
            byTs.set(ts, row);
        }
    }

    return [...byTs.values()].sort((a, b) => (a.ts as number) - (b.ts as number));
}

function energyDelta(item: Series | undefined): { first: number; last: number; delta: number } | null {
    if (!item) return null;
    const values = item.points.map(([, v]) => v).filter((v): v is number => typeof v === 'number');
    if (values.length < 2) return null;

    const first = values[0];
    const last = values[values.length - 1];
    return { first, last, delta: last - first };
}

function decimalsFor(name: string, tags: TagRef[]): number {
    const tag = tags.find((t) => name.startsWith(t.name));
    return tag?.decimals ?? 2;
}

const HistoryIndex: PageComponent<Props> = ({ devices, tags }) => {
    const [selectedTags, setSelectedTags] = useState<number[]>([]);
    const [preset, setPreset] = useState<RangePreset>('1h');
    const [customFrom, setCustomFrom] = useState('');
    const [customTo, setCustomTo] = useState('');
    const [agg, setAgg] = useState<Agg>('auto');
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
                if (!cancelled) setSeries(res.series);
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
    }, [selectedKey, from, to, agg, selectedTags.length]);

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
            <Head title="History" />

            <PageHeader title="History" description="Trend selected tags over time" />

            <Card className="mb-6 gap-5">
                <CardHeader>
                    <CardTitle className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                        Tags
                    </CardTitle>
                </CardHeader>
                <CardContent className="flex flex-col gap-5">
                    {devices.length === 0 ? (
                        <p className="text-sm text-muted-foreground">No devices.</p>
                    ) : (
                        <div className="flex flex-col gap-4">
                            {devices.map((device) => {
                                const deviceTags = tags.filter((tag) => tag.device_id === device.id);
                                if (deviceTags.length === 0) return null;

                                return (
                                    <div key={device.id}>
                                        <p className="mb-2 font-mono text-xs text-muted-foreground">{device.name}</p>
                                        <div className="flex flex-wrap gap-1.5">
                                            {deviceTags.map((tag) => {
                                                const selected = selectedTags.includes(tag.id);
                                                return (
                                                    <button
                                                        key={tag.id}
                                                        type="button"
                                                        onClick={() => toggleTag(tag.id)}
                                                        aria-pressed={selected}
                                                        className={cn(
                                                            'inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs font-medium transition-colors',
                                                            selected
                                                                ? 'border-primary bg-primary/10 text-primary'
                                                                : 'border-border bg-card text-muted-foreground hover:bg-accent hover:text-accent-foreground',
                                                        )}
                                                    >
                                                        {tag.name}
                                                        {tag.unit ? (
                                                            <span className="opacity-60">({tag.unit})</span>
                                                        ) : null}
                                                    </button>
                                                );
                                            })}
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    )}

                    <div className="flex flex-wrap items-end gap-4 border-t pt-5">
                        <Field>
                            <Label>Range</Label>
                            <div className="flex flex-wrap gap-1">
                                {RANGE_PRESETS.map((option) => (
                                    <Button
                                        key={option.value}
                                        type="button"
                                        size="sm"
                                        variant={preset === option.value ? 'default' : 'outline'}
                                        onClick={() => setPreset(option.value)}
                                        className="h-8 px-3 text-xs"
                                    >
                                        {option.label}
                                    </Button>
                                ))}
                            </div>
                        </Field>

                        {preset === 'custom' ? (
                            <>
                                <Field>
                                    <Label htmlFor="from">From</Label>
                                    <input
                                        id="from"
                                        type="datetime-local"
                                        value={customFrom}
                                        onChange={(e) => setCustomFrom(e.target.value)}
                                        className="h-9 rounded-md border border-input bg-card px-3 text-sm shadow-xs outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/30"
                                    />
                                </Field>
                                <Field>
                                    <Label htmlFor="to">To</Label>
                                    <input
                                        id="to"
                                        type="datetime-local"
                                        value={customTo}
                                        onChange={(e) => setCustomTo(e.target.value)}
                                        className="h-9 rounded-md border border-input bg-card px-3 text-sm shadow-xs outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/30"
                                    />
                                </Field>
                            </>
                        ) : null}

                        <Field className="w-40">
                            <Label htmlFor="agg">Aggregation</Label>
                            <Select id="agg" value={agg} onChange={(e) => setAgg(e.target.value as Agg)}>
                                {AGG_OPTIONS.map((option) => (
                                    <option key={option.value} value={option.value}>
                                        {option.label}
                                    </option>
                                ))}
                            </Select>
                        </Field>

                        {csvUrl ? (
                            <Button variant="outline" size="sm" asChild className="h-9">
                                <a href={csvUrl} download={`series-${from}-${to}.csv`}>
                                    <Download />
                                    Export CSV
                                </a>
                            </Button>
                        ) : null}
                    </div>
                </CardContent>
            </Card>

            {selectedTags.length === 0 ? (
                <EmptyState
                    icon={<LineChartIcon className="size-6" />}
                    title="Select one or more tags"
                    hint="Choose tags above to plot their history."
                />
            ) : error ? (
                <EmptyState title="Failed to load series" hint={error} />
            ) : loading ? (
                <Card className="flex h-72 items-center justify-center">
                    <p className="text-sm text-muted-foreground">Loading…</p>
                </Card>
            ) : (
                [...unitGroups.entries()].map(([unit, groupTags]) => (
                    <Card key={unit} className="mb-6 gap-3">
                        <CardHeader>
                            <CardTitle className="flex items-baseline gap-1.5 text-sm">
                                {groupTags.map((tag) => tag.name).join(', ')}
                                {unit !== 'value' ? <span className="text-primary">({unit})</span> : null}
                            </CardTitle>
                        </CardHeader>
                        <CardContent>
                            <div className="h-56 w-full sm:h-72">
                                <ResponsiveContainer width="100%" height="100%">
                                    <LineChart data={rows} margin={{ top: 8, right: 12, bottom: 8, left: 0 }}>
                                        <CartesianGrid
                                            stroke="var(--color-border)"
                                            strokeDasharray="3 3"
                                            vertical={false}
                                        />
                                        <XAxis
                                            dataKey="ts"
                                            type="number"
                                            domain={['dataMin', 'dataMax']}
                                            tickFormatter={(value: number) => formatEpochJakarta(value)}
                                            stroke="var(--color-border)"
                                            tick={{ fill: 'var(--color-muted-foreground)', fontSize: 11 }}
                                            tickLine={false}
                                            minTickGap={48}
                                        />
                                        <YAxis
                                            stroke="var(--color-border)"
                                            tick={{ fill: 'var(--color-muted-foreground)', fontSize: 11 }}
                                            tickLine={false}
                                            axisLine={false}
                                            width={56}
                                        />
                                        <Tooltip
                                            contentStyle={{
                                                backgroundColor: 'var(--color-popover)',
                                                border: '1px solid var(--color-border)',
                                                borderRadius: 10,
                                                color: 'var(--color-popover-foreground)',
                                                fontSize: 12,
                                                boxShadow: '0 4px 16px rgb(0 0 0 / 0.08)',
                                            }}
                                            labelFormatter={(value) => formatEpochJakarta(Number(value))}
                                            formatter={(value, name) => [
                                                typeof value === 'number'
                                                    ? formatNumber(value, decimalsFor(String(name), selectedTagRefs))
                                                    : '—',
                                                String(name),
                                            ]}
                                        />
                                        <Legend
                                            wrapperStyle={{ fontSize: 12, color: 'var(--color-muted-foreground)' }}
                                        />
                                        {groupTags.map((tag) => (
                                            <Line
                                                key={tag.id}
                                                type="monotone"
                                                dataKey={`tag_${tag.id}`}
                                                name={`${tag.name}${tag.unit ? ` (${tag.unit})` : ''}`}
                                                stroke={
                                                    PALETTE[
                                                        selectedTagRefs.findIndex((t) => t.id === tag.id) %
                                                            PALETTE.length
                                                    ]
                                                }
                                                strokeWidth={2}
                                                dot={false}
                                                connectNulls={false}
                                                isAnimationActive={false}
                                            />
                                        ))}
                                    </LineChart>
                                </ResponsiveContainer>
                            </div>
                        </CardContent>
                    </Card>
                ))
            )}

            {energyTags.length > 0 && series ? (
                <Card className="gap-4">
                    <CardHeader>
                        <CardTitle className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                            <CalendarRange className="size-3.5" />
                            Energy summary
                        </CardTitle>
                    </CardHeader>
                    <CardContent>
                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                            {energyTags.map((tag) => {
                                const item = series.find((s) => s.tag_id === tag.id);
                                const delta = energyDelta(item);

                                return (
                                    <div key={tag.id} className="rounded-lg border bg-muted/40 p-4">
                                        <p className="text-sm font-medium">{tag.name}</p>
                                        <p className="tabular mt-1 text-2xl font-semibold tracking-tight">
                                            {delta ? `${formatNumber(delta.delta, tag.decimals)} ${tag.unit}` : '—'}
                                        </p>
                                        {delta ? (
                                            <p className="tabular mt-1 text-xs text-muted-foreground">
                                                {formatNumber(delta.first, tag.decimals)} →{' '}
                                                {formatNumber(delta.last, tag.decimals)} {tag.unit}
                                            </p>
                                        ) : null}
                                    </div>
                                );
                            })}
                        </div>
                    </CardContent>
                </Card>
            ) : null}
        </>
    );
};

HistoryIndex.layout = (page) => <Authenticated>{page}</Authenticated>;

export default HistoryIndex;
