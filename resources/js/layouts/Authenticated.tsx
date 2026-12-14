import { Link, usePage } from '@inertiajs/react';
import { useState } from 'react';
import type { ReactNode } from 'react';
import type { Role, SharedPageProps } from '../types';

interface NavItem {
    href: string;
    label: string;
    roles?: Role[];
    icon: ReactNode;
}

const NAV: NavItem[] = [
    {
        href: '/',
        label: 'Overview',
        icon: (
            <svg viewBox="0 0 20 20" fill="currentColor" className="h-5 w-5" aria-hidden="true">
                <path d="M2 10a8 8 0 0 1 16 0 8 8 0 0 1-16 0Zm6.39-2.908a.75.75 0 0 1 .766.027l3.5 2.25a.75.75 0 0 1 0 1.262l-3.5 2.25A.75.75 0 0 1 8 12.25v-4.5a.75.75 0 0 1 .39-.658Z" />
            </svg>
        ),
    },
    {
        href: '/devices',
        label: 'Devices',
        roles: ['engineer', 'admin'],
        icon: (
            <svg viewBox="0 0 20 20" fill="currentColor" className="h-5 w-5" aria-hidden="true">
                <path
                    fillRule="evenodd"
                    d="M6 3.75A2.75 2.75 0 0 1 8.75 1h2.5A2.75 2.75 0 0 1 14 3.75v.443c.572.055 1.14.122 1.706.2C17.053 4.582 18 5.75 18 7.07v3.469c0 1.126-.694 2.191-1.83 2.54-1.952.599-4.024.921-6.17.921s-4.219-.322-6.17-.921C2.694 12.73 2 11.665 2 10.539V7.07c0-1.321.947-2.489 2.294-2.676.566-.078 1.134-.145 1.706-.2V3.75Zm2.75-.25a1.25 1.25 0 0 0-1.25 1.25v.254a49.7 49.7 0 0 1 5 0V4.75a1.25 1.25 0 0 0-1.25-1.25h-2.5Z"
                    clipRule="evenodd"
                />
            </svg>
        ),
    },
    {
        href: '/history',
        label: 'History',
        icon: (
            <svg viewBox="0 0 20 20" fill="currentColor" className="h-5 w-5" aria-hidden="true">
                <path d="M10 3.5a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13ZM8.5 6a1 1 0 0 1 2 0v3.086l1.707 1.707a1 1 0 0 1-1.414 1.414l-2-2A1 1 0 0 1 8.5 9.5V6Z" />
            </svg>
        ),
    },
    {
        href: '/alarms',
        label: 'Alarms',
        icon: (
            <svg viewBox="0 0 20 20" fill="currentColor" className="h-5 w-5" aria-hidden="true">
                <path
                    fillRule="evenodd"
                    d="M10 2a1 1 0 0 1 .894.553l6 12A1 1 0 0 1 16 16H4a1 1 0 0 1-.894-1.447l6-12A1 1 0 0 1 10 2Zm0 4a1 1 0 0 1 1 1v3a1 1 0 1 1-2 0V7a1 1 0 0 1 1-1Zm0 7a1 1 0 1 0 0 2 1 1 0 0 0 0-2Z"
                    clipRule="evenodd"
                />
            </svg>
        ),
    },
    {
        href: '/simulator',
        label: 'Simulator',
        roles: ['engineer', 'admin'],
        icon: (
            <svg viewBox="0 0 20 20" fill="currentColor" className="h-5 w-5" aria-hidden="true">
                <path
                    fillRule="evenodd"
                    d="M7 2.75A2.75 2.75 0 0 1 9.75 0h.5A2.75 2.75 0 0 1 13 2.75v14.5A2.75 2.75 0 0 1 10.25 20h-.5A2.75 2.75 0 0 1 7 17.25V2.75Zm5.11 1.07a.75.75 0 0 1 .82.82l-.6 12a.75.75 0 0 1-1.492.075l.6-12a.75.75 0 0 1 .672-.895ZM6.6 3.9a.75.75 0 0 1 .75.75v10.7a.75.75 0 0 1-1.5 0V4.65a.75.75 0 0 1 .75-.75Z"
                    clipRule="evenodd"
                />
            </svg>
        ),
    },
    {
        href: '/settings',
        label: 'Settings',
        roles: ['engineer', 'admin'],
        icon: (
            <svg viewBox="0 0 20 20" fill="currentColor" className="h-5 w-5" aria-hidden="true">
                <path
                    fillRule="evenodd"
                    d="M8.34 1.804A1 1 0 0 1 9.32 1h1.36a1 1 0 0 1 .98.804l.295 1.473c.497.144.971.342 1.416.587l1.25-.834a1 1 0 0 1 1.262.125l.962.962a1 1 0 0 1 .125 1.262l-.834 1.25c.245.445.443.919.587 1.416l1.473.295a1 1 0 0 1 .804.98v1.36a1 1 0 0 1-.804.98l-1.473.295a6.95 6.95 0 0 1-.587 1.416l.834 1.25a1 1 0 0 1-.125 1.262l-.962.962a1 1 0 0 1-1.262.125l-1.25-.834a6.95 6.95 0 0 1-1.416.587l-.295 1.473a1 1 0 0 1-.98.804H9.32a1 1 0 0 1-.98-.804l-.295-1.473a6.95 6.95 0 0 1-1.416-.587l-1.25.834a1 1 0 0 1-1.262-.125l-.962-.962a1 1 0 0 1-.125-1.262l.834-1.25a6.95 6.95 0 0 1-.587-1.416l-1.473-.295A1 1 0 0 1 1 10.68V9.32a1 1 0 0 1 .804-.98l1.473-.295c.144-.497.342-.971.587-1.416l-.834-1.25a1 1 0 0 1 .125-1.262l.962-.962A1 1 0 0 1 5.38 3.03l1.25.834c.445-.245.919-.443 1.416-.587l.295-1.473ZM10 13a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z"
                    clipRule="evenodd"
                />
            </svg>
        ),
    },
    {
        href: '/users',
        label: 'Users',
        roles: ['admin'],
        icon: (
            <svg viewBox="0 0 20 20" fill="currentColor" className="h-5 w-5" aria-hidden="true">
                <path d="M10 9a3 3 0 1 0 0-6 3 3 0 0 0 0 6ZM6 8a2 2 0 1 1-4 0 2 2 0 0 1 4 0ZM6 12a1 1 0 0 1 1 1v3.5a1 1 0 0 1-1 1H3.5a1 1 0 0 1-1-1V13a1 1 0 0 1 1-1H6Zm9.5-4a2 2 0 1 1 0-4 2 2 0 0 1 0 4Zm-2.5 4a1 1 0 0 1 1-1h2.5a1 1 0 0 1 1 1v3.5a1 1 0 0 1-1 1H14a1 1 0 0 1-1-1V12Z" />
            </svg>
        ),
    },
    {
        href: '/audit-logs',
        label: 'Audit Logs',
        roles: ['admin'],
        icon: (
            <svg viewBox="0 0 20 20" fill="currentColor" className="h-5 w-5" aria-hidden="true">
                <path
                    fillRule="evenodd"
                    d="M4 3a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V5a2 2 0 0 0-2-2H4Zm1 3.5a.75.75 0 0 1 .75-.75h8.5a.75.75 0 0 1 0 1.5h-8.5A.75.75 0 0 1 5 6.5Zm.75 2.25a.75.75 0 0 0 0 1.5h5.5a.75.75 0 0 0 0-1.5h-5.5Zm0 3a.75.75 0 0 0 0 1.5h8.5a.75.75 0 0 0 0-1.5h-8.5Z"
                    clipRule="evenodd"
                />
            </svg>
        ),
    },
];

function isActive(href: string, url: string): boolean {
    if (href === '/') return url === '/' || url.startsWith('/?');
    return url === href || url.startsWith(`${href}/`);
}

function NavList({ url, items }: { url: string; items: NavItem[] }) {
    return (
        <nav className="flex flex-1 flex-col gap-1 overflow-y-auto px-3 py-4">
            {items.map((item) => (
                <Link
                    key={item.href}
                    href={item.href}
                    className={`flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                        isActive(item.href, url)
                            ? 'bg-cyan-500/10 text-cyan-300'
                            : 'text-gray-400 hover:bg-ink-800 hover:text-gray-200'
                    }`}
                >
                    {item.icon}
                    {item.label}
                </Link>
            ))}
        </nav>
    );
}

export default function Authenticated({ children }: { children: ReactNode }) {
    const { url, props } = usePage<SharedPageProps>();
    const [mobileOpen, setMobileOpen] = useState(false);

    const user = props.auth?.user ?? null;
    const role: Role = user?.role ?? 'viewer';
    const appName = props.name ?? 'Web Monitoring';

    const visibleNav = NAV.filter((item) => !item.roles || item.roles.includes(role));

    return (
        <div className="min-h-screen bg-ink-950 text-gray-200">
            <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col border-r border-ink-700 bg-ink-900 lg:flex">
                <div className="flex h-16 items-center gap-2 border-b border-ink-700 px-4">
                    <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-cyan-500/15 text-cyan-300">
                        <svg viewBox="0 0 20 20" fill="currentColor" className="h-5 w-5" aria-hidden="true">
                            <path d="M10 2a1 1 0 0 1 .894.553l4.5 9a1 1 0 0 1-.894 1.447h-9a1 1 0 0 1-.894-1.447l4.5-9A1 1 0 0 1 10 2Zm0 4.25a.75.75 0 0 0-.75.75v2a.75.75 0 0 0 1.5 0V7a.75.75 0 0 0-.75-.75Zm0 5a1 1 0 1 0 0 2 1 1 0 0 0 0-2Z" />
                        </svg>
                    </span>
                    <span className="truncate text-sm font-semibold text-gray-100">{appName}</span>
                </div>

                <NavList url={url} items={visibleNav} />

                <div className="border-t border-ink-700 p-3">
                    <div className="flex items-center gap-2 px-1">
                        <span className="flex h-8 w-8 items-center justify-center rounded-full bg-ink-700 text-xs font-semibold uppercase text-gray-300">
                            {user?.name?.slice(0, 2) ?? '?'}
                        </span>
                        <div className="min-w-0">
                            <p className="truncate text-sm font-medium text-gray-200">{user?.name ?? 'Guest'}</p>
                            <p className="truncate text-xs text-gray-500">{role}</p>
                        </div>
                    </div>
                </div>
            </aside>

            {mobileOpen ? (
                <div className="fixed inset-0 z-40 lg:hidden">
                    <div
                        className="absolute inset-0 bg-black/60"
                        onClick={() => setMobileOpen(false)}
                        aria-hidden="true"
                    />
                    <aside className="absolute inset-y-0 left-0 flex w-72 flex-col border-r border-ink-700 bg-ink-900">
                        <div className="flex h-16 items-center justify-between border-b border-ink-700 px-4">
                            <span className="text-sm font-semibold text-gray-100">{appName}</span>
                            <button
                                type="button"
                                onClick={() => setMobileOpen(false)}
                                className="rounded-md p-1 text-gray-400 hover:bg-ink-800 hover:text-gray-200"
                                aria-label="Close menu"
                            >
                                <svg viewBox="0 0 20 20" fill="currentColor" className="h-5 w-5" aria-hidden="true">
                                    <path d="M6.28 5.22a.75.75 0 0 0-1.06 1.06L8.94 10l-3.72 3.72a.75.75 0 1 0 1.06 1.06L10 11.06l3.72 3.72a.75.75 0 1 0 1.06-1.06L11.06 10l3.72-3.72a.75.75 0 0 0-1.06-1.06L10 8.94 6.28 5.22Z" />
                                </svg>
                            </button>
                        </div>
                        <NavList url={url} items={visibleNav} />
                    </aside>
                </div>
            ) : null}

            <div className="flex min-h-screen flex-col lg:pl-64">
                <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-3 border-b border-ink-700 bg-ink-900/90 px-4 backdrop-blur sm:px-6">
                    <div className="flex min-w-0 items-center gap-3">
                        <button
                            type="button"
                            onClick={() => setMobileOpen(true)}
                            className="rounded-md p-1 text-gray-400 hover:bg-ink-800 hover:text-gray-200 lg:hidden"
                            aria-label="Open menu"
                        >
                            <svg viewBox="0 0 20 20" fill="currentColor" className="h-6 w-6" aria-hidden="true">
                                <path
                                    fillRule="evenodd"
                                    d="M2 4.75A.75.75 0 0 1 2.75 4h14.5a.75.75 0 0 1 0 1.5H2.75A.75.75 0 0 1 2 4.75Zm0 5.25A.75.75 0 0 1 2.75 9.25h14.5a.75.75 0 0 1 0 1.5H2.75A.75.75 0 0 1 2 10Zm0 5.25a.75.75 0 0 1 .75-.75h14.5a.75.75 0 0 1 0 1.5H2.75a.75.75 0 0 1-.75-.75Z"
                                    clipRule="evenodd"
                                />
                            </svg>
                        </button>
                        <span className="truncate text-sm font-semibold text-gray-100 lg:hidden">{appName}</span>
                    </div>

                    <div className="flex items-center gap-2 sm:gap-3">
                        <div className="hidden text-right sm:block">
                            <p className="truncate text-sm font-medium text-gray-200">{user?.name ?? 'Guest'}</p>
                            <p className="text-xs text-gray-500">{role}</p>
                        </div>
                        <Link
                            href="/logout"
                            method="post"
                            as="button"
                            className="inline-flex items-center gap-1.5 rounded-lg border border-ink-600 bg-ink-800 px-3 py-1.5 text-sm font-medium text-gray-300 transition-colors hover:bg-ink-700 hover:text-gray-100"
                        >
                            <svg viewBox="0 0 20 20" fill="currentColor" className="h-4 w-4" aria-hidden="true">
                                <path
                                    fillRule="evenodd"
                                    d="M3 4.25A2.25 2.25 0 0 1 5.25 2h5.5A2.25 2.25 0 0 1 13 4.25v2a.75.75 0 0 1-1.5 0v-2a.75.75 0 0 0-.75-.75h-5.5a.75.75 0 0 0-.75.75v11.5c0 .414.336.75.75.75h5.5a.75.75 0 0 0 .75-.75v-2a.75.75 0 0 1 1.5 0v2A2.25 2.25 0 0 1 10.75 18h-5.5A2.25 2.25 0 0 1 3 15.75V4.25Z"
                                    clipRule="evenodd"
                                />
                                <path
                                    fillRule="evenodd"
                                    d="M19 10a.75.75 0 0 0-.75-.75H8.704l1.048-.943a.75.75 0 1 0-1.004-1.114l-2.5 2.25a.75.75 0 0 0 0 1.114l2.5 2.25a.75.75 0 1 0 1.004-1.114l-1.048-.943h9.546A.75.75 0 0 0 19 10Z"
                                    clipRule="evenodd"
                                />
                            </svg>
                            <span className="hidden sm:inline">Log out</span>
                        </Link>
                    </div>
                </header>

                <main className="flex-1 px-4 py-6 sm:px-6 lg:px-8">{children}</main>
            </div>
        </div>
    );
}
