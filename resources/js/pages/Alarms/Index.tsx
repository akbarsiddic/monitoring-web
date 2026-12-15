import { Link, usePage } from '@inertiajs/react';
import AlarmBadge from '../../components/AlarmBadge';
import EmptyState from '../../components/EmptyState';
import PageHeader from '../../components/PageHeader';
import Authenticated from '../../layouts/Authenticated';
import { formatAbsoluteJakarta, formatRelative } from '../../lib/format';
import type { Alarm, AlarmState, PageComponent, Role, SharedPageProps } from '../../types';

interface Props {
    alarms: Alarm[];
}

const STATE_META: Record<AlarmState, { label: string; classes: string }> = {
    raised: { label: 'Active', classes: 'bg-red-500/10 text-red-300 ring-red-500/30' },
    acked: { label: 'Acknowledged', classes: 'bg-amber-500/10 text-amber-300 ring-amber-500/30' },
    cleared: { label: 'Cleared', classes: 'bg-emerald-500/10 text-emerald-300 ring-emerald-500/30' },
};

function StateBadge({ state }: { state: AlarmState }) {
    const meta = STATE_META[state] ?? STATE_META.raised;

    return (
        <span
            className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset ${meta.classes}`}
        >
            {meta.label}
        </span>
    );
}

const AlarmsIndex: PageComponent<Props> = ({ alarms }) => {
    const { props } = usePage<SharedPageProps>();
    const role: Role = props.auth?.user?.role ?? 'viewer';
    const canAct = role === 'operator' || role === 'engineer' || role === 'admin';

    return (
        <>
            <PageHeader title="Alarms" subtitle={`${alarms.length} alarm${alarms.length === 1 ? '' : 's'}`} />

            {alarms.length === 0 ? (
                <EmptyState title="No alarms" hint="All clear — no alarms have been raised." />
            ) : (
                <ul className="flex flex-col gap-3">
                    {alarms.map((alarm) => (
                        <li key={alarm.id} className="rounded-xl border border-ink-700 bg-ink-850 p-4">
                            <div className="flex flex-wrap items-start justify-between gap-3">
                                <div className="flex min-w-0 flex-1 flex-col gap-2">
                                    <div className="flex flex-wrap items-center gap-2">
                                        <AlarmBadge severity={alarm.severity} />
                                        <StateBadge state={alarm.state} />
                                        <span className="min-w-0 flex-1 truncate text-sm font-medium text-gray-100">
                                            {alarm.message}
                                        </span>
                                    </div>
                                    <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-gray-500">
                                        <span className="font-mono">{alarm.device_key}</span>
                                        {alarm.tag_name ? <span>{alarm.tag_name}</span> : null}
                                        {alarm.value_at_raise !== null ? (
                                            <span>
                                                value{' '}
                                                {alarm.value_at_raise.toLocaleString('en-US', {
                                                    maximumFractionDigits: 2,
                                                })}
                                            </span>
                                        ) : null}
                                        <span title={formatAbsoluteJakarta(alarm.raised_at)}>
                                            raised {formatRelative(alarm.raised_at)}
                                        </span>
                                    </div>
                                </div>

                                {canAct && alarm.state !== 'cleared' ? (
                                    <div className="flex items-center gap-2">
                                        {alarm.state !== 'acked' ? (
                                            <Link
                                                href={`/alarms/${alarm.id}/ack`}
                                                method="post"
                                                as="button"
                                                preserveScroll
                                                className="rounded-md border border-amber-500/40 bg-amber-500/10 px-3 py-1.5 text-xs font-medium text-amber-300 hover:bg-amber-500/20"
                                            >
                                                Ack
                                            </Link>
                                        ) : null}
                                        <Link
                                            href={`/alarms/${alarm.id}/silence`}
                                            method="post"
                                            as="button"
                                            preserveScroll
                                            className="rounded-md border border-ink-600 bg-ink-800 px-3 py-1.5 text-xs font-medium text-gray-300 hover:bg-ink-700"
                                        >
                                            Silence
                                        </Link>
                                    </div>
                                ) : null}
                            </div>
                        </li>
                    ))}
                </ul>
            )}
        </>
    );
};

AlarmsIndex.layout = (page) => <Authenticated>{page}</Authenticated>;

export default AlarmsIndex;
