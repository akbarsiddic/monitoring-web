import { AlertTriangle } from 'lucide-react';
import { Badge } from './ui/badge';
import type { AlarmSeverity } from '../types';

export default function AlarmBadge({ severity }: { severity: AlarmSeverity }) {
    if (severity === 'critical') {
        return (
            <Badge variant="destructive">
                <AlertTriangle />
                Critical
            </Badge>
        );
    }

    if (severity === 'warning') {
        return (
            <Badge variant="warning">
                <AlertTriangle />
                Warning
            </Badge>
        );
    }

    return (
        <Badge variant="info">
            <AlertTriangle />
            Info
        </Badge>
    );
}
