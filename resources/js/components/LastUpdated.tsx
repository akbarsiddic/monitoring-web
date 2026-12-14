import { formatAbsoluteJakarta, formatRelative } from '../lib/format';

interface Props {
    at?: string | null;
    paused?: boolean;
    onTogglePause?: () => void;
}

export default function LastUpdated({ at, paused = false, onTogglePause }: Props) {
    return (
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-gray-400">
            {onTogglePause ? (
                <button
                    type="button"
                    onClick={onTogglePause}
                    className={`inline-flex items-center gap-1 rounded-md border px-2 py-1 text-xs font-medium transition-colors ${
                        paused
                            ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300 hover:bg-emerald-500/20'
                            : 'border-gray-700 bg-ink-800 text-gray-300 hover:bg-ink-700'
                    }`}
                >
                    {paused ? (
                        <>
                            <svg viewBox="0 0 20 20" fill="currentColor" className="h-3 w-3" aria-hidden="true">
                                <path
                                    fillRule="evenodd"
                                    d="M10 18a8 8 0 1 0 0-16 8 8 0 0 0 0 16Zm3.707-8.707-4 4a1 1 0 0 1-1.414-1.414L10.586 10 8.293 7.707a1 1 0 0 1 1.414-1.414l4 4a1 1 0 0 1 0 1.414Z"
                                    clipRule="evenodd"
                                />
                            </svg>
                            Resume
                        </>
                    ) : (
                        <>
                            <svg viewBox="0 0 20 20" fill="currentColor" className="h-3 w-3" aria-hidden="true">
                                <path
                                    fillRule="evenodd"
                                    d="M10 18a8 8 0 1 0 0-16 8 8 0 0 0 0 16ZM8 7a1 1 0 0 0-1 1v4a1 1 0 0 0 2 0V8a1 1 0 0 0-1-1Zm4 0a1 1 0 0 0-1 1v4a1 1 0 0 0 2 0V8a1 1 0 0 0-1-1Z"
                                    clipRule="evenodd"
                                />
                            </svg>
                            Pause
                        </>
                    )}
                </button>
            ) : null}

            <span className={paused ? 'text-amber-300' : ''}>{paused ? 'Paused' : 'Updated'}</span>
            <span>{at ? formatRelative(at) : '—'}</span>
            <span className="text-gray-600" aria-hidden="true">
                ·
            </span>
            <span>{at ? formatAbsoluteJakarta(at) : '—'}</span>
        </div>
    );
}
