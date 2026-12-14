import { useForm } from '@inertiajs/react';
import Card from '../../components/Card';
import PageHeader from '../../components/PageHeader';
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

const inputClass =
    'w-full rounded-lg border border-ink-600 bg-ink-800 px-3 py-2 text-sm text-gray-100 placeholder:text-gray-600 focus:border-cyan-500 focus:outline-none focus:ring-1 focus:ring-cyan-500';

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
            <PageHeader title="Settings" subtitle="Energy tariff" />

            <Card className="max-w-xl">
                <form onSubmit={submit} className="flex flex-col gap-4">
                    <div>
                        <label htmlFor="name" className="mb-1 block text-sm font-medium text-gray-300">
                            Tariff name
                        </label>
                        <input
                            id="name"
                            className={inputClass}
                            value={data.name}
                            onChange={(e) => setData('name', e.target.value)}
                        />
                        {errors.name ? <p className="mt-1 text-xs text-red-400">{errors.name}</p> : null}
                    </div>
                    <div>
                        <label htmlFor="price_per_kwh" className="mb-1 block text-sm font-medium text-gray-300">
                            Price per kWh
                        </label>
                        <input
                            id="price_per_kwh"
                            type="number"
                            step="any"
                            className={inputClass}
                            value={data.price_per_kwh}
                            onChange={(e) => setData('price_per_kwh', Number(e.target.value))}
                        />
                        {errors.price_per_kwh ? (
                            <p className="mt-1 text-xs text-red-400">{errors.price_per_kwh}</p>
                        ) : null}
                    </div>
                    <div>
                        <label htmlFor="currency" className="mb-1 block text-sm font-medium text-gray-300">
                            Currency
                        </label>
                        <input
                            id="currency"
                            className={inputClass}
                            value={data.currency}
                            onChange={(e) => setData('currency', e.target.value)}
                        />
                        {errors.currency ? <p className="mt-1 text-xs text-red-400">{errors.currency}</p> : null}
                    </div>

                    <button
                        type="submit"
                        disabled={processing}
                        className="mt-2 w-fit rounded-lg bg-cyan-500 px-4 py-2 text-sm font-semibold text-ink-950 hover:bg-cyan-400 disabled:cursor-not-allowed disabled:opacity-60"
                    >
                        {processing ? 'Saving…' : 'Save tariff'}
                    </button>
                </form>
            </Card>
        </>
    );
};

SettingsIndex.layout = (page) => <Authenticated>{page}</Authenticated>;

export default SettingsIndex;
