import { post } from '../../services/api';
import { useCallback, useEffect, useState } from 'react';
import { MoreHorizontal, KeyRound, Search, Wallet } from 'lucide-react';
import { getUsers, updateUserStatus } from '../../services/authService';
import { Table, TableRow, TableCell } from '../../components/common/Table';
import { Input } from '../../components/common/Input';
import { Button } from '../../components/common/Button';
import { Modal } from '../../components/common';

interface User { id: string; name: string; mobile: string; email: string; status: string; createdAt: string; walletBalance: number; earnedBalance: number; pendingWithdrawal: number; referralCode?: string; referredBy?: string; lastLogin?: string | null; updatedAt?: string | null; }

export const Users = () => {
  const [users, setUsers] = useState<User[]>([]);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [page, setPage] = useState(1);
  const pageSize = 25;
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  const [entry, setEntry] = useState<{user: User; requestId: string} | null>(null);
  const [kind, setKind] = useState('deposit');
  const [amount, setAmount] = useState('');
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [passwordUser, setPasswordUser] = useState<User | null>(null);
  const [newPassword, setNewPassword] = useState('');
  const loadUsers = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response: any = await getUsers({ page, limit: pageSize, search: search.trim() || undefined, status: statusFilter || undefined });
      if (!response?.success) throw new Error(response?.message || 'Failed to load users');
      setUsers(Array.isArray(response.data) ? response.data : []);
    } catch (e: any) {
      setError(e?.message || 'Failed to load users');
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter, page]);

  useEffect(() => { void loadUsers(); }, [loadUsers]);

  const handleStatusChange = async (userId: string, status: string) => {
    setUpdatingId(userId);
    setError(null);
    try {
      await updateUserStatus(userId, status);
      await loadUsers();
    } catch (e: any) {
      setError(e?.message || 'Failed to update user status');
    } finally {
      setUpdatingId(null);
    }
  };

  const totalUsers = Number((users as any).meta?.total ?? users.length);
  return (
    <div>
      <h1 className="text-2xl font-bold text-text-primary mb-6">Users</h1>
      {message && <p role="status" className="mb-4 rounded-lg border border-success/30 bg-success/10 p-3 text-sm text-success">{message}</p>}
      <Modal isOpen={!!passwordUser} onClose={() => !busy && setPasswordUser(null)} title={`Reset password for ${passwordUser?.name || 'user'}`}>
      {passwordUser && <form className="space-y-3" onSubmit={async e => {
        e.preventDefault(); setBusy(true); setError(null);
        try {
          await post(`/v1/admin/users/${passwordUser.id}/reset-password`, { password: newPassword });
          setMessage(`Password reset for ${passwordUser.name}.`);
          setPasswordUser(null); setNewPassword('');
        } catch (err: any) { setError(err?.message || 'Password reset failed'); }
        finally { setBusy(false); }
      }}>
        <h2 className="font-semibold">Reset password for {passwordUser.name}</h2>
        <Input label="New password (minimum 8 characters)" type="password" minLength={8} required value={newPassword} onChange={e => setNewPassword(e.target.value)} />
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button type="button" variant="outline" disabled={busy} onClick={() => { setPasswordUser(null); setNewPassword(''); }}>Cancel</Button>
          <Button type="submit" disabled={busy}>{busy ? 'Resetting...' : 'Reset password'}</Button>
        </div>
      </form>}
      </Modal>
      <Modal isOpen={!!entry} onClose={() => !busy && setEntry(null)} title={`Wallet payment for ${entry?.user.name || ''}`}>
      {entry && <form className="space-y-3" onSubmit={async e => {
        e.preventDefault();
        if (busy) return;
        setBusy(true); setError(null);
        try {
          await post('/v1/admin/payments/wallet-entry', { userId: entry.user.id, requestId: entry.requestId, amount: Number(amount), kind, reason });
          setMessage(`Recorded ₹${amount} ${kind} for ${entry.user.name}.`); setEntry(null);
          await loadUsers();
        } catch (err) { setError(String(err)); } finally { setBusy(false); }
      }}>
        <fieldset disabled={busy} className="space-y-2">
          <p className="text-sm text-text-secondary">{entry.user.mobile}</p>
          <div className="flex flex-col gap-2 sm:flex-row" role="radiogroup" aria-label="Wallet entry type">
            <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-border bg-card-secondary px-4 py-3 text-sm text-text-primary">
              <input type="radio" name="wallet-entry-kind" value="deposit" checked={kind === 'deposit'} onChange={() => setKind('deposit')} />
              Deposit
            </label>
            <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-border bg-card-secondary px-4 py-3 text-sm text-text-primary">
              <input type="radio" name="wallet-entry-kind" value="withdrawal" checked={kind === 'withdrawal'} onChange={() => setKind('withdrawal')} />
              Withdrawal already paid manually
            </label>
          </div>
          <Input label="Amount (₹)" required type="number" min="1" step="1" value={amount} onChange={e => setAmount(e.target.value)} />
          <Input label="Reason or payment reference" required value={reason} onChange={e => setReason(e.target.value)} />
          <Button type="submit">Record {kind}</Button> <Button type="button" onClick={() => setEntry(null)}>Cancel</Button>
        </fieldset>
      </form>}
      </Modal>
      {error && <div className="mb-4 rounded-lg border border-error/30 bg-error/10 p-3 text-sm text-error">{error}</div>}
      <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">{[['Users on this page', users.length], ['Total matching users', totalUsers], ['Active on this page', users.filter(u => u.status === 'active').length], ['Wallet total on this page', '₹' + users.reduce((sum,u)=>sum+Number(u.walletBalance||0),0).toLocaleString('en-IN')]].map(([label,value])=><div key={String(label)} className="rounded-xl border border-border bg-card p-4"><p className="text-sm text-text-muted">{label}</p><p className="mt-1 text-xl font-semibold text-text-primary">{value}</p></div>)}</div>
      <div className="bg-card border border-border rounded-xl p-5">
        <form onSubmit={(e) => { e.preventDefault(); void loadUsers(); }} className="flex flex-col sm:flex-row gap-3 mb-4">
          <div className="relative flex-1">
            <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-text-muted" />
            <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search users..." className="pl-9" />
          </div>
          <Button type="submit" size="sm" disabled={loading} className="min-h-10 w-full sm:w-auto">{loading ? 'Searching...' : 'Search'}</Button>
          <select aria-label="Filter users by status" value={statusFilter} onChange={e=>{setStatusFilter(e.target.value);setPage(1);}} className="min-h-10 rounded-lg border border-border bg-card-secondary px-3 text-sm"><option value="">All statuses</option><option value="active">Active</option><option value="inactive">Inactive</option><option value="suspended">Suspended</option></select>
        </form>
        <Table tableClassName="min-w-[1050px]" headers={['User', 'Contact', 'Wallet', 'Wager winnings', 'Status', 'Account details', 'Actions']}>
          {loading && users.length === 0 ? <TableRow><TableCell colSpan={7} className="py-8 text-center text-text-muted">Loading users...</TableCell></TableRow> : null}
          {!loading && users.length === 0 ? <TableRow><TableCell colSpan={7} className="py-8 text-center text-text-muted">No users found</TableCell></TableRow> : null}
          {users.map((user) => (
            <TableRow key={user.id}>
              <TableCell className="font-medium text-text-primary whitespace-nowrap">{user.name || 'User'}<span className="block max-w-40 truncate text-xs text-text-muted">ID {user.id}</span></TableCell>
              <TableCell className="whitespace-nowrap">{user.mobile || '—'}<span className="block max-w-44 truncate text-xs text-text-muted">{user.email || 'No email'}</span></TableCell>
              <TableCell className="whitespace-nowrap tabular-nums">₹{Number(user.walletBalance || 0).toLocaleString('en-IN')}{user.pendingWithdrawal > 0 && <span className="block text-xs text-text-muted">₹{Number(user.pendingWithdrawal).toLocaleString('en-IN')} pending</span>}</TableCell>
              <TableCell className="whitespace-nowrap tabular-nums">₹{Number(user.earnedBalance || 0).toLocaleString('en-IN')}</TableCell>
              <TableCell><span className={`px-2 py-0.5 rounded text-xs ${user.status === 'active' ? 'bg-success/15 text-success' : 'bg-error/15 text-error'}`}>{user.status}</span></TableCell>
              <TableCell className="text-xs">Joined {user.createdAt ? new Date(user.createdAt).toLocaleString('en-IN',{timeZone:'Asia/Kolkata'}) : '—'}<span className="block mt-1 text-text-muted">Last login {user.lastLogin ? new Date(user.lastLogin).toLocaleString('en-IN',{timeZone:'Asia/Kolkata'}) : 'Never recorded'}</span><span className="block text-text-muted">Referral {user.referralCode || '—'} · Referred by {user.referredBy || '—'}</span></TableCell>
              <TableCell className="text-right">
                <details className="relative inline-block text-left">
                  <summary aria-label={`Actions for ${user.name || user.mobile}`} title="User actions" className="flex h-9 w-9 cursor-pointer list-none items-center justify-center rounded-lg border border-border text-text-secondary hover:bg-card-secondary hover:text-text-primary focus-visible:outline focus-visible:outline-2 focus-visible:outline-gold [&::-webkit-details-marker]:hidden">
                    <MoreHorizontal size={19} />
                  </summary>
                  <div className="absolute right-0 z-20 mt-2 w-56 rounded-xl border border-border bg-card p-2 shadow-xl">
                    <button type="button" disabled={!!entry} onClick={(event) => { event.currentTarget.closest('details')?.removeAttribute('open'); setKind('deposit'); setAmount(''); setReason(''); setMessage(''); setError(null); setEntry({user, requestId: crypto.randomUUID()}); }} className="flex min-h-10 w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm text-text-primary hover:bg-card-secondary disabled:opacity-50"><Wallet size={16}/>Wallet payment</button>
                    <button type="button" onClick={(event) => { event.currentTarget.closest('details')?.removeAttribute('open'); setPasswordUser(user); setNewPassword(''); setMessage(''); setError(null); }} className="flex min-h-10 w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm text-text-primary hover:bg-card-secondary"><KeyRound size={16}/>Reset password</button>
                    <div className="my-1 border-t border-border" />
                    <div className="px-3 py-1 text-xs font-medium uppercase tracking-wide text-text-muted">Account status</div>
                    {(['active', 'inactive', 'suspended'] as const).map((status) => (
                      <button key={status} type="button" disabled={user.status === status || updatingId === user.id} onClick={(event) => { event.currentTarget.closest('details')?.removeAttribute('open'); void handleStatusChange(user.id, status); }} className="flex min-h-9 w-full items-center justify-between rounded-lg px-3 py-2 text-left text-sm capitalize text-text-secondary hover:bg-card-secondary disabled:cursor-default disabled:opacity-50">
                        {status === 'suspended' ? 'Suspend' : status}{user.status === status && <span aria-label="Current status">✓</span>}
                      </button>
                    ))}
                  </div>
                </details>
              </TableCell>
            </TableRow>
          ))}
        </Table>
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4 text-sm"><span>Page {page} · {users.length} shown</span><div className="flex gap-2"><Button variant="outline" disabled={page===1||loading} onClick={()=>setPage(page-1)}>Previous</Button><Button variant="outline" disabled={loading||users.length<pageSize} onClick={()=>setPage(page+1)}>Next</Button></div></div>
      </div>
    </div>
  );
};

export default Users;
