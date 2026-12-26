import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createHmac} from 'node:crypto';

test('SOU public adapter requires a confirmed assignment and never trusts request host',async()=>{
 process.env.SUPABASE_URL='https://db.fixture';process.env.SUPABASE_SERVICE_ROLE_KEY='fixture-service';process.env.WEBSITE_LEADS_WEBHOOK_SECRET='fixture-web';
 const {default:handler}=await import('../api/soubooking-lead.ts');
 const original=globalThis.fetch;const calls=[];let malformed=false;
 globalThis.fetch=async(url,init)=>{calls.push([url,JSON.parse(init.body)]);if(url.includes('rate_limit'))return Response.json({allowed:true});
 assert.equal(url,'https://ttecrm.vercel.app/api/leads');assert.equal(init.redirect,'error');assert.equal(init.headers.Authorization,'Bearer fixture-web');
 return Response.json(malformed?{ok:true,leadId:'test'}:{ok:true,leadId:'test',created:true,assignment:{kind:'employee',whatsappNumber:'919999999991'}});};
 const send=async(body,origin='https://soubooking.in')=>{let out;await handler({method:'POST',headers:{origin,host:'attacker.invalid'},body},{setHeader(){},status(s){this.s=s;return this;},json(j){out={s:this.s,j};}});return out;};
 const data={name:'Fixture',phone:'9999999991',routing:true,requestId:'fixture-1'};
 try{
 assert.equal((await send({...data,requestId:''})).s,400);assert.equal(calls.length,0);
 assert.equal((await send({...data,phone:'19999999991'})).s,400);
 assert.equal((await send(data,'https://attacker.invalid')).s,403);
 assert.equal((await send(data)).j.assignment.whatsappNumber,'919999999991');
 assert.equal(calls.at(-1)[1].website,'soubooking.in');assert.equal(calls.at(-1)[1].requestId,'fixture-1');
 malformed=true;assert.equal((await send(data)).s,502);
 }finally{globalThis.fetch=original;}
});

test('SOU uses separate RPC and admin copy checks current role/session',async()=>{
 process.env.SUPABASE_URL='https://db.fixture';process.env.SUPABASE_SERVICE_ROLE_KEY='fixture-service';process.env.WEBSITE_LEADS_WEBHOOK_SECRET='fixture-web';process.env.LEADS_WEBHOOK_SECRET='fixture-tickets';process.env.SUPABASE_JWT_SECRET='fixture-jwt';process.env.TICKETS_WHATSAPP_DESTINATIONS='{"staff":"919999999991"}';
 const {default:handler}=await import('../api/leads.ts');const original=globalThis.fetch;const calls=[];let role='admin';let version=1;
 globalThis.fetch=async(url,init)=>{calls.push(String(url));if(url.includes('/users?'))return Response.json([{role,session_version:version}]);if(url.includes('/rpc/'))return Response.json({ok:true,leadId:'fixture',assignment:{kind:'shared',whatsappNumber:'919328413439'}});assert.fail('Unexpected DB operation');};
 const send=async(body,auth='Bearer fixture-web')=>{let out;await handler({method:'POST',headers:{authorization:auth},query:{},body},{setHeader(){},status(s){this.s=s;return this;},json(j){out={s:this.s,j};}});return out;};
 const head=Buffer.from(JSON.stringify({alg:'HS256'})).toString('base64url');const body=Buffer.from(JSON.stringify({app_user_id:'admin',app_role:'admin',session_version:1,exp:Math.floor(Date.now()/1000)+60})).toString('base64url');const token=`${head}.${body}.`+createHmac('sha256','fixture-jwt').update(`${head}.${body}`).digest('base64url');
 try{
 assert.equal((await send({name:'Fixture',phone:'+919999999991',website:'soubooking.in',source:'soubooking_whatsapp_click',requestId:'fixture-2'})).s,200);
 assert.match(calls.at(-1),/rpc\/crm_route_sou_whatsapp$/);
 assert.equal((await send({action:'copy_sou_tickets_team'})).s,401);
 assert.equal((await send({action:'copy_sou_tickets_team'},'Bearer '+token)).s,200);assert.match(calls.at(-1),/crm_copy_tickets_team_to_sou$/);
 role='agent';assert.equal((await send({action:'copy_sou_tickets_team'},'Bearer '+token)).s,403);
 version=2;assert.equal((await send({action:'copy_sou_tickets_team'},'Bearer '+token)).s,401);
 }finally{globalThis.fetch=original;}
});
