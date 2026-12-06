import { useEffect, useState } from 'react';
import { ExternalLink, Loader2, Mail, MessageCircle, Phone, RefreshCw, Send } from 'lucide-react';
import { appsettingsService } from '../../services/appsettings.service';
import { Button } from '../../components/common/Button';

const CONTACT_FIELDS = [
  { key: 'contact.whatsapp', label: 'WhatsApp', type: 'tel', placeholder: '+91 98765 43210', icon: Phone, hint: 'A phone number or wa.me link users can use to contact support.' },
  { key: 'contact.telegram', label: 'Telegram', type: 'text', placeholder: '@shrijibazaar or https://t.me/shrijibazaar', icon: Send, hint: 'Enter a Telegram username or public Telegram link.' },
  { key: 'contact.email', label: 'Support email', type: 'email', placeholder: 'support@shrijibazaar.com', icon: Mail, hint: 'Shown to users who need help with their account or transactions.' },
  { key: 'contact.support_url', label: 'Support website', type: 'url', placeholder: 'https://shrijibazaar.com/support', icon: ExternalLink, hint: 'A full https:// URL for your help or support page.' },
] as const;
type ContactValues = Record<string, string>;
const fieldClass = 'w-full rounded-xl border border-border bg-card-secondary px-3 py-2.5 text-sm text-text-primary outline-none transition placeholder:text-text-muted focus:border-gold focus:ring-2 focus:ring-gold/20';

function validateContact(key: string, value: string): string | null {
  const text = value.trim();
  if (!text) return null;
  if (key === 'contact.email' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(text)) return 'Enter a valid email address.';
  if (key === 'contact.support_url' && !/^https:\/\//i.test(text)) return 'Enter a full HTTPS URL.';
  if (key === 'contact.whatsapp' && !/^(\+?[\d\s()-]{8,20}|https:\/\/(www\.)?wa\.me\/\d+)$/i.test(text)) return 'Enter a phone number with country code or a wa.me link.';
  if (key === 'contact.telegram' && !/^(@?[A-Za-z0-9_]{5,32}|https:\/\/(www\.)?t\.me\/[A-Za-z0-9_]+)$/i.test(text)) return 'Enter a Telegram username or t.me link.';
  return null;
}

export const ContactSettingsPage = () => {
  const [values, setValues] = useState<ContactValues>({});
  const [savedValues, setSavedValues] = useState<ContactValues>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [savingKey, setSavingKey] = useState<string | null>(null);
  const [savedKey, setSavedKey] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  const load = async () => {
    setLoading(true);
    setError('');
    setSavedKey(null);
    try {
      const next = await appsettingsService.getContactSettings();
      setValues(next);
      setSavedValues(next);
      setFieldErrors({});
    } catch (e: any) {
      setError(e?.message || 'Failed to load contact settings.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { void load(); }, []);

  const handleChange = (key: string, value: string) => {
    setValues((previous) => ({ ...previous, [key]: value }));
    setSavedKey(null);
    const validation = validateContact(key, value);
    setFieldErrors((previous) => ({ ...previous, [key]: validation || '' }));
  };

  const handleSave = async (key: string) => {
    const value = (values[key] ?? '').trim();
    const validation = validateContact(key, value);
    if (validation) {
      setFieldErrors((previous) => ({ ...previous, [key]: validation }));
      return;
    }
    setSavingKey(key);
    setSavedKey(null);
    setError('');
    try {
      await appsettingsService.saveContactSetting(key, value);
      setValues((previous) => ({ ...previous, [key]: value }));
      setSavedValues((previous) => ({ ...previous, [key]: value }));
      setSavedKey(key);
    } catch (e: any) {
      setError(e?.message || 'Failed to save contact setting.');
    } finally {
      setSavingKey(null);
    }
  };

  const dirty = (key: string) => (values[key] ?? '') !== (savedValues[key] ?? '');

  return (
    <main className="mx-auto max-w-5xl space-y-6 p-4 sm:p-6">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex items-start gap-3"><div className="rounded-xl bg-gold/10 p-2.5 text-gold"><MessageCircle size={22}/></div><div><h1 className="text-2xl font-bold text-text-primary">Contact settings</h1><p className="mt-1 text-sm text-text-muted">Set the support channels that users see in the app.</p></div></div>
        <Button variant="outline" onClick={() => void load()} disabled={loading || savingKey !== null}><RefreshCw size={15} className={`mr-2 ${loading ? 'animate-spin' : ''}`}/>Refresh</Button>
      </header>

      <div className="rounded-xl border border-info/20 bg-info/5 px-4 py-3 text-sm leading-6 text-text-secondary">These details are public in the app. Check each link and address carefully before saving.</div>
      {error && <div role="alert" className="rounded-xl border border-error/30 bg-error/10 px-4 py-3 text-sm text-error">{error}</div>}

      {loading ? <div className="flex items-center justify-center rounded-xl border border-border bg-card py-16 text-text-muted"><Loader2 className="h-6 w-6 animate-spin text-gold"/><span className="ml-3">Loading contact settings…</span></div> : (
        <section className="grid gap-4 md:grid-cols-2">
          {CONTACT_FIELDS.map(({ key, label, type, placeholder, icon: Icon, hint }) => (
            <article key={key} className="rounded-xl border border-border bg-card p-5">
              <div className="mb-4 flex items-start gap-3"><div className="rounded-lg bg-card-secondary p-2 text-text-secondary"><Icon size={18}/></div><div><h2 className="font-semibold text-text-primary">{label}</h2><p className="mt-1 text-xs leading-5 text-text-muted">{hint}</p></div></div>
              <label className="mb-1.5 block text-xs font-medium text-text-muted" htmlFor={key}>{key}</label>
              <input id={key} type={type} value={values[key] ?? ''} onChange={(event) => handleChange(key, event.target.value)} onBlur={() => { const issue = validateContact(key, values[key] ?? ''); setFieldErrors((previous) => ({ ...previous, [key]: issue || '' })); }} placeholder={placeholder} className={fieldClass}/>
              {fieldErrors[key] && <p role="alert" className="mt-2 text-xs text-error">{fieldErrors[key]}</p>}
              <div className="mt-4 flex items-center justify-between gap-3 border-t border-border pt-4">
                <span className={`text-xs ${savedKey === key ? 'text-success' : 'text-text-muted'}`}>{savedKey === key ? 'Saved' : dirty(key) ? 'Unsaved changes' : 'Up to date'}</span>
                <Button size="sm" disabled={!dirty(key) || Boolean(fieldErrors[key]) || savingKey !== null} onClick={() => void handleSave(key)}>{savingKey === key ? 'Saving…' : 'Save'}</Button>
              </div>
            </article>
          ))}
        </section>
      )}
    </main>
  );
};

export default ContactSettingsPage;
