import React, { useState, useMemo, useRef, useEffect } from 'react';
import { Modal } from './ui/Modal';
import { LeadAvatar } from './ui/UserAvatar';
import { useTheme } from '../contexts/ThemeContext';
import { useLeadHistory } from '../contexts/LeadContext';
import { Lead } from '../types';
import { cn } from '../utils/helpers';
import toast from 'react-hot-toast';
import { WhatsappLogoIcon } from '@phosphor-icons/react/dist/csr/WhatsappLogo';
import { Send, Loader2, Check, CheckCheck, AlertTriangle, ShieldAlert, ChevronRight } from 'lucide-react';

const API_BASE = (import.meta as any).env?.DEV ? 'https://ttecrm.vercel.app' : '';

interface ParsedMsg {
  id: string;
  direction: 'in' | 'out';
  text: string;
  status: string;
  timestamp: string;
}

const last10 = (raw: string) => String(raw || '').replace(/[^0-9]/g, '').slice(-10);

export const WhatsAppChatWidget: React.FC<{lead: Lead}> = ({ lead }) => {
  const { getSecondaryTextColor, getInputClass } = useTheme();
  const { interactions, historyState, retryLoad } = useLeadHistory();
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [popupOpen, setPopupOpen] = useState(false);
  const threadRef = useRef<HTMLDivElement>(null);

  const leadPhone10 = last10(lead.contact?.phone || '');

  // Match by phone number, not just this lead's id — a shared number's conversation
  // may have started on a different (or since-deleted) lead record. Older rows saved
  // before phone-tagging existed fall back to matching this lead's id directly.
  // Dedupe: sending/receiving fans a message out to every lead sharing the phone, so
  // the same real-world message can appear as several rows — collapse those to one.
  const messages: ParsedMsg[] = useMemo(() => {
    if (!popupOpen) return [];
    const seen = new Map<string, ParsedMsg>();
    for (const i of interactions) {
      if (i.type !== 'WhatsApp') continue;
      let p: any;
      try { p = JSON.parse(i.content); } catch { p = { direction: 'in', text: i.content, status: 'received' }; }
      const msgPhone10 = p.phone ? last10(p.phone) : null;
      const matches = msgPhone10 ? (leadPhone10.length === 10 && msgPhone10 === leadPhone10) : i.leadId === lead.id;
      if (!matches) continue;
      const key = msgPhone10
        ? `${msgPhone10}|${p.direction}|${p.text}|${Math.floor(new Date(i.timestamp).getTime() / 2000)}`
        : i.id;
      if (!seen.has(key)) {
        seen.set(key, { id: i.id, direction: p.direction, text: p.text, status: p.status, timestamp: i.timestamp });
      }
    }
    return Array.from(seen.values()).sort((a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime());
  }, [interactions, lead.id, leadPhone10, popupOpen]);

  useEffect(() => {
    if (!popupOpen) return;
    // Scroll just the thread so incoming messages do not move the surrounding dialog.
    const frame = requestAnimationFrame(() => {
      const thread = threadRef.current;
      if (thread) thread.scrollTop = thread.scrollHeight;
    });
    return () => cancelAnimationFrame(frame);
  }, [popupOpen, messages.length]);

  const send = async () => {
    const text = draft.trim();
    if (!text || sending) return;
    if (!lead.contact?.phone) { toast.error('This lead has no phone number.'); return; }
    setSending(true);
    setDraft('');
    try {
      const res = await fetch(`${API_BASE}/api/whatsapp-send`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ leadId: lead.id, phone: lead.contact.phone, message: text }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to send');
      // Realtime subscription on `interactions` will pick up the row the server just
      // inserted and update this thread automatically — no local optimistic insert needed.
    } catch (e: any) {
      toast.error(e?.message || 'Could not send message.');
      setDraft(text); // restore on failure
    } finally {
      setSending(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      send();
    }
  };

  const renderBubble = (m: ParsedMsg) => (
    <div key={m.id} className={cn('flex', m.direction === 'out' ? 'justify-end' : 'justify-start')}>
      <div className={cn(
        'lead-chat-bubble max-w-[80%] rounded-2xl px-3 py-2 text-[13px] leading-snug',
        m.direction === 'out' ? 'lead-chat-bubble-out rounded-br-sm' : 'rounded-bl-sm',
      )}>
        <div className="whitespace-pre-wrap break-words">{m.text}</div>
        <div className="lead-chat-bubble-meta flex items-center gap-1 justify-end mt-1 text-[10px]">
          {new Date(m.timestamp).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}
          {m.direction === 'out' && (
            m.status === 'failed' ? <AlertTriangle size={11} className="text-[color:var(--guide-danger)]" /> :
            m.status === 'sent' ? <Check size={11} /> : <CheckCheck size={11} />
          )}
        </div>
      </div>
    </div>
  );


  return <>
    <button type="button" className="lead-activity-launcher" aria-haspopup="dialog" onClick={event => {
      event.currentTarget.focus({preventScroll: true});
      setPopupOpen(true);
    }}>
      <span className="lead-record-icon lead-whatsapp-icon"><WhatsappLogoIcon size={19} weight="fill" aria-hidden="true"/></span>
      <span><strong>WhatsApp chat</strong><small>{draft ? 'Draft message' : 'Open conversation'}</small></span>
      <ChevronRight size={16} aria-hidden="true"/>
    </button>
    <Modal isOpen={popupOpen} onClose={() => setPopupOpen(false)} title="WhatsApp chat">
      <div className="lead-chat-heading">
        <LeadAvatar lead={lead} size={36}/>
        <div><strong>{lead.name}</strong><small>{lead.contact?.phone || 'No phone on file'}</small></div>
      </div>
      <div ref={threadRef} className="lead-chat-thread custom-scrollbar" role="region" aria-label="WhatsApp messages" tabIndex={0}>
        {messages.length === 0 && (
          <div className={cn('text-center text-xs py-6', getSecondaryTextColor())}>
            {historyState === 'ready' ? 'No WhatsApp messages yet.' : historyState === 'error' ? <button type="button" onClick={retryLoad}>Retry loading messages</button> : 'Loading message history…'}
          </div>
        )}
        {messages.map(renderBubble)}
      </div>
      <p className="lead-chat-notice"><ShieldAlert size={15} aria-hidden="true"/>Messages send from TTE’s official WhatsApp number.</p>
      <div className="lead-chat-compose">
        <textarea
          aria-label="WhatsApp message" value={draft} onChange={event=>setDraft(event.target.value)}
          onKeyDown={handleKeyDown} placeholder="Type a message…" rows={2} className={getInputClass()}
        />
        <button type="button" aria-label="Send WhatsApp message" onClick={send} disabled={sending || !draft.trim()}>
          {sending ? <Loader2 size={16} className="animate-spin" aria-hidden="true"/> : <Send size={16} aria-hidden="true"/>}
        </button>
      </div>
    </Modal>
  </>;
};
