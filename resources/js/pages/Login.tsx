import { Form, usePage } from '@inertiajs/react';
import type { PageComponent, SharedPageProps } from '../types';

const Login: PageComponent = () => {
    const { props } = usePage<SharedPageProps>();
    const appName = props.name ?? 'Web Monitoring';
    const status = typeof props.status === 'string' ? props.status : null;

    return (
        <div className="flex min-h-screen items-center justify-center bg-ink-950 px-4 py-12">
            <div className="w-full max-w-sm">
                <div className="mb-8 text-center">
                    <span className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-cyan-500/15 text-cyan-300">
                        <svg viewBox="0 0 20 20" fill="currentColor" className="h-7 w-7" aria-hidden="true">
                            <path d="M10 2a1 1 0 0 1 .894.553l4.5 9a1 1 0 0 1-.894 1.447h-9a1 1 0 0 1-.894-1.447l4.5-9A1 1 0 0 1 10 2Zm0 4.25a.75.75 0 0 0-.75.75v2a.75.75 0 0 0 1.5 0V7a.75.75 0 0 0-.75-.75Zm0 5a1 1 0 1 0 0 2 1 1 0 0 0 0-2Z" />
                        </svg>
                    </span>
                    <h1 className="text-xl font-semibold text-gray-100">{appName}</h1>
                    <p className="mt-1 text-sm text-gray-400">Sign in to your account</p>
                </div>

                {status ? (
                    <div className="mb-4 rounded-lg border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-sm text-amber-300">
                        {status}
                    </div>
                ) : null}

                <Form action="/login" method="post" className="rounded-xl border border-ink-700 bg-ink-850 p-6">
                    {({ errors, processing }) => (
                        <>
                            <div className="flex flex-col gap-4">
                                <div>
                                    <label htmlFor="email" className="mb-1 block text-sm font-medium text-gray-300">
                                        Email
                                    </label>
                                    <input
                                        id="email"
                                        type="email"
                                        name="email"
                                        autoComplete="username"
                                        required
                                        className="w-full rounded-lg border border-ink-600 bg-ink-800 px-3 py-2 text-sm text-gray-100 placeholder:text-gray-600 focus:border-cyan-500 focus:outline-none focus:ring-1 focus:ring-cyan-500"
                                        placeholder="you@example.com"
                                    />
                                    {errors.email ? <p className="mt-1 text-xs text-red-400">{errors.email}</p> : null}
                                </div>

                                <div>
                                    <label htmlFor="password" className="mb-1 block text-sm font-medium text-gray-300">
                                        Password
                                    </label>
                                    <input
                                        id="password"
                                        type="password"
                                        name="password"
                                        autoComplete="current-password"
                                        required
                                        className="w-full rounded-lg border border-ink-600 bg-ink-800 px-3 py-2 text-sm text-gray-100 placeholder:text-gray-600 focus:border-cyan-500 focus:outline-none focus:ring-1 focus:ring-cyan-500"
                                    />
                                    {errors.password ? (
                                        <p className="mt-1 text-xs text-red-400">{errors.password}</p>
                                    ) : null}
                                </div>

                                <label className="flex items-center gap-2 text-sm text-gray-300">
                                    <input
                                        type="checkbox"
                                        name="remember"
                                        className="h-4 w-4 rounded border-ink-600 bg-ink-800 text-cyan-500 focus:ring-cyan-500"
                                    />
                                    Remember me
                                </label>
                            </div>

                            <button
                                type="submit"
                                disabled={processing}
                                className="mt-6 w-full rounded-lg bg-cyan-500 px-4 py-2 text-sm font-semibold text-ink-950 transition-colors hover:bg-cyan-400 disabled:cursor-not-allowed disabled:opacity-60"
                            >
                                {processing ? 'Signing in…' : 'Sign in'}
                            </button>
                        </>
                    )}
                </Form>
            </div>
        </div>
    );
};

export default Login;
