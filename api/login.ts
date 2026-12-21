// ============================================================
// Vercel Serverless Function — passcode login
// POST /api/login { passcode, accountName? } → { user, token }
//
// Verifies the passcode against the `users` table server-side (service role),
// then mints a Supabase-compatible HS256 session token signed with the project's
// legacy JWT secret (role=authenticated), so the client can talk to the DB under
// RLS. The passcode and JWT secret never reach the browser.
// ============================================================

import crypto from 'crypto';

const SUPABASE_URL = process.env.SUPABASE_URL || '';
const SUPABASE_SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || '';
const JWT_SECRET = process.env.SUPABASE_JWT_SECRET || '';
const SESSION_DAYS = 30;

function verifyAdminSession(header: string | undefined, secret: string) {
  try {
    if (!secret || !/^Bearer /i.test(header || '')) return null;
    const parts = header!.slice(7).trim().split('.');
    if (parts.length !== 3) return null;
    const [head, body, signature] = parts;
    if (JSON.parse(Buffer.from(head, 'base64url').toString()).alg !== 'HS256') return null;
    const expected = crypto.createHmac('sha256', secret).update(`${head}.${body}`).digest();
    const received = Buffer.from(signature, 'base64url');
    if (received.length !== expected.length || !crypto.timingSafeEqual(received, expected)) return null;
    const claims = JSON.parse(Buffer.from(body, 'base64url').toString());
    if (!Number.isFinite(claims.exp) || claims.exp * 1000 <= Date.now() || !claims.app_user_id || claims.app_role !== 'admin' || !Number.isInteger(claims.session_version)) return null;
    return { id: String(claims.app_user_id), version: claims.session_version };
  } catch { return null; }
}

function corsOrigin(origin: string): string | null {
  if (!origin) return null;
  if (origin === 'https://ttecrm.vercel.app') return origin;
  if (/^https:\/\/[a-z0-9-]+-avnishs-projects-[a-z0-9]+\.vercel\.app$/.test(origin)) return origin;
  if (/^http:\/\/localhost(:\d+)?$/.test(origin)) return origin;
  return null;
}

const b64url = (buf: Buffer | string) =>
  (Buffer.isBuffer(buf) ? buf : Buffer.from(buf))
    .toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

function mintToken(user: { id: string; name: string; role: string; session_version: number }): string {
  const now = Math.floor(Date.now() / 1000);
  const header = { alg: 'HS256', typ: 'JWT' };
  const payload = {
    aud: 'authenticated',
    role: 'authenticated',     // PostgREST maps this to the "authenticated" Postgres role (satisfies RLS)
    iss: 'supabase',
    sub: String(user.id),
    iat: now,
    exp: now + SESSION_DAYS * 24 * 60 * 60,
    // custom claims the app reads
    app_user_id: String(user.id),
    name: user.name,
    app_role: user.role,       // 'admin' | 'agent'
    session_version: user.session_version, // bumping this on the user row instantly invalidates this token everywhere
  };
  const data = `${b64url(JSON.stringify(header))}.${b64url(JSON.stringify(payload))}`;
  const sig = b64url(crypto.createHmac('sha256', JWT_SECRET).update(data).digest());
  return `${data}.${sig}`;
}

async function passkeyRequest(req:any,res:any,body:any) {
  // Never derive a trusted origin from a request header or a wildcard preview.
  const rpID = process.env.VERCEL_ENV === 'production' ? 'ttecrm.vercel.app'
    : process.env.VERCEL_ENV === 'preview' ? 'ttecrm-voyage-trial.vercel.app' : 'localhost';
  const origin = rpID === 'localhost' ? 'http://localhost:3187' : 'https://'+rpID;
  const reject = (error='Passkey verification failed. Try again or use your password.',status=403) =>
    res.status(status).json({error});
  if(req.headers.origin!==origin || req.headers.host!==new URL(origin).host ||
      !/^application\/json\b/i.test(req.headers['content-type']||'')) return reject('Open the CRM on its registered website.');
  const {action,response,challenge}=body;
  const registering=action==='passkey.register'||action==='passkey.save';
  const managing=registering||action==='passkey.list'||action==='passkey.remove';
  if(!managing && action!=='passkey.start' && action!=='passkey.finish')return reject();
  const session=managing ? verifyAdminSession(req.headers.authorization,JWT_SECRET) : null;
  if(managing&&!session)return reject('Sign in again as Admin.');
  const db=async(path:string,method='GET',data?:unknown)=>{
    const r=await fetch(SUPABASE_URL+'/rest/v1/'+path,{
      method,headers:{apikey:SUPABASE_SERVICE_KEY,Authorization:'Bearer '+SUPABASE_SERVICE_KEY,
        'Content-Type':'application/json',Prefer:'return=representation'},
      body:data?JSON.stringify(data):undefined,signal:AbortSignal.timeout(8000)
    });
    if(!r.ok)throw new Error('Passkey storage unavailable');
    return await r.json();
  };
  const requirePassword=action==='passkey.register'||action==='passkey.remove';
  const admins=await db('users?name=eq.Admin&role=eq.admin&select=id,name,role,session_version'+(requirePassword?',passcode':'')+'&limit=2');
  const admin=admins[0];
  if(admins.length!==1||!admin?.id||!Number.isInteger(admin.session_version)||
    (session&&(session.id!==admin.id||session.version!==admin.session_version)))return reject();
  if(requirePassword){
    if(!body.password||typeof body.password!=='string'||admin.passcode!==body.password)
      return reject('Enter your current Admin password.');
    delete admin.passcode;
  }
  const scope='user_id=eq.'+encodeURIComponent(admin.id)+'&rp=eq.'+rpID;
  const table='crm_admin_keys?'+scope;
  if(action==='passkey.list')return res.status(200).json({keys:await db(table+'&select=id,label,created_at,last_used&order=created_at.desc')});
  if(action==='passkey.remove'){
    if(typeof body.id!=='string'||!/^[a-f0-9-]{36}$/.test(body.id))return reject();
    const removed=await db(table+'&id=eq.'+body.id+'&select=id','DELETE');
    if(!removed.length)return reject('Passkey already removed.');
    return res.status(200).json({removed:true});
  }
  const webauthn=await import('@simplewebauthn/server');
  const binding=crypto.createHash('sha256').update(JSON.stringify([admin.id,admin.session_version,
    registering?req.headers.authorization:'signin'])).digest('hex');
  const handle=crypto.createHash('sha256').update('tte-admin:'+admin.id).digest();
  if(action==='passkey.start'||action==='passkey.register'){
    // Admin is a named profile. Restrict the automatic prompt to its platform
    // credentials so a single saved passkey can bypass the account chooser.
    const localOnly=!registering && body.localOnly===true;
    const known=localOnly?await db(table+'&select=credential_id'):null;
    if(localOnly&&!known.length)return res.status(200).json({unavailable:true});
    const options=registering?await webauthn.generateRegistrationOptions({
      rpID,rpName:'The Tourism Experts',userID:new Uint8Array(handle),userName:'Admin',userDisplayName:'Avnish · Admin',
      attestationType:'none',timeout:90000,authenticatorSelection:{residentKey:'required',userVerification:'required',authenticatorAttachment:'platform'},
      excludeCredentials:(await db(table+'&select=credential_id')).map((row:any)=>({id:row.credential_id}))
    }):await webauthn.generateAuthenticationOptions({
      rpID,timeout:localOnly?30000:90000,userVerification:'required',
      allowCredentials:known?.map((row:{credential_id:string})=>({id:row.credential_id,transports:['internal']}))
    });
    await db('crm_key_challenges?expires_at=lte.'+new Date().toISOString()+'&select=expires_at','DELETE');
    await db('crm_key_challenges','POST',{rp:rpID,binding,challenge:options.challenge});
    return res.status(200).json(options);
  }
  if(typeof challenge!=='string'||!/^[a-zA-Z0-9_-]{32,128}$/.test(challenge)||
      typeof response?.id!=='string'||!/^[a-zA-Z0-9_-]{1,2048}$/.test(response.id))return reject();
  // Only one concurrent request can consume a live, session-bound challenge.
  const consumed=await db('crm_key_challenges?challenge=eq.'+challenge+'&binding=eq.'+binding+
    '&rp=eq.'+rpID+'&expires_at=gt.'+new Date().toISOString(),'DELETE');
  if(consumed.length!==1)return reject('This request expired. Please try again.');
  const expected={expectedChallenge:challenge,expectedRPID:rpID,expectedOrigin:origin,requireUserVerification:true};
  if(registering){
    const label=typeof body.label==='string'?body.label.trim().slice(0,48):'';
    if(!label)return reject('Enter a name for this passkey.');
    const result=await webauthn.verifyRegistrationResponse({...expected,response}).catch(()=>null);
    if(!result?.verified||!result.registrationInfo?.userVerified)return reject();
    const key=result.registrationInfo.credential;
    await db('crm_admin_keys','POST',{rp:rpID,user_id:admin.id,label,credential_id:key.id,
      public_key:b64url(Buffer.from(key.publicKey)),signature_count:key.counter});
    return res.status(200).json({registered:true});
  }
  const [row]=await db(table+'&credential_id=eq.'+response.id);
  // With an explicit allow list, authenticators may omit the user handle.
  // The credential lookup above is always scoped to this Admin and RP.
  const returnedHandle=response.response?.userHandle;
  if(!row||(returnedHandle!=null&&returnedHandle!==b64url(handle)))return reject();
  const result=await webauthn.verifyAuthenticationResponse({...expected,response,credential:{
    id:row.credential_id,publicKey:new Uint8Array(Buffer.from(row.public_key,'base64url')),counter:row.signature_count
  }}).catch(()=>null);
  if(!result?.verified||!result.authenticationInfo.userVerified)return reject();
  const updated=await db(table+'&id=eq.'+row.id+'&signature_count=eq.'+row.signature_count+'&select=id','PATCH',
    {signature_count:result.authenticationInfo.newCounter,last_used:new Date().toISOString()});
  if(updated.length!==1)return reject();
  return res.status(200).json({user:{id:admin.id,name:admin.name,role:admin.role},token:mintToken(admin)});
}

export default async function handler(req: any, res: any) {
  const allowed = corsOrigin(req.headers?.origin || '');
  if (allowed) res.setHeader('Access-Control-Allow-Origin', allowed);
  res.setHeader('Vary', 'Origin');
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Access-Control-Allow-Methods', 'POST,OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  if (req.method === 'OPTIONS') return res.status(200).end();
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed.' });

  if (!SUPABASE_URL || !SUPABASE_SERVICE_KEY || !JWT_SECRET) {
    return res.status(500).json({ error: 'Auth is not configured on the server.' });
  }

  try {
    const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : req.body || {};
    if (typeof body.action==='string' && body.action.startsWith('passkey.')) {
      try { return await passkeyRequest(req,res,body); }
      catch { return res.status(503).json({error:'Passkeys are temporarily unavailable. Use your password.'}); }
    }
    if (body.action === 'reveal_employee_passcode') {
      const session = verifyAdminSession(req.headers?.authorization, JWT_SECRET);
      if (!session) return res.status(401).json({ error: 'Sign in again to view a passcode.' });
      const id = typeof body.employeeId === 'string' ? body.employeeId : '';
      if (!/^[A-Za-z0-9_-]{1,80}$/.test(id)) return res.status(400).json({ error: 'Invalid employee.' });
      const headers = { apikey: SUPABASE_SERVICE_KEY, Authorization: `Bearer ${SUPABASE_SERVICE_KEY}` };
      const actorResponse = await fetch(`${SUPABASE_URL}/rest/v1/users?id=eq.${encodeURIComponent(session.id)}&select=role,session_version&limit=1`, { headers });
      if (!actorResponse.ok) return res.status(503).json({ error: 'Could not check your access.' });
      const [actor] = await actorResponse.json();
      if (actor?.role !== 'admin' || Number(actor.session_version) !== session.version) {
        return res.status(403).json({ error: 'Only an administrator can view passcodes.' });
      }
      const employeeResponse = await fetch(`${SUPABASE_URL}/rest/v1/users?id=eq.${encodeURIComponent(id)}&select=passcode&limit=1`, { headers });
      if (!employeeResponse.ok) return res.status(503).json({ error: 'Could not load the passcode.' });
      const [employee] = await employeeResponse.json();
      if (!employee) return res.status(404).json({ error: 'Employee not found.' });
      return res.status(200).json({ passcode: employee.passcode });
    }

    const passcode = String(body.passcode || '');
    if (!passcode) return res.status(400).json({ error: 'Passcode required.' });
    const accountName = typeof body.accountName === 'string' ? body.accountName.trim().toLowerCase() : '';
    if (body.accountName !== undefined && (!accountName || accountName.length > 120)) {
      return res.status(400).json({ error: 'Invalid sign-in details.' });
    }

    // Look up the passcode server-side (service role bypasses RLS).
    const url = `${SUPABASE_URL}/rest/v1/users?select=id,name,role,session_version&passcode=eq.${encodeURIComponent(passcode)}`;
    const r = await fetch(url, {
      headers: { apikey: SUPABASE_SERVICE_KEY, Authorization: `Bearer ${SUPABASE_SERVICE_KEY}` },
    });
    const rows = await r.json();
    const matches = Array.isArray(rows) ? rows : [];
    const match = accountName
      ? matches.find(row => typeof row.name === 'string' && row.name.trim().toLowerCase() === accountName)
      : matches[0];
    if (!match) return res.status(401).json({ error: 'Invalid passcode.' });

    const user = { id: match.id, name: match.name, role: match.role };
    const token = mintToken({ ...user, session_version: Number(match.session_version) || 1 });
    return res.status(200).json({ user, token });
  } catch (e: any) {
    return res.status(500).json({ error: e?.message || 'Server error' });
  }
}
