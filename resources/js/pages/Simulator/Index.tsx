import { router } from '@inertiajs/react';
import EmptyState from '../../components/EmptyState';
import PageHeader from '../../components/PageHeader';
import Authenticated from '../../layouts/Authenticated';
import { SIMULATOR_BEHAVIORS } from '../../types';
import type { DeviceRef, PageComponent } from '../../types';

interface Props {
    devices: DeviceRef[];
    behaviors: string[];
}

const SimulatorIndex: PageComponent<Props> = ({ devices, behaviors }) => {
    const options = behaviors.length > 0 ? behaviors : SIMULATOR_BEHAVIORS;

    const setBehavior = (deviceKey: string, behavior: string) => {
        router.post('/simulator/behavior', { device_key: deviceKey, behavior }, { preserveScroll: true });
    };

    return (
        <>
            <PageHeader title="Simulator" subtitle="Drive simulated devices through test behaviors" />

            {devices.length === 0 ? (
                <EmptyState
                    title="No simulator devices"
                    hint="Add a device with the sim transport to control it here."
                />
            ) : (
                <ul className="flex flex-col gap-3">
                    {devices.map((device) => (
                        <li
                            key={device.id}
                            className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-ink-700 bg-ink-850 px-4 py-3"
                        >
                            <div className="min-w-0">
                                <p className="truncate text-sm font-medium text-gray-100">{device.name}</p>
                                <p className="truncate font-mono text-xs text-gray-500">{device.key}</p>
                            </div>
                            <select
                                aria-label={`Behavior for ${device.name}`}
                                className="rounded-lg border border-ink-600 bg-ink-800 px-3 py-2 text-sm text-gray-100 focus:border-cyan-500 focus:outline-none focus:ring-1 focus:ring-cyan-500"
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
                            </select>
                        </li>
                    ))}
                </ul>
            )}

            <p className="mt-4 text-xs text-gray-600">
                Behaviors: {SIMULATOR_BEHAVIORS.join(', ')}. Select a behavior to push it to the poller.
            </p>
        </>
    );
};

SimulatorIndex.layout = (page) => <Authenticated>{page}</Authenticated>;

export default SimulatorIndex;
