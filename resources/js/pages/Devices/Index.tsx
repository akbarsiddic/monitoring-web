import { Link, usePage } from '@inertiajs/react';
import EmptyState from '../../components/EmptyState';
import PageHeader from '../../components/PageHeader';
import StatusBadge from '../../components/StatusBadge';
import Authenticated from '../../layouts/Authenticated';
import { formatAbsoluteJakarta, formatRelative } from '../../lib/format';
import type { DeviceSummary, PageComponent, Role, SharedPageProps } from '../../types';

interface Props {
    devices: DeviceSummary[];
}

const DevicesIndex: PageComponent<Props> = ({ devices }) => {
    const { props } = usePage<SharedPageProps>();
    const role: Role = props.auth?.user?.role ?? 'viewer';
    const canAdd = role === 'engineer' || role === 'admin';

    return (
        <>
            <PageHeader
                title="Devices"
                subtitle={`${devices.length} device${devices.length === 1 ? '' : 's'}`}
                actions={
                    canAdd ? (
                        <Link
                            href="/devices/create"
                            className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-500 px-3 py-1.5 text-sm font-semibold text-ink-950 transition-colors hover:bg-cyan-400"
                        >
                            <svg viewBox="0 0 20 20" fill="currentColor" className="h-4 w-4" aria-hidden="true">
                                <path d="M10.75 4.75a.75.75 0 0 0-1.5 0v4.5h-4.5a.75.75 0 0 0 0 1.5h4.5v4.5a.75.75 0 0 0 1.5 0v-4.5h4.5a.75.75 0 0 0 0-1.5h-4.5v-4.5Z" />
                            </svg>
                            Add device
                        </Link>
                    ) : null
                }
            />

            {devices.length === 0 ? (
                <EmptyState title="No devices" hint="Add a device to start monitoring." />
            ) : (
                <div className="overflow-x-auto rounded-xl border border-ink-700 bg-ink-850">
                    <table className="w-full min-w-[640px] text-left text-sm">
                        <thead>
                            <tr className="border-b border-ink-700 text-xs uppercase tracking-wide text-gray-500">
                                <th className="px-4 py-3 font-medium">Name</th>
                                <th className="px-4 py-3 font-medium">Key</th>
                                <th className="px-4 py-3 font-medium">Driver</th>
                                <th className="px-4 py-3 font-medium">Status</th>
                                <th className="px-4 py-3 font-medium">Last seen</th>
                            </tr>
                        </thead>
                        <tbody>
                            {devices.map((device) => (
                                <tr
                                    key={device.id}
                                    className="border-b border-ink-800 last:border-0 hover:bg-ink-800/60"
                                >
                                    <td className="px-4 py-3">
                                        <Link
                                            href={`/devices/${device.id}`}
                                            className="font-medium text-gray-100 hover:text-cyan-300"
                                        >
                                            {device.name}
                                        </Link>
                                    </td>
                                    <td className="px-4 py-3 font-mono text-xs text-gray-400">{device.key}</td>
                                    <td className="px-4 py-3 font-mono text-xs text-gray-400">{device.driver}</td>
                                    <td className="px-4 py-3">
                                        <StatusBadge status={device.status} />
                                    </td>
                                    <td className="px-4 py-3 text-xs text-gray-400">
                                        {device.last_seen_at ? (
                                            <span title={formatAbsoluteJakarta(device.last_seen_at)}>
                                                {formatRelative(device.last_seen_at)}
                                            </span>
                                        ) : (
                                            '—'
                                        )}
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            )}
        </>
    );
};

DevicesIndex.layout = (page) => <Authenticated>{page}</Authenticated>;

export default DevicesIndex;
