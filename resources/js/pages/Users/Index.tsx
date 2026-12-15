import { router } from '@inertiajs/react';
import EmptyState from '../../components/EmptyState';
import PageHeader from '../../components/PageHeader';
import Authenticated from '../../layouts/Authenticated';
import type { PageComponent, Role, User } from '../../types';

interface Props {
    users: User[];
}

const ROLES: Role[] = ['viewer', 'operator', 'engineer', 'admin'];

const UsersIndex: PageComponent<Props> = ({ users }) => {
    const changeRole = (user: User, role: Role) => {
        router.patch(`/users/${user.id}`, { role }, { preserveScroll: true });
    };

    return (
        <>
            <PageHeader title="Users" subtitle={`${users.length} user${users.length === 1 ? '' : 's'}`} />

            {users.length === 0 ? (
                <EmptyState title="No users" />
            ) : (
                <div className="overflow-x-auto rounded-xl border border-ink-700 bg-ink-850">
                    <table className="w-full min-w-[560px] text-left text-sm">
                        <thead>
                            <tr className="border-b border-ink-700 text-xs uppercase tracking-wide text-gray-500">
                                <th className="px-4 py-3 font-medium">Name</th>
                                <th className="px-4 py-3 font-medium">Email</th>
                                <th className="px-4 py-3 font-medium">Role</th>
                            </tr>
                        </thead>
                        <tbody>
                            {users.map((user) => (
                                <tr key={user.id} className="border-b border-ink-800 last:border-0 hover:bg-ink-800/60">
                                    <td className="px-4 py-3 font-medium text-gray-100">{user.name}</td>
                                    <td className="px-4 py-3 text-gray-400">{user.email}</td>
                                    <td className="px-4 py-3">
                                        <select
                                            aria-label={`Role for ${user.name}`}
                                            value={user.role}
                                            onChange={(e) => changeRole(user, e.target.value as Role)}
                                            className="rounded-lg border border-ink-600 bg-ink-800 px-2 py-1 text-xs text-gray-100 focus:border-cyan-500 focus:outline-none focus:ring-1 focus:ring-cyan-500"
                                        >
                                            {ROLES.map((role) => (
                                                <option key={role} value={role}>
                                                    {role}
                                                </option>
                                            ))}
                                        </select>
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

UsersIndex.layout = (page) => <Authenticated>{page}</Authenticated>;

export default UsersIndex;
