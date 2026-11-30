import { useEffect, useState } from 'react';
import { Loader2, RefreshCw, Wallet } from 'lucide-react';
import { paymentService } from '../../services/payment.service';
import type { Payment, PaginatedPaymentsResponse } from '../../types/payment.types';

const currency = (amount: number) => new Intl.NumberFormat('en-IN', {
  style: 'currency', currency: 'INR', maximumFractionDigits: 2,
}).format(amount);

const dateTime = (value: string) => new Date(value).toLocaleString('en-IN', {
  day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit',
});

export const WalletHistoryPage = () => {
  const [data, setData] = useState<PaginatedPaymentsResponse | null>(null);
  const [type, setType] = useState('all');
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      setData(await paymentService.getPayments({ type, methods: 'admin', page, limit: 25 }));
    } catch (e: any) {
      setError(e?.message || 'Could not load wallet history');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { void load(); }, [type, page]);

  const entries: Payment[] = data?.data ?? [];

  return (
    <main className="p-6 space-y-5">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Wallet className="text-gold-bright" size={24} />
          <div>
            <h1 className="text-2xl font-bold text-text-primary">Wallet Deposit &amp; Withdrawal History</h1>
            <p className="text-sm text-text-muted">Manual wallet entries recorded from User Management.</p>
          </div>
        </div>
        <button onClick={() => void load()} disabled={loading} className="inline-flex items-center gap-2 rounded-lg border border-border bg-card px-4 py-2 text-sm text-text-primary disabled:opacity-60">
          <RefreshCw size={16} className={loading ? 'animate-spin' : ''} /> Refresh
        </button>
      </header>

      <section className="flex flex-wrap items-end gap-4 rounded-xl border border-border bg-card p-4">
        <label className="min-w-52 text-sm text-text-secondary">
          Entry type
          <select value={type} onChange={e => { setPage(1); setType(e.target.value); }} className="mt-1 block w-full rounded-lg border border-border bg-card-secondary px-3 py-2 text-text-primary">
            <option value="all">Deposits and withdrawals</option>
            <option value="deposit">Deposits</option>
            <option value="withdrawal">Withdrawals</option>
          </select>
        </label>
        <p className="text-sm text-text-muted">{data?.total ?? 0} matching entries</p>
      </section>

      {error && <div role="alert" className="rounded-lg border border-error/30 bg-error/10 p-3 text-sm text-error">{error}</div>}

      <section className="overflow-hidden rounded-xl border border-border bg-card">
        {loading ? (
          <div className="flex items-center justify-center gap-3 py-16 text-text-muted"><Loader2 className="animate-spin" /> Loading wallet history...</div>
        ) : entries.length === 0 ? (
          <div className="py-16 text-center text-text-muted">No manual deposits or withdrawals found.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-card-secondary text-text-muted">
                <tr>
                  {['Date', 'User', 'Mobile', 'Type', 'Amount', 'Status', 'Reason / Reference'].map(label => <th key={label} className="px-4 py-3 text-left font-medium">{label}</th>)}
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {entries.map(entry => (
                  <tr key={entry.id} className="hover:bg-card-secondary/50">
                    <td className="whitespace-nowrap px-4 py-3 text-text-secondary">{dateTime(entry.createdAt)}</td>
                    <td className="px-4 py-3 font-medium text-text-primary">{entry.userName || 'Unknown user'}</td>
                    <td className="px-4 py-3 text-text-secondary">{entry.userMobile || '—'}</td>
                    <td className="px-4 py-3"><span className={`rounded-full px-2.5 py-1 text-xs font-medium ${entry.type === 'deposit' ? 'bg-success/15 text-success' : 'bg-gold/15 text-gold'}`}>{entry.type}</span></td>
                    <td className="whitespace-nowrap px-4 py-3 font-semibold text-text-primary">{currency(entry.amount)}</td>
                    <td className="px-4 py-3 capitalize text-text-secondary">{entry.status}</td>
                    <td className="max-w-xs px-4 py-3 text-text-secondary">{entry.adminNote || entry.notes || entry.referenceId || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <footer className="flex items-center justify-between border-t border-border px-4 py-3 text-sm text-text-muted">
          <span>Page {data?.page ?? page} of {Math.max(1, data?.totalPages ?? 1)}</span>
          <div className="flex gap-2">
            <button onClick={() => setPage(p => Math.max(1, p - 1))} disabled={loading || page <= 1} className="rounded-md border border-border px-3 py-1.5 disabled:opacity-40">Previous</button>
            <button onClick={() => setPage(p => p + 1)} disabled={loading || page >= (data?.totalPages ?? 1)} className="rounded-md border border-border px-3 py-1.5 disabled:opacity-40">Next</button>
          </div>
        </footer>
      </section>
    </main>
  );
};

export default WalletHistoryPage;
