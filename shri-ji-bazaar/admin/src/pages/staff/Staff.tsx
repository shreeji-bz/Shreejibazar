import { useEffect, useState } from 'react';
import { Search, Plus, Edit3, Trash2, UserCheck, UserX } from 'lucide-react';
import { getStaff, createStaff, updateStaff, deleteStaff, toggleStaffStatus, type StaffMember } from '../../services/staff.service';
import { Table, TableRow, TableCell } from '../../components/common/Table';
import { Input } from '../../components/common/Input';
import { Button } from '../../components/common/Button';
import { Select } from '../../components/common/Select';
import { ConfirmModal } from '../../components/modals/ConfirmModal';

interface FormData {
  name: string;
  email: string;
  password: string;
  role: 'admin' | 'super_admin' | 'moderator';
}

const emptyForm: FormData = { name: '', email: '', password: '', role: 'admin' };

export const Staff = () => {
  const [staff, setStaff] = useState<StaffMember[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(false);

  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [isEditOpen, setIsEditOpen] = useState(false);
  const [isDeleteOpen, setIsDeleteOpen] = useState(false);
  const [selectedStaff, setSelectedStaff] = useState<StaffMember | null>(null);

  const [form, setForm] = useState<FormData>(emptyForm);
  const [error, setError] = useState<string | null>(null);
  const [roleFilter, setRoleFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [saving, setSaving] = useState(false);
  const [busyStaffId, setBusyStaffId] = useState<string | null>(null);

  const loadStaff = () => {
    setLoading(true);
    setError(null);
    getStaff()
      .then((data: StaffMember[]) => {
        setStaff(data);
      })
      .catch((err: any) => {
        const message = err?.message || 'Failed to load staff';
        if (message.includes('401') || message.toLowerCase().includes('unauthorized')) {
          setError('Admin authorization required. Please log in again.');
        } else {
          setError(message);
        }
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => { loadStaff(); }, []);

  const displayStaff = Array.isArray(staff) ? staff : [];
  const filteredStaff = displayStaff.filter((s) => {
    const term = search.trim().toLowerCase();
    return (!term || [s.name, s.email, s.role].some((value) => String(value || '').toLowerCase().includes(term)))
      && (!roleFilter || s.role === roleFilter) && (!statusFilter || s.status === statusFilter);
  });
  const activeStaff = displayStaff.filter((member) => member.status === 'active').length;
  const inactiveStaff = displayStaff.length - activeStaff;
  const superAdmins = displayStaff.filter((member) => member.role === 'super_admin').length;

  const openCreate = () => { setForm(emptyForm); setError(null); setIsCreateOpen(true); };
  const openEdit = (member: StaffMember) => {
    setSelectedStaff(member);
    setForm({ name: member.name, email: member.email, password: '', role: member.role });
    setError(null);
    setIsEditOpen(true);
  };
  const openDelete = (member: StaffMember) => { setSelectedStaff(member); setIsDeleteOpen(true); };

  const handleCreate = async () => {
    if (!form.name.trim() || !form.email.trim() || !form.password.trim()) {
      setError('Name, email and password are required');
      return;
    }
    if (form.password.length < 6) {
      setError('Password must be at least 6 characters');
      return;
    }
    setSaving(true);
    try {
      await createStaff({ email: form.email.trim(), password: form.password, name: form.name.trim(), role: form.role });
      setIsCreateOpen(false);
      setForm(emptyForm);
      loadStaff();
    } catch (err: any) {
      setError(err.message || 'Failed to create staff');
    } finally {
      setSaving(false);
    }
  };

  const handleEdit = async () => {
    if (!selectedStaff) return;
    if (!form.name.trim() || !form.email.trim()) {
      setError('Name and email are required');
      return;
    }
    setSaving(true);
    try {
      const payload: any = { name: form.name.trim(), email: form.email.trim(), role: form.role };
      if (form.password.trim()) {
        if (form.password.length < 6) {
          setError('Password must be at least 6 characters');
          return;
        }
        payload.password = form.password;
      }
      await updateStaff(selectedStaff.id, payload);
      setIsEditOpen(false);
      setSelectedStaff(null);
      setForm(emptyForm);
      loadStaff();
    } catch (err: any) {
      setError(err.message || 'Failed to update staff');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!selectedStaff) return;
    setSaving(true);
    try {
      await deleteStaff(selectedStaff.id);
      setIsDeleteOpen(false);
      setSelectedStaff(null);
      loadStaff();
    } catch (err: any) {
      setError(err.message || 'Failed to delete staff');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleStatus = async (member: StaffMember) => {
    setBusyStaffId(member.id);
    try {
      await toggleStaffStatus(member.id);
      loadStaff();
    } catch (err: any) {
      setError(err.message || 'Failed to update status');
    } finally {
      setBusyStaffId(null);
    }
  };

  return (
    <div>
      <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
        <div><h1 className="text-2xl font-bold text-text-primary">Staff management</h1><p className="mt-1 text-sm text-text-muted">Manage admin accounts, roles, and access status.</p></div>
        <Button onClick={openCreate}><Plus size={16} className="mr-1" /> Add Staff</Button>
      </div>

      {error && !isCreateOpen && !isEditOpen && (
        <div className="mb-4 p-3 rounded-lg bg-error/10 border border-error text-error text-sm">{error}</div>
      )}

      <section className="mb-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {[
          { label: 'Total staff', value: displayStaff.length },
          { label: 'Active accounts', value: activeStaff },
          { label: 'Inactive accounts', value: inactiveStaff },
          { label: 'Super admins', value: superAdmins },
        ].map((item) => <article key={item.label} className="rounded-xl border border-border bg-card p-4"><p className="text-sm text-text-muted">{item.label}</p><p className="mt-2 text-2xl font-bold text-text-primary">{item.value.toLocaleString('en-IN')}</p></article>)}
      </section>

      <div className="bg-card border border-border rounded-xl p-5">
        <div className="mb-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-[minmax(260px,1fr)_200px_200px_auto]">
          <div className="relative flex-1">
            <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-text-muted" />
            <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search staff by name, email or role..." className="pl-9" />
          </div>
          <Select value={roleFilter} onChange={(event) => setRoleFilter(event.target.value)}>
            <option value="">All roles</option><option value="admin">Admin</option><option value="super_admin">Super admin</option><option value="moderator">Moderator</option>
          </Select>
          <Select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}>
            <option value="">All statuses</option><option value="active">Active</option><option value="inactive">Inactive</option>
          </Select>
          <Button variant="secondary" onClick={loadStaff} disabled={loading}>{loading ? 'Loading...' : 'Refresh'}</Button>
        </div>

        <Table headers={['Name', 'Email', 'Role', 'Status', 'Last Login (IST)', 'Created At', 'Actions']}>
          {loading && filteredStaff.length === 0 && (
            <TableRow>
              <TableCell colSpan={7} className="text-center text-text-muted py-8">
                Loading staff accounts…
              </TableCell>
            </TableRow>
          )}
          {!loading && filteredStaff.length === 0 && <TableRow><TableCell colSpan={7} className="py-8 text-center text-text-muted">{displayStaff.length ? 'No staff match these filters.' : 'No staff accounts found.'}</TableCell></TableRow>}
          {filteredStaff.map((member) => (
            <TableRow key={member.id}>
              <TableCell className="font-medium text-text-primary">{member.name}</TableCell>
              <TableCell>{member.email}</TableCell>
              <TableCell>
                <span className="px-2 py-0.5 rounded text-xs bg-card-tertiary text-text-secondary capitalize">{member.role.replace('_', ' ')}</span>
              </TableCell>
              <TableCell>
                <span className={`px-2 py-0.5 rounded text-xs ${member.status === 'active' ? 'bg-success/15 text-success' : 'bg-error/15 text-error'}`}>
                  {member.status}
                </span>
              </TableCell>
              <TableCell className="text-text-muted text-xs">
                {member.last_login ? new Date(member.last_login).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', dateStyle: 'medium', timeStyle: 'short' }) : 'Never'}
              </TableCell>
              <TableCell className="text-text-muted text-xs whitespace-nowrap">{member.created_at ? new Date(member.created_at).toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata', dateStyle: 'medium' }) : '—'}</TableCell>
              <TableCell>
                <div className="flex items-center gap-2">
                  <Button variant="outline" size="sm" onClick={() => openEdit(member)} title="Edit">
                    <Edit3 size={14} />
                  </Button>
                  <Button variant="outline" size="sm" onClick={() => handleToggleStatus(member)} title={member.status === 'active' ? 'Deactivate' : 'Activate'} disabled={busyStaffId === member.id}>
                    {busyStaffId === member.id ? '…' : member.status === 'active' ? <UserX size={14} /> : <UserCheck size={14} />}
                  </Button>
                  <Button variant="outline" size="sm" onClick={() => openDelete(member)} title="Delete" className="!border-error/40 hover:!text-error" disabled={saving}>
                    <Trash2 size={14} />
                  </Button>
                </div>
              </TableCell>
            </TableRow>
          ))}
        </Table>
      </div>

      {/* Create Modal */}
      {isCreateOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-3 sm:p-4">
          <div className="max-h-[calc(100dvh-1.5rem)] w-full max-w-lg overflow-y-auto rounded-2xl border border-border bg-card p-4 shadow-2xl sm:max-h-[calc(100dvh-2rem)] sm:p-6">
            <div className="mb-5 flex items-center justify-between">
              <div><h3 className="text-lg font-bold text-text-primary">Add staff member</h3><p className="mt-1 text-xs text-text-muted">Create an account and assign its admin role.</p></div>
              <button type="button" aria-label="Close" disabled={saving} onClick={() => setIsCreateOpen(false)} className="rounded-lg px-2 py-1 text-xl text-text-muted hover:bg-card-secondary hover:text-text-primary disabled:opacity-50">×</button>
            </div>
            {error && <div className="mb-3 p-2 rounded bg-error/10 text-error text-xs">{error}</div>}
            <form className="space-y-4" onSubmit={(event) => { event.preventDefault(); void handleCreate(); }}>
              <div>
                <label className="block text-sm text-text-secondary mb-1">Full Name</label>
                <Input required autoFocus autoComplete="name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Enter full name" />
              </div>
              <div>
                <label className="block text-sm text-text-secondary mb-1">Email</label>
                <Input required type="email" autoComplete="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} placeholder="Enter email address" />
              </div>
              <div>
                <label className="block text-sm text-text-secondary mb-1">Password</label>
                <Input required type="password" minLength={6} autoComplete="new-password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} placeholder="At least 6 characters" />
              </div>
              <div>
                <label className="block text-sm text-text-secondary mb-1">Role</label>
                <Select value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value as FormData['role'] })}>
                  <option value="admin">Admin</option>
                  <option value="super_admin">Super Admin</option>
                  <option value="moderator">Moderator</option>
                </Select>
              </div>
              <div className="sticky bottom-0 -mx-5 -mb-5 mt-5 flex flex-col-reverse gap-2 border-t border-border bg-card/95 px-5 py-4 backdrop-blur sm:-mx-6 sm:-mb-6 sm:flex-row sm:justify-end sm:px-6">
                <Button type="button" variant="outline" disabled={saving} onClick={() => setIsCreateOpen(false)} className="w-full sm:w-auto">Cancel</Button>
                <Button type="submit" disabled={saving} className="w-full sm:w-auto">{saving ? 'Creating…' : 'Create staff'}</Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit Modal */}
      {isEditOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-3 sm:p-4">
          <div className="max-h-[calc(100dvh-1.5rem)] w-full max-w-lg overflow-y-auto rounded-2xl border border-border bg-card p-4 shadow-2xl sm:max-h-[calc(100dvh-2rem)] sm:p-6">
            <div className="mb-5 flex items-center justify-between">
              <div><h3 className="text-lg font-bold text-text-primary">Edit staff member</h3><p className="mt-1 text-xs text-text-muted">Leave the password blank to keep it unchanged.</p></div>
              <button type="button" aria-label="Close" disabled={saving} onClick={() => setIsEditOpen(false)} className="rounded-lg px-2 py-1 text-xl text-text-muted hover:bg-card-secondary hover:text-text-primary disabled:opacity-50">×</button>
            </div>
            {error && <div className="mb-3 p-2 rounded bg-error/10 text-error text-xs">{error}</div>}
            <form className="space-y-4" onSubmit={(event) => { event.preventDefault(); void handleEdit(); }}>
              <div>
                <label className="block text-sm text-text-secondary mb-1">Full Name</label>
                <Input required autoFocus autoComplete="name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
              </div>
              <div>
                <label className="block text-sm text-text-secondary mb-1">Email</label>
                <Input required type="email" autoComplete="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
              </div>
              <div>
                <label className="block text-sm text-text-secondary mb-1">New Password (leave blank to keep current)</label>
                <Input type="password" minLength={6} autoComplete="new-password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} placeholder="At least 6 characters" />
              </div>
              <div>
                <label className="block text-sm text-text-secondary mb-1">Role</label>
                <Select value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value as FormData['role'] })}>
                  <option value="admin">Admin</option>
                  <option value="super_admin">Super Admin</option>
                  <option value="moderator">Moderator</option>
                </Select>
              </div>
              <div className="sticky bottom-0 -mx-5 -mb-5 mt-5 flex flex-col-reverse gap-2 border-t border-border bg-card/95 px-5 py-4 backdrop-blur sm:-mx-6 sm:-mb-6 sm:flex-row sm:justify-end sm:px-6">
                <Button type="button" variant="outline" disabled={saving} onClick={() => setIsEditOpen(false)} className="w-full sm:w-auto">Cancel</Button>
                <Button type="submit" disabled={saving} className="w-full sm:w-auto">{saving ? 'Saving…' : 'Save changes'}</Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation */}
      <ConfirmModal
        isOpen={isDeleteOpen}
        title="Delete Staff Member"
        message={`Are you sure you want to delete ${selectedStaff?.name}? This action cannot be undone.`}
        onConfirm={handleDelete}
        onCancel={() => { setIsDeleteOpen(false); setSelectedStaff(null); }}
      />
    </div>
  );
};

export default Staff;
