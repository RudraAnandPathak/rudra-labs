'use client';

import { useState } from 'react';

type State = { kind: 'idle' } | { kind: 'sending' } | { kind: 'ok' } | { kind: 'error'; message: string };

export function ContactForm() {
  const [state, setState] = useState<State>({ kind: 'idle' });
  const [opened] = useState(() => Date.now());

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const fd = new FormData(form);
    setState({ kind: 'sending' });
    try {
      const res = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          name: fd.get('name'),
          email: fd.get('email'),
          subject: fd.get('subject'),
          message: fd.get('message'),
          website: fd.get('website'),
          elapsed: Date.now() - opened,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string };
      if (res.ok && data.ok) {
        setState({ kind: 'ok' });
        form.reset();
      } else {
        setState({ kind: 'error', message: data.error ?? 'Something went wrong. Please try again.' });
      }
    } catch {
      setState({ kind: 'error', message: 'Could not reach the server. Please try again.' });
    }
  }

  if (state.kind === 'ok')
    return (
      <div role="status" className="border border-white/15 p-8">
        <p className="display text-3xl tracking-[-0.04em]">Message received.</p>
        <p className="mt-2 text-silver">Thank you. It has been stored and will be read.</p>
        <button type="button" className="btn btn-ghost mt-6" onClick={() => setState({ kind: 'idle' })}>Send another</button>
      </div>
    );

  return (
    <form onSubmit={onSubmit} className="space-y-5" noValidate={false}>
      <div className="grid gap-5 md:grid-cols-2">
        <div><label htmlFor="name" className="eyebrow mb-2 block">Name</label><input id="name" name="name" required maxLength={100} autoComplete="name" className="field" /></div>
        <div><label htmlFor="email" className="eyebrow mb-2 block">Email</label><input id="email" name="email" type="email" required maxLength={200} autoComplete="email" className="field" /></div>
      </div>
      <div><label htmlFor="subject" className="eyebrow mb-2 block">Subject <span className="opacity-50">(optional)</span></label><input id="subject" name="subject" maxLength={150} className="field" /></div>
      <div><label htmlFor="message" className="eyebrow mb-2 block">Message</label><textarea id="message" name="message" required minLength={10} maxLength={4000} rows={7} className="field resize-y" /></div>
      <div aria-hidden className="absolute -left-[9999px] h-0 w-0 overflow-hidden"><label>Website<input name="website" tabIndex={-1} autoComplete="off" /></label></div>
      <div className="flex flex-wrap items-center gap-4">
        <button type="submit" disabled={state.kind === 'sending'} className="btn btn-solid disabled:opacity-60">{state.kind === 'sending' ? 'Sending…' : 'Send message →'}</button>
        {state.kind === 'error' && <p role="alert" className="text-sm text-red-300">{state.message}</p>}
      </div>
    </form>
  );
}
