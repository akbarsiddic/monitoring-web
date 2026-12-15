import { router } from '@inertiajs/react';
import { Card, CardContent } from '../../components/ui/card';
import { Select } from '../../components/ui/input';
import { EmptyState, PageHeader } from '../../components/ui/primitives';
import Authenticated from '../../layouts/Authenticated';
import { SIMULATOR_BEHAVIORS } from '../../types';
import type { DeviceRef, PageComponent } from '../../types';

interface Props {
    devices: DeviceRef[];
    behaviors: string[];
}

const SimulatorIndex: PageComponent<Props> = ({ devices, behaviors }) => {
    const options = behaviors.length > 0 ? behaviors : [...SIMULATOR_BEHAVIORS];

    const setBehavior = (deviceKey: string, behavior: string) => {
        router.post('/simulator/behavior', { device_key: deviceKey, behavior }, { preserveScroll: true });
    };

    return (
        <>
            <PageHeader title="Simulator" description="Drive simulated devices through test behaviors" />

            {devices.length === 0 ? (
                <EmptyState
                    title="No simulator devices"
                    hint="Add a device with the sim transport to control it here."
                />
            ) : (
                <div className="flex flex-col gap-3">
                    {devices.map((device) => (
                        <Card key={device.id} className="py-0">
                            <CardContent className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
                                <div className="min-w-0">
                                    <p className="truncate text-sm font-medium">{device.name}</p>
                                    <p className="truncate font-mono text-xs text-muted-foreground">{device.key}</p>
                                </div>
                                <Select
                                    aria-label={`Behavior for ${device.name}`}
                                    className="w-48"
                                    defaultValue=""
                                    onChange={(e) => {
                                        if (e.target.value) setBehavior(device.key, e.target.value);
                                    }}
                                >
                                    <option value="" disabled>
                                        Set behavior…
                                    </option>
                                    {options.map((behavior) => (
                                        <option key={behavior} value={behavior}>
                                            {behavior}
                                        </option>
                                    ))}
                                </Select>
                            </CardContent>
                        </Card>
                    ))}
                </div>
            )}

            <p className="mt-4 text-xs text-muted-foreground">
                A <code className="font-mono">fault_silent</code> device stops reporting, goes stale, then offline, and
                raises an alarm.
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
                Behaviors: {SIMULATOR_BEHAVIORS.join(', ')}. Selecting a behavior pushes it to the poller.
            </p>
        </>
    );
};

SimulatorIndex.layout = (page) => <Authenticated>{page}</Authenticated>;

export default SimulatorIndex;
