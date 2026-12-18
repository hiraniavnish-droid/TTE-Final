import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import webpush from 'web-push';
import handler from '../api/documents.ts';
test('receipt push targets reviewers or requester and excludes stale devices',async t=>{
  process.env.SUPABASE_URL='https://example.invalid';
  process.env.SUPABASE_SERVICE_ROLE_KEY='test';
  process.env.SUPABASE_JWT_SECRET='test';
  process.env.RECEIPT_PUSH_KEYS=JSON.stringify(webpush.generateVAPIDKeys());
  const enc=o=>Buffer.from(JSON.stringify(o)).toString('base64url');
  const jwt=enc({alg:'HS256'})+'.'+enc({app_user_id:'staff',session_version:1,exp:Date.now()/1000+300});
  const authorization='Bearer '+jwt+'.'+crypto.createHmac('sha256','test').update(jwt).digest('base64url');
  const rows=['1','fim6wqplz','staff','other','expired'].map((id,i)=>({
    endpoint:'https://fcm.googleapis.com/fcm/send/'+id,keys:{auth:'A'.repeat(22),p256dh:'A'.repeat(87)},
    session_version:1,users:{id,role:['admin','finance','agent','finance','admin'][i],session_version:i===4?2:1}
  }));
  let sent=[];
  t.mock.method(webpush,'sendNotification',async s=>sent.push(s.endpoint.split('/').pop()));
  t.mock.method(globalThis,'fetch',async(url,opt)=>url.includes('/rpc/')?Response.json({document:{
    status:{request:'pending',approve:'issued',reject:'rejected',issue:'issued'}[JSON.parse(opt.body).payload.action],requester_id:'staff',id:'test'
  }}):Response.json(rows));
  for(const [action,expected] of Object.entries({request:['1','fim6wqplz'],approve:['staff'],reject:['staff'],issue:[]})){
    sent=[];
    await handler({headers:{authorization},method:'POST',body:{action}},{setHeader(){},status(n){assert.equal(n,200);return this},json(){}});
    assert.deepEqual(sent,expected);
  }
});
