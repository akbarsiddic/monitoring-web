import { Pause, Play } from 'lucide-react';
import { formatAbsoluteJakarta, formatRelative } from '../lib/format';
import { Button } from './ui/button';

interface Props {
    at?: string | null;
    paused?: boolean;
    onTogglePause?: () => void;
}

export default function LastUpdated({ at, paused = false, onTogglePause }: Props) {
    return (
        <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
            {onTogglePause ? (
                <Button variant="outline" size="sm" onClick={onTogglePause} className="h-7 gap-1.5 px-2 text-xs">
                    {paused ? <Play className="size-3" /> : <Pause className="size-3" />}
                    {paused ? 'Resume' : 'Pause'}
                </Button>
            ) : null}

            <span className={paused ? 'font-medium text-warning' : ''}>{paused ? 'Paused' : 'Live'}</span>
            <span aria-hidden="true">·</span>
            <span className="tabular">{at ? formatRelative(at) : '—'}</span>
            <span aria-hidden="true">·</span>
            <span className="tabular">{at ? formatAbsoluteJakarta(at) : '—'}</span>
        </div>
    );
}
