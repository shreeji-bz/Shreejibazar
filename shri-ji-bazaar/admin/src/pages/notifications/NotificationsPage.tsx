import { PushHistory } from './PushHistory';
import { useEffect, useState } from 'react';
import { Loader2, Plus, Trash2, CheckCheck, X, Bell, ImagePlus } from 'lucide-react';
import { fetchNotifications, fetchPushStatus, sendNotification, uploadNotificationImage, markAllRead, fetchPushSchedules, createPushSchedule, updatePushSchedule, deletePushSchedule } from '../../services/notification.service';
import { del } from '../../services/api';

interface Notification {
  id: string;
  title: string;
  message: string;
  type: 'info' | 'warning' | 'alert';
  user_id?: string | null;
  created_at: string;
  image?: string | null;
}

type NotificationType = 'info' | 'warning' | 'alert';
type NotificationTarget = 'all' | 'users';

interface PushStatus {
  configured: boolean;
  registeredDevices: number;
}

export const NotificationsPage = () => {
  const [schedules, setSchedules] = useState<any[]>([]);
  const [scheduleForm, setScheduleForm] = useState({title:'', message:'', type:'info', frequency:'daily', weekday:'1', sendTime:'09:00', startDate:'', endDate:'', target:'all', userIds:''});
  const [scheduleError, setScheduleError] = useState('');
  const [scheduleBusy, setScheduleBusy] = useState(false);
  const [revision, setRevision] = useState(0);
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [processing, setProcessing] = useState<string | null>(null);

  // Modal/form state
  const [showModal, setShowModal] = useState(false);
  const [sending, setSending] = useState(false);
  const [formTitle, setFormTitle] = useState('');
  const [formMessage, setFormMessage] = useState('');
  const [formType, setFormType] = useState<NotificationType>('info');
  const [formTarget, setFormTarget] = useState<NotificationTarget>('all');
  const [formUserIds, setFormUserIds] = useState('');
  const [formImage, setFormImage] = useState('');
  const [uploadingImage, setUploadingImage] = useState(false);
  const [sendError, setSendError] = useState<string | null>(null);
  const [sendStatus, setSendStatus] = useState<string | null>(null);
  const [sendStatusIsWarning, setSendStatusIsWarning] = useState(false);
  const [pushStatus, setPushStatus] = useState<PushStatus | null>(null);

  const loadNotifications = async () => {
    setLoading(true);
    setError(null);
    try {
      const result: any = await fetchNotifications();
      setNotifications(result.data || []);
    } catch (e: any) {
      setError(e.message || 'Failed to load notifications');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { loadNotifications(); }, []);
  const loadSchedules = async () => {
    try { const response: any = await fetchPushSchedules(); setSchedules(response.data || []); }
    catch (e: any) { setScheduleError(e.message || 'Could not load schedules'); }
  };
  useEffect(() => { void loadSchedules(); }, []);
  const saveSchedule = async (event: React.FormEvent) => {
    event.preventDefault(); setScheduleBusy(true); setScheduleError('');
    try {
      await createPushSchedule({...scheduleForm, weekday: scheduleForm.frequency === 'weekly' ? Number(scheduleForm.weekday) : undefined,
        startDate: scheduleForm.startDate || undefined, endDate: scheduleForm.endDate || undefined,
        userIds: scheduleForm.target === 'users' ? scheduleForm.userIds.split(',').map(id=>id.trim()).filter(Boolean) : undefined});
      setScheduleForm({...scheduleForm, title:'', message:''});
      await loadSchedules();
    } catch(e:any) { setScheduleError(e.message || 'Could not save schedule'); }
    finally { setScheduleBusy(false); }
  };
  const toggleSchedule = async (item:any) => {
    setScheduleBusy(true);
    try { await updatePushSchedule(item.id,{status:item.status==='active'?'paused':'active'}); await loadSchedules(); }
    catch(e:any) { setScheduleError(e.message || 'Could not update schedule'); }
    finally { setScheduleBusy(false); }
  };
  const removeSchedule = async (id:string) => {
    setScheduleBusy(true);
    try { await deletePushSchedule(id); await loadSchedules(); }
    catch(e:any) { setScheduleError(e.message || 'Could not delete schedule'); }
    finally { setScheduleBusy(false); }
  };

  const loadPushStatus = async () => {
    try {
      const result: any = await fetchPushStatus();
      setPushStatus(result.data || null);
    } catch {
      setPushStatus(null);
    }
  };

  useEffect(() => { loadPushStatus(); }, []);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    setSending(true);
    setSendError(null);
    try {
      const payload: any = {
        title: formTitle.trim(),
        message: formMessage.trim(),
        type: formType,
        target: formTarget,
        image: formImage || undefined,
      };
      if (formTarget === 'users') {
        payload.userIds = formUserIds
          .split(',')
          .map((id) => id.trim())
          .filter(Boolean);
      }
      const result: any = await sendNotification(payload);
      setRevision(v => v + 1);
      setShowModal(false);
      resetForm();
      setSendStatusIsWarning(!result.pushConfigured || result.pushFailed > 0);
      setSendStatus(result.pushConfigured
        ? `Delivered to ${result.inboxSent} in-app inboxes. Sent ${result.pushSent} Android push notifications${result.pushFailed ? `; ${result.pushFailed} failed` : ''}${result.pushError ? `. ${result.pushError}` : '.'}`
        : `Saved in ${result.inboxSent} in-app inboxes, but no Android push was sent. Configure the Firebase service account on the backend.`);
      await loadNotifications();
      await loadPushStatus();
    } catch (e: any) {
      setSendError(e.message || 'Failed to send notification');
    } finally {
      setSending(false);
    }
  };

  const handleMarkAllRead = async () => {
    try {
      await markAllRead();
      await loadNotifications();
    } catch (e: any) {
      setError(e.message || 'Failed to mark all as read');
    }
  };

  const handleDelete = async (id: string) => {
    setProcessing(id);
    try {
      await del(`/v1/admin/notifications/${id}`);
      await loadNotifications();
    } catch (e: any) {
      setError(e.message || 'Failed to delete notification');
    } finally {
      setProcessing(null);
    }
  };

  const resetForm = () => {
    setFormTitle('');
    setFormMessage('');
    setFormType('info');
    setFormTarget('all');
    setFormUserIds('');
    setFormImage('');
    setSendError(null);
  };

  const openModal = () => {
    resetForm();
    setShowModal(true);
  };

  const closeModal = () => {
    if (sending) return;
    setShowModal(false);
    resetForm();
  };

  const formatDate = (dateStr: string) =>
    new Date(dateStr).toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata',
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });

  const typeStyles: Record<string, string> = {
    info: 'bg-gold/15 text-gold',
    warning: 'bg-gold/15 text-gold',
    alert: 'bg-error/15 text-error',
  };

  const targetStyles: Record<string, string> = {
    all: 'bg-success/15 text-success',
    users: 'bg-gold/15 text-gold',
  };

  return (
    <div className="min-h-screen bg-background">
      <div className="p-4 sm:p-6">
        {sendStatus && <div className={`mb-4 rounded-lg border p-3 text-sm ${sendStatusIsWarning ? 'border-gold/40 bg-gold/10 text-text-primary' : 'border-success bg-success/10 text-success'}`}>{sendStatus}</div>}
        <div className={`mb-5 rounded-lg border p-4 text-sm ${pushStatus?.configured && pushStatus.registeredDevices > 0 ? 'border-success bg-success/10 text-success' : 'border-gold/40 bg-gold/10 text-text-primary'}`}>
          <div className="font-semibold">Android push: {pushStatus?.configured ? 'Firebase configured' : 'Not configured'}</div>
          <div className="mt-1">
            {pushStatus?.configured
              ? pushStatus.registeredDevices > 0
                ? `${pushStatus.registeredDevices} device${pushStatus.registeredDevices === 1 ? '' : 's'} registered. Admin sends are saved to the app inbox and sent to registered Android devices.`
                : 'Firebase is configured, but no devices have registered yet. Users must sign in to the app and allow notifications before Android push can reach them.'
              : 'Admin sends are currently saved to the app inbox only. Add FIREBASE_SERVICE_ACCOUNT_JSON or FIREBASE_SERVICE_ACCOUNT_BASE64 to the backend environment to enable Android push.'}
          </div>
        </div>
        <section className="mb-6 rounded-xl border border-border bg-card p-5">
          <h2 className="mb-1 text-lg font-semibold">Recurring push notifications</h2>
          <p className="mb-4 text-sm text-text-muted">Runs on the backend at the selected India time. Schedules repeat until paused or the end date.</p>
          {scheduleError && <p role="alert" className="mb-3 text-sm text-error">{scheduleError}</p>}
          <form onSubmit={saveSchedule} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <input required aria-label="Schedule title" placeholder="Title" className="rounded border border-border bg-card-secondary p-2" value={scheduleForm.title} onChange={e=>setScheduleForm({...scheduleForm,title:e.target.value})}/>
            <input required type="time" aria-label="Send time India time" className="rounded border border-border bg-card-secondary p-2" value={scheduleForm.sendTime} onChange={e=>setScheduleForm({...scheduleForm,sendTime:e.target.value})}/>
            <select aria-label="Frequency" className="rounded border border-border bg-card-secondary p-2" value={scheduleForm.frequency} onChange={e=>setScheduleForm({...scheduleForm,frequency:e.target.value})}><option value="daily">Daily</option><option value="weekly">Weekly</option></select>
            {scheduleForm.frequency==='weekly' && <select aria-label="Day of week" className="rounded border border-border bg-card-secondary p-2" value={scheduleForm.weekday} onChange={e=>setScheduleForm({...scheduleForm,weekday:e.target.value})}>{['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday'].map((day,i)=><option key={day} value={i+1}>{day}</option>)}</select>}
            <textarea required aria-label="Message" placeholder="Notification message" className="rounded border border-border bg-card-secondary p-2 sm:col-span-2" value={scheduleForm.message} onChange={e=>setScheduleForm({...scheduleForm,message:e.target.value})}/>
            <select aria-label="Notification type" className="rounded border border-border bg-card-secondary p-2" value={scheduleForm.type} onChange={e=>setScheduleForm({...scheduleForm,type:e.target.value})}><option value="info">Info</option><option value="warning">Warning</option><option value="alert">Alert</option></select>
            <input type="date" aria-label="Start date India" className="rounded border border-border bg-card-secondary p-2" value={scheduleForm.startDate} onChange={e=>setScheduleForm({...scheduleForm,startDate:e.target.value})}/>
            <input type="date" aria-label="End date optional" className="rounded border border-border bg-card-secondary p-2" value={scheduleForm.endDate} onChange={e=>setScheduleForm({...scheduleForm,endDate:e.target.value})}/>
            <select aria-label="Audience" className="rounded border border-border bg-card-secondary p-2" value={scheduleForm.target} onChange={e=>setScheduleForm({...scheduleForm,target:e.target.value})}><option value="all">All users</option><option value="users">Selected user IDs</option></select>
            {scheduleForm.target==='users' && <input required aria-label="User IDs comma separated" placeholder="User IDs, comma separated" className="rounded border border-border bg-card-secondary p-2" value={scheduleForm.userIds} onChange={e=>setScheduleForm({...scheduleForm,userIds:e.target.value})}/>}
            <button disabled={scheduleBusy} className="rounded bg-gold px-4 py-2 font-medium disabled:opacity-50">{scheduleBusy?'Saving…':'Save recurring notification'}</button>
          </form>
          <div className="mt-5 divide-y divide-border">{schedules.map(item=><div key={item.id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm">
            <div><strong>{item.title}</strong><span className="ml-2 capitalize">{item.frequency} · {item.status} · {item.send_time?.slice(0,5)} IST</span><div className="text-text-muted">Next: {new Date(item.next_run_at).toLocaleString('en-IN',{timeZone:'Asia/Kolkata'})}{item.last_error ? ' · Last send failed: '+item.last_error : ''}</div></div>
            <div className="flex gap-2"><button disabled={scheduleBusy} onClick={()=>void toggleSchedule(item)} className="rounded border border-border px-3 py-1">{item.status==='active'?'Pause':'Resume'}</button><button disabled={scheduleBusy} onClick={()=>void removeSchedule(item.id)} className="rounded border border-border px-3 py-1 text-error">Delete</button></div>
          </div>)}</div>
        </section>
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-xl font-bold text-text-primary sm:text-2xl">Notifications Management</h1>
          <div className="flex flex-wrap items-center gap-2 sm:gap-3">
            <button
              onClick={handleMarkAllRead}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-text-primary bg-card border border-border rounded-lg hover:bg-card-secondary transition-colors"
            >
              <CheckCheck className="w-4 h-4" />
              Mark All Read
            </button>
            <button
              onClick={openModal}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-text-primary bg-gold rounded-lg hover:bg-gold-bright transition-colors"
            >
              <Plus className="w-4 h-4" />
              Send Notification
            </button>
          </div>
        </div>

        {error && (
          <div className="mb-4 p-3 border border-error/30 bg-error/10 text-error rounded-xl text-sm">
            {error}
          </div>
        )}

        <PushHistory revision={revision} />
        <details className="mt-5">
          <summary className="cursor-pointer py-3 text-sm font-medium">Individual inbox records</summary>
        <div className="bg-card border border-border rounded-xl p-4 sm:p-6">
          {loading ? (
            <div className="flex items-center justify-center py-16">
              <Loader2 className="w-8 h-8 text-text-muted animate-spin" />
              <span className="ml-3 text-text-muted">Loading notifications...</span>
            </div>
          ) : notifications.length === 0 ? (
            <div className="text-center py-16">
              <Bell className="w-12 h-12 text-text-muted mx-auto mb-3" />
              <p className="text-text-muted">No notifications found</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-border">
                <thead>
                  <tr>
                    <th className="px-4 py-3 text-left text-xs font-semibold text-text-muted uppercase tracking-wider">
                      Title
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-semibold text-text-muted uppercase tracking-wider">
                      Message
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-semibold text-text-muted uppercase tracking-wider">
                      Type
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-semibold text-text-muted uppercase tracking-wider">
                      Target
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-semibold text-text-muted uppercase tracking-wider">
                      Created At
                    </th>
                    <th className="px-4 py-3 text-right text-xs font-semibold text-text-muted uppercase tracking-wider">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {notifications.map((n) => (
                    <tr key={n.id} className="hover:bg-card-secondary transition-colors">
                      <td className="px-4 py-4 text-sm font-medium text-text-primary whitespace-nowrap">
                        {n.title}
                      </td>
                      <td className="px-4 py-4 text-sm text-text-secondary max-w-xs truncate">
                        {n.image && <img src={n.image} alt="" className="mr-2 inline-block h-9 w-12 rounded object-cover align-middle" />}
                        {n.message}
                      </td>
                      <td className="px-4 py-4 whitespace-nowrap">
                        <span
                          className={`inline-flex px-2.5 py-0.5 rounded-full text-xs font-medium capitalize ${
                            typeStyles[n.type] || 'bg-card-tertiary text-text-muted'
                          }`}
                        >
                          {n.type}
                        </span>
                      </td>
                      <td className="px-4 py-4 whitespace-nowrap">
                        <span
                          className={`inline-flex px-2.5 py-0.5 rounded-full text-xs font-medium capitalize ${
                            targetStyles[n.user_id ? 'users' : 'all'] || 'bg-card-tertiary text-text-muted'
                          }`}
                        >
                          {n.user_id ? 'Specific user' : 'All users'}
                        </span>
                        {n.user_id && (
                          <span className="ml-2 text-xs text-text-muted">
                            ({n.user_id.slice(0, 8)})
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-4 text-sm text-text-muted whitespace-nowrap">
                        {formatDate(n.created_at)}
                      </td>
                      <td className="px-4 py-4 whitespace-nowrap text-right">
                        <button
                          onClick={() => handleDelete(n.id)}
                          disabled={processing === n.id}
                          className="inline-flex items-center justify-center rounded-md p-1.5 text-text-muted transition-colors hover:bg-error/10 hover:text-error disabled:opacity-50"
                          title="Delete"
                        >
                          {processing === n.id ? (
                            <Loader2 className="w-4 h-4 animate-spin" />
                          ) : (
                            <Trash2 className="w-4 h-4" />
                          )}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
        </details>
      </div>

      {/* Send Notification Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4">
          <div className="absolute inset-0 bg-black/40" onClick={closeModal} />
          <div className="relative max-h-[calc(100dvh-1.5rem)] w-full max-w-2xl overflow-y-auto rounded-xl border border-border bg-card shadow-2xl sm:max-h-[calc(100dvh-2rem)]">
            <div className="flex items-center justify-between p-4 sm:p-6 border-b border-border">
              <h2 className="text-lg font-semibold text-text-primary">Send Notification</h2>
              <button
                onClick={closeModal}
                disabled={sending}
                className="inline-flex items-center justify-center rounded-md p-1 text-text-muted transition-colors hover:bg-card-secondary hover:text-text-primary disabled:opacity-50"
                aria-label="Close modal"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSend} className="p-4 sm:p-6 space-y-4">
              {sendError && (
                <div className="p-3 border border-error/30 bg-error/10 text-error rounded-lg text-sm">
                  {sendError}
                </div>
              )}

              <div>
                <label className="block text-sm font-medium text-text-primary mb-1">
                  Title <span className="text-error">*</span>
                </label>
                <input
                  type="text"
                  value={formTitle}
                  onChange={(e) => setFormTitle(e.target.value)}
                  required
                  placeholder="Enter notification title"
                  className="w-full px-3 py-2 border border-border bg-card-secondary rounded-lg text-sm text-text-primary focus:outline-none focus:border-gold"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-text-primary mb-1">
                  Message <span className="text-error">*</span>
                </label>
                <textarea
                  value={formMessage}
                  onChange={(e) => setFormMessage(e.target.value)}
                  required
                  rows={3}
                  placeholder="Enter notification message"
                  className="w-full px-3 py-2 border border-border bg-card-secondary rounded-lg text-sm text-text-primary focus:outline-none focus:border-gold resize-none"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-text-primary mb-1">Image (optional)</label>
                <div className="flex flex-wrap items-center gap-3">
                  <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-border bg-card-secondary px-3 py-2 text-sm text-text-primary hover:border-gold">
                    {uploadingImage ? <Loader2 className="h-4 w-4 animate-spin" /> : <ImagePlus className="h-4 w-4" />}
                    {uploadingImage ? 'Uploading…' : 'Choose image'}
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp,image/gif"
                      className="hidden"
                      disabled={uploadingImage || sending}
                      onChange={async (event) => {
                        const file = event.target.files?.[0];
                        event.target.value = '';
                        if (!file) return;
                        if (file.size > 5 * 1024 * 1024) {
                          setSendError('Image must be 5 MB or smaller.');
                          return;
                        }
                        setUploadingImage(true);
                        setSendError(null);
                        try {
                          const result: any = await uploadNotificationImage(file);
                          setFormImage(result.data?.imageUrl || '');
                        } catch (error: any) {
                          setSendError(error.message || 'Image upload failed');
                        } finally {
                          setUploadingImage(false);
                        }
                      }}
                    />
                  </label>
                  <span className="text-xs text-text-muted">JPG, PNG, WebP or GIF · up to 5 MB</span>
                  {formImage && <button type="button" onClick={() => setFormImage('')} className="text-sm text-error hover:underline">Remove image</button>}
                </div>
                {formImage && <img src={formImage} alt="Notification preview" className="mt-3 max-h-48 max-w-full rounded-lg border border-border object-contain" />}
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-sm font-medium text-text-primary mb-1">
                    Type <span className="text-error">*</span>
                  </label>
                  <select
                    value={formType}
                    onChange={(e) => setFormType(e.target.value as NotificationType)}
                    className="w-full px-3 py-2 border border-border bg-card-secondary rounded-lg text-sm text-text-primary focus:outline-none focus:border-gold"
                  >
                    <option value="info">Info</option>
                    <option value="warning">Warning</option>
                    <option value="alert">Alert</option>
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-medium text-text-primary mb-1">
                    Target <span className="text-error">*</span>
                  </label>
                  <select
                    value={formTarget}
                    onChange={(e) => setFormTarget(e.target.value as NotificationTarget)}
                    className="w-full px-3 py-2 border border-border bg-card-secondary rounded-lg text-sm text-text-primary focus:outline-none focus:border-gold"
                  >
                    <option value="all">All</option>
                    <option value="users">Users</option>
                  </select>
                </div>
              </div>

              {formTarget === 'users' && (
                <div>
                  <label className="block text-sm font-medium text-text-primary mb-1">
                    User IDs <span className="text-error">*</span>
                  </label>
                  <input
                    type="text"
                    value={formUserIds}
                    onChange={(e) => setFormUserIds(e.target.value)}
                    required
                    placeholder="Enter user IDs separated by commas"
                    className="w-full px-3 py-2 border border-border bg-card-secondary rounded-lg text-sm text-text-primary focus:outline-none focus:border-gold"
                  />
                  <p className="mt-1 text-xs text-text-muted">
                    Separate multiple user IDs with commas (e.g. abc123, def456)
                  </p>
                </div>
              )}

              <div className="flex flex-col-reverse items-stretch justify-end gap-2 pt-2 sm:flex-row sm:items-center sm:gap-3">
                <button
                  type="button"
                  onClick={closeModal}
                  disabled={sending || uploadingImage}
                  className="px-4 py-2 text-sm font-medium text-text-primary bg-card border border-border rounded-lg hover:bg-card-secondary transition-colors disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={sending || uploadingImage}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-gold px-4 py-2 text-sm font-medium text-text-primary transition-colors hover:bg-gold-bright disabled:opacity-50 sm:w-auto"
                >
                  {sending ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      Sending...
                    </>
                  ) : (
                    'Send Notification'
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default NotificationsPage;
