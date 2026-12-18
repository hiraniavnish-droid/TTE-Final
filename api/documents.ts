import crypto from 'node:crypto';

function session(header: string, secret: string) {
  try {
    const parts = header.replace(/^Bearer\s+/i, '').split('.');
    if (parts.length !== 3) return null;
    const [head, body, signature] = parts;
    const expected = crypto.createHmac('sha256', secret).update(head + '.' + body).digest();
    const received = Buffer.from(signature, 'base64url');
    if (received.length !== expected.length || !crypto.timingSafeEqual(received, expected)) return null;
    if (JSON.parse(Buffer.from(head, 'base64url').toString()).alg !== 'HS256') return null;
    const claims = JSON.parse(Buffer.from(body, 'base64url').toString());
    if (!Number.isFinite(claims.exp) || claims.exp * 1000 <= Date.now() ||
        !claims.app_user_id || !Number.isInteger(claims.session_version)) return null;
    return { actor_id: String(claims.app_user_id), actor_version: claims.session_version };
  } catch { return null; }
}

export default async function handler(req: any, res: any) {
  res.setHeader('Cache-Control', 'private, no-store');
  const { SUPABASE_URL: url, SUPABASE_SERVICE_ROLE_KEY: key, SUPABASE_JWT_SECRET: secret } = process.env;
  if (!url || !key || !secret) return res.status(503).json({ error: 'Receipts are unavailable.' });
  const actor = session(req.headers.authorization || '', secret);
  if (!actor) return res.status(401).json({ error: 'Please sign in again.' });
  let payload;
  if (req.method === 'GET') {
    payload = { action: 'list', leadId: req.query?.leadId };
  } else if (req.method === 'POST') {
    const b = req.body;
    if (!b || (b.docType && b.docType !== 'receipt') ||
        !['preview','request','issue','approve','reject','cancel'].includes(b.action)) {
      return res.status(400).json({ error: 'Choose a payment receipt action.' });
    }
    payload = { action: b.action, paymentId: b.paymentId, snapshot: b.snapshot, id: b.id, reason: b.reason };
  } else return res.status(405).end();
  try {
    const response = await fetch(url + '/rest/v1/rpc/payment_receipts', {
      method: 'POST', headers: { apikey: key, Authorization: 'Bearer ' + key, 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...actor, payload }),
    });
    const data = await response.json();
    if (response.ok) return res.status(200).json(data);
    if (data.code === '28000') return res.status(401).json({ error: 'Please sign in again.' });
    if (data.code === '42501') return res.status(403).json({ error: 'You cannot perform this action.' });
    if (data.code === 'P0001') return res.status(409).json({ error: data.message });
    if (data.code === '23505') return res.status(409).json({ error: 'Already processed. Refresh receipts.' });
    console.error('Receipt procedure failed', data.code);
  } catch { /* No database details or customer data in browser errors. */ }
  return res.status(503).json({ error: 'Could not confirm receipt status. Refresh before retrying.' });
}
