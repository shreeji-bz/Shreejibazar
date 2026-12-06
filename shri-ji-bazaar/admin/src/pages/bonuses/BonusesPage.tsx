import { useEffect, useMemo, useState } from 'react';
import { Plus, Pencil, RefreshCw, Search } from 'lucide-react';
import { fetchBonuses, createBonus, updateBonus } from '../../services/bonus.service';
import { Button } from '../../components/common/Button';
import { Modal } from '../../components/common';
import { TableRow, TableCell } from '../../components/common/Table';

interface Bonus {
  id: string;
  name: string;
  slug: string;
  description?: string;
  points: number;
  type: string;
  status: string;
  [key: string]: any;
}

const EMPTY = { name: '', description: '', points: '', type: 'festive', status: 'active', start: '', end: '' };
const types = ['signup', 'login', 'daily', 'weekly', 'monthly', 'referral', 'achievement', 'festive', 'seasonal', 'special'];
const field = 'mt-1.5 min-h-11 w-full rounded-xl border border-border bg-card-secondary px-3 py-2.5 text-sm text-text-primary outline-none transition placeholder:text-text-muted focus:border-gold focus:ring-2 focus:ring-gold/20 disabled:cursor-not-allowed disabled:opacity-60';
const typeLabel = (type: string) => type === 'signup' ? 'Welcome / signup' : type.charAt(0).toUpperCase() + type.slice(1);

// datetime-local fields use Indian business time regardless of the admin's device.
function indiaTime(value?: string) {
  return value ? new Date(Date.parse(value) + 330 * 60000).toISOString().slice(0, 16) : '';
}

function availability(b: Bonus) {
  if (b.status !== 'active') return b.status;
  if (Date.parse(b.endDate) <= Date.now()) return 'expired';
  if (Date.parse(b.startDate) > Date.now()) return 'scheduled';
  return 'active';
}

/**
 * Real Bonuses CRUD (list / create / edit / status toggle) against the admin
 * endpoints. Previously this menu rendered a 2-line placeholder stub even
 * though the backend + services were ready.
 */
export const BonusesPage = () => {
  const [bonuses, setBonuses] = useState<Bonus[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editing, setEditing] = useState<Bonus | null>(null);
  const [formData, setFormData] = useState<typeof EMPTY>(EMPTY);

  const [scheduled, setScheduled] = useState(false);
  const [expires, setExpires] = useState(false);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');
  const [toggling, setToggling] = useState<string | null>(null);
  const [customType, setCustomType] = useState(false);
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const res: any = await fetchBonuses();
      if (res?.success && Array.isArray(res.data)) setBonuses(res.data);
      else setBonuses(Array.isArray(res?.data) ? res.data : []);
    } catch (e: any) {
      setError(e?.message || 'Failed to load bonuses');
      setBonuses([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const filteredBonuses = useMemo(() => bonuses.filter((bonus) => {
    const status = availability(bonus);
    const term = search.trim().toLowerCase();
    const matchesSearch = !term || [bonus.name, bonus.slug, bonus.description, bonus.type].some((value) => String(value || '').toLowerCase().includes(term));
    return matchesSearch && (!typeFilter || bonus.type === typeFilter) && (!statusFilter || status === statusFilter);
  }), [bonuses, search, typeFilter, statusFilter]);
  const activeCount = bonuses.filter((bonus) => availability(bonus) === 'active').length;
  const scheduledCount = bonuses.filter((bonus) => availability(bonus) === 'scheduled').length;

  const openModal = (b?: Bonus) => {
    setEditing(b || null);
    setScheduled(Boolean(b?.startDate));
    setExpires(Boolean(b?.endDate));
    setCustomType(Boolean(b && !types.includes(b.type)));
    setFormError('');
    setFormData(b
      ? { name: b.name, description: b.description || '', points: String(b.points), start: indiaTime(b.startDate), end: indiaTime(b.endDate), type: b.type || 'daily', status: b.status || 'active' }
      : EMPTY);
    setIsModalOpen(true);
  };

  const handleSubmit = async () => {
    if (saving) return;
    setSaving(true);
    setFormError('');
    try {
      const startDate = scheduled ? new Date(formData.start + '+05:30').toISOString() : null;
      const endDate = expires ? new Date(formData.end + '+05:30').toISOString() : null;
      if (startDate && endDate && endDate <= startDate) throw new Error('Expiry must be after the start time.');
      const payload = { name: formData.name.trim(), description: formData.description.trim(), type: formData.type.trim(),
        points: Number(formData.points), status: formData.status, startDate, endDate };
      if (!payload.name || !payload.type) throw new Error('Enter a bonus name and type.');
      if (editing) await updateBonus(editing.id, payload);
      else await createBonus(payload);
      setIsModalOpen(false);
      await load();
    } catch (e: any) {
      setFormError(e?.message || 'Failed to save bonus');
    } finally {
      setSaving(false);
    }
  };

  const toggleStatus = async (b: Bonus) => {
    if (toggling) return;
    setToggling(b.id);
    try {
      await updateBonus(b.id, { status: b.status === 'active' ? 'inactive' : 'active' });
      await load();
    } catch (e: any) {
      setError(e?.message || 'Failed to update status');
    } finally {
      setToggling(null);
    }
  };

  return (
    <div>
      <div className="flex flex-wrap justify-between items-start gap-4 mb-6">
        <div><h1 className="text-2xl font-bold text-text-primary">Bonuses</h1><p className="mt-1 text-sm text-text-muted">Create, schedule, and enable rewards from one place.</p></div>
        <div className="flex gap-2">
          <Button onClick={() => load()}><RefreshCw size={14} className="mr-1.5" />Refresh</Button>
          <Button onClick={() => openModal()}><Plus size={16} className="mr-1.5" />Add Bonus</Button>
        </div>
      </div>

      <p className="mb-4 text-sm text-text-muted">Welcome / signup rewards are credited once when an account is created. When welcome schedules overlap, the newest eligible welcome bonus applies.</p>
      {error && (
        <div className="mb-4 rounded-lg border border-error/30 bg-error/10 p-3 text-sm text-error">{error}</div>
      )}

      <section className="mb-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {[
          { title: 'Total bonuses', value: bonuses.length },
          { title: 'Active now', value: activeCount },
          { title: 'Scheduled', value: scheduledCount },
          { title: 'Inactive / expired', value: bonuses.length - activeCount - scheduledCount },
        ].map((item) => <article key={item.title} className="rounded-xl border border-border bg-card p-4"><p className="text-sm text-text-muted">{item.title}</p><p className="mt-2 text-2xl font-bold text-text-primary">{item.value.toLocaleString('en-IN')}</p></article>)}
      </section>

      <div className="mb-4 rounded-xl border border-border bg-card p-4">
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-[minmax(260px,1fr)_220px_220px_auto]">
          <label className="relative"><span className="sr-only">Search bonuses</span><Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-text-muted"/><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search name, type, or description" className="w-full rounded-lg border border-border bg-card-secondary py-2.5 pl-9 pr-3 text-sm text-text-primary outline-none focus:border-gold"/></label>
          <label><span className="sr-only">Filter by type</span><select value={typeFilter} onChange={(event) => setTypeFilter(event.target.value)} className="w-full rounded-lg border border-border bg-card-secondary px-3 py-2.5 text-sm text-text-primary"><option value="">All bonus types</option>{Array.from(new Set(bonuses.map((bonus) => bonus.type))).sort().map((type) => <option key={type} value={type}>{typeLabel(type)}</option>)}</select></label>
          <label><span className="sr-only">Filter by status</span><select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)} className="w-full rounded-lg border border-border bg-card-secondary px-3 py-2.5 text-sm text-text-primary"><option value="">All statuses</option><option value="active">Active</option><option value="scheduled">Scheduled</option><option value="inactive">Inactive</option><option value="expired">Expired</option></select></label>
          <Button variant="outline" onClick={() => { setSearch(''); setTypeFilter(''); setStatusFilter(''); }}>Clear filters</Button>
        </div>
      </div>

      <div className="bg-card border border-border rounded-xl overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-card-secondary">
            <tr>
              <th className="px-4 py-3 text-left text-text-muted">Name</th>
              <th className="px-4 py-3 text-left text-text-muted">Points</th>
              <th className="px-4 py-3 text-left text-text-muted">Type</th>
              <th className="px-4 py-3 text-left text-text-muted">Availability</th>
              <th className="px-4 py-3 text-left text-text-muted">Schedule</th>
              <th className="px-4 py-3 text-right text-text-muted">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {loading ? (
              <TableRow><TableCell colSpan={6} className="text-center text-text-muted py-8">Loading...</TableCell></TableRow>
            ) : filteredBonuses.length === 0 ? (
              <TableRow><TableCell colSpan={6} className="text-center text-text-muted py-8">{bonuses.length === 0 ? 'No bonuses yet. Click "Add Bonus" to create one.' : 'No bonuses match these filters.'}</TableCell></TableRow>
            ) : (
              filteredBonuses.map((b) => (
                <TableRow key={b.id}>
                  <TableCell>{b.name}<div className="text-xs text-text-muted">{b.description || b.slug}</div></TableCell>
                  <TableCell className="text-gold-bright font-semibold">{b.points}</TableCell>
                  <TableCell>{typeLabel(b.type)}</TableCell>
                  <TableCell>
                    <span className={`px-2 py-0.5 rounded text-xs ${availability(b) === 'active' ? 'bg-success/15 text-success' : availability(b) === 'scheduled' ? 'bg-info/15 text-info' : availability(b) === 'expired' ? 'bg-warning/15 text-warning' : 'bg-text-muted/15 text-text-muted'}`}>{availability(b)}</span>
                  </TableCell>
                  <TableCell className="text-xs text-text-muted whitespace-nowrap"><div>Starts: {b.startDate ? indiaTime(b.startDate).replace('T', ' ') + ' IST' : 'Immediately'}</div><div className="mt-1">Expires: {b.endDate ? indiaTime(b.endDate).replace('T', ' ') + ' IST' : 'Never'}</div></TableCell>
                  <TableCell>
                    <div className="flex gap-1.5 justify-end">
                      <Button variant="outline" onClick={() => openModal(b)}><Pencil size={13} /></Button>
                      <button type="button" role="switch" aria-label={`${b.status === 'active' ? 'Deactivate' : 'Activate'} ${b.name}`} title={`${b.status === 'active' ? 'Deactivate' : 'Activate'} bonus`} aria-checked={b.status === 'active'} disabled={toggling !== null} onClick={() => void toggleStatus(b)} className={`relative h-6 w-11 rounded-full transition-colors disabled:opacity-50 ${b.status === 'active' ? 'bg-gold' : 'bg-text-muted/40'}`}>
                        <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white transition-transform ${b.status === 'active' ? 'left-0.5 translate-x-5' : 'left-0.5'}`} />
                      </button>
                    </div>
                  </TableCell>
                </TableRow>
              ))
            )}
          </tbody>
        </table>
      </div>

      <Modal isOpen={isModalOpen} onClose={() => !saving && setIsModalOpen(false)} title={editing ? 'Edit bonus' : 'Create a bonus'} panelClassName="max-w-2xl shadow-2xl">
        <form onSubmit={event => { event.preventDefault(); void handleSubmit(); }} className="space-y-5">
          <div className="rounded-xl border border-gold/20 bg-gold/5 px-4 py-3">
            <p className="text-sm font-semibold text-text-primary">Configure the reward</p>
            <p className="mt-1 text-xs leading-5 text-text-muted">Choose who the bonus is for, set its points, and control when it is available.</p>
          </div>
          <fieldset disabled={saving} className="grid min-w-0 gap-4 text-sm text-text-primary sm:grid-cols-2">
            <label className="block min-w-0 sm:col-span-2 font-medium text-text-secondary">Bonus name
              <input autoFocus required maxLength={100} placeholder="For example: Welcome bonus" className={field} value={formData.name} onChange={e => setFormData({...formData, name: e.target.value})} />
            </label>
            <label className="block min-w-0 font-medium text-text-secondary">Bonus type
              <select className={field} value={customType ? '__custom' : formData.type} onChange={e => {
                setCustomType(e.target.value === '__custom');
                setFormData({...formData, type: e.target.value === '__custom' ? '' : e.target.value});
              }}>
                {types.map(type => <option key={type} value={type}>{typeLabel(type)}</option>)}
                <option value="__custom">Custom type</option>
              </select>
            </label>
            <label className="block min-w-0 font-medium text-text-secondary">Reward points
              <input required type="number" min="1" max="2147483647" step="1" inputMode="numeric" placeholder="Enter points" className={field} value={formData.points} onChange={e => setFormData({...formData, points: e.target.value})} />
            </label>
            {customType && <label className="block min-w-0 font-medium text-text-secondary">Custom type name
              <input required maxLength={40} placeholder="Enter a short type name" className={field} value={formData.type} onChange={e => setFormData({...formData, type: e.target.value})} />
            </label>}
            <label className="block min-w-0 font-medium text-text-secondary sm:col-span-2">Description <span className="font-normal text-text-muted">(optional)</span>
              <textarea rows={3} maxLength={500} placeholder="Explain when users receive this reward" className={`${field} min-h-24 resize-y`} value={formData.description} onChange={e => setFormData({...formData, description: e.target.value})} />
            </label>
            <label className="block min-w-0 font-medium text-text-secondary">Activation
              <select className={field} value={scheduled ? 'scheduled' : 'now'} onChange={e => setScheduled(e.target.value === 'scheduled')}>
                <option value="now">Start immediately</option><option value="scheduled">Schedule start</option>
              </select>
              <span className="mt-1 block text-xs font-normal text-text-muted">Choose when eligible users can receive this bonus.</span>
            </label>
            <label className="block min-w-0 font-medium text-text-secondary">Expiry
              <select className={field} value={expires ? 'date' : 'never'} onChange={e => setExpires(e.target.value === 'date')}>
                <option value="never">Never expires</option><option value="date">Set expiry</option>
              </select>
              <span className="mt-1 block text-xs font-normal text-text-muted">No expiry keeps the reward available until disabled.</span>
            </label>
            {scheduled && <label className="block min-w-0 font-medium text-text-secondary">Start date and time <span className="font-normal text-text-muted">(IST)</span>
              <input required type="datetime-local" className={field} value={formData.start} onChange={e => setFormData({...formData, start: e.target.value})} />
            </label>}
            {expires && <label className="block min-w-0 font-medium text-text-secondary">Expiry date and time <span className="font-normal text-text-muted">(IST)</span>
              <input required type="datetime-local" className={field} value={formData.end} onChange={e => setFormData({...formData, end: e.target.value})} />
            </label>}
            <label className="block min-w-0 font-medium text-text-secondary">Status
              <select className={field} value={formData.status} onChange={e => setFormData({...formData, status: e.target.value})}>
                <option value="active">Enabled</option><option value="inactive">Disabled</option>
                {formData.status === 'expired' && <option value="expired">Expired</option>}
              </select>
            </label>
          </fieldset>
          {formError && <p role="alert" className="mt-4 text-sm text-error">{formError}</p>}
          <div className="sticky bottom-0 -mx-5 -mb-5 flex flex-col-reverse gap-2 border-t border-border bg-card/95 px-5 py-4 backdrop-blur sm:flex-row sm:justify-end">
            <Button type="button" variant="outline" disabled={saving} className="w-full sm:w-auto" onClick={() => setIsModalOpen(false)}>Cancel</Button>
            <Button type="submit" disabled={saving} className="w-full sm:w-auto">{saving ? 'Saving…' : editing ? 'Save changes' : 'Create bonus'}</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};

export default BonusesPage;
