'use client';

import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { useEffect, useRef, useState } from 'react';

interface Msg {
  role: 'user' | 'assistant';
  content: string;
}

const STARTERS = ['What is Rudra Labs?', 'Which project should I look at first?', 'Explain how a neural network learns'];

/** Floating assistant. History lives only in this component's state; nothing is stored in the browser. */
export function ChatWidget() {
  const reduce = useReducedMotion();
  const [open, setOpen] = useState(false);
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const endRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (open) inputRef.current?.focus();
  }, [open]);
  useEffect(() => {
    endRef.current?.scrollIntoView({ block: 'end', behavior: reduce ? 'auto' : 'smooth' });
  }, [msgs, busy, reduce]);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false);
        buttonRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  async function send(text: string) {
    const content = text.trim();
    if (!content || busy) return;
    const next: Msg[] = [...msgs, { role: 'user', content }];
    setMsgs(next);
    setInput('');
    setError(null);
    setBusy(true);
    try {
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ messages: next }),
      });
      const data = (await res.json().catch(() => ({}))) as { ok?: boolean; reply?: string; error?: string };
      if (res.ok && data.ok && data.reply) setMsgs([...next, { role: 'assistant', content: data.reply }]);
      else setError(data.error ?? 'Something went wrong. Please try again.');
    } catch {
      setError('Could not reach the server. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-controls="rl-chat"
        className="fixed bottom-5 right-5 z-40 flex items-center gap-2 rounded-full border border-white/15 bg-obsidian/90 px-5 py-3 text-sm text-bone shadow-lg backdrop-blur transition hover:border-violet md:bottom-8 md:right-8"
      >
        <span aria-hidden className="inline-block h-2 w-2 rounded-full bg-violet" />
        {open ? 'Close assistant' : 'Ask Rudra Labs'}
      </button>

      <AnimatePresence>
        {open && (
          <motion.section
            id="rl-chat"
            role="dialog"
            aria-label="Rudra Labs assistant"
            initial={reduce ? false : { opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reduce ? undefined : { opacity: 0, y: 16 }}
            transition={{ duration: 0.25 }}
            className="fixed bottom-20 right-3 z-40 flex h-[min(34rem,calc(100svh-7rem))] w-[calc(100vw-1.5rem)] max-w-md flex-col border border-white/15 bg-obsidian text-bone shadow-2xl md:bottom-24 md:right-8"
          >
            <header className="border-b border-white/10 px-4 py-3">
              <p className="display text-lg tracking-[-0.03em]">Assistant</p>
              <p className="text-xs text-mute">Ask about Rudra Labs or anything else. AI can make mistakes. Questions are sent to Google Gemini.</p>
            </header>

            <div className="flex-1 space-y-4 overflow-y-auto px-4 py-4" role="log" aria-live="polite" aria-label="Conversation">
              {msgs.length === 0 && (
                <div className="space-y-2">
                  <p className="text-sm text-silver">Try one of these:</p>
                  {STARTERS.map((s) => (
                    <button key={s} type="button" onClick={() => send(s)} className="block w-full rounded-full border border-white/15 px-4 py-2 text-left text-sm hover:border-white/40">
                      {s}
                    </button>
                  ))}
                </div>
              )}
              {msgs.map((m, i) => (
                <div key={i} className={m.role === 'user' ? 'ml-8 text-right' : 'mr-8'}>
                  <p className="eyebrow mb-1">{m.role === 'user' ? 'You' : 'Assistant'}</p>
                  <p className={`whitespace-pre-wrap text-sm leading-relaxed ${m.role === 'user' ? 'text-bone' : 'text-silver'}`}>{m.content}</p>
                </div>
              ))}
              {busy && <p className="eyebrow">Thinking…</p>}
              {error && (
                <p role="alert" className="text-sm text-red-300">
                  {error}
                </p>
              )}
              <div ref={endRef} />
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                void send(input);
              }}
              className="flex items-end gap-2 border-t border-white/10 p-3"
            >
              <label htmlFor="rl-chat-input" className="sr-only">
                Your message
              </label>
              <textarea
                id="rl-chat-input"
                ref={inputRef}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    void send(input);
                  }
                }}
                rows={1}
                maxLength={2000}
                placeholder="Type a message…"
                className="field max-h-28 flex-1 resize-none"
              />
              <button type="submit" disabled={busy || !input.trim()} className="btn btn-solid disabled:opacity-50">
                Send
              </button>
            </form>
          </motion.section>
        )}
      </AnimatePresence>
    </>
  );
}
