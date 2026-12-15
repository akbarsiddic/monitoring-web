import { useForm } from '@inertiajs/react';
import { Loader2 } from 'lucide-react';
import { Button } from '../../components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../../components/ui/card';
import { Field, FieldError, Input, Label } from '../../components/ui/input';
import { PageHeader } from '../../components/ui/primitives';
import Authenticated from '../../layouts/Authenticated';
import type { PageComponent, Tariff } from '../../types';

interface Props {
    tariff: Tariff | null;
}

interface TariffForm {
    name: string;
    price_per_kwh: number;
    currency: string;
}

const SettingsIndex: PageComponent<Props> = ({ tariff }) => {
    const { data, setData, post, processing, errors } = useForm<TariffForm>({
        name: tariff?.name ?? '',
        price_per_kwh: tariff?.price_per_kwh ?? 0,
        currency: tariff?.currency ?? 'IDR',
    });

    const submit = (event: React.FormEvent) => {
        event.preventDefault();
        post('/settings', { preserveScroll: true });
    };

    return (
        <>
            <PageHeader title="Settings" description="Energy tariff" />

            <Card className="max-w-xl">
                <CardHeader>
                    <CardTitle>Tariff</CardTitle>
                    <CardDescription>Used to convert consumed energy into cost.</CardDescription>
                </CardHeader>
                <CardContent>
                    <form onSubmit={submit} className="flex flex-col gap-4">
                        <Field>
                            <Label htmlFor="name">Tariff name</Label>
                            <Input
                                id="name"
                                value={data.name}
                                onChange={(e) => setData('name', e.target.value)}
                                aria-invalid={Boolean(errors.name)}
                            />
                            <FieldError>{errors.name}</FieldError>
                        </Field>

                        <Field>
                            <Label htmlFor="price_per_kwh">Price per kWh</Label>
                            <Input
                                id="price_per_kwh"
                                type="number"
                                step="any"
                                className="tabular"
                                value={data.price_per_kwh}
                                onChange={(e) => setData('price_per_kwh', Number(e.target.value))}
                                aria-invalid={Boolean(errors.price_per_kwh)}
                            />
                            <FieldError>{errors.price_per_kwh}</FieldError>
                        </Field>

                        <Field>
                            <Label htmlFor="currency">Currency</Label>
                            <Input
                                id="currency"
                                value={data.currency}
                                onChange={(e) => setData('currency', e.target.value)}
                                aria-invalid={Boolean(errors.currency)}
                            />
                            <FieldError>{errors.currency}</FieldError>
                        </Field>

                        <Button type="submit" disabled={processing} className="mt-2 w-fit">
                            {processing ? <Loader2 className="animate-spin" /> : null}
                            {processing ? 'Saving…' : 'Save tariff'}
                        </Button>
                    </form>
                </CardContent>
            </Card>
        </>
    );
};

SettingsIndex.layout = (page) => <Authenticated>{page}</Authenticated>;

export default SettingsIndex;
