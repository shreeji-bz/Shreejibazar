import { post } from '../../services/api';
import { useCallback, useEffect, useState } from 'react';
import { KeyRound, Search } from 'lucide-react';
import { getUsers, updateUserStatus } from '../../services/authService';
import { Table, TableRow, TableCell } from '../../components/common/Table';
import { Input } from '../../components/common/Input';
import { Button } from '../../components/common/Button';
import { Modal } from '../../components/common';

interface User { id: string; name: string; mobile: string; email: string; status: string; createdAt: string; walletBalance: number; earnedBalance: number; pendingWithdrawal: number; }

export const Users = () => {
  const [users, setUsers] = useState<User[]>([]);
  const [search, setSearch] = useState('');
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
      const response: any = await getUsers({ page: 1, limit: 100, search: search.trim() || undefined });
      if (!response?.success) throw new Error(response?.message || 'Failed to load users');
      setUsers(Array.isArray(response.data) ? response.data : []);
    } catch (e: any) {
      setError(e?.message || 'Failed to load users');
    } finally {
      setLoading(false);
    }
  }, [search]);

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

  return (
    <div>
      <h1 className="text-2xl font-bold text-text-primary mb-6">Users</h1>
      {message && <p role="status">{message}</p>}
      {passwordUser && <form className="mb-4 space-y-3 rounded-xl border border-border bg-card p-4" onSubmit={async e => {
        e.preventDefault(); setBusy(true); setError(null);
        try {
          await post(`/v1/admin/users/${passwordUser.id}/reset-password`, { password: newPassword });
          setMessage(`Password reset for ${passwordUser.name}. Share the new password securely.`);
          setPasswordUser(null); setNewPassword('');
        } catch (err: any) { setError(err?.message || 'Password reset failed'); }
        finally { setBusy(false); }
      }}>
        <h2 className="font-semibold">Reset password for {passwordUser.name}</h2>
        <Input label="New password (minimum 8 characters)" type="password" minLength={8} required value={newPassword} onChange={e => setNewPassword(e.target.value)} />
        <Button type="submit" disabled={busy}>{busy ? 'Resetting...' : 'Reset password'}</Button>
        <Button type="button" variant="outline" onClick={() => { setPasswordUser(null); setNewPassword(''); }}>Cancel</Button>
      </form>}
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
      <div className="bg-card border border-border rounded-xl p-5">
        <form onSubmit={(e) => { e.preventDefault(); void loadUsers(); }} className="flex gap-3 mb-4">
          <div className="relative flex-1">
            <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-text-muted" />
            <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search users..." className="pl-9" />
          </div>
          <Button type="submit" disabled={loading}>{loading ? 'Searching...' : 'Search'}</Button>
        </form>
        <Table headers={['Name', 'Mobile', 'Email', 'Wallet balance', 'Earned', 'Status', 'Joined', 'Actions']}>
          {loading && users.length === 0 ? <TableRow><TableCell colSpan={8} className="py-8 text-center text-text-muted">Loading users...</TableCell></TableRow> : null}
          {!loading && users.length === 0 ? <TableRow><TableCell colSpan={8} className="py-8 text-center text-text-muted">No users found</TableCell></TableRow> : null}
          {users.map((user) => (
            <TableRow key={user.id}>
              <TableCell>{user.name}</TableCell>
              <TableCell>{user.mobile}</TableCell>
              <TableCell>{user.email || '-'}</TableCell>
              <TableCell>₹{Number(user.walletBalance || 0).toLocaleString('en-IN')}{user.pendingWithdrawal > 0 && <span className="block text-xs text-text-muted">₹{user.pendingWithdrawal.toLocaleString('en-IN')} pending withdrawal</span>}</TableCell>
              <TableCell>₹{Number(user.earnedBalance || 0).toLocaleString('en-IN')}</TableCell>
              <TableCell><span className={`px-2 py-0.5 rounded text-xs ${user.status === 'active' ? 'bg-success/15 text-success' : 'bg-error/15 text-error'}`}>{user.status}</span></TableCell>
              <TableCell>{new Date(user.createdAt).toLocaleDateString()}</TableCell>
              <TableCell>
                <Button disabled={!!entry} onClick={() => { setKind('deposit'); setAmount(''); setReason(''); setMessage(''); setEntry({user, requestId: crypto.randomUUID()}); }}>Wallet payment</Button>
                <Button variant="outline" onClick={() => { setPasswordUser(user); setNewPassword(''); setMessage(''); setError(null); }}><KeyRound size={14} className="mr-1"/>Reset password</Button>
                <select value={user.status} disabled={updatingId === user.id} onChange={(e) => handleStatusChange(user.id, e.target.value)} className="bg-card-secondary border border-border rounded px-2 py-1 text-xs text-text-secondary focus:outline-none focus:border-gold disabled:opacity-50">
                  <option value="active">Active</option>
                  <option value="inactive">Inactive</option>
                  <option value="suspended">Suspend</option>
                </select>
              </TableCell>
            </TableRow>
          ))}
        </Table>
      </div>
    </div>
  );
};

export default Users;
