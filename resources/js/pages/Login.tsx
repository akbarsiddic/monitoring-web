import { Head, useForm } from '@inertiajs/react';
import { Activity, Loader2 } from 'lucide-react';
import { Button } from '../components/ui/button';
import { Card, CardContent } from '../components/ui/card';
import { Field, FieldError, Input, Label } from '../components/ui/input';
import type { PageComponent } from '../types';

const Login: PageComponent<{ errors?: Record<string, string> }> = ({ errors = {} }) => {
    const { data, setData, post, processing } = useForm({
        email: '',
        password: '',
        remember: false,
    });

    const submit = (event: React.FormEvent) => {
        event.preventDefault();
        post('/login');
    };

    return (
        <div className="flex min-h-screen items-center justify-center bg-muted/40 px-4 py-10">
            <Head title="Sign in" />

            <div className="w-full max-w-sm">
                <div className="mb-8 flex flex-col items-center gap-3 text-center">
                    <span className="flex size-11 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-sm">
                        <Activity className="size-5" strokeWidth={2.5} />
                    </span>
                    <div>
                        <h1 className="text-xl font-semibold tracking-tight">Web Monitoring</h1>
                        <p className="mt-1 text-sm text-muted-foreground">Sign in to monitor your panel</p>
                    </div>
                </div>

                <Card className="py-0">
                    <CardContent className="px-6 py-7">
                        <form onSubmit={submit} className="flex flex-col gap-4">
                            <Field>
                                <Label htmlFor="email">Email</Label>
                                <Input
                                    id="email"
                                    type="email"
                                    name="email"
                                    autoComplete="username"
                                    autoFocus
                                    required
                                    value={data.email}
                                    onChange={(e) => setData('email', e.target.value)}
                                    placeholder="you@example.com"
                                    aria-invalid={Boolean(errors.email)}
                                />
                                <FieldError>{errors.email}</FieldError>
                            </Field>

                            <Field>
                                <Label htmlFor="password">Password</Label>
                                <Input
                                    id="password"
                                    type="password"
                                    name="password"
                                    autoComplete="current-password"
                                    required
                                    value={data.password}
                                    onChange={(e) => setData('password', e.target.value)}
                                    aria-invalid={Boolean(errors.password)}
                                />
                                <FieldError>{errors.password}</FieldError>
                            </Field>

                            <label className="flex select-none items-center gap-2 text-sm text-muted-foreground">
                                <input
                                    type="checkbox"
                                    className="size-4 rounded border-input accent-primary"
                                    checked={data.remember}
                                    onChange={(e) => setData('remember', e.target.checked)}
                                />
                                Remember me for 30 days
                            </label>

                            <Button type="submit" size="lg" disabled={processing} className="mt-1 w-full">
                                {processing ? <Loader2 className="animate-spin" /> : null}
                                Sign in
                            </Button>
                        </form>
                    </CardContent>
                </Card>

                <p className="mt-6 text-center text-xs text-muted-foreground">
                    Read-only Modbus monitoring · values shown are never simulated on this page
                </p>
            </div>
        </div>
    );
};

export default Login;
