import { useEffect, useState } from 'react';
import { Plus, Pencil, RefreshCw } from 'lucide-react';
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
const field = 'mt-1 w-full rounded-lg border border-border bg-card-secondary px-3 py-2 text-text-primary';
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
      <div className="flex justify-between items-center mb-6">
        <h1 className="text-2xl font-bold text-text-primary">Bonuses</h1>
        <div className="flex gap-2">
          <Button onClick={() => load()}><RefreshCw size={14} className="mr-1.5" />Refresh</Button>
          <Button onClick={() => openModal()}><Plus size={16} className="mr-1.5" />Add Bonus</Button>
        </div>
      </div>

      <p className="mb-4 text-sm text-text-muted">Welcome / signup rewards are credited once when an account is created. When welcome schedules overlap, the newest eligible welcome bonus applies.</p>
      {error && (
        <div className="mb-4 rounded-lg border border-error/30 bg-error/10 p-3 text-sm text-error">{error}</div>
      )}

      <div className="bg-card border border-border rounded-xl overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-card-secondary">
            <tr>
              <th className="px-4 py-3 text-left text-text-muted">Name</th>
              <th className="px-4 py-3 text-left text-text-muted">Points</th>
              <th className="px-4 py-3 text-left text-text-muted">Type</th>
              <th className="px-4 py-3 text-left text-text-muted">Status</th>
              <th className="px-4 py-3 text-right text-text-muted">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {loading ? (
              <TableRow><TableCell colSpan={5} className="text-center text-text-muted py-8">Loading...</TableCell></TableRow>
            ) : bonuses.length === 0 ? (
              <TableRow><TableCell colSpan={5} className="text-center text-text-muted py-8">No bonuses yet. Click "Add Bonus" to create one.</TableCell></TableRow>
            ) : (
              bonuses.map((b) => (
                <TableRow key={b.id}>
                  <TableCell>{b.name}<div className="text-xs text-text-muted">{b.description || b.slug}</div></TableCell>
                  <TableCell className="text-gold-bright font-semibold">{b.points}</TableCell>
                  <TableCell>{typeLabel(b.type)}</TableCell>
                  <TableCell>
                    <span className={`px-2 py-0.5 rounded text-xs ${b.status === 'active' ? 'bg-success/15 text-success' : 'bg-text-muted/15 text-text-muted'}`}>{availability(b)}</span>
                    <div className="mt-1 text-xs text-text-muted">{b.startDate ? indiaTime(b.startDate).replace('T', ' ') + ' IST' : 'Immediate start'} · {b.endDate ? indiaTime(b.endDate).replace('T', ' ') + ' IST' : 'Never expires'}</div>
                  </TableCell>
                  <TableCell>
                    <div className="flex gap-1.5 justify-end">
                      <Button variant="outline" onClick={() => openModal(b)}><Pencil size={13} /></Button>
                      <button type="button" role="switch" aria-label={`Enable ${b.name}`} aria-checked={b.status === 'active'} disabled={toggling !== null} onClick={() => void toggleStatus(b)} className={`relative h-6 w-11 rounded-full transition-colors disabled:opacity-50 ${b.status === 'active' ? 'bg-gold' : 'bg-text-muted/40'}`}>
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

      <Modal isOpen={isModalOpen} onClose={() => !saving && setIsModalOpen(false)} title={editing ? 'Edit bonus' : 'Add bonus'}>
        <form onSubmit={event => { event.preventDefault(); void handleSubmit(); }}>
          <fieldset disabled={saving} className="grid gap-4 text-sm sm:grid-cols-2">
            <label className="sm:col-span-2">Bonus name
              <input autoFocus required className={field} value={formData.name} onChange={e => setFormData({...formData, name: e.target.value})} />
            </label>
            <label>Bonus type
              <select className={field} value={customType ? '__custom' : formData.type} onChange={e => {
                setCustomType(e.target.value === '__custom');
                setFormData({...formData, type: e.target.value === '__custom' ? '' : e.target.value});
              }}>
                {types.map(type => <option key={type} value={type}>{typeLabel(type)}</option>)}
                <option value="__custom">Custom type</option>
              </select>
            </label>
            <label>Reward points
              <input required type="number" min="1" max="2147483647" step="1" className={field} value={formData.points} onChange={e => setFormData({...formData, points: e.target.value})} />
            </label>
            {customType && <label className="sm:col-span-2">Custom type name
              <input required className={field} value={formData.type} onChange={e => setFormData({...formData, type: e.target.value})} />
            </label>}
            <label className="sm:col-span-2">Description (optional)
              <textarea rows={2} className={field} value={formData.description} onChange={e => setFormData({...formData, description: e.target.value})} />
            </label>
            <label>Activation
              <select className={field} value={scheduled ? 'scheduled' : 'now'} onChange={e => setScheduled(e.target.value === 'scheduled')}>
                <option value="now">Start immediately</option><option value="scheduled">Schedule start</option>
              </select>
            </label>
            <label>Expiry
              <select className={field} value={expires ? 'date' : 'never'} onChange={e => setExpires(e.target.value === 'date')}>
                <option value="never">Never expires</option><option value="date">Set expiry</option>
              </select>
            </label>
            {scheduled && <label>Start date and time (IST)
              <input required type="datetime-local" className={field} value={formData.start} onChange={e => setFormData({...formData, start: e.target.value})} />
            </label>}
            {expires && <label>Expiry date and time (IST)
              <input required type="datetime-local" className={field} value={formData.end} onChange={e => setFormData({...formData, end: e.target.value})} />
            </label>}
            <label>Status
              <select className={field} value={formData.status} onChange={e => setFormData({...formData, status: e.target.value})}>
                <option value="active">Enabled</option><option value="inactive">Disabled</option>
                {formData.status === 'expired' && <option value="expired">Expired</option>}
              </select>
            </label>
          </fieldset>
          {formError && <p role="alert" className="mt-4 text-sm text-error">{formError}</p>}
          <div className="mt-5 flex justify-end gap-2 border-t border-border pt-4">
            <Button type="button" variant="outline" disabled={saving} onClick={() => setIsModalOpen(false)}>Cancel</Button>
            <Button type="submit" disabled={saving}>{saving ? 'Saving…' : editing ? 'Save changes' : 'Create bonus'}</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};

export default BonusesPage;
