import type { ComponentProps } from 'react';
import { cn } from '../../lib/utils';

export function Separator({ className, ...props }: ComponentProps<'div'>) {
    return (
        <div
            data-slot="separator"
            role="separator"
            className={cn('h-px w-full shrink-0 bg-border', className)}
            {...props}
        />
    );
}

export function Skeleton({ className, ...props }: ComponentProps<'div'>) {
    return <div data-slot="skeleton" className={cn('animate-pulse rounded-md bg-muted', className)} {...props} />;
}

export function PageHeader({
    title,
    description,
    children,
    className,
}: {
    title: string;
    description?: string;
    children?: React.ReactNode;
    className?: string;
}) {
    return (
        <div className={cn('mb-6 flex flex-wrap items-start justify-between gap-4', className)}>
            <div className="flex flex-col gap-1">
                <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
                {description ? <p className="text-sm text-muted-foreground">{description}</p> : null}
            </div>
            {children ? <div className="flex flex-wrap items-center gap-2">{children}</div> : null}
        </div>
    );
}

export function EmptyState({
    title,
    hint,
    icon,
    action,
}: {
    title: string;
    hint?: string;
    icon?: React.ReactNode;
    action?: React.ReactNode;
}) {
    return (
        <div className="flex flex-col items-center justify-center gap-3 rounded-xl border border-dashed bg-card px-6 py-14 text-center">
            {icon ? <div className="text-muted-foreground">{icon}</div> : null}
            <div className="flex flex-col gap-1">
                <p className="font-medium">{title}</p>
                {hint ? <p className="max-w-md text-sm text-muted-foreground">{hint}</p> : null}
            </div>
            {action}
        </div>
    );
}
