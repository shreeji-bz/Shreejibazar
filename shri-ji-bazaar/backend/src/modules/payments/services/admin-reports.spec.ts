import { PaymentsService } from './payments.service';
import { supabase } from '../../../config/database.config';
import type { PaymentsRepository } from '../repositories/payments.repository';

jest.mock('../../../config/database.config', () => ({ supabase: { from: jest.fn() } }));

test('withdrawal pagination and methods are applied before enrichment', async () => {
  const getAll = jest.fn().mockResolvedValue({ data: [], total: 128 });
  const service = new PaymentsService({ getAll } as unknown as PaymentsRepository);
  const result = await service.getWithdrawalRequests('all', 25, 7, ['upi', 'paytm']);
  expect(getAll).toHaveBeenCalledWith(7, 25, 'withdrawal', undefined, ['upi', 'paytm']);
  expect(result.totalPages).toBe(6);
});

test('deposit summary continues across capped batches and groups by IST day', async () => {
  const query: any = {};
  for (const key of ['select','eq','lte','lt','gte','in','gt','order']) query[key] = jest.fn().mockReturnThis();
  query.limit = jest.fn()
    .mockResolvedValueOnce({ data: [{ id:'a', amount:10, created_at:'2026-12-01T18:29:00Z' }] })
    .mockResolvedValueOnce({ data: [{ id:'b', amount:20, created_at:'2026-12-01T18:30:00Z' }] })
    .mockResolvedValueOnce({ data: [] });
  (supabase.from as jest.Mock).mockReturnValue(query);
  const service = new PaymentsService({} as PaymentsRepository);
  expect(await service.depositSummary('2026-12-01', '2026-12-02', 'imps')).toEqual([
    { date:'2026-12-02', count:1, total:20 }, { date:'2026-12-01', count:1, total:10 },
  ]);
  expect(query.eq).toHaveBeenCalledWith('status', 'completed');
  expect(query.in).toHaveBeenCalledWith('method', ['imps']);
  expect(query.gt).toHaveBeenCalledWith('id', 'a');
  expect(query.lt).toHaveBeenCalledWith('created_at', '2026-12-02T18:30:00.000Z');
});
