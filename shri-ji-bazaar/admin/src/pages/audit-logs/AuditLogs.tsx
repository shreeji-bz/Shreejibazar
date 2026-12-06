import { useEffect, useState } from 'react';
import { getAuditLogs } from '../../services/authService';
import { Button } from '../../components/common/Button';

interface AuditLog {
  id: string; adminName: string; adminEmail?: string; action: string; entity: string;
  entity_id?: string; admin_id?: string; ip_address?: string; user_agent?: string;
  metadata: unknown; createdAt: string;
}
const empty = { entity: '', action: '', adminId: '', from: '', to: '' };
const field = 'rounded-lg border border-border bg-card-secondary px-3 py-2 text-text-primary';
export const AuditLogs = () => {
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [draft, setDraft] = useState(empty);
  const [filters, setFilters] = useState(empty);
  const [page, setPage] = useState(0);
  const [refresh, setRefresh] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => {
    let cancelled = false;
    setLoading(true); setError('');
    const params = {
      ...filters, limit: 50, offset: page * 50,
      from: filters.from ? new Date(filters.from + 'T00:00:00+05:30').toISOString() : undefined,
      to: filters.to ? new Date(filters.to + 'T23:59:59.999+05:30').toISOString() : undefined,
    };
    getAuditLogs(params).then((result: any) => {
      if (!result.success) throw new Error(result.message || 'Failed to load audit logs');
      if (!cancelled) setLogs(result.data || []);
    }).catch(e => { if (!cancelled) { setLogs([]); setError(e.message); } })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [filters, page, refresh]);
  return (
    <div>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-xl font-bold sm:text-2xl">Audit Logs</h1>
        <Button onClick={() => setRefresh(value => value + 1)} disabled={loading}>Refresh</Button>
      </div>
      <form className="mb-5 flex flex-wrap items-end gap-3" onSubmit={e => {
        e.preventDefault(); setPage(0); setFilters({...draft});
      }}>
        {(['entity', 'action', 'adminId'] as const).map(key => (
          <label key={key} className="grid gap-1 text-sm">
            {key === 'adminId' ? 'Admin ID' : key === 'entity' ? 'Entity (exact)' : 'Action (exact)'}
            <input className={field} value={draft[key]} onChange={e => setDraft({...draft, [key]: e.target.value})} />
          </label>
        ))}
        {(['from', 'to'] as const).map(key => (
          <label key={key} className="grid gap-1 text-sm">{key === 'from' ? 'From (IST)' : 'To (IST)'}
            <input type="date" min={key === 'to' ? draft.from : undefined} className={field} value={draft[key]} onChange={e => setDraft({...draft, [key]: e.target.value})} />
          </label>
        ))}
        <Button type="submit">Apply</Button>
        <Button type="button" variant="outline" onClick={() => { setDraft(empty); setFilters(empty); setPage(0); }}>Clear</Button>
      </form>
      {error && <p role="alert" className="mb-4 text-error">{error}</p>}
      <div className="overflow-x-auto rounded-xl border border-border bg-card">
        <table className="w-full text-sm">
          <thead className="bg-card-secondary"><tr>
            {['Admin', 'Action', 'Entity', 'Date (IST)', 'Details'].map(title => <th key={title} className="px-4 py-3 text-left">{title}</th>)}
          </tr></thead>
          <tbody className="divide-y divide-border">
            {loading ? <tr><td colSpan={5} className="p-4 sm:p-6">Loading…</td></tr> : logs.map(log => (
              <tr key={log.id}>
                <td className="p-4">{log.adminName}<div className="text-text-muted">{log.adminEmail}</div></td>
                <td className="p-4 break-all">{log.action}</td>
                <td className="p-4">{log.entity}<div className="text-xs">{log.entity_id}</div></td>
                <td className="p-4 whitespace-nowrap">{log.createdAt ? new Date(log.createdAt).toLocaleString('en-IN', {timeZone: 'Asia/Kolkata'}) : 'Unavailable'}</td>
                <td className="p-4"><details><summary className="cursor-pointer text-gold">View details</summary>
                  <div className="my-2 space-y-1"><p>Log ID · {log.id}</p><p>Admin ID · {log.admin_id || 'Unavailable'}</p>
                    <p>IP · {log.ip_address || 'Unavailable'}</p><p>Browser · {log.user_agent || 'Unavailable'}</p></div>
                  <pre className="max-w-xl whitespace-pre-wrap break-all text-xs">{JSON.stringify(log.metadata || {}, null, 2)}</pre>
                </details></td>
              </tr>
            ))}
            {!loading && !error && logs.length === 0 && <tr><td colSpan={5} className="p-4 sm:p-6">No audit logs for these filters.</td></tr>}
          </tbody>
        </table>
      </div>
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <Button disabled={loading || page === 0} onClick={() => setPage(value => value - 1)}>Previous</Button>
        <span>Page {page + 1} · {logs.length} entries</span>
        <Button disabled={loading || logs.length < 50} onClick={() => setPage(value => value + 1)}>Next</Button>
      </div>
    </div>
  );
};
export default AuditLogs;
