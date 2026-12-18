import webpush from 'web-push';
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
    return { exp:claims.exp, actor_id: String(claims.app_user_id), actor_version: claims.session_version };
  } catch { return null; }
}

const pushHosts = new Set(['fcm.googleapis.com','updates.push.services.mozilla.com','web.push.apple.com']);
function validSubscription(s:any) {
  try {
    const url=new URL(s.endpoint);
    return url.protocol==='https:' && !url.port && !url.username && !url.password &&
      pushHosts.has(url.hostname) && url.href===s.endpoint && s.endpoint.length<1500 &&
      /^[a-zA-Z0-9_-]{87}$/.test(s.keys.p256dh) && /^[a-zA-Z0-9_-]{22}$/.test(s.keys.auth);
  } catch {return false;}
}

async function database(path:string, method='GET', data?:any) {
  const key=process.env.SUPABASE_SERVICE_ROLE_KEY!;
  const response=await fetch(process.env.SUPABASE_URL+'/rest/v1/'+path,{
    method,signal:AbortSignal.timeout(4500),
    headers:{apikey:key,Authorization:'Bearer '+key,'Content-Type':'application/json',Prefer:'resolution=merge-duplicates'},
    body:data?JSON.stringify(data):undefined,
  });
  if(!response.ok) throw new Error('Device registration unavailable');
  return method==='GET'?response.json():null;
}
const vapid=()=>JSON.parse(process.env.RECEIPT_PUSH_KEYS||'{}');
async function devices(res:any,actor:any,body:any) {
  try {
    const user=await database('users?select=id&'+new URLSearchParams({id:'eq.'+actor.actor_id,session_version:'eq.'+actor.actor_version}));
    if(!user.length)return res.status(401).json({error:'Sign in again.'});
    const publicKey=vapid().publicKey;
    if(!publicKey)throw Error();
    if(body.action==='pushKey')return res.json({publicKey});
    const s=body.subscription;
    if(!validSubscription(s))return res.status(400).json({error:'Use Chrome on Android to enable alerts.'});
    if(body.action==='subscribe'){
      await database('receipt_push_devices','POST',{endpoint:s.endpoint,keys:s.keys,user_id:actor.actor_id,
        session_version:actor.actor_version,expires_at:new Date(actor.exp*1000).toISOString()});
    }else{
      await database('receipt_push_devices?'+new URLSearchParams({user_id:'eq.'+actor.actor_id,endpoint:'eq.'+s.endpoint}),'DELETE');
    }
    return res.json({ok:true});
  }catch{return res.status(503).json({error:'Could not set up alerts. Please retry.'});}
}

async function notifyReceipt(d:any) {
  const pending=d.status==='pending';
  const query=new URLSearchParams({select:'endpoint,keys,session_version,users!inner(id,role,session_version)',expires_at:'gt.'+new Date().toISOString()});
  if(!pending)query.set('user_id','eq.'+d.requester_id);
  const rows=await database('receipt_push_devices?'+query);
  const devices=rows.filter((r:any)=>r.users.session_version===r.session_version && validSubscription(r) &&
    (pending ? r.users.role==='admin' || (r.users.role==='finance' && r.users.id==='fim6wqplz') : r.users.id===d.requester_id));
  const payload=JSON.stringify({id:d.id,status:d.status,title:pending?'Receipt approval requested':d.status==='issued'?'Receipt approved':'Receipt request rejected',
    body:pending?d.requested_by+' requested a payment receipt. Tap to review.':'Tap to view your request in Approvals.'});
  await Promise.allSettled(devices.map(async(r:any)=>{
    try{
      await webpush.sendNotification({endpoint:r.endpoint,keys:r.keys},payload,{
        TTL:3600,timeout:5000,urgency:'high',vapidDetails:{subject:'mailto:ceo@thetourismexperts.com',...vapid()}});
    }catch(e:any){
      if([404,410].includes(e.statusCode))await database('receipt_push_devices?'+new URLSearchParams({endpoint:'eq.'+r.endpoint}),'DELETE');
      else console.warn('Receipt push failed',e.statusCode);
    }
  }));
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
    if (['pushKey','subscribe','unsubscribe'].includes(b?.action)) return devices(res,actor,b);
    if (!b || (b.docType && b.docType !== 'receipt') ||
        !['preview','request','issue','approve','reject','cancel'].includes(b.action)) {
      return res.status(400).json({ error: 'Choose a payment receipt action.' });
    }
    payload = { action: b.action, paymentId: b.paymentId, snapshot: b.snapshot, id: b.id, reason: b.reason };
  } else return res.status(405).end();
  try {
    const response = await fetch(url + '/rest/v1/rpc/payment_receipts', {
      method: 'POST', headers: { apikey: key, Authorization: 'Bearer ' + key, 'Content-Type': 'application/json' },
      body: JSON.stringify({ actor_id:actor.actor_id, actor_version:actor.actor_version, payload }),
    });
    const data = await response.json();
    if (response.ok) {
      if (['request','approve','reject'].includes(payload.action)) {
        await notifyReceipt(data.document).catch(()=>console.warn('Receipt push unavailable'));
      }
      return res.status(200).json(data);
    }
    if (data.code === '28000') return res.status(401).json({ error: 'Please sign in again.' });
    if (data.code === '42501') return res.status(403).json({ error: 'You cannot perform this action.' });
    if (data.code === 'P0001') return res.status(409).json({ error: data.message });
    if (data.code === '23505') return res.status(409).json({ error: 'Already processed. Refresh receipts.' });
    console.error('Receipt procedure failed', data.code);
  } catch { /* No database details or customer data in browser errors. */ }
  return res.status(503).json({ error: 'Could not confirm receipt status. Refresh before retrying.' });
}
