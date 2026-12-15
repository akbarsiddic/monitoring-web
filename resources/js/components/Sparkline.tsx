import { Line, LineChart, ResponsiveContainer, XAxis, YAxis } from 'recharts';
import type { SeriesPoint } from '../types';

interface Props {
    data: SeriesPoint[];
    color?: string;
    height?: number;
}

export default function Sparkline({ data, color = '#22d3ee', height = 48 }: Props) {
    const points = data.map(([ts, v]) => ({ ts, v }));

    if (points.length === 0) {
        return (
            <div style={{ height }} className="flex w-full items-center justify-center text-xs text-gray-600">
                collecting…
            </div>
        );
    }

    return (
        <div style={{ height }} className="w-full">
            <ResponsiveContainer width="100%" height="100%">
                <LineChart data={points} margin={{ top: 2, right: 2, bottom: 2, left: 2 }}>
                    <XAxis dataKey="ts" type="number" domain={['dataMin', 'dataMax']} hide />
                    <YAxis hide domain={['auto', 'auto']} />
                    <Line
                        type="monotone"
                        dataKey="v"
                        stroke={color}
                        strokeWidth={1.5}
                        dot={false}
                        connectNulls={false}
                        isAnimationActive={false}
                    />
                </LineChart>
            </ResponsiveContainer>
        </div>
    );
}
