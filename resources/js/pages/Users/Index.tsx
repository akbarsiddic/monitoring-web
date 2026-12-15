import { router } from '@inertiajs/react';
import { Badge } from '../../components/ui/badge';
import { Card, CardContent } from '../../components/ui/card';
import { Select } from '../../components/ui/input';
import { EmptyState, PageHeader } from '../../components/ui/primitives';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../../components/ui/table';
import Authenticated from '../../layouts/Authenticated';
import type { PageComponent, Role, User } from '../../types';

interface Props {
    users: User[];
}

const ROLES: Role[] = ['viewer', 'operator', 'engineer', 'admin'];

const ROLE_VARIANT: Record<Role, 'muted' | 'warning' | 'info' | 'default'> = {
    viewer: 'muted',
    operator: 'warning',
    engineer: 'info',
    admin: 'default',
};

const UsersIndex: PageComponent<Props> = ({ users }) => {
    const changeRole = (user: User, role: Role) => {
        router.patch(`/users/${user.id}`, { role }, { preserveScroll: true });
    };

    return (
        <>
            <PageHeader title="Users" description={`${users.length} user${users.length === 1 ? '' : 's'}`} />

            {users.length === 0 ? (
                <EmptyState title="No users" />
            ) : (
                <Card className="py-0">
                    <CardContent className="px-0">
                        <Table>
                            <TableHeader>
                                <TableRow>
                                    <TableHead className="pl-4">Name</TableHead>
                                    <TableHead>Email</TableHead>
                                    <TableHead>Role</TableHead>
                                    <TableHead className="pr-4">Change role</TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {users.map((user) => (
                                    <TableRow key={user.id}>
                                        <TableCell className="pl-4 font-medium">{user.name}</TableCell>
                                        <TableCell className="font-mono text-xs text-muted-foreground">
                                            {user.email}
                                        </TableCell>
                                        <TableCell>
                                            <Badge variant={ROLE_VARIANT[user.role]}>{user.role}</Badge>
                                        </TableCell>
                                        <TableCell className="pr-4">
                                            <Select
                                                aria-label={`Role for ${user.name}`}
                                                className="h-8 w-36 text-xs"
                                                value={user.role}
                                                onChange={(e) => changeRole(user, e.target.value as Role)}
                                            >
                                                {ROLES.map((role) => (
                                                    <option key={role} value={role}>
                                                        {role}
                                                    </option>
                                                ))}
                                            </Select>
                                        </TableCell>
                                    </TableRow>
                                ))}
                            </TableBody>
                        </Table>
                    </CardContent>
                </Card>
            )}
        </>
    );
};

UsersIndex.layout = (page) => <Authenticated>{page}</Authenticated>;

export default UsersIndex;
