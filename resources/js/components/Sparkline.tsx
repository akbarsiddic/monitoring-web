import { Line, LineChart, ResponsiveContainer, YAxis } from 'recharts';
import type { SeriesPoint } from '../types';

const CHART_1 = 'var(--color-chart-1)';

export default function Sparkline({
    data,
    color = CHART_1,
    height = 40,
}: {
    data: SeriesPoint[];
    color?: string;
    height?: number;
}) {
    const points = data.map(([ts, v]) => ({ ts, v }));
    const hasData = points.some((p) => p.v !== null);

    if (!hasData) {
        return (
            <div style={{ height }} className="flex w-full items-center justify-center text-xs text-muted-foreground">
                collecting…
            </div>
        );
    }

    return (
        <div style={{ height }} className="w-full">
            <ResponsiveContainer width="100%" height="100%">
                <LineChart data={points} margin={{ top: 3, right: 2, bottom: 0, left: 2 }}>
                    <YAxis hide domain={['auto', 'auto']} />
                    <Line
                        type="monotone"
                        dataKey="v"
                        stroke={color}
                        strokeWidth={1.75}
                        dot={false}
                        connectNulls={false}
                        isAnimationActive={false}
                    />
                </LineChart>
            </ResponsiveContainer>
        </div>
    );
}
