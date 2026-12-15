import { Activity, CircleCheck, TriangleAlert, WifiOff } from 'lucide-react';
import type { DeviceInsight, InsightTone } from '../lib/insight';
import { cn } from '../lib/utils';
import { Card } from './ui/card';

const TONE: Record<
    InsightTone,
    { ring: string; chip: string; icon: typeof CircleCheck; Icon: typeof CircleCheck; label: string }
> = {
    ok: {
        ring: 'border-success/30 bg-success-surface/60',
        chip: 'text-success',
        icon: CircleCheck,
        Icon: CircleCheck,
        label: 'Healthy',
    },
    idle: { ring: 'border-border bg-muted/50', chip: 'text-info', icon: Activity, Icon: Activity, label: 'Idle' },
    warn: {
        ring: 'border-warning/40 bg-warning-surface/60',
        chip: 'text-warning',
        icon: TriangleAlert,
        Icon: TriangleAlert,
        label: 'Attention',
    },
    bad: {
        ring: 'border-destructive/40 bg-destructive/5',
        chip: 'text-destructive',
        icon: WifiOff,
        Icon: WifiOff,
        label: 'No data',
    },
};

const FACT_TONE: Record<InsightTone, string> = {
    ok: 'text-foreground',
    idle: 'text-muted-foreground',
    warn: 'text-warning',
    bad: 'text-destructive',
};

export default function DeviceInsightCard({ insight }: { insight: DeviceInsight }) {
    const tone = TONE[insight.tone] ?? TONE.idle;
    const { Icon } = tone;

    return (
        <Card className={cn('mb-6 gap-5 border', tone.ring)}>
            <div className="flex flex-col gap-4 px-6 md:flex-row md:items-start md:justify-between">
                <div className="flex min-w-0 items-start gap-3">
                    <span className={cn('mt-0.5 shrink-0', tone.chip)}>
                        <Icon className="size-5" />
                    </span>
                    <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                            <h2 className="text-base font-semibold tracking-tight">{insight.headline}</h2>
                            <span
                                className={cn(
                                    'rounded-full bg-background/70 px-2 py-0.5 text-[11px] font-medium uppercase tracking-wide',
                                    tone.chip,
                                )}
                            >
                                {tone.label}
                            </span>
                        </div>
                        <p className="mt-1 max-w-2xl text-sm text-muted-foreground">{insight.summary}</p>
                    </div>
                </div>
            </div>

            {insight.facts.length > 0 ? (
                <div className="grid grid-cols-2 gap-x-6 gap-y-3 border-t px-6 sm:grid-cols-3 lg:grid-cols-6">
                    {insight.facts.map((fact) => (
                        <div key={fact.label} className="flex min-w-0 flex-col gap-0.5">
                            <span className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
                                {fact.label}
                            </span>
                            <span className={cn('tabular truncate text-sm font-medium', FACT_TONE[fact.tone ?? 'ok'])}>
                                {fact.value}
                            </span>
                        </div>
                    ))}
                </div>
            ) : null}
        </Card>
    );
}

export function insightDot(tone: InsightTone): string {
    return TONE[tone]?.chip ?? 'text-muted-foreground';
}
