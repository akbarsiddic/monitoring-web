import { Badge } from '../../components/ui/badge';
import { Card, CardContent } from '../../components/ui/card';
import { EmptyState, PageHeader } from '../../components/ui/primitives';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../../components/ui/table';
import { Tooltip, TooltipContent, TooltipTrigger } from '../../components/ui/tooltip';
import Authenticated from '../../layouts/Authenticated';
import { formatAbsoluteJakarta, formatRelative } from '../../lib/format';
import type { AuditLog, PageComponent } from '../../types';

interface Props {
    logs: AuditLog[];
}

const AuditLogsIndex: PageComponent<Props> = ({ logs }) => {
    return (
        <>
            <PageHeader title="Audit Logs" description={`${logs.length} entr${logs.length === 1 ? 'y' : 'ies'}`} />

            {logs.length === 0 ? (
                <EmptyState title="No audit logs" />
            ) : (
                <Card className="py-0">
                    <CardContent className="px-0">
                        <Table>
                            <TableHeader>
                                <TableRow>
                                    <TableHead className="pl-4">Action</TableHead>
                                    <TableHead>Subject</TableHead>
                                    <TableHead>User</TableHead>
                                    <TableHead>IP</TableHead>
                                    <TableHead className="pr-4">When</TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {logs.map((log) => (
                                    <TableRow key={log.id}>
                                        <TableCell className="pl-4">
                                            <Badge variant="secondary" className="font-mono text-xs">
                                                {log.action}
                                            </Badge>
                                        </TableCell>
                                        <TableCell className="font-mono text-xs text-muted-foreground">
                                            {log.subject_type}
                                            {log.subject_id !== null ? ` #${log.subject_id}` : ''}
                                        </TableCell>
                                        <TableCell className="tabular text-xs text-muted-foreground">
                                            {log.user_id !== null ? `#${log.user_id}` : '—'}
                                        </TableCell>
                                        <TableCell className="font-mono text-xs text-muted-foreground">
                                            {log.ip ?? '—'}
                                        </TableCell>
                                        <TableCell className="tabular pr-4 text-xs text-muted-foreground">
                                            <Tooltip>
                                                <TooltipTrigger asChild>
                                                    <span className="cursor-help underline decoration-muted-foreground/40 decoration-dotted underline-offset-4">
                                                        {formatRelative(log.created_at)}
                                                    </span>
                                                </TooltipTrigger>
                                                <TooltipContent>{formatAbsoluteJakarta(log.created_at)}</TooltipContent>
                                            </Tooltip>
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

AuditLogsIndex.layout = (page) => <Authenticated>{page}</Authenticated>;

export default AuditLogsIndex;
