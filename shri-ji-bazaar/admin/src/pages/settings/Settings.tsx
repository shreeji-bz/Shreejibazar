import { useEffect, useState } from 'react';
import { getSettings, updateSetting } from '../../services/authService';
import { Button } from '../../components/common/Button';
import { Input } from '../../components/common/Input';

interface Setting { key: string; value: string; type: string; }

const BONUS_KEYS = ['signup_bonus_points'];
const WITHDRAWAL_KEY = 'min_withdrawal_amount';

/** Admin-approved withdrawal module — all of these drive the user/admin UX. */
const WITHDRAWAL_NOTICE_KEY = 'withdrawal_pending_notice_delay_ms';
const MSG_KEYS = ['msg_withdrawal_pending', 'msg_withdrawal_approved', 'msg_withdrawal_rejected', 'msg_withdrawal_expired'] as const;
const MSG_LABELS: Record<string, string> = {
  msg_withdrawal_pending: 'Pending notice (shown to the user after the delay)',
  msg_withdrawal_approved: 'Approved message (use {amount} for the figure)',
  msg_withdrawal_rejected: 'Rejected message (use {amount} for the figure)',
  msg_withdrawal_expired: 'Expired message (use {amount} for the figure)',
};

export const Settings = () => {
  const [settings, setSettings] = useState<Setting[]>([]);
  const [editingKey, setEditingKey] = useState<string | null>(null);
  const [editValue, setEditValue] = useState('');

  const [loaded, setLoaded] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  async function load() {
    setLoadError('');
    try {
      const result = await getSettings();
      if (!result.success || !Array.isArray(result.data)) throw new Error('Invalid settings response');
      setSettings(result.data);
      setLoaded(true);
    } catch (e) { setLoadError(String(e)); }
  }
  useEffect(() => { void load(); }, []);

  const [minimumDraft, setMinimumDraft] = useState<string | null>(null);
  const [settingError, setSettingError] = useState('');
  const haruf = settings.find(s => s.key === 'andar_position')?.value || 'first';
  async function saveRule(key: string, value: string) {
    setSaving(true);
    try {
      setSettingError('');
      const result = await updateSetting(key, value);
      if (result?.success === false) throw new Error(result.message || 'Save failed');
      setSettings(prev => [...prev.filter(s => s.key !== key), {
        key, value, type: prev.find(s => s.key === key)?.type ?? 'string',
      }]);
      if (key === WITHDRAWAL_KEY) setMinimumDraft(null);
      setDrafts(prev => { const next = { ...prev }; delete next[key]; return next; });
      if (key === editingKey) setEditingKey(null);
    } catch (e) { setSettingError(String(e)); }
    finally { setSaving(false); }
  }
  if (!loaded) return loadError
    ? <div role="alert">Could not load settings. {loadError} <Button onClick={load}>Retry</Button></div>
    : <p>Loading settings…</p>;
  const minWithdrawal = settings.find((s) => s.key === WITHDRAWAL_KEY)?.value || '480';

  return (
    <div>
      <h1 className="text-2xl font-bold mb-6">Settings</h1>

      <fieldset disabled={saving} className="min-w-0">
      <div className="bg-card border border-border rounded-xl divide-y divide-border mb-8">
        <div className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-text-primary font-medium">Minimum Withdrawal</p>
            <p className="text-text-muted text-sm">Minimum amount a user can request to withdraw</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Input
              label=""
              type="number"
              min="0"
              className="w-32"
              value={minimumDraft ?? minWithdrawal}
              onChange={(e) => setMinimumDraft(e.target.value)}
            />
            <span className="text-text-muted text-sm">INR</span>
            <Button disabled={!minimumDraft || !/^[1-9]\d*$/.test(minimumDraft)} onClick={() => void saveRule(WITHDRAWAL_KEY, minimumDraft!)}>Save</Button>
          </div>
        </div>
      </div>

      {settingError && <p role="alert">{settingError}</p>}
      <label className="mb-8 flex flex-col gap-3 rounded-xl border border-border bg-card p-4 lg:flex-row lg:items-center lg:justify-between">
        <span className="font-medium text-text-primary">Haruf result digits for new bids</span>
        <select
          className="min-h-11 w-full min-w-0 rounded-lg border border-border bg-background-secondary px-3 py-2 text-sm text-text-primary focus:border-gold focus:outline-none focus:ring-2 focus:ring-gold/40 lg:w-80 [.dark_&]:[color-scheme:dark]"
          value={haruf}
          onChange={e => void saveRule('andar_position', e.target.value)}
        >
          <option className="bg-card text-text-primary" value="first">Andar first digit · Bahar last digit</option>
          <option className="bg-card text-text-primary" value="last">Andar last digit · Bahar first digit</option>
        </select>
      </label>
      {/* ---- Admin-approved withdrawals: manual expiry and user-facing messages ---- */}
      <h2 className="text-lg font-semibold mb-4">Withdrawal Rules</h2>
      <div className="bg-card border border-border rounded-xl divide-y divide-border mb-8">
        <div className="p-4">
          <p className="text-text-primary font-medium">Manual expiry</p>
          <p className="text-text-muted text-sm">Unpaid requests stay open until an admin acts. Expiring or rejecting a request releases its reserved amount back to the available wallet.</p>
        </div>
        <div className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-text-primary font-medium">Pending Notice Delay</p>
            <p className="text-text-muted text-sm">After this delay the app tells the user their request is pending and safe</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Input
              label=""
              type="number"
              min="1000"
              className="w-28"
              value={drafts[WITHDRAWAL_NOTICE_KEY] ?? settings.find((s) => s.key === WITHDRAWAL_NOTICE_KEY)?.value ?? '3500'}
              onChange={(e) => setDrafts({ ...drafts, [WITHDRAWAL_NOTICE_KEY]: e.target.value })}
            />
            <span className="text-text-muted text-sm">ms</span>
            <Button disabled={!/^\d+$/.test(drafts[WITHDRAWAL_NOTICE_KEY] ?? '') || Number(drafts[WITHDRAWAL_NOTICE_KEY]) < 1000}
              onClick={() => saveRule(WITHDRAWAL_NOTICE_KEY, drafts[WITHDRAWAL_NOTICE_KEY])}>Save</Button>
          </div>
        </div>
        {MSG_KEYS.map((key) => (
          <div key={key} className="p-4">
            <p className="text-text-primary font-medium mb-1">{MSG_LABELS[key] || key}</p>
            <textarea
              rows={2}
              className="w-full px-3 py-2 bg-card-secondary border border-border rounded-lg text-text-primary text-sm focus:outline-none focus:border-gold"
              value={drafts[key] ?? settings.find((s) => s.key === key)?.value ?? ''}
              onChange={(e) => setDrafts({ ...drafts, [key]: e.target.value })}
            />
            <Button disabled={!drafts[key]?.trim()} onClick={() => saveRule(key, drafts[key])}>Save</Button>
          </div>
        ))}
      </div>

      <h2 className="text-lg font-semibold mb-4">All Settings</h2>
      <div className="bg-card border border-border rounded-xl divide-y divide-border">
        {settings
          .filter((s) => !BONUS_KEYS.includes(s.key))
          .filter((s) => !['withdrawal_admin_timeout_hours', WITHDRAWAL_NOTICE_KEY, ...MSG_KEYS].includes(s.key))
          .map((s) => (
          <div key={s.key} className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
            <div><p className="text-text-primary font-medium">{s.key}</p><p className="text-text-muted text-sm">{s.type}</p></div>
            {editingKey === s.key ? (
              <div className="flex w-full gap-2 sm:w-auto"><Input value={editValue} onChange={(e) => setEditValue(e.target.value)} className="min-w-0 flex-1 sm:w-48" /><Button onClick={() => saveRule(s.key, editValue)}>Save</Button></div>
            ) : (
              <div className="flex items-center gap-2">
                <span className="text-sm text-text-secondary">{s.value}</span>
                <Button variant="outline" onClick={() => { setEditingKey(s.key); setEditValue(s.value); }}>Edit</Button>
              </div>
            )}
          </div>
        ))}
      </div>
      </fieldset>
    </div>
  );
};

export default Settings;
