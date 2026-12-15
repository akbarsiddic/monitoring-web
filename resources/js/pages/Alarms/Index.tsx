import { Head, Link, usePage } from '@inertiajs/react';
import { BellOff, Check, BellRing } from 'lucide-react';
import AlarmBadge from '../../components/AlarmBadge';
import { Badge } from '../../components/ui/badge';
import { Button } from '../../components/ui/button';
import { Card, CardContent } from '../../components/ui/card';
import { EmptyState, PageHeader } from '../../components/ui/primitives';
import Authenticated from '../../layouts/Authenticated';
import { formatAbsoluteJakarta, formatRelative } from '../../lib/format';
import type { Alarm, AlarmState, PageComponent, Role, SharedPageProps } from '../../types';

interface Props {
    alarms: Alarm[];
}

const STATE_META: Record<AlarmState, { label: string; variant: 'destructive' | 'warning' | 'success' }> = {
    raised: { label: 'Active', variant: 'destructive' },
    acked: { label: 'Acknowledged', variant: 'warning' },
    cleared: { label: 'Cleared', variant: 'success' },
};

const AlarmsIndex: PageComponent<Props> = ({ alarms }) => {
    const { props } = usePage<SharedPageProps>();
    const role: Role = props.auth?.user?.role ?? 'viewer';
    const canAct = role === 'operator' || role === 'engineer' || role === 'admin';

    return (
        <>
            <Head title="Alarms" />

            <PageHeader title="Alarms" description={`${alarms.length} alarm${alarms.length === 1 ? '' : 's'}`} />

            {alarms.length === 0 ? (
                <EmptyState
                    icon={<BellOff className="size-6" />}
                    title="No alarms"
                    hint="All clear — no alarms have been raised."
                />
            ) : (
                <Card className="py-0">
                    <CardContent className="px-0">
                        <ul className="divide-y">
                            {alarms.map((alarm) => {
                                const state = STATE_META[alarm.state] ?? STATE_META.raised;

                                return (
                                    <li key={alarm.id} className="flex flex-wrap items-start gap-3 px-6 py-4">
                                        <div className="flex min-w-0 flex-1 flex-col gap-2">
                                            <div className="flex flex-wrap items-center gap-2">
                                                <AlarmBadge severity={alarm.severity} />
                                                <Badge variant={state.variant}>{state.label}</Badge>
                                                <span className="line-clamp-2 min-w-0 flex-1 text-sm font-medium">
                                                    {alarm.message}
                                                </span>
                                            </div>

                                            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                                                <span className="font-mono">{alarm.device_key}</span>
                                                {alarm.tag_name ? <span>{alarm.tag_name}</span> : null}
                                                {alarm.value_at_raise !== null ? (
                                                    <span className="tabular">
                                                        value{' '}
                                                        {alarm.value_at_raise.toLocaleString('en-US', {
                                                            maximumFractionDigits: 2,
                                                        })}
                                                    </span>
                                                ) : null}
                                                <span title={formatAbsoluteJakarta(alarm.raised_at)}>
                                                    raised {formatRelative(alarm.raised_at)}
                                                </span>
                                                {alarm.acked_at ? (
                                                    <span title={formatAbsoluteJakarta(alarm.acked_at)}>
                                                        acknowledged {formatRelative(alarm.acked_at)}
                                                    </span>
                                                ) : null}
                                                {alarm.cleared_at ? (
                                                    <span title={formatAbsoluteJakarta(alarm.cleared_at)}>
                                                        cleared {formatRelative(alarm.cleared_at)}
                                                    </span>
                                                ) : null}
                                            </div>
                                        </div>

                                        {canAct && alarm.state !== 'cleared' ? (
                                            <div className="flex items-center gap-2">
                                                {alarm.state !== 'acked' ? (
                                                    <Button variant="outline" size="sm" asChild>
                                                        <Link
                                                            href={`/alarms/${alarm.id}/ack`}
                                                            method="post"
                                                            as="button"
                                                            preserveScroll
                                                        >
                                                            <Check />
                                                            Ack
                                                        </Link>
                                                    </Button>
                                                ) : null}
                                                <Button variant="ghost" size="sm" asChild>
                                                    <Link
                                                        href={`/alarms/${alarm.id}/silence`}
                                                        method="post"
                                                        as="button"
                                                        preserveScroll
                                                    >
                                                        <BellRing />
                                                        Silence
                                                    </Link>
                                                </Button>
                                            </div>
                                        ) : null}
                                    </li>
                                );
                            })}
                        </ul>
                    </CardContent>
                </Card>
            )}
        </>
    );
};

AlarmsIndex.layout = (page) => <Authenticated>{page}</Authenticated>;

export default AlarmsIndex;
