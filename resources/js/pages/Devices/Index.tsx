import { Head, Link, usePage } from '@inertiajs/react';
import { Gauge, Plus } from 'lucide-react';
import { DeviceStatusBadge } from '../../components/StatusBadge';
import { Button } from '../../components/ui/button';
import { Card, CardContent } from '../../components/ui/card';
import { EmptyState, PageHeader } from '../../components/ui/primitives';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../../components/ui/table';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '../../components/ui/tooltip';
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
            <Head title="Devices" />

            <PageHeader
                title="Devices"
                description={`${devices.length} device${devices.length === 1 ? '' : 's'} · connection and polling health`}
            >
                {canAdd ? (
                    <Button asChild>
                        <Link href="/devices/create">
                            <Plus />
                            Add device
                        </Link>
                    </Button>
                ) : null}
            </PageHeader>

            {devices.length === 0 ? (
                <EmptyState
                    title="No devices"
                    hint="Add a device to start monitoring, or use the simulator to explore without hardware."
                    icon={<Gauge className="size-6" />}
                    action={
                        canAdd ? (
                            <Button asChild variant="outline">
                                <Link href="/devices/create">
                                    <Plus />
                                    Add device
                                </Link>
                            </Button>
                        ) : null
                    }
                />
            ) : (
                <Card className="py-0">
                    <CardContent className="px-0">
                        <Table className="min-w-[760px]">
                            <TableHeader>
                                <TableRow className="hover:bg-transparent">
                                    <TableHead className="pl-6">Name</TableHead>
                                    <TableHead>Key</TableHead>
                                    <TableHead>Driver</TableHead>
                                    <TableHead>Transport</TableHead>
                                    <TableHead>Status</TableHead>
                                    <TableHead>Tags</TableHead>
                                    <TableHead>Last seen</TableHead>
                                    <TableHead className="pr-6 text-right">
                                        <span className="sr-only">Actions</span>
                                    </TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                <TooltipProvider delayDuration={200}>
                                    {devices.map((device) => (
                                        <TableRow key={device.id}>
                                            <TableCell className="pl-6">
                                                <Link
                                                    href={`/devices/${device.id}`}
                                                    className="font-medium hover:text-primary hover:underline"
                                                >
                                                    {device.name}
                                                </Link>
                                            </TableCell>
                                            <TableCell>
                                                <span className="font-mono text-xs text-muted-foreground">
                                                    {device.key}
                                                </span>
                                            </TableCell>
                                            <TableCell>
                                                <span className="font-mono text-xs text-muted-foreground">
                                                    {device.driver}
                                                </span>
                                            </TableCell>
                                            <TableCell>
                                                <span className="font-mono text-xs">{device.transport}</span>
                                            </TableCell>
                                            <TableCell>
                                                <DeviceStatusBadge status={device.status} />
                                            </TableCell>
                                            <TableCell>
                                                <span className="tabular text-sm text-muted-foreground">
                                                    {device.tags.length}
                                                </span>
                                            </TableCell>
                                            <TableCell>
                                                {device.last_seen_at ? (
                                                    <Tooltip>
                                                        <TooltipTrigger asChild>
                                                            <span className="tabular cursor-default text-xs text-muted-foreground">
                                                                {formatRelative(device.last_seen_at)}
                                                            </span>
                                                        </TooltipTrigger>
                                                        <TooltipContent>
                                                            {formatAbsoluteJakarta(device.last_seen_at)}
                                                        </TooltipContent>
                                                    </Tooltip>
                                                ) : (
                                                    <span className="text-xs text-muted-foreground">—</span>
                                                )}
                                            </TableCell>
                                            <TableCell className="pr-6 text-right">
                                                <Button asChild variant="ghost" size="sm">
                                                    <Link href={`/devices/${device.id}`}>Open</Link>
                                                </Button>
                                            </TableCell>
                                        </TableRow>
                                    ))}
                                </TooltipProvider>
                            </TableBody>
                        </Table>
                    </CardContent>
                </Card>
            )}
        </>
    );
};

DevicesIndex.layout = (page) => <Authenticated>{page}</Authenticated>;

export default DevicesIndex;
