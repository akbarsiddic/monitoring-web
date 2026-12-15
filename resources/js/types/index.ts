// Prop shapes mirror docs/CONTRACT.md §5 & §9; ambiguous choices live in types/NOTES.md.

import type { ReactNode } from 'react';

export type SampleStatus = 'GOOD' | 'STALE' | 'OFFLINE' | 'BAD' | 'UNCERTAIN';
export type DeviceStatus = 'online' | 'stale' | 'offline';
export type Role = 'viewer' | 'operator' | 'engineer' | 'admin';
export type AlarmState = 'raised' | 'acked' | 'cleared';
export type AlarmSeverity = 'info' | 'warning' | 'critical';
export type RegisterType = 'uint16' | 'uint32' | 'int16';
export type Transport = 'rtu' | 'rtu_over_tcp' | 'sim';

export interface LiveValue {
    v: number | null;
    s: SampleStatus;
    ts: string | null;
}

export interface DeviceSummaryTag {
    id: number;
    key: string;
    name: string;
    unit: string;
    decimals: number;
    display_group: string;
    sort: number;
    hidden: boolean;
}

export interface DeviceSummary {
    id: number;
    key: string;
    name: string;
    driver: string;
    transport: Transport;
    status: DeviceStatus;
    enabled: boolean;
    last_seen_at: string | null;
    poll_interval_ms: number;
    tags: DeviceSummaryTag[];
}

export interface Tag {
    id: number;
    device_id: number;
    key: string;
    name: string;
    unit: string;
    decimals: number;
    min: number | null;
    max: number | null;
    register: number;
    reg_type: RegisterType;
    word_order: string;
    part: 'high' | 'low' | null;
    scale: string;
    interval_ms: number;
    display_group: string;
    sort: number;
    hidden: boolean;
}

export interface DeviceLive {
    status: DeviceStatus;
    last_seen: string | null;
    tags: Record<string, LiveValue>;
}

export interface LiveSnapshot {
    devices: Record<string, DeviceLive>;
}

export type SeriesPoint = [number, number | null];

export interface Series {
    tag_id: number;
    points: SeriesPoint[];
}

export interface SeriesResponse {
    series: Series[];
}

export type SparklineData = Record<string, SeriesPoint[]>;

export interface Alarm {
    id: number;
    device_id: number;
    tag_id: number | null;
    state: AlarmState;
    severity: AlarmSeverity;
    raised_at: string;
    acked_at: string | null;
    cleared_at: string | null;
    value_at_raise: number | null;
    message: string;
    device_key: string;
    tag_key: string;
    tag_name: string;
}

export interface DeviceRef {
    id: number;
    key: string;
    name: string;
    transport?: Transport;
}

export interface TagRef {
    id: number;
    device_id: number;
    key: string;
    name: string;
    unit: string;
    decimals: number;
}

export interface Tariff {
    id: number;
    name: string;
    price_per_kwh: number;
    currency: string;
}

export interface User {
    id: number;
    name: string;
    email: string;
    role: Role;
}

export interface AuditLog {
    id: number;
    user_id: number | null;
    action: string;
    subject_type: string;
    subject_id: number | null;
    ip: string | null;
    created_at: string;
}

export interface AuthUser {
    id: number;
    name: string;
    email: string;
    role: Role;
}

export interface SharedPageProps {
    [key: string]: unknown;
    name?: string;
    status?: string | null;
    auth?: {
        user: AuthUser | null;
    };
}

export interface TestReadTagResult {
    raw: number | null;
    scaled: number | null;
    status: SampleStatus;
    reason: string | null;
}

export interface TestReadResponse {
    tags: Record<string, TestReadTagResult>;
}

export interface ScanResponse {
    found: number[];
}

export const SIMULATOR_BEHAVIORS = [
    'normal',
    'load_steps',
    'fault_stuck',
    'fault_silent',
    'fault_garbage',
    'fault_scaling',
] as const;

export type SimulatorBehavior = (typeof SIMULATOR_BEHAVIORS)[number];

export interface RtuConnection {
    port: string;
    baud: number;
    bytesize: number;
    parity: string;
    stopbits: number;
    unit_id: number;
    timeout_ms: number;
    retries: number;
}

export interface RtuOverTcpConnection {
    host: string;
    port: number;
    unit_id: number;
    timeout_ms: number;
    retries: number;
}

export interface SimConnection {
    pty: string | null;
}

export type ConnectionConfig = RtuConnection | RtuOverTcpConnection | SimConnection;

export interface PageComponent<P = Record<string, never>> {
    (props: P): ReactNode;
    layout?: (page: ReactNode) => ReactNode;
}
