import { ReportPager } from '../../components/common/ReportPager';
import { useEffect, useState } from 'react';
import { Coins, Loader2 } from 'lucide-react';
import { reportsService, type DepositDay } from '../../services/reports.service';
import { Button } from '../../components/common/Button';
import { Table, TableRow, TableCell } from '../../components/common/Table';
import { Select } from '../../components/common/Select';
import { Input } from '../../components/common/Input';
import type { PaginatedPaymentsResponse, Payment } from '../../types/payment.types';

const METHOD_OPTIONS = ['all', 'imps', 'qr', 'upi', 'bank_transfer', 'paytm', 'phonepe', 'cash', 'points', 'admin'];

const formatCurrency = (amount: number) =>
  new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' }).format(amount);

const formatDateTime = (dateStr: string) =>
  new Date(dateStr).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });

export const AddFundReportPage = () => {
  const [data, setData] = useState<PaginatedPaymentsResponse | null>(null);
  const [method, setMethod] = useState('all');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [page, setPage] = useState(1);
  const [revision, setRevision] = useState(0);
  const [byDay, setByDay] = useState<DepositDay[]>([]);
  useEffect(() => {
    let current = true;
    setLoading(true);
    setError(null);
    setData(null);
    if (from && to && from > to) {
      setError('From date must be on or before To date.');
      setLoading(false);
      return;
    }
    const filters = { method, from, to };
    Promise.all([
      reportsService.getAddFundReport({ ...filters, page, limit: 25 }),
      page === 1 ? reportsService.getDepositSummary(filters) : null,
    ]).then(([result, summary]) => {
      if (!current) return;
      if (page > 1 && !result.data.length) {
        setPage(Math.max(1, result.totalPages));
        return;
      }
      if (summary) setByDay(summary.days);
      setData(result);
    }).catch(e => {
      if (current) setError(e.message || 'Failed to load report');
    }).finally(() => { if (current) setLoading(false); });
    return () => { current = false; };
  }, [method, from, to, page, revision]);

  const payments: Payment[] = data?.data ?? [];
  const totals = byDay.reduce((sum, day) => ({
    amount: sum.amount + day.total, count: sum.count + day.count,
  }), { amount: 0, count: 0 });

  return (
    <div>
      <div className="flex items-center gap-2 mb-6">
        <Coins size={22} className="text-gold-bright" />
        <h1 className="text-2xl font-bold text-text-primary">Add Fund Report</h1>
      </div>

      {error && (
        <div className="mb-4 p-3 rounded-lg bg-error/10 border border-error text-error text-sm">{error}</div>
      )}

      <div className="bg-card border border-border rounded-xl p-5 mb-5">
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
          <div>
            <label className="block text-sm text-text-secondary mb-1.5">Method</label>
            <Select value={method} onChange={(e) => { setPage(1); setMethod(e.target.value); }} disabled={loading}>
              {METHOD_OPTIONS.map((m) => (
                <option key={m} value={m}>{m === 'all' ? 'All methods' : m.replace('_', ' ')}</option>
              ))}
            </Select>
          </div>
          <div>
            <label className="block text-sm text-text-secondary mb-1.5">From</label>
            <Input type="date" value={from} onChange={(e) => { setPage(1); setFrom(e.target.value); }} disabled={loading} />
          </div>
          <div>
            <label className="block text-sm text-text-secondary mb-1.5">To</label>
            <Input type="date" value={to} onChange={(e) => { setPage(1); setTo(e.target.value); }} disabled={loading} />
          </div>
          <div className="flex items-end">
            <Button variant="secondary" onClick={() => { setPage(1); setRevision(v => v + 1); }} disabled={loading} className="w-full">
              {loading ? 'Loading...' : 'Refresh'}
            </Button>
          </div>
        </div>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-16">
          <Loader2 className="w-8 h-8 animate-spin text-gold-bright" />
          <span className="ml-3 text-text-secondary">Loading report...</span>
        </div>
      ) : error ? null : payments.length === 0 ? (
        <div className="bg-card border border-border rounded-xl p-5 text-center py-12 text-text-muted">
          No deposits found for the selected filters
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-5">
            <div className="bg-card border border-border rounded-xl p-4">
              <p className="text-text-muted text-sm">Total Deposited (completed)</p>
              <p className="text-2xl font-bold text-text-primary mt-1">{formatCurrency(totals.amount)}</p>
            </div>
            <div className="bg-card border border-border rounded-xl p-4">
              <p className="text-text-muted text-sm">Completed Deposits</p>
              <p className="text-2xl font-bold text-text-primary mt-1">{totals.count}</p>
            </div>
          </div>

          <h2 className="text-lg font-semibold text-text-primary mb-3">Completed deposits by day (IST)</h2>
          <div className="mb-6">
            <Table headers={['Date', 'Deposits', 'Total Amount']}>
              {byDay.map((entry) => (
                <TableRow key={entry.date}>
                  <TableCell className="font-medium text-text-primary">{entry.date}</TableCell>
                  <TableCell>{entry.count}</TableCell>
                  <TableCell className="font-medium">{formatCurrency(entry.total)}</TableCell>
                </TableRow>
              ))}
            </Table>
          </div>

          <h2 className="text-lg font-semibold text-text-primary mb-3">Deposits · all statuses</h2>
          <Table headers={['User', 'Mobile', 'Amount', 'Method', 'Status', 'Reference', 'Date']}>
            {payments.map((p) => (
              <TableRow key={p.id}>
                <TableCell className="font-medium text-text-primary">{p.userName}</TableCell>
                <TableCell className="text-text-muted">{p.userMobile}</TableCell>
                <TableCell className="font-medium">{formatCurrency(p.amount)}</TableCell>
                <TableCell className="capitalize">{p.method}</TableCell>
                <TableCell>
                  <span className="px-2 py-0.5 rounded text-xs font-medium capitalize bg-card-tertiary text-text-secondary">{p.status}</span>
                </TableCell>
                <TableCell className="text-xs text-text-muted">{p.referenceId || '-'}</TableCell>
                <TableCell className="text-xs text-text-muted whitespace-nowrap">{formatDateTime(p.createdAt)}</TableCell>
              </TableRow>
            ))}
          </Table>

          <ReportPager page={page} pages={data?.totalPages ?? 1} total={data?.total ?? 0}
            disabled={loading} onPage={setPage} />
        </>
      )}
    </div>
  );
};

export default AddFundReportPage;
