import { useCallback, useEffect, useState } from 'react';
import { useTheme } from '../contexts/ThemeContext';
import { supabase } from '../lib/supabase';
import { cn } from '../utils/helpers';
import { Button } from './ui/Button';
import { Card } from './ui/Card';
import { Modal } from './ui/Modal';

const PAGE_ID = 15047;
const table = 'crm_wordpress_landing_connection';

export function WordPressLandingConnection() {
  const { getInputClass, getSecondaryTextColor } = useTheme();
  const [current, setCurrent] = useState<string | null>(null);
  const [draft, setDraft] = useState('');
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [confirm, setConfirm] = useState<'approve' | 'revoke' | null>(null);
  const fingerprint = draft.trim().toLowerCase();

  const load = useCallback(async (signal?: AbortSignal) => {
    setReady(false);
    setError('');
    try {
      const request = supabase.from(table).select('fingerprint').eq('page_id', PAGE_ID).single();
      const { data, error: failure } = await (signal ? request.abortSignal(signal) : request);
      if (signal?.aborted) return;
      if (failure || !data) throw new Error('Connection unavailable');
      setCurrent(data.fingerprint ?? null);
      setReady(true);
    } catch {
      if (!signal?.aborted) setError('Could not load the WordPress connection.');
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    void load(controller.signal);
    return () => controller.abort();
  }, [load]);

  async function save() {
    if (!confirm || busy || !ready) return;
    const next = confirm === 'revoke' ? null : fingerprint;
    if (next !== null && !/^[0-9a-f]{64}$/.test(next)) return;
    setBusy(true);
    setError('');
    setMessage('');
    try {
      const update = supabase.from(table).update({ fingerprint: next }).eq('page_id', PAGE_ID);
      const conditional = current === null ? update.is('fingerprint', null) : update.eq('fingerprint', current);
      const { data, error: failure } = await conditional.select('fingerprint').maybeSingle();
      if (failure) throw new Error('Save failed');
      if (!data) {
        await load();
        setError('Another admin changed this connection. Review its status and retry.');
        return;
      }
      setCurrent(data.fingerprint ?? null);
      setDraft('');
      setMessage(next ? 'Fingerprint approved. Run the connection check in WordPress.' : 'WordPress fingerprint revoked.');
    } catch {
      setError('Could not update the connection. Refresh its status before retrying.');
    } finally {
      setBusy(false);
      setConfirm(null);
    }
  }

  return (
    <Card className="space-y-3">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="font-bold">Rann Utsav WordPress</h2>
          <p className={cn('text-sm', getSecondaryTextColor())}>Tent City booking page · WhatsApp intake</p>
        </div>
        <span className={cn('text-sm font-semibold', current && ready ? 'crm-text-success' : getSecondaryTextColor())} role="status">
          {ready ? current ? 'Fingerprint approved' : 'Awaiting fingerprint' : error ? 'Status unavailable' : 'Checking…'}
        </span>
      </div>
      <p className={cn('text-sm', getSecondaryTextColor())}>Copy the fingerprint from the WordPress plugin settings. Keep the server key in WordPress.</p>
      <label className="block text-sm font-semibold">
        WordPress fingerprint
        <input className={cn('mt-1 block w-full min-w-0 rounded-lg border px-3 py-2 font-mono', getInputClass())}
          autoComplete="off" autoCapitalize="none" spellCheck={false} maxLength={68} disabled={!ready || busy}
          value={draft} onChange={event => setDraft(event.target.value)} />
      </label>
      <div className="flex flex-wrap gap-2">
        <Button size="sm" disabled={!ready || busy || !/^[0-9a-f]{64}$/.test(fingerprint) || fingerprint === current}
          onClick={() => setConfirm('approve')}>{current ? 'Replace fingerprint' : 'Approve fingerprint'}</Button>
        {current && ready && <Button size="sm" variant="secondary" disabled={busy} onClick={() => setConfirm('revoke')}>Revoke connection</Button>}
        {!ready && error && <Button size="sm" variant="secondary" onClick={() => void load()}>Retry status check</Button>}
      </div>
      {message && <p className="text-sm" role="status">{message}</p>}
      {error && <p className="text-sm" role="alert">{error}</p>}
      <p className={cn('text-xs', getSecondaryTextColor())}>Lead routing still follows the main-site rotation. Returning leads with an unavailable owner require staff follow-up.</p>
      <Modal isOpen={!!confirm} onClose={() => !busy && setConfirm(null)} title={confirm === 'revoke' ? 'Revoke WordPress connection' : 'Approve WordPress connection'}>
        <p className="text-sm">
          {confirm === 'revoke'
            ? 'This stops future submissions using the approved WordPress key.'
            : `Allow the server key matching this fingerprint to submit WhatsApp enquiries for page 15047. ${current ? 'The previous key will stop working.' : ''}`}
        </p>
        <div className="mt-4 flex flex-wrap justify-end gap-2">
          <Button variant="secondary" disabled={busy} onClick={() => setConfirm(null)}>Cancel</Button>
          <Button variant={confirm === 'revoke' ? 'danger' : 'primary'} disabled={busy} onClick={() => void save()}>
            {busy ? 'Saving…' : confirm === 'revoke' ? 'Revoke' : 'Approve'}
          </Button>
        </div>
      </Modal>
    </Card>
  );
}
