import { Head, useForm } from '@inertiajs/react';
import { Loader2, Play, Plus, Search, Trash2 } from 'lucide-react';
import { useState } from 'react';
import StatusBadge from '../../components/StatusBadge';
import { Badge } from '../../components/ui/badge';
import { Button } from '../../components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '../../components/ui/card';
import { Field, FieldError, Input, Label, Select } from '../../components/ui/input';
import { EmptyState, PageHeader } from '../../components/ui/primitives';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../../components/ui/table';
import Authenticated from '../../layouts/Authenticated';
import { postJson } from '../../lib/http';
import type {
    ConnectionConfig,
    DeviceSummary,
    PageComponent,
    RegisterType,
    ScanResponse,
    Tag,
    TestReadResponse,
    Transport,
} from '../../types';

type EditDevice = DeviceSummary & { connection?: ConnectionConfig };

interface Props {
    device: EditDevice | null;
    tags: Tag[];
}

interface DeviceForm {
    name: string;
    key: string;
    driver: string;
    transport: Transport;
    connection: ConnectionConfig;
    poll_interval_ms: number;
    enabled: boolean;
    tags: Tag[];
}

const DEFAULT_CONNECTION: Record<Transport, ConnectionConfig> = {
    rtu: { port: '', baud: 9600, bytesize: 8, parity: 'N', stopbits: 1, unit_id: 1, timeout_ms: 800, retries: 2 },
    rtu_over_tcp: { host: '127.0.0.1', port: 5020, unit_id: 1, timeout_ms: 800, retries: 2 },
    sim: { pty: null },
};

const CONNECTION_FIELDS: Record<Transport, Array<{ name: string; label: string; type: 'text' | 'number' }>> = {
    rtu: [
        { name: 'port', label: 'Port', type: 'text' },
        { name: 'baud', label: 'Baud', type: 'number' },
        { name: 'bytesize', label: 'Byte size', type: 'number' },
        { name: 'parity', label: 'Parity', type: 'text' },
        { name: 'stopbits', label: 'Stop bits', type: 'number' },
        { name: 'unit_id', label: 'Unit ID', type: 'number' },
        { name: 'timeout_ms', label: 'Timeout (ms)', type: 'number' },
        { name: 'retries', label: 'Retries', type: 'number' },
    ],
    rtu_over_tcp: [
        { name: 'host', label: 'Host', type: 'text' },
        { name: 'port', label: 'Port', type: 'number' },
        { name: 'unit_id', label: 'Unit ID', type: 'number' },
        { name: 'timeout_ms', label: 'Timeout (ms)', type: 'number' },
        { name: 'retries', label: 'Retries', type: 'number' },
    ],
    sim: [{ name: 'pty', label: 'PTY path (optional)', type: 'text' }],
};

const REG_TYPES: RegisterType[] = ['uint16', 'uint32', 'int16'];

function newTag(deviceId: number): Tag {
    return {
        id: 0,
        device_id: deviceId,
        key: '',
        name: '',
        unit: '',
        decimals: 1,
        min: null,
        max: null,
        register: 0,
        reg_type: 'uint16',
        word_order: 'high_first',
        part: null,
        scale: '1',
        interval_ms: 0,
        display_group: 'default',
        sort: 0,
        hidden: false,
    };
}

function toFormData(device: EditDevice | null, tags: Tag[]): DeviceForm {
    if (!device) {
        return {
            name: '',
            key: '',
            driver: 'acrel_amc',
            transport: 'rtu',
            connection: DEFAULT_CONNECTION.rtu,
            poll_interval_ms: 2000,
            enabled: true,
            tags,
        };
    }
    return {
        name: device.name,
        key: device.key,
        driver: device.driver,
        transport: device.transport,
        connection: device.connection ?? DEFAULT_CONNECTION[device.transport] ?? DEFAULT_CONNECTION.rtu,
        poll_interval_ms: device.poll_interval_ms,
        enabled: device.enabled,
        tags,
    };
}

const DevicesEdit: PageComponent<Props> = ({ device, tags }) => {
    const { data, setData, post, patch, processing, errors } = useForm<DeviceForm>(toFormData(device, tags));

    const [testRead, setTestRead] = useState<TestReadResponse | null>(null);
    const [testError, setTestError] = useState<string | null>(null);
    const [scan, setScan] = useState<ScanResponse | null>(null);
    const [scanError, setScanError] = useState<string | null>(null);
    const [busy, setBusy] = useState(false);

    const isCreate = device === null;

    const submit = (event: React.FormEvent) => {
        event.preventDefault();
        if (isCreate) {
            post('/devices', { preserveScroll: true });
        } else {
            patch(`/devices/${device.id}`, { preserveScroll: true });
        }
    };

    const setConnection = (name: string, value: string | number | null) => {
        setData('connection', { ...data.connection, [name]: value } as ConnectionConfig);
    };

    const setTransport = (transport: Transport) => {
        setData('transport', transport);
        setData('connection', DEFAULT_CONNECTION[transport]);
    };

    const updateTag = (index: number, patchValue: Partial<Tag>) => {
        setData(
            'tags',
            data.tags.map((tag, i) => (i === index ? { ...tag, ...patchValue } : tag)),
        );
    };

    const removeTag = (index: number) => {
        setData(
            'tags',
            data.tags.filter((_, i) => i !== index),
        );
    };

    const addTag = () => {
        setData('tags', [...data.tags, newTag(device?.id ?? 0)]);
    };

    const runTestRead = async () => {
        if (!device) return;
        setBusy(true);
        setTestError(null);
        try {
            const result = await postJson<TestReadResponse>(`/devices/${device.id}/test-read`);
            setTestRead(result);
        } catch (error) {
            setTestError(error instanceof Error ? error.message : 'Test read failed');
        } finally {
            setBusy(false);
        }
    };

    const runScan = async () => {
        if (!device) return;
        setBusy(true);
        setScanError(null);
        try {
            const result = await postJson<ScanResponse>(`/devices/${device.id}/scan`);
            setScan(result);
        } catch (error) {
            setScanError(error instanceof Error ? error.message : 'Scan failed');
        } finally {
            setBusy(false);
        }
    };

    return (
        <>
            <Head title={isCreate ? 'New device' : `Edit ${device.name}`} />

            <PageHeader
                title={isCreate ? 'New device' : `Edit ${device.name}`}
                description={isCreate ? 'Register a device, its connection and its registers.' : device.key}
            />

            <form onSubmit={submit} className="flex flex-col gap-6">
                <Card>
                    <CardHeader>
                        <CardTitle>Device</CardTitle>
                    </CardHeader>
                    <CardContent>
                        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                            <Field>
                                <Label htmlFor="name">Name</Label>
                                <Input
                                    id="name"
                                    value={data.name}
                                    onChange={(e) => setData('name', e.target.value)}
                                    aria-invalid={Boolean(errors.name)}
                                />
                                <FieldError>{errors.name}</FieldError>
                            </Field>

                            <Field>
                                <Label htmlFor="key">Key</Label>
                                <Input
                                    id="key"
                                    className="font-mono"
                                    value={data.key}
                                    onChange={(e) => setData('key', e.target.value)}
                                    aria-invalid={Boolean(errors.key)}
                                />
                                <FieldError>{errors.key}</FieldError>
                            </Field>

                            <Field>
                                <Label htmlFor="driver">Driver</Label>
                                <Input
                                    id="driver"
                                    list="driver-options"
                                    value={data.driver}
                                    onChange={(e) => setData('driver', e.target.value)}
                                    aria-invalid={Boolean(errors.driver)}
                                />
                                <datalist id="driver-options">
                                    <option value="acrel_amc" />
                                    <option value="generic_humidity" />
                                </datalist>
                                <FieldError>{errors.driver}</FieldError>
                            </Field>

                            <Field>
                                <Label htmlFor="transport">Transport</Label>
                                <Select
                                    id="transport"
                                    value={data.transport}
                                    onChange={(e) => setTransport(e.target.value as Transport)}
                                >
                                    <option value="rtu">RTU (serial)</option>
                                    <option value="rtu_over_tcp">RTU over TCP</option>
                                    <option value="sim">Simulator</option>
                                </Select>
                            </Field>
                        </div>
                    </CardContent>
                </Card>

                <Card>
                    <CardHeader>
                        <CardTitle>Connection</CardTitle>
                    </CardHeader>
                    <CardContent>
                        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                            {CONNECTION_FIELDS[data.transport].map((field) => {
                                const value = (data.connection as unknown as Record<string, string | number | null>)[
                                    field.name
                                ];
                                return (
                                    <Field key={field.name}>
                                        <Label htmlFor={`connection-${field.name}`}>{field.label}</Label>
                                        <Input
                                            id={`connection-${field.name}`}
                                            type={field.type}
                                            className="tabular"
                                            value={value ?? ''}
                                            onChange={(e) =>
                                                setConnection(
                                                    field.name,
                                                    field.type === 'number' ? Number(e.target.value) : e.target.value,
                                                )
                                            }
                                        />
                                    </Field>
                                );
                            })}
                        </div>
                    </CardContent>
                </Card>

                <Card>
                    <CardHeader>
                        <CardTitle>Poll</CardTitle>
                    </CardHeader>
                    <CardContent>
                        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                            <Field>
                                <Label htmlFor="poll_interval_ms">Poll interval (ms)</Label>
                                <Input
                                    id="poll_interval_ms"
                                    type="number"
                                    className="tabular"
                                    value={data.poll_interval_ms}
                                    onChange={(e) => setData('poll_interval_ms', Number(e.target.value))}
                                    aria-invalid={Boolean(errors.poll_interval_ms)}
                                />
                                <FieldError>{errors.poll_interval_ms}</FieldError>
                            </Field>

                            <Field>
                                <Label htmlFor="enabled">Enabled</Label>
                                <div className="flex h-9 items-center">
                                    <input
                                        id="enabled"
                                        type="checkbox"
                                        checked={data.enabled}
                                        onChange={(e) => setData('enabled', e.target.checked)}
                                        className="size-4 rounded border-input accent-primary"
                                    />
                                </div>
                            </Field>
                        </div>
                    </CardContent>
                </Card>

                <Card className="gap-3">
                    <CardHeader className="flex flex-row items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                            <CardTitle>Tags</CardTitle>
                            <Badge variant="muted" className="tabular">
                                {data.tags.length}
                            </Badge>
                        </div>
                        <Button type="button" variant="ghost" size="icon-sm" onClick={addTag} aria-label="Add tag">
                            <Plus />
                        </Button>
                    </CardHeader>
                    <CardContent className="px-0">
                        {data.tags.length === 0 ? (
                            <div className="px-6">
                                <EmptyState
                                    title="No tags"
                                    hint="Add a tag to choose which registers this device polls."
                                    action={
                                        <Button type="button" variant="outline" size="sm" onClick={addTag}>
                                            <Plus />
                                            Add tag
                                        </Button>
                                    }
                                />
                            </div>
                        ) : (
                            <Table className="min-w-[1120px]">
                                <TableHeader>
                                    <TableRow className="hover:bg-transparent">
                                        <TableHead className="pl-6">Key</TableHead>
                                        <TableHead>Name</TableHead>
                                        <TableHead>Register</TableHead>
                                        <TableHead>Type</TableHead>
                                        <TableHead>Scale</TableHead>
                                        <TableHead>Group</TableHead>
                                        <TableHead>Unit</TableHead>
                                        <TableHead>Decimals</TableHead>
                                        <TableHead>Min</TableHead>
                                        <TableHead>Max</TableHead>
                                        <TableHead className="pr-6 text-right">
                                            <span className="sr-only">Actions</span>
                                        </TableHead>
                                    </TableRow>
                                </TableHeader>
                                <TableBody>
                                    {data.tags.map((tag, index) => (
                                        <TableRow key={index}>
                                            <TableCell className="pl-6">
                                                <Input
                                                    className="h-8 w-32 font-mono"
                                                    aria-label={`Tag ${index + 1} key`}
                                                    value={tag.key}
                                                    onChange={(e) => updateTag(index, { key: e.target.value })}
                                                />
                                            </TableCell>
                                            <TableCell>
                                                <Input
                                                    className="h-8 w-36"
                                                    aria-label={`Tag ${index + 1} name`}
                                                    value={tag.name}
                                                    onChange={(e) => updateTag(index, { name: e.target.value })}
                                                />
                                            </TableCell>
                                            <TableCell>
                                                <Input
                                                    type="number"
                                                    className="tabular h-8 w-20"
                                                    aria-label={`Tag ${index + 1} register`}
                                                    value={tag.register}
                                                    onChange={(e) =>
                                                        updateTag(index, { register: Number(e.target.value) })
                                                    }
                                                />
                                            </TableCell>
                                            <TableCell>
                                                <Select
                                                    className="h-8 w-24"
                                                    aria-label={`Tag ${index + 1} register type`}
                                                    value={tag.reg_type}
                                                    onChange={(e) =>
                                                        updateTag(index, { reg_type: e.target.value as RegisterType })
                                                    }
                                                >
                                                    {REG_TYPES.map((rt) => (
                                                        <option key={rt} value={rt}>
                                                            {rt}
                                                        </option>
                                                    ))}
                                                </Select>
                                            </TableCell>
                                            <TableCell>
                                                <Input
                                                    className="h-8 w-20 font-mono"
                                                    aria-label={`Tag ${index + 1} scale`}
                                                    value={tag.scale}
                                                    onChange={(e) => updateTag(index, { scale: e.target.value })}
                                                />
                                            </TableCell>
                                            <TableCell>
                                                <Input
                                                    className="h-8 w-28"
                                                    aria-label={`Tag ${index + 1} display group`}
                                                    value={tag.display_group}
                                                    onChange={(e) =>
                                                        updateTag(index, { display_group: e.target.value })
                                                    }
                                                />
                                            </TableCell>
                                            <TableCell>
                                                <Input
                                                    className="h-8 w-20"
                                                    aria-label={`Tag ${index + 1} unit`}
                                                    value={tag.unit}
                                                    onChange={(e) => updateTag(index, { unit: e.target.value })}
                                                />
                                            </TableCell>
                                            <TableCell>
                                                <Input
                                                    type="number"
                                                    className="tabular h-8 w-20"
                                                    aria-label={`Tag ${index + 1} decimals`}
                                                    value={tag.decimals}
                                                    onChange={(e) =>
                                                        updateTag(index, { decimals: Number(e.target.value) })
                                                    }
                                                />
                                            </TableCell>
                                            <TableCell>
                                                <Input
                                                    type="number"
                                                    className="tabular h-8 w-20"
                                                    aria-label={`Tag ${index + 1} minimum`}
                                                    value={tag.min ?? ''}
                                                    onChange={(e) =>
                                                        updateTag(index, {
                                                            min: e.target.value === '' ? null : Number(e.target.value),
                                                        })
                                                    }
                                                />
                                            </TableCell>
                                            <TableCell>
                                                <Input
                                                    type="number"
                                                    className="tabular h-8 w-20"
                                                    aria-label={`Tag ${index + 1} maximum`}
                                                    value={tag.max ?? ''}
                                                    onChange={(e) =>
                                                        updateTag(index, {
                                                            max: e.target.value === '' ? null : Number(e.target.value),
                                                        })
                                                    }
                                                />
                                            </TableCell>
                                            <TableCell className="pr-6 text-right">
                                                <Button
                                                    type="button"
                                                    variant="ghost"
                                                    size="icon-sm"
                                                    onClick={() => removeTag(index)}
                                                    aria-label={`Remove tag ${index + 1}`}
                                                >
                                                    <Trash2 />
                                                </Button>
                                            </TableCell>
                                        </TableRow>
                                    ))}
                                </TableBody>
                            </Table>
                        )}
                    </CardContent>
                </Card>

                {!isCreate ? (
                    <Card className="gap-4">
                        <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3">
                            <CardTitle>Diagnostics</CardTitle>
                            <div className="flex flex-wrap items-center gap-2">
                                <Button type="button" variant="outline" size="sm" onClick={runTestRead} disabled={busy}>
                                    {busy ? <Loader2 className="animate-spin" /> : <Play />}
                                    Test read
                                </Button>
                                <Button type="button" variant="outline" size="sm" onClick={runScan} disabled={busy}>
                                    {busy ? <Loader2 className="animate-spin" /> : <Search />}
                                    Scan bus
                                </Button>
                            </div>
                        </CardHeader>
                        <CardContent className="flex flex-col gap-2">
                            {testError ? <p className="text-sm text-destructive">{testError}</p> : null}
                            {scanError ? <p className="text-sm text-destructive">{scanError}</p> : null}
                            {scan ? (
                                <p className="text-sm text-muted-foreground">
                                    Found unit ids:{' '}
                                    <span className="font-mono text-foreground">
                                        {scan.found.length > 0 ? scan.found.join(', ') : 'none'}
                                    </span>
                                </p>
                            ) : null}
                            {!testRead && !testError && !scan && !scanError ? (
                                <p className="text-sm text-muted-foreground">
                                    Run a test read to check each register, or scan the bus for responding unit ids.
                                </p>
                            ) : null}
                        </CardContent>
                        {testRead ? (
                            <CardContent className="px-0">
                                <div className="border-t">
                                    <Table className="min-w-[560px]">
                                        <TableHeader>
                                            <TableRow className="hover:bg-transparent">
                                                <TableHead className="pl-6">Tag</TableHead>
                                                <TableHead>Raw</TableHead>
                                                <TableHead>Scaled</TableHead>
                                                <TableHead>Status</TableHead>
                                                <TableHead className="pr-6">Reason</TableHead>
                                            </TableRow>
                                        </TableHeader>
                                        <TableBody>
                                            {Object.entries(testRead.tags).map(([key, result]) => (
                                                <TableRow key={key}>
                                                    <TableCell className="pl-6 font-mono text-xs">{key}</TableCell>
                                                    <TableCell className="tabular font-mono text-xs text-muted-foreground">
                                                        {result.raw === null ? '—' : result.raw}
                                                    </TableCell>
                                                    <TableCell className="tabular font-mono text-xs text-muted-foreground">
                                                        {result.scaled === null ? '—' : result.scaled}
                                                    </TableCell>
                                                    <TableCell>
                                                        <StatusBadge status={result.status} />
                                                    </TableCell>
                                                    <TableCell className="pr-6 text-xs text-muted-foreground">
                                                        {result.reason ?? ''}
                                                    </TableCell>
                                                </TableRow>
                                            ))}
                                        </TableBody>
                                    </Table>
                                </div>
                            </CardContent>
                        ) : null}
                    </Card>
                ) : null}

                <div className="flex items-center gap-3">
                    <Button type="submit" disabled={processing}>
                        {processing ? <Loader2 className="animate-spin" /> : null}
                        {processing ? 'Saving…' : 'Save device'}
                    </Button>
                </div>
            </form>
        </>
    );
};

DevicesEdit.layout = (page) => <Authenticated>{page}</Authenticated>;

export default DevicesEdit;
