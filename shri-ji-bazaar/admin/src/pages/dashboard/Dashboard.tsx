import { useCallback, useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { CalendarDays, Users, UserRoundPlus, Wallet, IndianRupee, ArrowDownToLine, RefreshCw, Search, Loader2 } from 'lucide-react';
import { getDashboard } from '../../services/authService';

type DepositRow = { id: string; name: string; mobile: string; amount: number; status: string; method: string; referenceId: string; createdAt: string };
type DepositorRow = { id: string; name: string; mobile: string; registeredAt: string; depositTotal: number };
type DashboardData = {
  totalUsers: number; registeredUsers: number; depositedUsers: number; collection: number;
  allUsersBalance: number; todayWithdrawals: number; depositsTotal: number; deposits: DepositRow[]; depositors: DepositorRow[];
};

const istDate = (date = new Date()) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(date);
const initialRange = () => {
  const to = istDate();
  const fromDate = new Date(`${to}T00:00:00Z`);
  fromDate.setUTCDate(fromDate.getUTCDate() - 6);
  return { from: fromDate.toISOString().slice(0, 10), to };
};
const currency = (value: number) => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 2 }).format(value || 0);
const dateTime = (value: string) => new Intl.DateTimeFormat('en-IN', { timeZone: 'Asia/Kolkata', day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }).format(new Date(value));

const metrics = (data: DashboardData) => [
  { label: 'Total users (all time)', value: data.totalUsers.toLocaleString('en-IN'), icon: Users, tone: 'bg-cyan-600' },
  { label: 'Registered (in range)', value: data.registeredUsers.toLocaleString('en-IN'), icon: UserRoundPlus, tone: 'bg-emerald-700' },
  { label: 'Deposited users (in range)', value: data.depositedUsers.toLocaleString('en-IN'), icon: ArrowDownToLine, tone: 'bg-amber-500' },
  { label: 'Collection (in range)', value: currency(data.collection), icon: IndianRupee, tone: 'bg-rose-600' },
  { label: 'All users balance (all time)', value: currency(data.allUsersBalance), icon: Wallet, tone: 'bg-violet-700' },
  { label: 'Today withdrawal (accepted)', value: currency(data.todayWithdrawals), icon: ArrowDownToLine, tone: 'bg-cyan-600' },
];

export const Dashboard = () => {
  const [fromInput, setFromInput] = useState(() => initialRange().from);
  const [toInput, setToInput] = useState(() => initialRange().to);
  const [range, setRange] = useState(initialRange);
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [depositSearch, setDepositSearch] = useState('');
  const [userSearch, setUserSearch] = useState('');
  const [depositStatus, setDepositStatus] = useState('all');
  const [depositMethod, setDepositMethod] = useState('all');
  const [depositPage, setDepositPage] = useState(1);
  const [userPage, setUserPage] = useState(1);
  const [depositPageSize, setDepositPageSize] = useState(10);
  const [userPageSize, setUserPageSize] = useState(10);

  const load = useCallback(async (selected = range) => {
    setLoading(true);
    setError('');
    try {
      const result: any = await getDashboard(selected);
      if (!result?.success) throw new Error(result?.message || 'Could not load dashboard');
      setData(result.data);
    } catch (e: any) {
      setError(e?.message || 'Could not load dashboard data');
    } finally {
      setLoading(false);
    }
  }, [range]);

  useEffect(() => { void load(); }, []);

  const applyRange = () => {
    if (!fromInput || !toInput || fromInput > toInput) {
      setError('Choose a valid date range. “From” must be on or before “To”.');
      return;
    }
    const next = { from: fromInput, to: toInput };
    setDepositPage(1); setUserPage(1);
    setRange(next);
    void load(next);
  };

  const showToday = () => {
    const today = istDate();
    setFromInput(today); setToInput(today);
    const next = { from: today, to: today };
    setDepositPage(1); setUserPage(1);
    setRange(next);
    void load(next);
  };

  const matches = (name: string, mobile: string, search: string) => `${name} ${mobile}`.toLowerCase().includes(search.trim().toLowerCase());
  const allDeposits = data?.deposits || [];
  const depositMethods = [...new Set(allDeposits.map((row) => row.method).filter(Boolean))].sort();
  const matchingDeposits = allDeposits.filter((row) =>
    matches(row.name, row.mobile, depositSearch) &&
    (depositStatus === 'all' || row.status.toLowerCase() === depositStatus) &&
    (depositMethod === 'all' || row.method === depositMethod),
  );
  const matchingUsers = (data?.depositors || []).filter((row) => matches(row.name, row.mobile, userSearch));
  const depositPageCount = Math.max(1, Math.ceil(matchingDeposits.length / depositPageSize));
  const userPageCount = Math.max(1, Math.ceil(matchingUsers.length / userPageSize));
  const visibleDeposits = matchingDeposits.slice((depositPage - 1) * depositPageSize, depositPage * depositPageSize);
  const visibleUsers = matchingUsers.slice((userPage - 1) * userPageSize, userPage * userPageSize);
  const rangeTitle = range.from === range.to ? dateTime(`${range.from}T12:00:00+05:30`).split(',')[0] : `${range.from} – ${range.to}`;

  return (
    <main className="min-h-full bg-background p-4 sm:p-6 lg:p-8">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-text-primary">Dashboard</h1>
          <p className="mt-1 text-sm text-text-muted">Business overview · India Standard Time</p>
        </div>
        <button onClick={() => void load()} disabled={loading} className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-border bg-card px-4 py-2 text-sm font-medium text-text-secondary hover:bg-card-secondary disabled:opacity-60">
          <RefreshCw size={16} className={loading ? 'animate-spin' : ''} /> Refresh
        </button>
      </div>

      <section className="mb-6 rounded-xl border border-border bg-card p-4 sm:p-5">
        <div className="flex flex-wrap items-end gap-3">
          <label className="grid min-w-[150px] flex-1 gap-1.5 text-xs font-semibold text-text-muted">From
            <input type="date" value={fromInput} onChange={(e) => setFromInput(e.target.value)} className="h-11 rounded-lg border border-border bg-card-secondary px-3 text-sm text-text-primary" />
          </label>
          <label className="grid min-w-[150px] flex-1 gap-1.5 text-xs font-semibold text-text-muted">To
            <input type="date" value={toInput} onChange={(e) => setToInput(e.target.value)} className="h-11 rounded-lg border border-border bg-card-secondary px-3 text-sm text-text-primary" />
          </label>
          <button onClick={applyRange} disabled={loading} className="inline-flex h-11 items-center gap-2 rounded-lg bg-gold px-5 text-sm font-semibold text-white hover:bg-gold-bright disabled:opacity-60"><CalendarDays size={16} /> Apply</button>
          <button onClick={showToday} disabled={loading} className="h-11 rounded-lg border border-border px-4 text-sm font-medium text-text-secondary hover:bg-card-secondary">Today</button>
        </div>
      </section>

      {error && <div role="alert" className="mb-5 rounded-lg border border-error/30 bg-error/10 px-4 py-3 text-sm text-error">{error}</div>}

      <section className="mb-6 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {metrics(data || { totalUsers: 0, registeredUsers: 0, depositedUsers: 0, collection: 0, allUsersBalance: 0, todayWithdrawals: 0, depositsTotal: 0, deposits: [], depositors: [] }).map(({ label, value, icon: Icon, tone }) => (
          <article key={label} className="flex min-h-[92px] items-center gap-3 rounded-xl border border-border bg-card p-4 shadow-sm">
            <span className={`grid h-12 w-12 shrink-0 place-items-center rounded-lg text-white ${tone}`}><Icon size={21} /></span>
            <div className="min-w-0"><p className="text-xs font-medium text-text-muted">{label}</p><p className="mt-1 truncate text-xl font-bold text-text-primary">{loading && !data ? '—' : value}</p></div>
          </article>
        ))}
      </section>

      <section className="grid grid-cols-1 items-start gap-5 2xl:grid-cols-2">
        <div className="min-w-0"><DashboardTable title={`Deposits · ${rangeTitle}`} total={matchingDeposits.length} search={depositSearch} onSearch={(value) => { setDepositSearch(value); setDepositPage(1); }} loading={loading} empty="No deposits match these filters" filters={
          <div className="flex flex-wrap gap-2 pt-3">
            <label className="sr-only" htmlFor="dashboard-deposit-status">Filter deposits by status</label>
            <select id="dashboard-deposit-status" value={depositStatus} onChange={(e) => { setDepositStatus(e.target.value); setDepositPage(1); }} className="h-9 rounded-lg border border-border bg-card-secondary px-3 text-sm text-text-primary">
              <option value="all">All statuses</option>
              {[...new Set(allDeposits.map((row) => row.status.toLowerCase()).filter(Boolean))].sort().map((status) => <option key={status} value={status}>{status.charAt(0).toUpperCase() + status.slice(1)}</option>)}
            </select>
            <label className="sr-only" htmlFor="dashboard-deposit-method">Filter deposits by method</label>
            <select id="dashboard-deposit-method" value={depositMethod} onChange={(e) => { setDepositMethod(e.target.value); setDepositPage(1); }} className="h-9 rounded-lg border border-border bg-card-secondary px-3 text-sm text-text-primary">
              <option value="all">All methods</option>
              {depositMethods.map((method) => <option key={method} value={method}>{method}</option>)}
            </select>
          </div>
        }>
          <div className="overflow-x-auto"><table className="w-full min-w-[620px] text-left text-sm">
            <thead className="bg-card-secondary text-xs uppercase tracking-wide text-text-muted"><tr><th className="px-4 py-3">#</th><th className="px-4 py-3">User</th><th className="px-4 py-3">Deposit</th><th className="px-4 py-3">Date (IST)</th><th className="px-4 py-3">Status</th></tr></thead>
            <tbody className="divide-y divide-border">{visibleDeposits.map((row, index) => <tr key={row.id} className="hover:bg-card-secondary/70"><td className="px-4 py-3 text-text-muted">{(depositPage - 1) * depositPageSize + index + 1}</td><td className="px-4 py-3"><div className="font-semibold text-text-primary">{row.name}</div><div className="text-xs text-text-muted">{row.mobile}</div></td><td className="px-4 py-3 font-semibold text-text-primary">{currency(row.amount)}</td><td className="whitespace-nowrap px-4 py-3 text-text-secondary">{dateTime(row.createdAt)}</td><td className="px-4 py-3"><Status value={row.status} /></td></tr>)}</tbody>
          </table></div>
        </DashboardTable>
        <Pagination page={depositPage} pages={depositPageCount} total={matchingDeposits.length} pageSize={depositPageSize} onChange={setDepositPage} onPageSizeChange={(size) => { setDepositPageSize(size); setDepositPage(1); }} />
        </div>

        <div className="min-w-0"><DashboardTable title={`Registered + deposited users · ${rangeTitle}`} total={matchingUsers.length} search={userSearch} onSearch={(value) => { setUserSearch(value); setUserPage(1); }} loading={loading} empty="No users match this search in the selected date range">
          <div className="overflow-x-auto"><table className="w-full min-w-[560px] text-left text-sm">
            <thead className="bg-card-secondary text-xs uppercase tracking-wide text-text-muted"><tr><th className="px-4 py-3">#</th><th className="px-4 py-3">User</th><th className="px-4 py-3">Deposited (range)</th><th className="px-4 py-3">Registered (IST)</th></tr></thead>
            <tbody className="divide-y divide-border">{visibleUsers.map((row, index) => <tr key={row.id} className="hover:bg-card-secondary/70"><td className="px-4 py-3 text-text-muted">{(userPage - 1) * userPageSize + index + 1}</td><td className="px-4 py-3"><div className="font-semibold text-text-primary">{row.name}</div><div className="text-xs text-text-muted">{row.mobile}</div></td><td className="px-4 py-3 font-semibold text-text-primary">{currency(row.depositTotal)}</td><td className="whitespace-nowrap px-4 py-3 text-text-secondary">{dateTime(row.registeredAt)}</td></tr>)}</tbody>
          </table></div>
        </DashboardTable>
        <Pagination page={userPage} pages={userPageCount} total={matchingUsers.length} pageSize={userPageSize} onChange={setUserPage} onPageSizeChange={(size) => { setUserPageSize(size); setUserPage(1); }} />
        </div>
      </section>
    </main>
  );
};

function DashboardTable({ title, total, search, onSearch, loading, empty, filters, children }: { title: string; total: number; search: string; onSearch: (value: string) => void; loading: boolean; empty: string; filters?: ReactNode; children: ReactNode }) {
  return <article className="min-w-0 overflow-hidden rounded-xl border border-border bg-card">
    <header className="border-b border-border p-4 sm:p-5">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2"><h2 className="font-semibold text-text-primary">{title}</h2><span className="rounded-full bg-gold/10 px-2.5 py-1 text-xs font-semibold text-gold">{total} records</span></div>
      <label className="flex h-10 items-center gap-2 rounded-lg border border-border bg-card-secondary px-3"><Search size={16} className="shrink-0 text-text-muted" /><input aria-label={`Search ${title}`} value={search} onChange={(e) => onSearch(e.target.value)} placeholder="Search by name or mobile" className="w-full bg-transparent text-sm text-text-primary outline-none placeholder:text-text-muted" /></label>
      {filters}
    </header>
    {loading && !total ? <div className="flex min-h-40 items-center justify-center gap-2 text-sm text-text-muted"><Loader2 size={18} className="animate-spin" /> Loading dashboard data…</div> : total === 0 ? <div className="px-4 py-12 text-center text-sm text-text-muted">{empty}</div> : children}
  </article>;
}

function Pagination({ page, pages, total, pageSize, onChange, onPageSizeChange }: { page: number; pages: number; total: number; pageSize: number; onChange: (page: number) => void; onPageSizeChange: (size: number) => void }) {
  if (total === 0) return null;
  const start = (page - 1) * pageSize + 1;
  const end = Math.min(page * pageSize, total);
  return <nav aria-label="Table pagination" className="mt-2 flex min-w-0 flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-card px-4 py-3 text-sm text-text-muted">
    <div className="flex flex-wrap items-center gap-3">
      <span>Showing {start}–{end} of {total}</span>
      <label className="flex items-center gap-2">Rows
        <select aria-label="Rows per page" value={pageSize} onChange={(event) => onPageSizeChange(Number(event.target.value))} className="h-8 rounded-lg border border-border bg-card-secondary px-2 text-text-primary">
          {[10, 25, 50].map((size) => <option key={size} value={size}>{size}</option>)}
        </select>
        per page
      </label>
    </div>
    <div className="flex items-center gap-2">
      <button type="button" onClick={() => onChange(page - 1)} disabled={page <= 1} className="rounded-lg border border-border px-3 py-1.5 text-text-secondary hover:bg-card-secondary disabled:cursor-not-allowed disabled:opacity-50">Previous</button>
      <span className="whitespace-nowrap">Page {page} of {pages}</span>
      <button type="button" onClick={() => onChange(page + 1)} disabled={page >= pages} className="rounded-lg border border-border px-3 py-1.5 text-text-secondary hover:bg-card-secondary disabled:cursor-not-allowed disabled:opacity-50">Next</button>
    </div>
  </nav>;
}

function Status({ value }: { value: string }) {
  const className = ['completed', 'approved'].includes(value) ? 'bg-success/15 text-success' : value === 'pending' ? 'bg-gold/15 text-gold' : 'bg-error/10 text-error';
  return <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold capitalize ${className}`}>{value}</span>;
}

export default Dashboard;
