import { Head, Link } from '@inertiajs/react';
import { ArrowLeft, TriangleAlert } from 'lucide-react';
import { Button } from '../components/ui/button';
import type { PageComponent } from '../types';

interface Props {
    error: {
        status: number;
        message: string;
    };
}

const ErrorPage: PageComponent<Props> = ({ error }) => {
    return (
        <div className="flex min-h-screen items-center justify-center bg-background px-6 text-foreground">
            <Head title={`${error.status} · Error`} />

            <main className="flex w-full max-w-md flex-col items-center gap-5 text-center">
                <span className="flex size-11 items-center justify-center rounded-xl bg-destructive/10 text-destructive">
                    <TriangleAlert className="size-5" />
                </span>

                <div className="flex flex-col gap-2">
                    <p className="tabular text-5xl font-semibold tracking-tight">{error.status}</p>
                    <p className="text-sm text-muted-foreground">{error.message}</p>
                </div>

                <Button asChild variant="outline">
                    <Link href="/">
                        <ArrowLeft />
                        Back to overview
                    </Link>
                </Button>
            </main>
        </div>
    );
};

export default ErrorPage;
