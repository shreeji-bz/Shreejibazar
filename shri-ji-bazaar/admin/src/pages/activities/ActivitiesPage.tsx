import { useCallback, useEffect, useMemo, useState } from 'react';
import { get } from '../../services/api';
import { Button } from '../../components/common/Button';

interface Activity {
  id: string;
  userId: string;
  userName?: string;
  userMobile?: string;
  gameId?: string;
  gameName?: string;
  roundId?: string;
  roundNumber?: number | string;
  activityType: string;
  selection: string;
  stake: number;
  potentialPayout: number;
  pointsWon: number;
  pointsRefunded: number;
  status?: string;
  resultStatus?: string;
  resultText?: string | null;
  roundStartTime?: string | null;
  createdAt: string;
}
interface ActivitiesResponse {
  success: boolean;
  data: Activity[];
  meta?: { total?: number; page?: number; limit?: number; totalPages?: number };
}

const PAGE_SIZE = 25;
const money = (value: number) => `₹${Math.abs(value).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;
const formatDate = (value: string) => new Date(value).toLocaleString('en-IN', {
  timeZone: 'Asia/Kolkata', day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit',
});
const label = (value: string) => value.replace(/[_-]/g, ' ').replace(/\b\w/g, (letter) => letter.toUpperCase());

export const ActivitiesPage = () => {
  const [activities, setActivities] = useState<Activity[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [filterType, setFilterType] = useState('');
  const [gameId, setGameId] = useState('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadActivities = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const response = await get<ActivitiesResponse>('/v1/admin/wagers', {
        page, limit: PAGE_SIZE, playType: filterType || undefined,
        gameId: gameId || undefined, search: search.trim() || undefined,
        dateFrom: fromDate || undefined, dateTo: toDate || undefined,
      });
      if (!response?.success) throw new Error('The activity log could not be loaded.');
      setActivities((response.data || []).map((wager: any) => ({
        ...wager,
        activityType: wager.playType,
        roundNumber: wager.roundNumber,
      })) as Activity[]);
      setTotal(response.meta?.total ?? response.data?.length ?? 0);
    } catch (e: any) {
      setError(e?.message || 'Failed to load activities');
    } finally {
      setLoading(false);
    }
  }, [page, filterType, gameId, fromDate, toDate, search]);

  useEffect(() => {
    const timer = window.setTimeout(() => { void loadActivities(); }, search ? 250 : 0);
    return () => window.clearTimeout(timer);
  }, [loadActivities, search]);

  const visibleActivities = useMemo(() => {
    return activities;
  }, [activities]);
  const games = useMemo(() => Array.from(new Map(activities.filter((item) => item.gameId)
    .map((item) => [item.gameId as string, item.gameName || 'Unknown game'])).entries()), [activities]);
  const types = ['andar', 'bahar', 'crossing', 'double', 'jodi', 'panel', 'palti', 'single'];
  const earned = activities.reduce((sum, item) => sum + (Number(item.pointsWon) || 0), 0);
  const spent = activities.reduce((sum, item) => sum + (Number(item.stake) || 0), 0);
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const clearFilters = () => { setSearch(''); setFilterType(''); setGameId(''); setFromDate(''); setToDate(''); setPage(1); };

  return (
    <main className="p-4 sm:p-6 space-y-6">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-text-primary">Activities</h1>
          <p className="mt-1 text-sm text-text-muted">Review user plays, stakes, potential payouts, results, and round references.</p>
        </div>
        <Button variant="outline" onClick={() => void loadActivities()} disabled={loading}>{loading ? 'Refreshing…' : 'Refresh'}</Button>
      </header>

      {error && <div role="alert" className="rounded-lg border border-error/30 bg-error/10 px-4 py-3 text-sm text-error">{error}</div>}

      <section className="grid gap-4 sm:grid-cols-3" aria-label="Activity summary for this page">
        {[
          { title: 'Activity records on page', value: activities.length.toLocaleString('en-IN'), detail: `${total.toLocaleString('en-IN')} match server filters` },
          { title: 'Winnings on page', value: money(earned), detail: 'Total points won from these plays' },
          { title: 'Total stakes on page', value: money(spent), detail: 'Total points staked on these plays' },
        ].map((card) => <article key={card.title} className="rounded-xl border border-border bg-card p-5">
          <p className="text-sm text-text-muted">{card.title}</p><p className="mt-2 text-2xl font-bold text-text-primary">{card.value}</p><p className="mt-1 text-xs text-text-muted">{card.detail}</p>
        </article>)}
      </section>

      <section className="rounded-xl border border-border bg-card p-4 sm:p-5">
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-6">
          <label className="xl:col-span-2"><span className="mb-1 block text-xs font-medium text-text-muted">Search plays</span>
            <input value={search} onChange={(event) => { setSearch(event.target.value); setPage(1); }} placeholder="Selection, user name, mobile, or ID" className="w-full rounded-lg border border-border bg-card-secondary px-3 py-2.5 text-sm text-text-primary outline-none focus:border-gold" />
          </label>
          <label><span className="mb-1 block text-xs font-medium text-text-muted">Play type</span>
            <select value={filterType} onChange={(event) => { setFilterType(event.target.value); setPage(1); }} className="w-full rounded-lg border border-border bg-card-secondary px-3 py-2.5 text-sm text-text-primary"><option value="">All types</option>{types.map((type) => <option key={type} value={type}>{label(type)}</option>)}</select>
          </label>
          <label><span className="mb-1 block text-xs font-medium text-text-muted">Game</span>
            <select value={gameId} onChange={(event) => { setGameId(event.target.value); setPage(1); }} className="w-full rounded-lg border border-border bg-card-secondary px-3 py-2.5 text-sm text-text-primary"><option value="">All games</option>{games.map(([id, name]) => <option key={id} value={id}>{name}</option>)}</select>
          </label>
          <label><span className="mb-1 block text-xs font-medium text-text-muted">From date</span><input type="date" value={fromDate} onChange={(event) => { setFromDate(event.target.value); setPage(1); }} className="w-full rounded-lg border border-border bg-card-secondary px-3 py-2.5 text-sm text-text-primary" /></label>
          <label><span className="mb-1 block text-xs font-medium text-text-muted">To date</span><input type="date" value={toDate} onChange={(event) => { setToDate(event.target.value); setPage(1); }} className="w-full rounded-lg border border-border bg-card-secondary px-3 py-2.5 text-sm text-text-primary" /></label>
          <div className="xl:col-span-6 flex justify-end"><Button variant="outline" onClick={clearFilters}>Clear filters</Button></div>
        </div>
        <p className="mt-3 text-xs text-text-muted">Date filters and activity times use India Standard Time.</p>
      </section>

      <section className="overflow-hidden rounded-xl border border-border bg-card">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-4 py-4 sm:px-5">
          <div><h2 className="font-semibold text-text-primary">Play history</h2><p className="mt-1 text-xs text-text-muted">Newest plays first · Times shown in IST</p></div>
          <span className="rounded-full bg-gold/10 px-3 py-1 text-xs font-semibold text-gold">{visibleActivities.length} shown · {total.toLocaleString('en-IN')} total</span>
        </div>
        {loading ? <div className="p-12 text-center text-sm text-text-muted">Loading activity records…</div> : visibleActivities.length === 0 ? (
          <div className="p-12 text-center"><p className="font-medium text-text-primary">No activity records found</p><p className="mt-1 text-sm text-text-muted">Try changing your filters or refresh the list.</p></div>
        ) : <div className="overflow-x-auto">
          <table className="min-w-[1050px] w-full text-sm">
            <thead className="bg-card-secondary text-left text-xs uppercase tracking-wide text-text-muted"><tr>
              <th className="px-4 py-3">User</th><th className="px-4 py-3">Play</th><th className="px-4 py-3">Stake / payout</th><th className="px-4 py-3">Play status</th><th className="px-4 py-3">Game / round</th><th className="px-4 py-3">Played at</th><th className="px-4 py-3">Play ID</th>
            </tr></thead>
            <tbody className="divide-y divide-border">{visibleActivities.map((activity) => {
              return <tr key={activity.id} className="hover:bg-card-secondary/50">
                <td className="px-4 py-3"><p className="font-medium text-text-primary">{activity.userName || 'Unknown user'}</p><p className="text-xs text-text-muted">{activity.userMobile || '—'}</p><p className="mt-0.5 font-mono text-[11px] text-text-muted">{activity.userId}</p></td>
                <td className="px-4 py-3"><span className="inline-flex rounded-full bg-gold/15 px-2.5 py-1 text-xs font-medium text-gold">{label(activity.activityType || 'activity')}</span>{activity.status && <p className="mt-1 text-xs text-text-muted">Status: {label(activity.status)}</p>}</td>
                <td className="px-4 py-3"><p className="font-medium text-text-primary">Selection: {activity.selection || '—'}</p><p className="mt-1 text-xs text-text-muted">Stake {money(activity.stake)} · Potential payout {money(activity.potentialPayout)}</p>{activity.resultText && <p className="mt-1 text-xs text-text-muted">Result: {activity.resultText}</p>}</td>
                <td className="px-4 py-3"><span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-medium ${activity.status === 'won' ? 'bg-success/15 text-success' : activity.status === 'lost' ? 'bg-error/15 text-error' : 'bg-warning/15 text-warning'}`}>{label(activity.status || 'pending')}</span>{activity.pointsWon > 0 && <p className="mt-1 text-xs font-semibold text-success">Won {money(activity.pointsWon)}</p>}{activity.pointsRefunded > 0 && <p className="mt-1 text-xs text-info">Refunded {money(activity.pointsRefunded)}</p>}</td>
                <td className="px-4 py-3"><p className="text-text-primary">{activity.gameName || '—'}</p><p className="mt-0.5 text-xs text-text-muted">{activity.roundNumber != null ? `Round #${activity.roundNumber}` : activity.roundId ? `Round ${activity.roundId}` : 'No round'}</p></td>
                <td className="whitespace-nowrap px-4 py-3 text-text-secondary">{formatDate(activity.createdAt)}</td>
                <td className="px-4 py-3 font-mono text-xs text-text-muted">{activity.id}</td>
              </tr>;
            })}</tbody>
          </table>
        </div>}
        <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-border px-4 py-3 text-sm text-text-muted sm:px-5">
          <span>Page {page} of {totalPages}</span>
          <div className="flex flex-wrap gap-2"><Button variant="outline" size="sm" disabled={page <= 1 || loading} onClick={() => setPage((current) => Math.max(1, current - 1))}>Previous</Button><Button variant="outline" size="sm" disabled={page >= totalPages || loading} onClick={() => setPage((current) => Math.min(totalPages, current + 1))}>Next</Button></div>
        </footer>
      </section>
    </main>
  );
};

export default ActivitiesPage;
