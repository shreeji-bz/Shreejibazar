import { useCallback, useEffect, useMemo, useState } from 'react';
import { get } from '../../services/api';
import { Button } from '../../components/common/Button';

type ResultRow = {
  id: string;
  roundId: string;
  roundNumber?: number | string;
  gameId: string;
  gameName?: string;
  result?: string | null;
  status?: string;
  startTime?: string;
  endTime?: string;
  resultTime?: string;
  declaredAt?: string;
  createdAt?: string;
};

type ResultsResponse = {
  success: boolean;
  data: ResultRow[];
  meta?: { total?: number; page?: number; limit?: number; totalPages?: number };
};

const PAGE_SIZE = 20;
const dateInput = (date: Date) => date.toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
const formatDate = (value?: string) => value
  ? new Date(value).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', dateStyle: 'medium', timeStyle: 'short' })
  : '—';

export const ResultsPage = () => {
  const [rows, setRows] = useState<ResultRow[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [gameFilter, setGameFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');

  const loadResults = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const response = await get<ResultsResponse>('/v1/admin/results', { params: { page, limit: PAGE_SIZE } });
      if (!response?.success) throw new Error('The results could not be loaded.');
      setRows(response.data || []);
      setTotal(response.meta?.total ?? response.data?.length ?? 0);
    } catch (e: any) {
      setError(e?.message || 'Failed to load results');
    } finally {
      setLoading(false);
    }
  }, [page]);

  useEffect(() => { void loadResults(); }, [loadResults]);

  const games = useMemo(() => Array.from(new Map(rows.map((row) => [row.gameId, row.gameName || 'Unknown game'])).entries()), [rows]);
  const filteredRows = useMemo(() => {
    const query = search.trim().toLowerCase();
    return rows.filter((row) => {
      const timestamp = row.declaredAt || row.startTime || row.resultTime;
      const rowDate = timestamp ? dateInput(new Date(timestamp)) : '';
      const matchesSearch = !query || [row.gameName, row.gameId, row.roundId, row.roundNumber, row.result]
        .some((value) => String(value ?? '').toLowerCase().includes(query));
      const matchesGame = !gameFilter || row.gameId === gameFilter;
      const isDeclared = row.status === 'result_declared' || Boolean(row.result);
      const matchesStatus = statusFilter === 'all' || (statusFilter === 'declared' ? isDeclared : !isDeclared);
      return matchesSearch && matchesGame && matchesStatus && (!fromDate || rowDate >= fromDate) && (!toDate || rowDate <= toDate);
    });
  }, [rows, search, gameFilter, statusFilter, fromDate, toDate]);

  const declaredCount = rows.filter((row) => row.status === 'result_declared' || Boolean(row.result)).length;
  const awaitingCount = rows.filter((row) => row.status === 'closed' && !row.result).length;
  const openCount = rows.filter((row) => row.status === 'open').length;
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const clearFilters = () => { setSearch(''); setGameFilter(''); setStatusFilter('all'); setFromDate(''); setToDate(''); };

  return (
    <main className="p-4 sm:p-6 space-y-6">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-text-primary">Results</h1>
          <p className="mt-1 text-sm text-text-muted">Review round outcomes, declaration times, and rounds waiting for a result.</p>
        </div>
        <Button variant="outline" onClick={() => void loadResults()} disabled={loading}>
          {loading ? 'Refreshing…' : 'Refresh'}
        </Button>
      </header>

      {error && <div role="alert" className="rounded-lg border border-error/30 bg-error/10 px-4 py-3 text-sm text-error">{error}</div>}

      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4" aria-label="Round result summary">
        {[
          { label: 'Rounds in current page', value: rows.length },
          { label: 'Results declared', value: declaredCount },
          { label: 'Closed · awaiting result', value: awaitingCount },
          { label: 'Currently open', value: openCount },
        ].map((item) => (
          <article key={item.label} className="rounded-xl border border-border bg-card p-5">
            <p className="text-sm text-text-muted">{item.label}</p>
            <p className="mt-2 text-2xl font-bold text-text-primary">{item.value.toLocaleString('en-IN')}</p>
          </article>
        ))}
      </section>

      <section className="rounded-xl border border-border bg-card p-4 sm:p-5">
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
          <label className="xl:col-span-2">
            <span className="mb-1 block text-xs font-medium text-text-muted">Search game, round, or result</span>
            <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search by game, round ID, or winning number" className="w-full rounded-lg border border-border bg-card-secondary px-3 py-2.5 text-sm text-text-primary outline-none focus:border-gold" />
          </label>
          <label>
            <span className="mb-1 block text-xs font-medium text-text-muted">Game</span>
            <select value={gameFilter} onChange={(event) => setGameFilter(event.target.value)} className="w-full rounded-lg border border-border bg-card-secondary px-3 py-2.5 text-sm text-text-primary">
              <option value="">All games</option>
              {games.map(([id, name]) => <option key={id} value={id}>{name}</option>)}
            </select>
          </label>
          <label>
            <span className="mb-1 block text-xs font-medium text-text-muted">Result status</span>
            <select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)} className="w-full rounded-lg border border-border bg-card-secondary px-3 py-2.5 text-sm text-text-primary">
              <option value="all">All rounds</option><option value="declared">Result declared</option><option value="pending">Awaiting result</option>
            </select>
          </label>
          <div className="flex items-end"><Button variant="outline" className="w-full" onClick={clearFilters}>Clear filters</Button></div>
          <label>
            <span className="mb-1 block text-xs font-medium text-text-muted">From</span>
            <input type="date" value={fromDate} onChange={(event) => setFromDate(event.target.value)} className="w-full rounded-lg border border-border bg-card-secondary px-3 py-2.5 text-sm text-text-primary" />
          </label>
          <label>
            <span className="mb-1 block text-xs font-medium text-text-muted">To</span>
            <input type="date" value={toDate} onChange={(event) => setToDate(event.target.value)} className="w-full rounded-lg border border-border bg-card-secondary px-3 py-2.5 text-sm text-text-primary" />
          </label>
        </div>
      </section>

      <section className="overflow-hidden rounded-xl border border-border bg-card">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-4 py-4 sm:px-5">
          <div><h2 className="font-semibold text-text-primary">Round result history</h2><p className="mt-1 text-xs text-text-muted">Times are shown in India Standard Time.</p></div>
          <span className="rounded-full bg-gold/10 px-3 py-1 text-xs font-semibold text-gold">{filteredRows.length} shown · {total.toLocaleString('en-IN')} total</span>
        </div>
        {loading ? <div className="p-12 text-center text-sm text-text-muted">Loading results…</div> : filteredRows.length === 0 ? (
          <div className="p-12 text-center"><p className="font-medium text-text-primary">No matching rounds</p><p className="mt-1 text-sm text-text-muted">Adjust the filters or refresh to load the latest results.</p></div>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-[900px] w-full text-sm">
              <thead className="bg-card-secondary text-left text-xs uppercase tracking-wide text-text-muted"><tr>
                <th className="px-4 py-3">Game</th><th className="px-4 py-3">Round</th><th className="px-4 py-3">Winning result</th><th className="px-4 py-3">Round status</th><th className="px-4 py-3">Round time</th><th className="px-4 py-3">Declared at</th>
              </tr></thead>
              <tbody className="divide-y divide-border">
                {filteredRows.map((row) => {
                  const declared = row.status === 'result_declared' || Boolean(row.result);
                  const statusLabel = row.status?.replace(/_/g, ' ') || (declared ? 'result declared' : 'unknown');
                  return <tr key={row.id} className="hover:bg-card-secondary/50">
                    <td className="px-4 py-3"><p className="font-medium text-text-primary">{row.gameName || 'Unknown game'}</p><p className="mt-0.5 text-xs text-text-muted">{row.gameId}</p></td>
                    <td className="px-4 py-3 font-medium text-text-primary">#{String(row.roundNumber ?? '—').padStart(3, '0')}</td>
                    <td className="px-4 py-3">{row.result ? <span className="inline-flex min-w-10 justify-center rounded-lg bg-gold/10 px-3 py-1 text-lg font-bold tracking-wider text-gold">{row.result}</span> : <span className="text-text-muted">Not declared</span>}</td>
                    <td className="px-4 py-3"><span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-medium ${declared ? 'bg-success/15 text-success' : row.status === 'closed' ? 'bg-warning/15 text-warning' : 'bg-info/15 text-info'}`}>{statusLabel}</span></td>
                    <td className="px-4 py-3 text-text-secondary">{formatDate(row.startTime || row.resultTime)}</td>
                    <td className="px-4 py-3 text-text-secondary">{declared ? formatDate(row.declaredAt) : '—'}</td>
                  </tr>;
                })}
              </tbody>
            </table>
          </div>
        )}
        <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-border px-4 py-3 text-sm text-text-muted sm:px-5">
          <span>Page {page} of {totalPages}</span>
          <div className="flex gap-2"><Button variant="outline" size="sm" disabled={page <= 1 || loading} onClick={() => setPage((current) => Math.max(1, current - 1))}>Previous</Button><Button variant="outline" size="sm" disabled={page >= totalPages || loading} onClick={() => setPage((current) => Math.min(totalPages, current + 1))}>Next</Button></div>
        </footer>
      </section>
    </main>
  );
};

export default ResultsPage;
