import type { DeviceLive, DeviceStatus } from '../types';

export interface TagLike {
    key: string;
    hidden?: boolean;
}

export type InsightTone = 'ok' | 'idle' | 'warn' | 'bad';

export interface InsightFact {
    label: string;
    value: string;
    tone?: InsightTone;
}

export interface DeviceInsight {
    tone: InsightTone;
    headline: string;
    summary: string;
    facts: InsightFact[];
}

const NOMINAL_HZ = 50;
const NO_LOAD_AMPS = 0.05;
const NO_LOAD_WATTS = 1;
const BALANCE_WARN_PCT = 1;
const BALANCE_BAD_PCT = 3;
const HZ_WARN = 0.5;
const HZ_BAD = 1;

function good(live: DeviceLive | null | undefined, key: string): number | null {
    const value = live?.tags?.[key];
    if (!value || value.s !== 'GOOD' || typeof value.v !== 'number') return null;
    return value.v;
}

function mean(values: (number | null)[]): number | null {
    const present = values.filter((v): v is number => v !== null);
    if (present.length === 0) return null;
    return present.reduce((a, b) => a + b, 0) / present.length;
}

function spreadPct(values: (number | null)[]): number | null {
    const present = values.filter((v): v is number => v !== null);
    if (present.length < 2) return null;
    const avg = mean(present) as number;
    if (avg === 0) return null;
    return ((Math.max(...present) - Math.min(...present)) / avg) * 100;
}

function fmt(value: number, decimals: number): string {
    return value.toLocaleString('en-US', { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
}

function dataFacts(live: DeviceLive | null | undefined, tags: TagLike[], pollMs: number): InsightFact[] {
    const visible = tags.filter((tag) => !tag.hidden);
    const goodCount = visible.filter((tag) => live?.tags?.[tag.key]?.s === 'GOOD').length;

    return [
        {
            label: 'Data',
            value: `${goodCount}/${visible.length} tags good · every ${(pollMs / 1000).toFixed(pollMs % 1000 === 0 ? 0 : 1)} s`,
            tone: goodCount === visible.length ? 'ok' : 'warn',
        },
    ];
}

function powerMeterInsight(live: DeviceLive | null | undefined, tags: TagLike[], pollMs: number): DeviceInsight {
    const phaseV = [good(live, 'uan'), good(live, 'ubn'), good(live, 'ucn')];
    const lineV = [good(live, 'uab'), good(live, 'ubc'), good(live, 'uca')];
    const amps = [good(live, 'ia'), good(live, 'ib'), good(live, 'ic')];

    const vPhase = mean(phaseV);
    const vLine = mean(lineV);
    const aMean = mean(amps);
    const watts = good(live, 'psum');
    const pf = good(live, 'pfsum');
    const hz = good(live, 'f');
    const energy = good(live, 'eimp');

    const balance = spreadPct(phaseV);
    const idle = aMean !== null && aMean < NO_LOAD_AMPS && (watts ?? 0) < NO_LOAD_WATTS;

    const facts: InsightFact[] = [];

    if (vPhase !== null) {
        facts.push({
            label: 'Supply',
            value: vLine !== null ? `${fmt(vPhase, 1)} V L-N · ${fmt(vLine, 1)} V L-L` : `${fmt(vPhase, 1)} V L-N`,
        });
    }

    if (balance !== null) {
        const tone: InsightTone = balance < BALANCE_WARN_PCT ? 'ok' : balance < BALANCE_BAD_PCT ? 'warn' : 'bad';
        facts.push({
            label: 'Phase balance',
            value: balance < 0.05 ? 'balanced' : `${fmt(balance, 1)}% spread`,
            tone,
        });
    }

    if (amps.some((a) => a !== null)) {
        const aText = amps
            .filter((a): a is number => a !== null)
            .map((a) => fmt(a, 2))
            .join(' / ');
        facts.push({
            label: 'Load',
            value: idle ? `no load · ${aText} A` : `${aText} A · ${fmt(watts ?? 0, 0)} W`,
            tone: idle ? 'idle' : 'ok',
        });
    }

    if (pf !== null) {
        facts.push({ label: 'Power factor', value: idle ? '— (no load)' : fmt(pf, 3) });
    }

    if (hz !== null) {
        const dev = Math.abs(hz - NOMINAL_HZ);
        const tone: InsightTone = dev <= HZ_WARN ? 'ok' : dev <= HZ_BAD ? 'warn' : 'bad';
        facts.push({
            label: 'Frequency',
            value: `${fmt(hz, 2)} Hz${dev <= HZ_WARN ? '' : ` (${fmt(hz - NOMINAL_HZ, 2)} Hz off nominal)`}`,
            tone,
        });
    }

    if (energy !== null) {
        facts.push({ label: 'Import energy', value: `${fmt(energy, 2)} kWh` });
    }

    facts.push(...dataFacts(live, tags, pollMs));

    const problems: string[] = [];
    if (balance !== null && balance >= BALANCE_BAD_PCT) problems.push('phase imbalance');
    if (hz !== null && Math.abs(hz - NOMINAL_HZ) > HZ_BAD) problems.push('frequency out of tolerance');

    if (problems.length > 0) {
        return {
            tone: 'warn',
            headline: 'Running with abnormal supply',
            summary: `The meter is reporting ${problems.join(' and ')}.`,
            facts,
        };
    }

    if (idle) {
        return {
            tone: 'idle',
            headline: 'Energised, idle — no load',
            summary: `Supply is stable${vPhase !== null ? ` at ${fmt(vPhase, 1)} V` : ''}, but no current is flowing: the circuit is connected and ready, nothing is drawing power.`,
            facts,
        };
    }

    return {
        tone: 'ok',
        headline: 'Running normally',
        summary: `Carrying ${fmt(watts ?? 0, 0)} W${vPhase !== null ? ` at ${fmt(vPhase, 1)} V` : ''}.`,
        facts,
    };
}

function climateInsight(live: DeviceLive | null | undefined, tags: TagLike[], pollMs: number): DeviceInsight {
    const temp = good(live, 'temp');
    const rh = good(live, 'rh');
    const facts: InsightFact[] = [];

    if (temp !== null) facts.push({ label: 'Temperature', value: `${fmt(temp, 1)} °C` });
    if (rh !== null) facts.push({ label: 'Humidity', value: `${fmt(rh, 1)} %RH` });
    facts.push(...dataFacts(live, tags, pollMs));

    const parts: string[] = [];
    if (temp !== null) parts.push(`${fmt(temp, 1)} °C`);
    if (rh !== null) parts.push(`${fmt(rh, 1)} %RH`);

    return {
        tone: 'ok',
        headline: 'Ambient conditions',
        summary: parts.length > 0 ? `Reading ${parts.join(' at ')}.` : 'Waiting for the first reading.',
        facts,
    };
}

export function deviceInsight(
    live: DeviceLive | null | undefined,
    tags: TagLike[],
    status: DeviceStatus,
    pollIntervalMs: number,
): DeviceInsight {
    const base = { facts: dataFacts(live, tags, pollIntervalMs) };

    if (status === 'offline' || !live) {
        return {
            tone: 'bad',
            headline: 'Offline — no readings',
            summary:
                'The poller is not getting a reply for this device, so the values below are the last known ones and are not trustworthy.',
            ...base,
        };
    }

    if (status === 'stale') {
        return {
            tone: 'warn',
            headline: 'Stale — readings have stopped updating',
            summary: 'Values are marked stale: the device has missed polls but has not failed completely yet.',
            ...base,
        };
    }

    const isPowerMeter = tags.some((tag) => tag.key === 'uan' || tag.key === 'psum');
    const isClimate = tags.some((tag) => tag.key === 'temp' || tag.key === 'rh');

    if (isPowerMeter) return powerMeterInsight(live, tags, pollIntervalMs);
    if (isClimate) return climateInsight(live, tags, pollIntervalMs);

    return {
        tone: 'ok',
        headline: 'Online',
        summary: 'The device is answering polls.',
        ...base,
    };
}
