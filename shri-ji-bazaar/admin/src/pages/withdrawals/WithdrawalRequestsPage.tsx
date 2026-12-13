import { expireWithdrawal } from './expireWithdrawal';
import { Link, useSearchParams } from 'react-router-dom';
import { ReportPager } from '../../components/common/ReportPager';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AlertCircle, Check, ExternalLink, Loader2, RefreshCw, Timer, Upload, X } from 'lucide-react';
import { paymentService } from '../../services/payment.service';
import { Button } from '../../components/common/Button';
import { Modal, Input } from '../../components/common';
import { Table, TableRow, TableCell } from '../../components/common/Table';
import type { Payment } from '../../types/payment.types';

const apiOrigin = new URL(import.meta.env.VITE_API_URL || 'http://localhost:3000/api', window.location.origin).origin;

const TABS = ['pending', 'approved', 'completed', 'rejected', 'expired', 'failed'] as const;
type Tab = (typeof TABS)[number] | 'all';

const TAB_LABELS: Record<string, string> = {
  all: 'All',
  pending: 'Processing',
  approved: 'Awaiting payout',
  completed: 'Completed',
  rejected: 'Rejected',
  expired: 'Expired',
  failed: 'Failed',
};

/**
 * Admin-approved withdrawals queue: every withdrawal request with the
 * requester's identity, amount, payment details, request time, and their
 * CURRENT wallet balance/reservation. Live-updates on a 10s poll (the panel
 * has no socket infra today); a banner alerts on newly-arrived requests.
 * Admin gets ONLY the new-request alert — never a 3-4s reminder (that's a
 * user-side concern).
 */
const RequestQueue = ({ methods }: { methods: string }) => {
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const request = useRef(0);
  const [data, setData] = useState<Payment[]>([]);
  const [tab, setTab] = useState<Tab>('all');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionId, setActionId] = useState<string | null>(null);
  const [rejecting, setRejecting] = useState<Payment | null>(null);
  const [rejectReason, setRejectReason] = useState('');
  const [completing, setCompleting] = useState<Payment | null>(null);
  const [utrNumber, setUtrNumber] = useState('');
  const [proofImage, setProofImage] = useState<File | null>(null);
  const [completionNote, setCompletionNote] = useState('');
  const [newAlert, setNewAlert] = useState<string | null>(null);
  const seenIds = useRef<Set<string> | null>(null); // null until first load

  const load = useCallback(
    async (silent = false) => {
      const id = ++request.current;
      if (!silent) setLoading(true);
      setError(null);
      try {
        const result = await paymentService.getWithdrawalRequests(tab, page, methods);
        if (id !== request.current) return;
        const rows = result.data;
        setTotal(result.total);
        if (page > 1 && !rows.length) {
          setPage(Math.max(1, result.totalPages));
          return;
        }
        // New-request alert: any id not seen on a previous poll.
        const prev = seenIds.current;
        if (prev && page === 1 && tab === 'all') {
          const fresh = rows.filter((r) => r.status === 'pending' && !prev.has(r.id));
          if (fresh.length > 0) {
            const first = fresh[0];
            setNewAlert(`New withdrawal request: ${first.userName || first.userMobile || 'a user'} — ₹${first.amount}`);
          }
        }
        seenIds.current = new Set(rows.map((r) => r.id));
        setData(rows);
      } catch (e: any) {
        if (id === request.current) setError(e?.message || 'Failed to load withdrawal requests');
      } finally {
        if (id === request.current) setLoading(false);
      }
    },
    [tab, page, methods],
  );

  useEffect(() => {
    seenIds.current = null; // reset fresh-request detection when switching tabs
    setData([]);
    setTotal(0);
    setNewAlert(null);
    load();
    return () => { request.current++; };
  }, [load]);

  // Live polling — "real-time" listener for the admin.
  useEffect(() => {
    const t = setInterval(() => load(true), 10000);
    return () => clearInterval(t);
  }, [load]);

  const handleApprove = async (p: Payment) => {
    const note = window.prompt(`Approve withdrawal of ₹${p.amount} for ${p.userName || p.userMobile}? (optional note)`);
    if (note === null) return;
    setActionId(p.id);
    try {
      await paymentService.approvePayment(p.id, note || undefined);
      seenIds.current = null;
      await load(true);
    } catch (e: any) {
      setError(e?.message || 'Failed to approve withdrawal');
    } finally {
      setActionId(null);
    }
  };

  const handleReject = async () => {
    if (!rejecting) return;
    setActionId(rejecting.id);
    try {
      await paymentService.rejectPayment(rejecting.id, rejectReason.trim() || undefined);
      setRejecting(null);
      setRejectReason('');
      seenIds.current = null;
      await load(true);
    } catch (e: any) {
      setError(e?.message || 'Failed to reject withdrawal');
    } finally {
      setActionId(null);
    }
  };

  const handleComplete = async () => {
    if (!completing) return;
    if (!utrNumber.trim() && !proofImage) {
      setError('Enter the transfer UTR or attach a payment screenshot.');
      return;
    }
    setActionId(completing.id);
    setError(null);
    try {
      await paymentService.completeWithdrawal(completing.id, {
        utrNumber: utrNumber.trim() || undefined,
        proofImage: proofImage || undefined,
        adminNote: completionNote.trim() || undefined,
      });
      setCompleting(null);
      setUtrNumber('');
      setProofImage(null);
      setCompletionNote('');
      await load(true);
    } catch (e: any) {
      setError(e?.message || 'Failed to complete withdrawal');
    } finally {
      setActionId(null);
    }
  };

  const rows = data;

  return (
    <div>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <h2 className="font-semibold">Live queue</h2>
          <span className="text-xs text-text-muted flex items-center gap-1">
            <Timer size={12} /> live · 10s
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="secondary" onClick={() => load()} disabled={loading}>
            <RefreshCw size={14} className={loading ? 'animate-spin' : ''} /> Refresh
          </Button>
        </div>
      </div>

      {newAlert && (
        <div className="mb-4 flex items-center gap-2 p-3 rounded-lg bg-warning/15 border border-warning text-warning text-sm">
          <AlertCircle size={16} />
          <span className="flex-1">{newAlert}</span>
          <button type="button" aria-label="Dismiss alert" onClick={() => setNewAlert(null)} className="inline-flex shrink-0 items-center justify-center rounded p-1 hover:bg-warning/10 hover:opacity-70"><X size={14} /></button>
        </div>
      )}

      {error && (
        <div className="mb-4 p-3 rounded-lg bg-error/10 border border-error text-error text-sm">{error}</div>
      )}

      <div className="bg-card border border-border rounded-xl p-5">
        <div className="mb-4 flex flex-wrap items-center gap-2">
          {(['all', ...TABS] as Tab[]).map((t) => (
            <button
              key={t}
              disabled={actionId !== null} onClick={() => { setPage(1); setTab(t); }}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                tab === t ? 'bg-card-tertiary text-gold-bright' : 'bg-card-secondary text-text-secondary hover:bg-card-tertiary'
              }`}
            >
              {TAB_LABELS[t]}
            </button>
          ))}
        </div>

        <Table headers={['User', 'Amount', 'Method / Details', 'Wallet', 'Requested', 'Status / Actions']}>
          {rows.length === 0 && (
            <TableRow>
              <TableCell colSpan={6} className="text-center text-text-muted py-8">
                {loading ? 'Loading withdrawal requests...' : error ? 'Unable to load withdrawals.' : tab === 'all' ? 'No withdrawals found.' : 'No withdrawals matching “' + TAB_LABELS[tab] + '”. Select All to see other statuses.'}
              </TableCell>
            </TableRow>
          )}
          {rows.map((p) => (
            <TableRow key={p.id}>
              <TableCell>
                <div className="font-medium text-text-primary">{p.userName || '-'}</div>
                <div className="text-xs text-text-muted">{p.userMobile || p.userId}</div>
              </TableCell>
              <TableCell className="font-medium text-text-primary">₹{p.amount}</TableCell>
              <TableCell className="text-xs text-text-muted">
                <div className="capitalize">{p.method}</div>
                {p.qrImageUrl && /^(https?:\/\/|\/uploads\/)/i.test(p.qrImageUrl) &&
                  <a className="underline" href={p.qrImageUrl.startsWith('/') ? apiOrigin + p.qrImageUrl : p.qrImageUrl} target="_blank" rel="noreferrer">View QR</a>}
                {p.accountNumber || p.upiId || p.referenceId ? (
                  <div>{[p.accountHolderName, p.bankName, p.accountNumber, p.ifscCode, p.upiId, p.referenceId].filter(Boolean).join(' · ')}</div>
                ) : null}
              </TableCell>
              <TableCell className="text-xs text-text-muted">
                {p.walletBalance != null ? (
                  <>
                    <div>Wallet: ₹{p.walletBalance}</div>
                    <div className="text-text-muted/70">Reserved: ₹{p.pendingWithdrawal ?? 0} · Available: ₹{p.availableBalance ?? p.walletBalance}</div>
                  </>
                ) : '-'}
              </TableCell>
              <TableCell className="text-xs text-text-muted whitespace-nowrap">
                {new Date(p.createdAt).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })}
              </TableCell>
              <TableCell>
                {p.status === 'pending' ? (
                  <div className="flex items-center gap-2">
                    <Button variant="secondary" size="sm" disabled={actionId !== null} onClick={() => handleApprove(p)}
                      className="!bg-success/15 !text-success hover:!bg-success/25">
                      {actionId === p.id ? <Loader2 size={12} className="animate-spin" /> : <Check size={12} />} Approve
                    </Button>
                    <Button variant="outline" size="sm" disabled={actionId !== null}
                      onClick={() => expireWithdrawal(p, setActionId, setError, load)}>Expire</Button>
                      <Button variant="outline" size="sm" disabled={actionId !== null}
                        onClick={() => { setRejecting(p); setRejectReason(''); }}
                      className="!border-error/40 !text-error">
                      {actionId === p.id ? <Loader2 size={12} className="animate-spin" /> : <X size={12} />} Reject
                    </Button>
                  </div>
                ) : p.status === 'approved' ? (
                  <div className="flex flex-col items-start gap-2">
                    <span className="text-xs text-warning">Approved · awaiting manual payout</span>
                    <div className="flex items-center gap-2">
                      <Button size="sm" disabled={actionId !== null} onClick={() => {
                        setCompleting(p); setUtrNumber(''); setProofImage(null); setCompletionNote(''); setError(null);
                      }}>
                        <Check size={12} /> Mark paid
                      </Button>
                      <Button variant="outline" size="sm" disabled={actionId !== null}
                        onClick={() => expireWithdrawal(p, setActionId, setError, load)}>Expire</Button>
                      <Button variant="outline" size="sm" disabled={actionId !== null}
                        onClick={() => { setRejecting(p); setRejectReason(''); }} className="!border-error/40 !text-error">
                        <X size={12} /> Reject
                      </Button>
                    </div>
                  </div>
                ) : (
                  <div className="text-xs text-text-muted">
                    <span className="capitalize">{p.status === 'completed' ? 'Paid' : p.status}</span>
                    {p.adminNotes ?? p.adminNote ? <div>{p.adminNotes ?? p.adminNote}</div> : null}
                    {p.rejectionReason && p.status === 'rejected' ? <div>Reason: {p.rejectionReason}</div> : null}
                    {p.status === 'completed' && p.settlementUtrNumber ? <div>UTR: {p.settlementUtrNumber}</div> : null}
                    {p.status === 'completed' && p.settlementProofUrl ? (
                      <a className="mt-1 inline-flex items-center gap-1 text-gold-bright hover:underline" href={p.settlementProofUrl} target="_blank" rel="noreferrer">
                        <ExternalLink size={12} /> View transfer proof
                      </a>
                    ) : null}
                  </div>
                )}
              </TableCell>
            </TableRow>
          ))}
        </Table>
        <ReportPager page={page} pages={Math.ceil(total / 25)} total={total}
          disabled={loading || actionId !== null} onPage={setPage} />
      </div>

      {/* Reject with optional reason */}
      <Modal isOpen={!!rejecting} onClose={() => setRejecting(null)} title={`Reject withdrawal — ${rejecting?.userName || rejecting?.userMobile || ''}`}>
        <div className="space-y-4">
          <p className="text-sm text-text-secondary">
            Rejecting releases the reserved ₹{rejecting?.amount} back to the user's available balance. The user is notified.
          </p>
          <Input label="Reason (optional)" placeholder="e.g. Unverifiable source of funds"
            value={rejectReason} onChange={(e) => setRejectReason(e.target.value)} />
          <div className="flex flex-col-reverse justify-end gap-2 sm:flex-row">
            <Button variant="secondary" onClick={() => setRejecting(null)}>Cancel</Button>
            <Button onClick={handleReject} disabled={actionId !== null} className="!bg-error !text-white hover:!bg-error/80">
              {actionId !== null ? <Loader2 size={14} className="animate-spin" /> : <X size={14} />} Reject
            </Button>
          </div>
        </div>
      </Modal>

      {/* Admin-only manual payout settlement; proof is never sent to app history. */}
      <Modal isOpen={!!completing} onClose={() => { if (!actionId) setCompleting(null); }} title={`Confirm manual payout — ${completing?.userName || completing?.userMobile || ''}`}>
        <div className="space-y-4">
          <p className="text-sm text-text-secondary">
            Only continue after transferring ₹{completing?.amount} to the user. Completing this step settles the reserved amount from their wallet.
          </p>
          <Input label="UTR / transfer reference (optional if screenshot attached)" placeholder="Enter bank UTR number"
            value={utrNumber} onChange={(e) => setUtrNumber(e.target.value)} />
          <div>
            <label className="block text-sm text-text-secondary mb-1">Transfer screenshot (optional if UTR entered)</label>
            <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-border bg-card-secondary px-4 py-3 text-sm text-text-secondary hover:border-gold">
              <Upload size={16} /> {proofImage ? proofImage.name : 'Choose screenshot'}
              <input className="sr-only" type="file" accept="image/jpeg,image/png,image/webp,image/gif" onChange={(e) => setProofImage(e.target.files?.[0] || null)} />
            </label>
            <p className="mt-1 text-xs text-text-muted">JPG, PNG, WebP, or GIF · maximum 5 MB. Proof is private and admin-only.</p>
          </div>
          <Input label="Admin note (optional)" placeholder="Internal note"
            value={completionNote} onChange={(e) => setCompletionNote(e.target.value)} />
          <div className="flex flex-col-reverse justify-end gap-2 sm:flex-row">
            <Button variant="secondary" disabled={actionId !== null} onClick={() => setCompleting(null)}>Cancel</Button>
            <Button disabled={actionId !== null || (!utrNumber.trim() && !proofImage)} onClick={handleComplete}>
              {actionId === completing?.id ? <Loader2 size={14} className="animate-spin" /> : <Check size={14} />} Confirm paid
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
};

export default WithdrawalRequestsPage;

const methods = [
  { key: 'all', label: 'All requests', filter: '' },
  { key: 'upi', label: 'UPI', filter: 'upi,paytm,phonepe' },
  { key: 'qr', label: 'QR', filter: 'qr' },
  { key: 'bank', label: 'Bank', filter: 'bank_transfer,cash' },
];

export function WithdrawalRequestsPage() {
  const [params] = useSearchParams();
  const active = methods.find(item => item.key === params.get('method')) ?? methods[0];
  return (
    <>
      <h1 className="mb-4 text-xl font-bold text-text-primary sm:text-2xl">Withdrawal Requests</h1>
      <nav aria-label="Withdrawal method" className="mb-5 flex gap-1 overflow-x-auto rounded-xl border border-border bg-card p-1">
        {methods.map(item => (
          <Link key={item.key}
            to={item.filter ? '?method=' + item.key : '/withdrawal-requests'}
            aria-current={active === item ? 'page' : undefined}
            className={`flex-1 whitespace-nowrap rounded-lg px-3 py-3 text-center text-sm font-medium sm:flex-none sm:px-6 ${active === item ? 'bg-card-tertiary text-gold-bright' : 'text-text-secondary hover:bg-card-secondary'}`}>
            {item.label}
          </Link>
        ))}
      </nav>
      <RequestQueue key={active.key} methods={active.filter} />
    </>
  );
}
