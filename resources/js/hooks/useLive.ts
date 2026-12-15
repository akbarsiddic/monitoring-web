import { useEffect, useRef, useState } from 'react';
import type { LiveSnapshot, SeriesPoint } from '../types';

const HISTORY_WINDOW_MS = 5 * 60 * 1000;

export interface UseLiveResult {
    live: LiveSnapshot | null;
    paused: boolean;
    setPaused: (paused: boolean) => void;
    lastUpdated: string | null;
    /** Rolling 5-minute GOOD-value buffer keyed `"<deviceKey>:<tagKey>"`. */
    history: Record<string, SeriesPoint[]>;
}

export function useLive(intervalMs = 1000, initial: LiveSnapshot | null = null): UseLiveResult {
    const [live, setLive] = useState<LiveSnapshot | null>(initial);
    const [paused, setPaused] = useState(false);
    const [lastUpdated, setLastUpdated] = useState<string | null>(null);
    const [history, setHistory] = useState<Record<string, SeriesPoint[]>>({});

    const pausedRef = useRef(paused);
    pausedRef.current = paused;

    useEffect(() => {
        if (paused) return;

        let cancelled = false;
        let timer: ReturnType<typeof setInterval> | undefined;

        const poll = async () => {
            try {
                const res = await fetch('/api/live', {
                    headers: { Accept: 'application/json' },
                });
                if (!res.ok || cancelled) return;
                const data = (await res.json()) as LiveSnapshot;
                if (cancelled) return;

                const now = Date.now();
                setLive(data);
                setLastUpdated(new Date().toISOString());
                setHistory((prev) => {
                    const next: Record<string, SeriesPoint[]> = { ...prev };
                    for (const [deviceKey, device] of Object.entries(data.devices ?? {})) {
                        for (const [tagKey, value] of Object.entries(device.tags ?? {})) {
                            if (value.s !== 'GOOD' || typeof value.v !== 'number' || !Number.isFinite(value.v)) {
                                continue;
                            }
                            const key = `${deviceKey}:${tagKey}`;
                            const points = [...(prev[key] ?? []), [now, value.v] as SeriesPoint];
                            const cutoff = now - HISTORY_WINDOW_MS;
                            next[key] = points.filter(([ts]) => ts >= cutoff);
                        }
                    }
                    return next;
                });
            } catch {
                // Ignore transient network errors and keep the last good snapshot.
            }
        };

        void poll();
        timer = setInterval(poll, intervalMs);

        return () => {
            cancelled = true;
            if (timer) clearInterval(timer);
        };
    }, [paused, intervalMs]);

    return { live, paused, setPaused, lastUpdated, history };
}
