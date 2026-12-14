interface Props {
    title: string;
    hint?: string;
}

export default function EmptyState({ title, hint }: Props) {
    return (
        <div className="flex flex-col items-center justify-center gap-1 rounded-xl border border-dashed border-ink-700 bg-ink-900/40 px-6 py-12 text-center">
            <p className="text-sm font-medium text-gray-400">{title}</p>
            {hint ? <p className="text-xs text-gray-600">{hint}</p> : null}
        </div>
    );
}
