import { paymentService } from '../../services/payment.service';
import type { Payment } from '../../types/payment.types';

export async function expireWithdrawal(
  payment: Payment,
  setActionId: (id: string | null) => void,
  setError: (message: string | null) => void,
  reload: () => Promise<void>,
) {
  if (!window.confirm(`Expire withdrawal ${payment.id} for ${payment.userName || payment.userMobile || payment.userId}?\nOnly confirm if no transfer has been made. ₹${payment.amount} will become available in the user's wallet again.`)) return;
  setActionId(payment.id);
  setError(null);
  try {
    await paymentService.expireWithdrawal(payment.id, payment.status);
    await reload();
  } catch (error) {
    setError(error instanceof Error ? error.message : 'Could not expire withdrawal');
  } finally {
    setActionId(null);
  }
}
