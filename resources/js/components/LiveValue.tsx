import { formatNumber } from '../lib/format';
import { cn } from '../lib/utils';
import type { LiveValue as LiveValueType } from '../types';
import { Tooltip, TooltipContent, TooltipTrigger } from './ui/tooltip';

interface Props {
    live?: LiveValueType | null;
    unit: string;
    decimals: number;
    size?: 'sm' | 'default' | 'lg' | 'xl';
    className?: string;
}

const SIZES = {
    sm: 'text-sm',
    default: 'text-lg',
    lg: 'text-2xl',
    xl: 'text-3xl',
} as const;

export default function LiveValue({ live, unit, decimals, size = 'default', className }: Props) {
    const missing = !live || live.v === null || live.s !== 'GOOD';
    const reason = !live ? 'No data yet' : live.s === 'GOOD' ? `Updated ${live.ts ?? ''}` : `Data is ${live.s}`;

    const content = (
        <span
            className={cn(
                'tabular inline-flex items-baseline gap-0.5 font-semibold tracking-tight',
                SIZES[size],
                missing && 'text-muted-foreground',
                className,
            )}
        >
            {missing ? '—' : formatNumber(live.v as number, decimals)}
            {!missing && unit ? <span className="text-xs font-medium text-muted-foreground">{unit}</span> : null}
        </span>
    );

    if (!missing) return content;

    return (
        <Tooltip>
            <TooltipTrigger asChild>
                <span className="cursor-help decoration-muted-foreground/50 decoration-dotted underline-offset-4 hover:underline">
                    {content}
                </span>
            </TooltipTrigger>
            <TooltipContent>{reason}</TooltipContent>
        </Tooltip>
    );
}
