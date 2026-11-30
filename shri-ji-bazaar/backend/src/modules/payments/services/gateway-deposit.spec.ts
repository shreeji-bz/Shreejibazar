import { PaymentsService } from './payments.service';
import { ImbPaymentService } from './imb-payment.service';
import type { PaymentsRepository } from '../repositories/payments.repository';

jest.mock('../../../config/database.config', () => ({ supabase: {} }));
afterEach(() => jest.restoreAllMocks());

describe('IMB checkout reconciliation', () => {
  const payment = { id: 'deposit', userId: 'user', type: 'deposit', provider: 'imb',
    referenceId: 'order', amount: 100, status: 'pending' };
  function setup(status: 'pending' | 'success', amount = 100) {
    const repo = { findById: jest.fn().mockResolvedValue(payment) };
    const service = new PaymentsService(repo as unknown as PaymentsRepository);
    const verify = jest.spyOn(ImbPaymentService.prototype, 'checkOrderStatus')
      .mockResolvedValue({ orderId: 'order', amount, status, transactionId: 'bank-txn' });
    const approve = jest.spyOn(service, 'approveDeposit').mockResolvedValue({ ...payment, status: 'completed' } as any);
    return { service, approve, verify };
  }
  it('uses the verified order and transaction reference without a customer UTR', async () => {
    const { service, approve } = setup('success');
    expect(await service.reconcileGatewayDeposit('user', 'deposit')).toBe('completed');
    expect(approve).toHaveBeenCalledWith('deposit','imb_gateway','Verified IMB deposit',{txnId:'bank-txn'});
  });
  it('keeps a pending transaction uncredited', async () => {
    const { service, approve } = setup('pending');
    expect(await service.reconcileGatewayDeposit('user', 'deposit')).toBe('pending');
    expect(approve).not.toHaveBeenCalled();
  });
  it('rejects a mismatched amount or account', async () => {
    const { service, approve, verify } = setup('success', 1);
    await expect(service.reconcileGatewayDeposit('other','deposit')).rejects.toThrow();
    expect(verify).not.toHaveBeenCalled();
    await expect(service.reconcileGatewayDeposit('user','deposit')).rejects.toThrow('amount mismatch');
    expect(approve).not.toHaveBeenCalled();
  });
});
