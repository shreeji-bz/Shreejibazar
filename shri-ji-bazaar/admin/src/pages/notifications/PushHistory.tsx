import { useEffect, useState } from 'react';
import { del, get, post } from '../../services/api';

interface Send {
  id: string; title: string; message: string; image?: string; audience: string;
  total: number; sent: number | null; failed: number | null; skipped: number | null;
  state: string; created_at: string; parent_id?: string; type: string;
}

const button = 'rounded-lg border border-border px-3 py-2 text-xs hover:bg-card-secondary disabled:opacity-40 disabled:cursor-not-allowed';

export function PushHistory({ revision }: { revision: number }) {
  const [page, setPage] = useState(1);
  const [refresh, setRefresh] = useState(0);
  const [rows, setRows] = useState<Send[]>([]);
  const [total, setTotal] = useState(0);
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  useEffect(() => { setPage(1); }, [revision]);
  useEffect(() => {
    let current = true;
    setLoading(true);
    setError('');
    get('/v1/admin/notifications/history', { page }).then(result => {
      if (!current) return;
      setRows(result.data);
      setTotal(result.total);
    }).catch(e => { if (current) { setRows([]); setError(e.message); } })
      .finally(() => { if (current) setLoading(false); });
    return () => { current = false; };
  }, [page, refresh, revision]);

  async function remove(row: Send) {
    if (busy || !window.confirm(`Delete “${row.title}” (${row.id.slice(0,8)}) from admin send history? User inboxes and recurring schedules will stay unchanged.`)) return;
    setBusy(true);
    setError('');
    setNotice('');
    try {
      await del('/v1/admin/notifications/history/' + row.id);
      setNotice('Removed from send history.');
      if (rows.length === 1 && page > 1) setPage(page - 1);
      else setRefresh(v => v + 1);
    } catch (e: any) { setError(e.message); }
    finally { setBusy(false); }
  }

  async function resend(row: Send, mode: 'failed' | 'all') {
    const question = mode === 'failed'
      ? 'Retry push for ' + row.failed + ' failed users without adding another inbox message?'
      : 'Send a new inbox message and push to the original ' + row.total + ' users, including previous successes?';
    if (busy || !window.confirm(row.title + '\n' + question)) return;
    setBusy(true);
    setNotice('');
    setError('');
    try {
      const result = await post<any>('/v1/admin/notifications/history/' + row.id + '/resend', { mode });
      setNotice(result.pushError || ('Firebase accepted for ' + result.pushSent + ' users. Failed for ' + result.pushFailed + '.'));
      setPage(1);
      setRefresh(v => v + 1);
    } catch (e: any) { setError(e.message); }
    finally { setBusy(false); }
  }

  return <section className="rounded-xl border border-border bg-card p-4">
    <div className="flex items-center justify-between gap-2">
      <h2 className="font-semibold">Send history ({total})</h2>
      <button className={button} disabled={busy || loading} onClick={() => setRefresh(v => v + 1)}>Refresh</button>
    </div>
    <p className="my-3 text-xs text-text-secondary">Sent means Firebase accepted a push for at least one device. Counts are per user. A dash means the outcome was not recorded.</p>
    {error && <p role="alert" className="text-error">{error}</p>}
    {notice && <p role="status">{notice}</p>}
    {loading ? <p>Loading history…</p> : !rows.length ? !error && <p>No sends yet.</p> :
    <div className="overflow-x-auto">
      <table className="w-full whitespace-nowrap text-left text-sm">
        <thead><tr>{['Notification','Send ID','Audience','Users','Sent','Failed','No device','Time (IST)','Actions'].map(h =>
          <th key={h} className="px-3 py-3 text-xs text-text-muted">{h}</th>)}</tr></thead>
        <tbody>{rows.map(row => <tr key={row.id} className="border-t border-border [&>td]:px-3 [&>td]:py-4">
          <td><details className="w-60">
            <summary className="cursor-pointer truncate font-medium" title={row.title}>{row.title}</summary>
            <div className="mt-2 whitespace-pre-wrap break-words text-xs text-text-secondary">
              {row.message}
              {row.image && <img src={row.image} alt="Notification" className="my-2 max-h-32" />}
              <p className="break-all">{row.type} · {row.id}</p>
              {row.parent_id && <p className="break-all">Original send {row.parent_id}</p>}
            </div>
          </details></td>
          <td className="font-mono text-xs" title={row.id}>{row.id.slice(0,8)}</td>
          <td>{row.audience}{row.state !== 'finished' && <span className="text-xs text-text-muted"> · {row.state}</span>}</td>
          <td>{row.total}</td><td className="text-success">{row.sent ?? '—'}</td>
          <td className={row.failed ? 'text-error' : ''}>{row.failed ?? '—'}</td><td>{row.skipped ?? '—'}</td>
          <td>{new Date(row.created_at).toLocaleString('en-IN',{ timeZone:'Asia/Kolkata',dateStyle:'medium',timeStyle:'short' })}</td>
          <td><div className="flex gap-2">
            <button className={button} disabled={busy || !row.failed} onClick={() => resend(row,'failed')}>Resend failed</button>
            <button className={button} disabled={busy || row.state === 'sending'} onClick={() => resend(row,'all')}>Resend all</button>
            <button className={button + ' text-error'} disabled={busy || row.state === 'sending'} onClick={() => remove(row)}>Delete</button>
          </div></td>
        </tr>)}</tbody>
      </table>
    </div>}
    {total > 20 && <div className="mt-3 flex items-center justify-end gap-3 text-sm">
      <button className={button} disabled={busy || loading || page === 1} onClick={() => setPage(page-1)}>Previous</button>
      {page} / {Math.ceil(total/20)}
      <button className={button} disabled={busy || loading || page*20 >= total} onClick={() => setPage(page+1)}>Next</button>
    </div>}
  </section>;
}
