import { useEffect, useRef, useState, type FormEvent } from 'react';
import { checkMessage, LIMITS, TOPICS, type ContactErrors, type ContactMessage } from '@/contact/message';

const EMPTY: ContactMessage = { topic: '', name: '', email: '', message: '' };
const ORDER = ['topic', 'name', 'email', 'message'] as const;

export default function ContactForm({ email }: { email: string }) {
  const [values, setValues] = useState(EMPTY);
  const [website, setWebsite] = useState('');
  const [errors, setErrors] = useState<ContactErrors>({});
  const [state, setState] = useState<'loading' | 'ready' | 'sending' | 'sent'>('loading');
  const [problem, setProblem] = useState('');
  const done = useRef<HTMLDivElement>(null);

  // The button stays off until the page can send the message itself, so it can never end up in the address bar.
  useEffect(() => setState('ready'), []);
  useEffect(() => { if (state === 'sent') done.current?.focus(); }, [state]);

  const showErrors = (found: ContactErrors) => {
    setErrors(found);
    const first = ORDER.find((k) => found[k]);
    if (first) document.getElementById(`contact-${first}`)?.focus();
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (state !== 'ready') return;
    setProblem('');
    const checked = checkMessage(values);
    if (!checked.ok) { showErrors(checked.errors); return; }
    setErrors({});
    setState('sending');
    try {
      const r = await fetch('/api/contact', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ ...checked.value, website }) });
      if (r.ok) { setValues(EMPTY); setState('sent'); return; }
      const body = (await r.json().catch(() => ({}))) as { fields?: ContactErrors };
      setState('ready');
      if (r.status === 422 && body.fields) showErrors(body.fields);
      else setProblem(r.status === 429 ? 'Too many messages were sent in a short time. Wait a minute, then try again.' : 'Your message could not be sent.');
    } catch {
      setState('ready');
      setProblem('Your message could not be sent. Check your internet connection and try again.');
    }
  };

  if (state === 'sent') {
    return (
      <div ref={done} tabIndex={-1} role="status" className="rounded-[12px] border border-emerald-300 bg-emerald-50 p-5 outline-none">
        <p className="font-semibold text-navy-900">Thank you. Your message was sent.</p>
        <p className="mt-1">If you left an email address, we can reply to you there.</p>
        <button type="button" className="btn btn-ghost mt-4" onClick={() => setState('ready')}>Send another message</button>
      </div>
    );
  }

  const props = (key: keyof ContactMessage, hint = false) => ({
    id: `contact-${key}`,
    name: key,
    className: 'field-input',
    value: values[key],
    onChange: (e: { target: { value: string } }) => setValues((v) => ({ ...v, [key]: e.target.value })),
    'aria-invalid': errors[key] ? true : undefined,
    'aria-describedby': [errors[key] && `contact-${key}-error`, hint && `contact-${key}-hint`].filter(Boolean).join(' ') || undefined,
  });
  const label = (key: keyof ContactMessage, text: string, optional = false) => (
    <label htmlFor={`contact-${key}`} className="mb-1 flex items-baseline justify-between gap-2 text-sm font-medium text-navy-900">
      <span>{text}</span>{optional && <span className="text-xs font-normal text-slate-500">Optional</span>}
    </label>
  );
  const error = (key: keyof ContactMessage) => errors[key] && <p id={`contact-${key}-error`} className="mt-1 text-sm font-medium text-red-700"><span aria-hidden="true">✕ </span>{errors[key]}</p>;

  return (
    <form method="post" noValidate onSubmit={submit} className="card space-y-5 p-4 sm:p-6" aria-label="Contact form">
      <div>
        {label('topic', 'Topic')}
        <select {...props('topic')} required>
          <option value="">Choose a topic</option>
          {TOPICS.map((t) => <option key={t}>{t}</option>)}
        </select>
        {error('topic')}
      </div>
      <div className="grid gap-5 sm:grid-cols-2">
        <div>{label('name', 'Name', true)}<input type="text" autoComplete="name" maxLength={LIMITS.name} {...props('name')} />{error('name')}</div>
        <div>
          {label('email', 'Email', true)}
          <input type="email" autoComplete="email" maxLength={LIMITS.email} {...props('email', true)} />
          {error('email')}
          <p id="contact-email-hint" className="mt-1 text-sm text-slate-600">Only if you would like a reply.</p>
        </div>
      </div>
      <div>
        {label('message', 'Message')}
        <textarea rows={6} required maxLength={LIMITS.message} {...props('message', true)} />
        {error('message')}
        <p id="contact-message-hint" className="mt-1 text-sm text-slate-600">For a calculation problem, include the calculator, the numbers you entered and the result you expected.</p>
      </div>
      <div className="hidden" aria-hidden="true">
        <label>Leave this empty<input type="text" name="website" tabIndex={-1} autoComplete="off" value={website} onChange={(e) => setWebsite(e.target.value)} /></label>
      </div>
      <div role="alert">
        {problem && <p className="rounded-[10px] border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-900">{problem} You can also email <a href={`mailto:${email}`}>{email}</a>. What you typed is still here.</p>}
      </div>
      <button type="submit" className="btn btn-primary w-full sm:w-auto" disabled={state !== 'ready'}>{state === 'sending' ? 'Sending…' : 'Send message'}</button>
    </form>
  );
}
