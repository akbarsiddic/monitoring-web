import { Link, usePage } from '@inertiajs/react';
import {
    Activity,
    AlertTriangle,
    ChevronDown,
    Gauge,
    Home,
    LogOut,
    Menu,
    ScrollText,
    Settings,
    Sliders,
    Users,
    X,
} from 'lucide-react';
import { useState } from 'react';
import type { ReactNode } from 'react';
import { cn } from '../lib/utils';
import type { PageComponent, Role, SharedPageProps } from '../types';
import { Button } from '../components/ui/button';
import { TooltipProvider } from '../components/ui/tooltip';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuLabel,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from '../components/ui/dropdown-menu';

const NAV = [
    { href: '/', label: 'Overview', Icon: Home, roles: ['viewer', 'operator', 'engineer', 'admin'] },
    { href: '/devices', label: 'Devices', Icon: Gauge, roles: ['viewer', 'operator', 'engineer', 'admin'] },
    { href: '/history', label: 'History', Icon: Activity, roles: ['viewer', 'operator', 'engineer', 'admin'] },
    { href: '/alarms', label: 'Alarms', Icon: AlertTriangle, roles: ['viewer', 'operator', 'engineer', 'admin'] },
    { href: '/simulator', label: 'Simulator', Icon: Sliders, roles: ['engineer', 'admin'] },
    { href: '/settings', label: 'Settings', Icon: Settings, roles: ['engineer', 'admin'] },
    { href: '/users', label: 'Users', Icon: Users, roles: ['admin'] },
    { href: '/audit-logs', label: 'Audit log', Icon: ScrollText, roles: ['admin'] },
] as const;

const ROLE_RANK: Record<Role, number> = { viewer: 0, operator: 1, engineer: 2, admin: 3 };

function Brand({ compact = false }: { compact?: boolean }) {
    return (
        <Link href="/" className="flex items-center gap-2.5 font-semibold tracking-tight">
            <span className="flex size-8 items-center justify-center rounded-lg bg-primary text-primary-foreground shadow-sm">
                <Activity className="size-4" strokeWidth={2.5} />
            </span>
            {!compact ? <span className="text-[15px]">Web Monitoring</span> : null}
        </Link>
    );
}

function NavLinks({ role, path, onNavigate }: { role: Role; path: string; onNavigate?: () => void }) {
    return (
        <nav className="flex flex-col gap-0.5">
            {NAV.filter((item) => ROLE_RANK[role] >= ROLE_RANK[item.roles[0] as Role]).map((item) => {
                const active = item.href === '/' ? path === '/' : path.startsWith(item.href);
                const { Icon } = item;

                return (
                    <Link
                        key={item.href}
                        href={item.href}
                        onClick={onNavigate}
                        className={cn(
                            'flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium transition-colors',
                            active
                                ? 'bg-primary/10 text-primary'
                                : 'text-muted-foreground hover:bg-accent hover:text-accent-foreground',
                        )}
                    >
                        <Icon className="size-4" />
                        {item.label}
                    </Link>
                );
            })}
        </nav>
    );
}

function UserMenu({ name, email, role }: { name: string; email: string; role: Role }) {
    return (
        <DropdownMenu>
            <DropdownMenuTrigger asChild>
                <Button variant="ghost" className="h-9 gap-2 px-2">
                    <span className="flex size-7 items-center justify-center rounded-full bg-primary/10 text-xs font-semibold uppercase text-primary">
                        {name.slice(0, 2)}
                    </span>
                    <span className="hidden text-left sm:flex sm:flex-col sm:leading-tight">
                        <span className="text-sm font-medium">{name}</span>
                        <span className="text-[11px] capitalize text-muted-foreground">{role}</span>
                    </span>
                    <ChevronDown className="size-4 text-muted-foreground" />
                </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-56">
                <DropdownMenuLabel>
                    <span className="block text-sm font-medium text-foreground">{name}</span>
                    <span className="block truncate text-xs text-muted-foreground">{email}</span>
                </DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuItem asChild>
                    <Link href="/logout" method="post" as="button" className="w-full">
                        <LogOut />
                        Sign out
                    </Link>
                </DropdownMenuItem>
            </DropdownMenuContent>
        </DropdownMenu>
    );
}

const Authenticated: PageComponent<{ children?: ReactNode }> = ({ children }) => {
    const { props } = usePage<SharedPageProps>();
    const user = props.auth?.user;
    const role: Role = user?.role ?? 'viewer';
    const path = typeof window !== 'undefined' ? window.location.pathname : '/';
    const [mobileOpen, setMobileOpen] = useState(false);

    return (
        <TooltipProvider delayDuration={200}>
            <div className="min-h-screen bg-background">
                <aside className="fixed inset-y-0 left-0 z-30 hidden w-60 flex-col border-r bg-card lg:flex">
                    <div className="flex h-16 items-center px-5">
                        <Brand />
                    </div>
                    <div className="flex-1 overflow-y-auto px-3 py-2">
                        <NavLinks role={role} path={path} />
                    </div>
                    <div className="border-t px-3 py-3 text-[11px] text-muted-foreground">
                        Read-only Modbus monitoring
                    </div>
                </aside>

                {mobileOpen ? (
                    <div className="fixed inset-0 z-40 lg:hidden">
                        <div
                            className="absolute inset-0 bg-foreground/40 animate-in fade-in-0"
                            onClick={() => setMobileOpen(false)}
                            aria-hidden="true"
                        />
                        <aside className="absolute inset-y-0 left-0 flex w-72 flex-col border-r bg-card animate-in slide-in-from-left">
                            <div className="flex h-16 items-center justify-between px-5">
                                <Brand />
                                <Button
                                    variant="ghost"
                                    size="icon-sm"
                                    onClick={() => setMobileOpen(false)}
                                    aria-label="Close menu"
                                >
                                    <X />
                                </Button>
                            </div>
                            <div className="flex-1 overflow-y-auto px-3 py-2">
                                <NavLinks role={role} path={path} onNavigate={() => setMobileOpen(false)} />
                            </div>
                        </aside>
                    </div>
                ) : null}

                <div className="lg:pl-60">
                    <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-3 border-b bg-card px-4 sm:px-6">
                        <div className="flex items-center gap-2 lg:hidden">
                            <Button
                                variant="ghost"
                                size="icon-sm"
                                onClick={() => setMobileOpen(true)}
                                aria-label="Open menu"
                            >
                                <Menu />
                            </Button>
                            <Brand compact />
                        </div>

                        <div className="ml-auto">
                            {user ? <UserMenu name={user.name} email={user.email} role={role} /> : null}
                        </div>
                    </header>

                    <main className="mx-auto w-full max-w-[1400px] px-4 py-6 sm:px-6 lg:px-8 lg:py-8">{children}</main>
                </div>
            </div>
        </TooltipProvider>
    );
};

export default Authenticated;
