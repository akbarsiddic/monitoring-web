import EmptyState from '../../components/EmptyState';
import PageHeader from '../../components/PageHeader';
import Authenticated from '../../layouts/Authenticated';
import { formatAbsoluteJakarta } from '../../lib/format';
import type { AuditLog, PageComponent } from '../../types';

interface Props {
    logs: AuditLog[];
}

const AuditLogsIndex: PageComponent<Props> = ({ logs }) => {
    return (
        <>
            <PageHeader title="Audit Logs" subtitle={`${logs.length} entr${logs.length === 1 ? 'y' : 'ies'}`} />

            {logs.length === 0 ? (
                <EmptyState title="No audit logs" />
            ) : (
                <div className="overflow-x-auto rounded-xl border border-ink-700 bg-ink-850">
                    <table className="w-full min-w-[720px] text-left text-sm">
                        <thead>
                            <tr className="border-b border-ink-700 text-xs uppercase tracking-wide text-gray-500">
                                <th className="px-4 py-3 font-medium">Action</th>
                                <th className="px-4 py-3 font-medium">Subject</th>
                                <th className="px-4 py-3 font-medium">User</th>
                                <th className="px-4 py-3 font-medium">IP</th>
                                <th className="px-4 py-3 font-medium">When</th>
                            </tr>
                        </thead>
                        <tbody>
                            {logs.map((log) => (
                                <tr key={log.id} className="border-b border-ink-800 last:border-0 hover:bg-ink-800/60">
                                    <td className="px-4 py-3 font-mono text-xs text-cyan-300">{log.action}</td>
                                    <td className="px-4 py-3 font-mono text-xs text-gray-400">
                                        {log.subject_type}
                                        {log.subject_id !== null ? ` #${log.subject_id}` : ''}
                                    </td>
                                    <td className="px-4 py-3 text-xs text-gray-400">
                                        {log.user_id !== null ? `#${log.user_id}` : '—'}
                                    </td>
                                    <td className="px-4 py-3 font-mono text-xs text-gray-400">{log.ip ?? '—'}</td>
                                    <td className="px-4 py-3 text-xs text-gray-400">
                                        {formatAbsoluteJakarta(log.created_at)}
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

AuditLogsIndex.layout = (page) => <Authenticated>{page}</Authenticated>;

export default AuditLogsIndex;
