import { ImbPaymentService } from './imb-payment.service';
import { PaymentEntity } from '../entities/payment.entity';
import { IPaymentsRepository } from '../interfaces/payments.interface';
import { supabase } from '../../../config/database.config';

// processed_by is a UUID column; gateway/system callers pass non-UUID ids.
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function toIso(value: any): string | null {
  if (!value) return null;
  if (value instanceof Date) return value.toISOString();
  return value;
}

function mapAdminPayment(row: any, user?: any): any {
  // Accept raw database rows and already-mapped entities. Some admin flows
  // enrich results after mapping, so remapping must preserve camelCase data.
  const balanceBefore = row.balance_before ?? row.balanceBefore ?? 0;
  const balanceAfter = row.balance_after ?? row.balanceAfter ?? 0;
  return {
    id: row.id,
    userId: row.user_id ?? row.userId,
    userName: user?.name || row.userName || null,
    userMobile: user?.mobile || row.userMobile || null,
    type: row.type,
    amount: row.amount,
    method: row.method,
    status: row.status,
    referenceId: row.reference_id ?? row.referenceId,
    pointsBefore: balanceBefore,
    pointsAfter: balanceAfter,
    pointsDeducted: balanceAfter < balanceBefore ? balanceBefore - balanceAfter : 0,
    notes: row.notes,
    adminNote: row.admin_notes ?? row.adminNote ?? row.adminNotes,
    processedBy: row.processed_by ?? row.processedBy,
    processedAt: toIso(row.approved_at || row.completed_at || row.processedAt),
    createdAt: toIso(row.created_at ?? row.createdAt) || new Date().toISOString(),
    updatedAt: toIso(row.updated_at ?? row.updatedAt),
    currency: row.currency,
    provider: row.provider,
    txnId: row.txn_id ?? row.txnId ?? null,
    utrNumber: row.utr_number ?? row.utrNumber ?? null,
    screenshotUrl: row.screenshot_url ?? row.screenshotUrl ?? null,
    rejectionReason: row.rejection_reason ?? row.rejectionReason,
    bankName: row.bank_name ?? row.bankName,
    accountNumber: row.account_number ?? row.accountNumber,
    ifscCode: row.ifsc_code ?? row.ifscCode,
    accountHolderName: row.account_holder_name ?? row.accountHolderName,
    upiId: row.upi_id ?? null,
    qrImageUrl: row.qr_image_url ?? null,
  };
}

export class PaymentsService {
  constructor(private paymentsRepo: IPaymentsRepository) {}

  private async enrichWithUser(payments: any[]): Promise<any[]> {
    const userIds = Array.from(new Set(payments.map((p) => p.userId).filter(Boolean)));
    if (!userIds.length) return payments.map((p) => mapAdminPayment(p));

    const { data: users } = await supabase.from('users').select('id, name, mobile').in('id', userIds);
    const userMap = new Map((users || []).map((u: any) => [u.id, u]));

    return payments.map((row: any) => mapAdminPayment(row, userMap.get(row.userId)));
  }

  async createDeposit(
    userId: string,
    amount: number,
    method: string,
    referenceId?: string,
    notes?: string,
    extra?: { txnId?: string; utrNumber?: string; screenshotUrl?: string; provider?: string },
  ): Promise<PaymentEntity> {
    if (amount <= 0) throw new Error('Deposit amount must be greater than 0');

    // Manual transfers are requests for verification. Do not credit a wallet
    // from a client claim; only approveDeposit (admin or verified gateway
    // callback) may credit funds.
    const externalReference = extra?.utrNumber || referenceId || null;
    if (externalReference) {
      const { data: existing } = await supabase
        .from('payments')
        .select('*')
        .eq('reference_id', externalReference)
        .eq('type', 'deposit')
        .maybeSingle();
      if (existing) {
        if (existing.user_id !== userId || Number(existing.amount) !== Number(amount) || existing.status !== 'pending') {
          throw new Error('This UPI transaction reference has already been submitted.');
        }
        const existingPayment = await this.paymentsRepo.findById(existing.id);
        if (existingPayment) return existingPayment;
      }
    }

    const balance = await this.paymentsRepo.getWalletBalance(userId);
    return this.paymentsRepo.create({
      userId,
      type: 'deposit',
      amount,
      currency: 'INR',
      method: method as PaymentEntity['method'],
      status: 'pending',
      referenceId: externalReference,
      referenceType: externalReference ? 'user_provided' : null,
      notes,
      balanceBefore: balance,
      balanceAfter: balance,
      txnId: extra?.txnId,
      utrNumber: extra?.utrNumber,
      screenshotUrl: extra?.screenshotUrl,
      provider: extra?.provider || 'manual',
    });
  }

  /**
   * Request an admin-approved withdrawal.
   *
   * The money is NOT deducted here: the amount is only RESERVED
   * (point_wallets.pending_withdrawal) so it can't be spent or requested
   * twice. The wallet balance changes only when an admin approves
   * (settle) — rejection/expiry just releases the hold.
   */
  async createWithdrawal(userId: string, amount: number, method: string, referenceId?: string, notes?: string, bankDetails?: { bankName?: string; accountNumber?: string; ifscCode?: string; accountHolderName?: string }, upiId?: string, qrImageUrl?: string): Promise<PaymentEntity> {
    if (!amount || amount <= 0) {
      throw new Error('Withdrawal amount must be greater than 0');
    }

    // Withdrawal availability follows India Standard Time regardless of the
    // host/server timezone. Admins may still process pending requests at any time.
    const hour = Number(new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Asia/Kolkata',
      hour: '2-digit',
      hourCycle: 'h23',
    }).format(new Date()));
    if (hour < 6 || hour >= 13) {
      throw new Error('Withdrawals can be requested between 6:00 AM and 1:00 PM India time. Please try again within that window.');
    }

    // Minimum is configurable in settings (admin Settings menu), default 100.
    const minWithdrawal = parseInt(await this.paymentsRepo.getSetting('min_withdrawal_amount', '480'), 10);
    if (amount < minWithdrawal) {
      throw new Error(`Minimum withdrawal amount is ${minWithdrawal} INR`);
    }

    // One open request per user — no duplicate pending withdrawals.
    const open = await this.paymentsRepo.findUserPendingWithdrawal(userId);
    if (open) {
      throw new Error('You already have a pending withdrawal request. It will be processed before a new one can be made.');
    }

    // Reserve against AVAILABLE = balance - pending (018 wallet shape).
    const wallet = await this.paymentsRepo.getWallet(userId);
    if (wallet.available < amount) {
      throw new Error(`Insufficient available balance. Available: ${wallet.available} INR`);
    }

    // Create the pending request first (so the payment id exists for the hold).
    const request = await this.paymentsRepo.create({
      userId,
      type: 'withdrawal',
      amount,
      currency: 'INR',
      method: method as PaymentEntity['method'],
      status: 'pending',
      referenceId: referenceId || null,
      referenceType: referenceId ? 'user_provided' : null,
      notes,
      balanceBefore: wallet.balance,
      balanceAfter: wallet.balance, // untouched until approval
      bankName: bankDetails?.bankName,
      accountNumber: bankDetails?.accountNumber,
      ifscCode: bankDetails?.ifscCode,
      accountHolderName: bankDetails?.accountHolderName,
      upiId,
      qrImageUrl,
    });

    // Hold the amount. If the live DB doesn't have the 018 RPC yet, fall
    // back to the legacy ledger behavior (pending debit row, no hold).
    const reserve = await this.paymentsRepo.reserveWithdrawal(userId, amount, request.id, `Withdrawal request ${request.id}`);
    if (!reserve.ok && !reserve.missing) {
      // Real rejection (race, insufficient) — undo the request we just made.
      await supabase.from('payments').delete().eq('id', request.id);
      throw new Error(reserve.error || 'Could not reserve this withdrawal amount');
    }

    if (reserve.missing) {
      // Pre-018 fallback: keep the old pending-debit ledger row so the admin
      // queue still sees the request (reservation simply isn't enforced).
      const { error: txnError } = await supabase
        .from('point_transactions')
        .insert({
          user_id: userId,
          type: 'debit',
          amount: -amount,
          description: `Pending withdrawal via ${method}${notes ? `: ${notes}` : ''}`,
          reference_id: request.id,
          reference_type: 'point_transaction',
          balance_after: wallet.balance,
          balance_before: wallet.balance,
        });
      if (txnError) {
        await supabase.from('payments').delete().eq('id', request.id);
        throw new Error(`Failed to record withdrawal request: ${txnError.message}`);
      }
    }

    // Audit: who requested, when, how much.
    await this.paymentsRepo.logAudit({
      adminId: null,
      action: 'withdrawal_requested',
      entityId: request.id,
      metadata: { source: 'user', userId, amount, method },
    });

    return request;
  }

  async approveDeposit(
    id: string,
    adminId: string,
    adminNotes?: string,
    gatewayData?: { txnId?: string },
  ): Promise<PaymentEntity> {
    const payment = await this.paymentsRepo.findById(id);
    if (!payment) throw new Error('Payment not found');
    if (payment.type !== 'deposit') throw new Error(`Payment is not a deposit, it's ${payment.type}`);
    // A duplicate gateway delivery after successful credit is an idempotent no-op.
    if (payment.status === 'completed') return payment;
    if (payment.status !== 'pending') throw new Error(`Payment is not pending, it's ${payment.status}`);

    // One database transaction changes the wallet, writes its ledger entry,
    // and completes the payment. The payment row lock makes webhook retries safe.
    const { error } = await supabase.rpc('approve_deposit_and_credit_wallet', {
      p_payment_id: id,
      p_processed_by: UUID_RE.test(adminId) ? adminId : null,
      p_admin_notes: adminNotes || null,
      p_gateway_txn_id: gatewayData?.txnId || null,
    });
    if (error) throw new Error(`Failed to approve deposit: ${error.message}`);

    const approved = await this.paymentsRepo.findById(id);
    if (!approved) throw new Error('Deposit was credited but its payment record could not be loaded');
    return approved;
  }

  /** Approve the request for payout. Funds stay reserved until manual transfer is confirmed. */
  async approveWithdrawal(id: string, adminId: string, adminNotes?: string): Promise<PaymentEntity> {
    const payment = await this.paymentsRepo.findById(id);
    if (!payment) throw new Error('Payment not found');
    if (payment.type !== 'withdrawal') throw new Error('Payment is not a withdrawal');

    // Claim it as 'approved' (still pending -> the request is being settled).
    const claimed = await this.paymentsRepo.claimDecision(id, 'approved', {
      processed_by: UUID_RE.test(adminId) ? adminId : null,
      admin_notes: adminNotes || null,
      approved_at: new Date().toISOString(),
    });
    if (!claimed) {
      // It is no longer pending — someone already decided it.
      const now = await this.paymentsRepo.findById(id);
      throw new Error(`Withdrawal can no longer be approved (status: ${now?.status})`);
    }

    // Approval is only an admin decision. The reserved amount is debited only
    // after an administrator records that the external transfer was sent.
    await this.notifyWithdrawalDecision(payment, 'approved');
    await this.paymentsRepo.logAudit({
      adminId: UUID_RE.test(adminId) ? adminId : null,
      action: 'withdrawal_approved',
      entityId: id,
      metadata: { source: 'admin', userId: payment.userId, amount: payment.amount, note: adminNotes || null },
    });

    return claimed;
  }

  /** Finalize a manually paid withdrawal and record private settlement proof atomically. */
  async completeWithdrawal(id: string, adminId: string, utrNumber?: string, proofPath?: string, adminNotes?: string): Promise<PaymentEntity> {
    const payment = await this.paymentsRepo.findById(id);
    if (!payment) throw new Error('Payment not found');
    if (payment.type !== 'withdrawal') throw new Error('Payment is not a withdrawal');
    if (!utrNumber?.trim() && !proofPath) throw new Error('Enter a UTR number or upload transfer proof');

    const { error } = await supabase.rpc('complete_withdrawal_with_proof', {
      p_payment_id: id,
      p_processed_by: UUID_RE.test(adminId) ? adminId : null,
      p_settlement_utr: utrNumber?.trim() || null,
      p_settlement_proof_path: proofPath || null,
      p_admin_notes: adminNotes?.trim() || null,
    });
    if (error) throw new Error(`Failed to complete withdrawal: ${error.message}`);

    const completed = await this.paymentsRepo.findById(id);
    if (!completed) throw new Error('Withdrawal completed but its payment record could not be loaded');
    await this.notifyWithdrawalDecision(completed, 'completed');
    await this.paymentsRepo.logAudit({
      adminId: UUID_RE.test(adminId) ? adminId : null,
      action: 'withdrawal_completed',
      entityId: id,
      metadata: { source: 'admin_manual_transfer', userId: payment.userId, amount: payment.amount, utrRecorded: !!utrNumber?.trim(), proofUploaded: !!proofPath },
    });
    return completed;
  }

  /**
   * Admin REJECTS a withdrawal: release the reservation (money was never
   * spent), mark it rejected with an optional reason, notify + audit.
   */
  async rejectWithdrawal(id: string, adminId: string, adminNotes?: string): Promise<PaymentEntity> {
    const payment = await this.paymentsRepo.findById(id);
    if (!payment) throw new Error('Payment not found');
    if (payment.type !== 'withdrawal') throw new Error('Payment is not a withdrawal');

    if (!['pending', 'approved'].includes(payment.status)) throw new Error(`Withdrawal can no longer be rejected (status: ${payment.status})`);
    const previousStatus = payment.status;
    const claimed = await this.paymentsRepo.claimDecision(id, 'rejected', {
      processed_by: UUID_RE.test(adminId) ? adminId : null,
      admin_notes: adminNotes || null,
      rejection_reason: adminNotes || null,
    }, [previousStatus]);
    if (!claimed) {
      const now = await this.paymentsRepo.findById(id);
      throw new Error(`Withdrawal can no longer be rejected (status: ${now?.status})`);
    }

    // Give the hold back; balance untouched. Restore its prior status if the
    // release fails so no request is rejected while its money remains held.
    const release = await this.paymentsRepo.releaseWithdrawal(payment.userId, payment.amount, id, `Withdrawal rejected${adminNotes ? `: ${adminNotes}` : ''}`);
    if (!release.ok && !release.missing) {
      await this.paymentsRepo.rollbackDecision(id, 'rejected', previousStatus);
      throw new Error(release.error || 'Failed to release reserved withdrawal amount');
    }

    await this.notifyWithdrawalDecision(payment, 'rejected', adminNotes);
    await this.paymentsRepo.logAudit({
      adminId: UUID_RE.test(adminId) ? adminId : null,
      action: 'withdrawal_rejected',
      entityId: id,
      metadata: { source: 'admin', userId: payment.userId, amount: payment.amount, reason: adminNotes || null },
    });

    return claimed;
  }

  /**
   * System EXPIRY: the admin left a pending request idle past the timeout.
   * Release the hold, mark it expired, notify + audit. Idempotent-safe via
   * the guarded claim (only 'pending' can move to 'expired').
   */
  async expireWithdrawal(id: string): Promise<PaymentEntity | null> {
    const payment = await this.paymentsRepo.findById(id);
    if (!payment || payment.type !== 'withdrawal' || payment.status !== 'pending') return null;

    // processed_by is a UUID column, so the system actor is NOT written there;
    // attribution lives in admin_notes + the audit row below.
    const claimed = await this.paymentsRepo.claimDecision(id, 'expired', {
      admin_notes: 'Expired — no admin action within the response window',
    });
    if (!claimed) return null;

    const release = await this.paymentsRepo.releaseWithdrawal(
      payment.userId,
      payment.amount,
      id,
      `Withdrawal expired ${id}`,
    );
    if (!release.ok && !release.missing) {
      // Keep the request retryable by the next scheduled pass instead of
      // leaving an expired request with its wallet amount still reserved.
      await this.paymentsRepo.rollbackDecision(id, 'expired');
      throw new Error(release.error || 'Failed to release expired withdrawal amount');
    }

    await this.notifyWithdrawalDecision(payment, 'expired');
    await this.paymentsRepo.logAudit({
      adminId: null,
      action: 'withdrawal_expired',
      entityId: id,
      metadata: { source: 'system_job', userId: payment.userId, amount: payment.amount },
    });

    return claimed;
  }

  /**
   * Expire pending requests after the daily 1:00 PM India-time withdrawal
   * window. Requests made before the cutoff (including any left from earlier
   * days) have their reservation released back to the user's available wallet.
   * Runs per-row so one failing request never aborts the rest of the batch.
   */
  async runWithdrawalExpiry(): Promise<{ expired: number; skipped: number; reason?: string }> {
    const indiaNow = new Date(Date.now() + 5.5 * 60 * 60 * 1000);
    if (indiaNow.getUTCHours() < 13) return { expired: 0, skipped: 0 };

    // Construct 1:00 PM on today's IST calendar date, then convert it to UTC
    // for the database timestamp comparison (IST is UTC+05:30).
    const cutoff = new Date(Date.UTC(
      indiaNow.getUTCFullYear(),
      indiaNow.getUTCMonth(),
      indiaNow.getUTCDate(),
      13,
    ) - 5.5 * 60 * 60 * 1000).toISOString();
    const overdue = await this.paymentsRepo.findPendingWithdrawalsOverdue(cutoff);
    let expired = 0;
    let skipped = 0;
    let reason: string | undefined;
    for (const p of overdue) {
      try {
        const done = await this.expireWithdrawal(p.id);
        if (done) expired += 1;
        else skipped += 1;
      } catch (e: any) {
        skipped += 1;
        reason = e?.message;
        console.error(`[withdrawal-expiry] failed to expire ${p.id}:`, e?.message || e);
      }
    }
    return { expired, skipped, reason };
  }

  /**
   * User-facing withdrawal config, all from settings (admin-editable). Used by
   * the mobile app for validation + the configurable messages/timeout.
   */
  async getWithdrawalConfig(): Promise<{
    minAmount: number;
    adminTimeoutHours: number;
    pendingNoticeDelayMs: number;
    messages: { pending: string; approved: string; completed: string; rejected: string; expired: string };
  }> {
    const get = (k: string, f: string) => this.paymentsRepo.getSetting(k, f);
    return {
      minAmount: parseInt(await get('min_withdrawal_amount', '480'), 10),
      adminTimeoutHours: parseFloat(await get('withdrawal_admin_timeout_hours', '24')),
      pendingNoticeDelayMs: parseInt(await get('withdrawal_pending_notice_delay_ms', '3500'), 10),
      messages: {
        pending: await get('msg_withdrawal_pending', 'Your withdrawal request has been sent. It is pending admin approval. Your money is safe in your wallet.'),
        approved: await get('msg_withdrawal_approved', 'Your withdrawal of {amount} was approved and is awaiting manual payout.'),
        completed: await get('msg_withdrawal_completed', 'Your withdrawal of {amount} has been paid.'),
        rejected: await get('msg_withdrawal_rejected', 'Your withdrawal request was not processed. Your {amount} is safe in your wallet.'),
        expired: await get('msg_withdrawal_expired', 'Your withdrawal request could not be processed in time. Your {amount} is safe in your wallet. You can request again.'),
      },
    };
  }

  /** Fill a configured message template with {amount} and deliver it. */
  private async notifyWithdrawalDecision(payment: PaymentEntity, outcome: 'approved' | 'completed' | 'rejected' | 'expired', reason?: string): Promise<void> {
    const cfg = await this.getWithdrawalConfig();
    const inr = `₹${payment.amount}`;
    const fill = (m: string) => m.replace(/\{amount\}/g, inr);
    const titles: Record<string, string> = {
      approved: 'Withdrawal Approved',
      completed: 'Withdrawal Completed',
      rejected: 'Withdrawal Not Processed',
      expired: 'Withdrawal Expired',
    };
    let message: string;
    if (outcome === 'completed') {
      message = fill(cfg.messages.completed);
    } else if (outcome === 'approved') {
      message = fill(cfg.messages.approved);
    } else if (outcome === 'expired') {
      message = fill(cfg.messages.expired);
    } else {
      message = reason ? `${fill(cfg.messages.rejected)} Reason: ${reason}` : fill(cfg.messages.rejected);
    }
    try {
      await this.paymentsRepo.notifyUser(payment.userId, titles[outcome], message);
    } catch (e) {
      // A notification failure must never block the financial decision.
      console.error('withdrawal notification failed:', e);
    }
  }

  /**
   * Create a PENDING gateway (IMB) deposit: records the intent to pay
   * WITHOUT touching the wallet. The wallet is only credited when the
   * gateway's webhook confirms the payment (approveDeposit) — crediting at
   * order-creation time would hand out points for money not yet paid.
   */
  async createPendingGatewayDeposit(
    userId: string,
    amount: number,
    method: string,
    orderRef: string,
    description: string
  ): Promise<PaymentEntity> {
    if (amount <= 0) throw new Error('Deposit amount must be greater than 0');

    const balanceBefore = await this.paymentsRepo.getWalletBalance(userId);

    return this.paymentsRepo.create({
      userId,
      type: 'deposit',
      amount,
      currency: 'INR',
      method: method as PaymentEntity['method'],
      status: 'pending',
      referenceId: orderRef,
      referenceType: 'gateway_order',
      notes: description,
      balanceBefore,
      balanceAfter: balanceBefore, // unchanged until the webhook confirms
      provider: 'imb',
    });
  }

  /**
   * Remove/revert an ALREADY-COMPLETED deposit: cut the credited amount back
   * out of the user's wallet (debitWallet) and mark the payment rejected.
   * This is the "add money -> credit, remove money -> auto-cut" requirement.
   * Idempotent-ish: a payment that is not completed cannot be reverted
   * (nothing was credited), so it is rejected with a clear error.
   */
  async revertPayment(id: string, adminId: string, reason: string): Promise<PaymentEntity> {
    const payment = await this.paymentsRepo.findById(id);
    if (!payment) throw new Error('Payment not found');
    if (payment.type !== 'deposit') {
      throw new Error('Only completed deposits can be reverted');
    }
    if (payment.status !== 'completed') {
      throw new Error(`Payment is not completed (it's ${payment.status}); nothing to revert`);
    }

    // Cut the amount back out of the wallet (adds a debit ledger row).
    await this.paymentsRepo.debitWallet(
      payment.userId,
      payment.amount,
      id,
      `Deposit reverted${reason ? `: ${reason}` : ''}`,
    );

    return this.paymentsRepo.markReverted(id, adminId, `Reverted${reason ? `: ${reason}` : ''}`);
  }

  async rejectPayment(id: string, adminId: string, adminNotes?: string): Promise<PaymentEntity> {
    const payment = await this.paymentsRepo.findById(id);
    if (!payment) throw new Error('Payment not found');
    if (payment.status !== 'pending') throw new Error('Payment is not pending');

    if (payment.type === 'withdrawal') {
      // Release the reservation + notify + audit (reason is optional).
      return this.rejectWithdrawal(id, adminId, adminNotes);
    }

    return this.paymentsRepo.reject(id, adminId, adminNotes || 'Rejected');
  }

  async getPaymentHistory(userId: string, page: number = 1, limit: number = 20, type?: string, status?: string) {
    return this.paymentsRepo.findByUserId(userId, page, limit, type, status);
  }

  async getPendingDeposits(limit = 50) {
    return this.paymentsRepo.findPendingDeposits(limit);
  }

  async getPendingWithdrawals(limit = 50) {
    return this.paymentsRepo.findPendingWithdrawals(limit);
  }

  /**
   * Admin queue of withdrawal requests. Each row is enriched with the user's
   * identity and their CURRENT wallet snapshot (balance / pending / available)
   * so the admin can decide with full context. `status` defaults to 'pending'
   * (the live queue) but any status is accepted for review/history.
   */
  async getWithdrawalRequests(status: string, limit = 50) {
    // Pending queue: oldest first (nearest expiry first); any other status: newest first.
    const base = status === 'pending'
      ? await this.paymentsRepo.findPendingWithdrawals(limit)
      : (await this.paymentsRepo.getAll(1, limit, 'withdrawal', status === 'all' ? undefined : status)).data;

    // Settlement details are admin-only. Keep them out of PaymentEntity so
    // user history and user-facing payment APIs can never expose UTR/proof.
    const settlementById = new Map<string, { utr: string | null; proofUrl: string | null }>();
    if (base.length) {
      const { data: settlementRows, error } = await supabase
        .from('payments')
        .select('id, settlement_utr_number, settlement_proof_path')
        .in('id', base.map((payment) => payment.id));
      if (error) throw new Error(`Could not load private settlement details: ${error.message}`);
      await Promise.all((settlementRows || []).map(async (row: any) => {
        let proofUrl: string | null = null;
        if (row.settlement_proof_path) {
          const { data: signed, error: signError } = await supabase.storage
            .from('withdrawal-settlement-proofs')
            .createSignedUrl(row.settlement_proof_path, 300);
          if (!signError) proofUrl = signed?.signedUrl || null;
        }
        settlementById.set(row.id, { utr: row.settlement_utr_number || null, proofUrl });
      }));
    }

    // `base` rows are already-mapped PaymentEntity (camelCase). Attach the
    // requester's identity (name/mobile) — do NOT re-run enrichWithUser,
    // which maps raw DB rows again and would null out userId/createdAt.
    const userIds = Array.from(new Set(base.map((p) => p.userId).filter(Boolean)));
    let userMap = new Map<string, { name: string | null; mobile: string | null }>();
    if (userIds.length) {
      const { data: users } = await supabase.from('users').select('id, name, mobile').in('id', userIds);
      userMap = new Map((users || []).map((u: any) => [u.id, { name: u.name, mobile: u.mobile }]));
    }

    // Current wallet snapshot per user (deduped).
    const wallets = new Map<string, Promise<any>>();
    for (const p of base) {
      if (p.userId && !wallets.has(p.userId)) {
        wallets.set(p.userId, this.paymentsRepo.getWallet(p.userId).catch(() => ({ balance: 0, pendingWithdrawal: 0, available: 0 })));
      }
    }

    return Promise.all(base.map(async (p: any) => {
      const user = userMap.get(p.userId);
      const wallet = p.userId ? await wallets.get(p.userId) : { balance: 0, pendingWithdrawal: 0, available: 0 };
      return {
        ...p,
        userName: user?.name || null,
        userMobile: user?.mobile || null,
        walletBalance: wallet.balance,
        pendingWithdrawal: wallet.pendingWithdrawal,
        availableBalance: wallet.available,
        settlementUtrNumber: settlementById.get(p.id)?.utr || null,
        settlementProofUrl: settlementById.get(p.id)?.proofUrl || null,
        // Rejected/expired decisions may carry a reason.
        rejectionReason: p.rejectionReason ?? p.adminNotes ?? null,
      };
    }));
  }

  async getStats() {
    return this.paymentsRepo.getStats();
  }

  async reconcileGatewayDeposit(userId: string, id: string) {
    const payment = await this.paymentsRepo.findById(id);
    if (!payment || payment.userId !== userId || payment.type !== 'deposit' ||
        payment.provider !== 'imb' || !payment.referenceId) throw new Error('Gateway deposit unavailable');
    if (payment.status !== 'pending') return payment.status;
    const verified = await new ImbPaymentService().checkOrderStatus(payment.referenceId);
    if (verified.orderId !== payment.referenceId) throw new Error('Gateway order mismatch');
    if (verified.status === 'success') {
      if (verified.amount !== Number(payment.amount)) throw new Error('Gateway amount mismatch');
      return (await this.approveDeposit(id, 'imb_gateway', 'Verified IMB deposit', { txnId: verified.transactionId })).status;
    }
    if (verified.status === 'failed') return (await this.rejectPayment(id, 'imb_gateway', 'Gateway reported failure')).status;
    return payment.status;
  }

  async getPaymentById(id: string): Promise<any> {
    const { data, error } = await supabase.from('payments').select('*').eq('id', id).single();
    if (error || !data) return null;
    const mapped = mapAdminPayment(data);
    return this.enrichWithUser([mapped]).then((enriched) => enriched[0] ?? null);
  }

  async getAllPayments({ page, limit, type, status, dateFrom, dateTo, search, methods }: {
    page: number;
    limit: number;
    type?: string;
    status?: string;
    dateFrom?: string;
    dateTo?: string;
    search?: string;
    /** Comma-separated payment methods (upi,bank_transfer,qr,paytm,phonepe,cash,points,admin). */
    methods?: string;
  }): Promise<{ data: any[]; total: number; page: number; limit: number }> {
    const from = (page - 1) * limit;
    const to = from + limit - 1;

    let query = supabase.from('payments').select('*', { count: 'exact' });

    if (type) query = query.eq('type', type);
    if (status) query = query.eq('status', status);
    if (dateFrom) {
      const start = /^\d{4}-\d{2}-\d{2}$/.test(dateFrom) ? `${dateFrom}T00:00:00+05:30` : dateFrom;
      query = query.gte('created_at', start);
    }
    if (dateTo) {
      if (/^\d{4}-\d{2}-\d{2}$/.test(dateTo)) {
        const endExclusive = new Date(`${dateTo}T00:00:00+05:30`);
        endExclusive.setUTCDate(endExclusive.getUTCDate() + 1);
        query = query.lt('created_at', endExclusive.toISOString());
      } else {
        query = query.lte('created_at', dateTo);
      }
    }
    if (methods) {
      const list = methods.split(',').map((m) => m.trim()).filter(Boolean);
      if (list.length) query = query.in('method', list);
    }
    if (search?.trim()) {
      const term = search.trim();
      // Search user names and mobile numbers through the users table, then
      // constrain payment rows by those user IDs. This avoids trying to
      // search joined fields inside the payments table.
      const [nameMatches, mobileMatches] = await Promise.all([
        supabase.from('users').select('id').ilike('name', `%${term}%`).limit(500),
        supabase.from('users').select('id').ilike('mobile', `%${term}%`).limit(500),
      ]);
      const matchingUserIds = Array.from(new Set([
        ...(nameMatches.data || []).map((u: any) => u.id),
        ...(mobileMatches.data || []).map((u: any) => u.id),
      ]));

      if (matchingUserIds.length) {
        query = query.in('user_id', matchingUserIds);
      } else {
        // No user matched, so search payment/gateway references instead.
        query = query.ilike('reference_id', `%${term}%`);
      }
    }

    const { data, count } = await query.order('created_at', { ascending: false }).range(from, to);

    const mapped = (data || []).map((row: any) => mapAdminPayment(row));
    const enriched = await this.enrichWithUser(mapped);

    return {
      data: enriched,
      total: count || 0,
      page,
      limit,
    };
  }
}
