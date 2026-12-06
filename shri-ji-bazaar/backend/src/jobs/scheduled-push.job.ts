import { supabase } from '../config/database.config';
import { notificationDelivery } from '../modules/notifications/services/notification-delivery.service';

export function startScheduledPushJob(intervalMs = 30_000): void {
  let running = false;
  const tick = async () => {
    if (running) return;
    running = true;
    try {
      const { data: due, error } = await supabase.rpc('claim_due_push_schedules');
      if (error) throw error;
      for (const schedule of due || []) {
        try {
          await notificationDelivery.sendToUsers({
            title: schedule.title, message: schedule.message, type: schedule.type, image: schedule.image || undefined,
          }, schedule.target === 'all' ? null : schedule.user_ids);
          await supabase.from('scheduled_push_notifications').update({ last_error: null }).eq('id', schedule.id);
        } catch (sendError: any) {
          await supabase.from('scheduled_push_notifications')
            .update({ last_error: String(sendError?.message || sendError).slice(0, 1000) }).eq('id', schedule.id);
        }
      }
    } catch (error) {
      console.error('[scheduled-push] pass failed:', error);
    } finally { running = false; }
  };
  const timer = setInterval(() => void tick(), intervalMs);
  void tick();
  (timer as any).unref?.();
  console.log(`[scheduled-push] job started (check every ${intervalMs / 1000}s)`);
}
