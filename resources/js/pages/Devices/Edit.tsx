import { useForm } from '@inertiajs/react';
import { useState } from 'react';
import Card from '../../components/Card';
import PageHeader from '../../components/PageHeader';
import StatusBadge from '../../components/StatusBadge';
import Authenticated from '../../layouts/Authenticated';
import { postJson } from '../../lib/http';
import type {
    ConnectionConfig,
    DeviceSummary,
    PageComponent,
    RegisterType,
    SampleStatus,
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

const inputClass =
    'w-full rounded-lg border border-ink-600 bg-ink-800 px-3 py-2 text-sm text-gray-100 placeholder:text-gray-600 focus:border-cyan-500 focus:outline-none focus:ring-1 focus:ring-cyan-500';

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
            <PageHeader
                title={isCreate ? 'New device' : `Edit ${device.name}`}
                subtitle={isCreate ? undefined : device.key}
            />

            <form onSubmit={submit} className="flex flex-col gap-6">
                <Card>
                    <h2 className="mb-4 text-sm font-semibold uppercase tracking-wide text-gray-400">Device</h2>
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                        <div>
                            <label htmlFor="name" className="mb-1 block text-sm font-medium text-gray-300">
                                Name
                            </label>
                            <input
                                id="name"
                                className={inputClass}
                                value={data.name}
                                onChange={(e) => setData('name', e.target.value)}
                            />
                            {errors.name ? <p className="mt-1 text-xs text-red-400">{errors.name}</p> : null}
                        </div>
                        <div>
                            <label htmlFor="key" className="mb-1 block text-sm font-medium text-gray-300">
                                Key
                            </label>
                            <input
                                id="key"
                                className={inputClass}
                                value={data.key}
                                onChange={(e) => setData('key', e.target.value)}
                            />
                            {errors.key ? <p className="mt-1 text-xs text-red-400">{errors.key}</p> : null}
                        </div>
                        <div>
                            <label htmlFor="driver" className="mb-1 block text-sm font-medium text-gray-300">
                                Driver
                            </label>
                            <input
                                id="driver"
                                className={inputClass}
                                list="driver-options"
                                value={data.driver}
                                onChange={(e) => setData('driver', e.target.value)}
                            />
                            <datalist id="driver-options">
                                <option value="acrel_amc" />
                                <option value="generic_humidity" />
                            </datalist>
                            {errors.driver ? <p className="mt-1 text-xs text-red-400">{errors.driver}</p> : null}
                        </div>
                        <div>
                            <label htmlFor="transport" className="mb-1 block text-sm font-medium text-gray-300">
                                Transport
                            </label>
                            <select
                                id="transport"
                                className={inputClass}
                                value={data.transport}
                                onChange={(e) => setTransport(e.target.value as Transport)}
                            >
                                <option value="rtu">RTU (serial)</option>
                                <option value="rtu_over_tcp">RTU over TCP</option>
                                <option value="sim">Simulator</option>
                            </select>
                        </div>
                        <div>
                            <label htmlFor="poll_interval_ms" className="mb-1 block text-sm font-medium text-gray-300">
                                Poll interval (ms)
                            </label>
                            <input
                                id="poll_interval_ms"
                                type="number"
                                className={inputClass}
                                value={data.poll_interval_ms}
                                onChange={(e) => setData('poll_interval_ms', Number(e.target.value))}
                            />
                        </div>
                        <label className="flex items-center gap-2 self-end pb-2 text-sm text-gray-300">
                            <input
                                type="checkbox"
                                checked={data.enabled}
                                onChange={(e) => setData('enabled', e.target.checked)}
                                className="h-4 w-4 rounded border-ink-600 bg-ink-800 text-cyan-500 focus:ring-cyan-500"
                            />
                            Enabled
                        </label>
                    </div>
                </Card>

                <Card>
                    <h2 className="mb-4 text-sm font-semibold uppercase tracking-wide text-gray-400">Connection</h2>
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                        {CONNECTION_FIELDS[data.transport].map((field) => {
                            const value = (data.connection as unknown as Record<string, string | number | null>)[
                                field.name
                            ];
                            return (
                                <div key={field.name}>
                                    <label
                                        htmlFor={`connection-${field.name}`}
                                        className="mb-1 block text-sm font-medium text-gray-300"
                                    >
                                        {field.label}
                                    </label>
                                    <input
                                        id={`connection-${field.name}`}
                                        type={field.type}
                                        className={inputClass}
                                        value={value ?? ''}
                                        onChange={(e) =>
                                            setConnection(
                                                field.name,
                                                field.type === 'number' ? Number(e.target.value) : e.target.value,
                                            )
                                        }
                                    />
                                </div>
                            );
                        })}
                    </div>
                </Card>

                <Card>
                    <div className="mb-4 flex items-center justify-between">
                        <h2 className="text-sm font-semibold uppercase tracking-wide text-gray-400">Tags</h2>
                        <button
                            type="button"
                            onClick={addTag}
                            className="inline-flex items-center gap-1 rounded-md border border-ink-600 bg-ink-800 px-2.5 py-1 text-xs font-medium text-gray-300 hover:bg-ink-700"
                        >
                            + Add tag
                        </button>
                    </div>

                    {data.tags.length === 0 ? (
                        <p className="text-sm text-gray-500">No tags.</p>
                    ) : (
                        <div className="flex flex-col gap-3">
                            {data.tags.map((tag, index) => (
                                <div key={index} className="rounded-lg border border-ink-700 bg-ink-800 p-3">
                                    <div className="grid grid-cols-2 gap-3 lg:grid-cols-6">
                                        <div>
                                            <label className="mb-1 block text-xs text-gray-500">Key</label>
                                            <input
                                                className={inputClass}
                                                value={tag.key}
                                                onChange={(e) => updateTag(index, { key: e.target.value })}
                                            />
                                        </div>
                                        <div>
                                            <label className="mb-1 block text-xs text-gray-500">Name</label>
                                            <input
                                                className={inputClass}
                                                value={tag.name}
                                                onChange={(e) => updateTag(index, { name: e.target.value })}
                                            />
                                        </div>
                                        <div>
                                            <label className="mb-1 block text-xs text-gray-500">Register</label>
                                            <input
                                                type="number"
                                                className={inputClass}
                                                value={tag.register}
                                                onChange={(e) => updateTag(index, { register: Number(e.target.value) })}
                                            />
                                        </div>
                                        <div>
                                            <label className="mb-1 block text-xs text-gray-500">Reg type</label>
                                            <select
                                                className={inputClass}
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
                                            </select>
                                        </div>
                                        <div>
                                            <label className="mb-1 block text-xs text-gray-500">Scale</label>
                                            <input
                                                className={inputClass}
                                                value={tag.scale}
                                                onChange={(e) => updateTag(index, { scale: e.target.value })}
                                            />
                                        </div>
                                        <div>
                                            <label className="mb-1 block text-xs text-gray-500">Group</label>
                                            <input
                                                className={inputClass}
                                                value={tag.display_group}
                                                onChange={(e) => updateTag(index, { display_group: e.target.value })}
                                            />
                                        </div>
                                        <div>
                                            <label className="mb-1 block text-xs text-gray-500">Unit</label>
                                            <input
                                                className={inputClass}
                                                value={tag.unit}
                                                onChange={(e) => updateTag(index, { unit: e.target.value })}
                                            />
                                        </div>
                                        <div>
                                            <label className="mb-1 block text-xs text-gray-500">Decimals</label>
                                            <input
                                                type="number"
                                                className={inputClass}
                                                value={tag.decimals}
                                                onChange={(e) => updateTag(index, { decimals: Number(e.target.value) })}
                                            />
                                        </div>
                                        <div>
                                            <label className="mb-1 block text-xs text-gray-500">Min</label>
                                            <input
                                                type="number"
                                                className={inputClass}
                                                value={tag.min ?? ''}
                                                onChange={(e) =>
                                                    updateTag(index, {
                                                        min: e.target.value === '' ? null : Number(e.target.value),
                                                    })
                                                }
                                            />
                                        </div>
                                        <div>
                                            <label className="mb-1 block text-xs text-gray-500">Max</label>
                                            <input
                                                type="number"
                                                className={inputClass}
                                                value={tag.max ?? ''}
                                                onChange={(e) =>
                                                    updateTag(index, {
                                                        max: e.target.value === '' ? null : Number(e.target.value),
                                                    })
                                                }
                                            />
                                        </div>
                                        <div className="flex items-end">
                                            <button
                                                type="button"
                                                onClick={() => removeTag(index)}
                                                className="rounded-md border border-red-500/30 bg-red-500/10 px-2.5 py-2 text-xs font-medium text-red-300 hover:bg-red-500/20"
                                            >
                                                Remove
                                            </button>
                                        </div>
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                </Card>

                {!isCreate ? (
                    <Card>
                        <div className="flex flex-wrap items-center gap-3">
                            <h2 className="text-sm font-semibold uppercase tracking-wide text-gray-400">Diagnostics</h2>
                            <button
                                type="button"
                                onClick={runTestRead}
                                disabled={busy}
                                className="rounded-md bg-cyan-500 px-3 py-1.5 text-sm font-semibold text-ink-950 hover:bg-cyan-400 disabled:opacity-60"
                            >
                                Test read
                            </button>
                            <button
                                type="button"
                                onClick={runScan}
                                disabled={busy}
                                className="rounded-md border border-ink-600 bg-ink-800 px-3 py-1.5 text-sm font-medium text-gray-300 hover:bg-ink-700 disabled:opacity-60"
                            >
                                Scan bus
                            </button>
                        </div>

                        {testError ? <p className="mt-3 text-sm text-red-400">{testError}</p> : null}
                        {testRead ? (
                            <div className="mt-4 overflow-x-auto">
                                <table className="w-full min-w-[560px] text-left text-sm">
                                    <thead>
                                        <tr className="border-b border-ink-700 text-xs uppercase tracking-wide text-gray-500">
                                            <th className="px-2 py-2 font-medium">Tag</th>
                                            <th className="px-2 py-2 font-medium">Raw</th>
                                            <th className="px-2 py-2 font-medium">Scaled</th>
                                            <th className="px-2 py-2 font-medium">Status</th>
                                            <th className="px-2 py-2 font-medium">Reason</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {Object.entries(testRead.tags).map(([key, result]) => (
                                            <tr key={key} className="border-b border-ink-800 last:border-0">
                                                <td className="px-2 py-2 font-mono text-xs text-gray-300">{key}</td>
                                                <td className="px-2 py-2 font-mono text-xs text-gray-400">
                                                    {result.raw === null ? '—' : result.raw}
                                                </td>
                                                <td className="px-2 py-2 font-mono text-xs text-gray-400">
                                                    {result.scaled === null ? '—' : result.scaled}
                                                </td>
                                                <td className="px-2 py-2">
                                                    <StatusBadge status={result.status as SampleStatus} />
                                                </td>
                                                <td className="px-2 py-2 text-xs text-gray-500">
                                                    {result.reason ?? ''}
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        ) : null}

                        {scanError ? <p className="mt-3 text-sm text-red-400">{scanError}</p> : null}
                        {scan ? (
                            <p className="mt-3 text-sm text-gray-300">
                                Found unit ids:{' '}
                                <span className="font-mono text-gray-100">
                                    {scan.found.length > 0 ? scan.found.join(', ') : 'none'}
                                </span>
                            </p>
                        ) : null}
                    </Card>
                ) : null}

                <div className="flex items-center gap-3">
                    <button
                        type="submit"
                        disabled={processing}
                        className="rounded-lg bg-cyan-500 px-4 py-2 text-sm font-semibold text-ink-950 hover:bg-cyan-400 disabled:cursor-not-allowed disabled:opacity-60"
                    >
                        {processing ? 'Saving…' : 'Save device'}
                    </button>
                </div>
            </form>
        </>
    );
};

DevicesEdit.layout = (page) => <Authenticated>{page}</Authenticated>;

export default DevicesEdit;
