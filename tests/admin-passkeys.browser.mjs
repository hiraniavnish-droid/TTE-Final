import {createRequire} from 'node:module';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
// Start npm run preview:ui after npm run build:ui-preview. Requires Chrome and Playwright.
const {chromium}=createRequire(import.meta.url)('playwright');
Object.assign(process.env,{SUPABASE_URL:'https://fixture.invalid',SUPABASE_SERVICE_ROLE_KEY:'fixture',SUPABASE_JWT_SECRET:crypto.randomUUID(),VERCEL_ENV:'development'});
const {default:handler}=await import('../api/login.ts');
const db={users:[{id:'00000000-0000-4000-8000-000000000001',role:'admin',name:'Admin',session_version:1,passcode:'preview'}],crm_admin_keys:[],crm_key_challenges:[]};

global.fetch=async (u,opt={})=>{
  assert.ok(String(u).startsWith('https://fixture.invalid/'));
  const url=new URL(u),table=url.pathname.split('/').pop(),rows=db[table];
  let hit=rows.filter(row=>[...url.searchParams].every(([k,v])=>v.startsWith('eq.')?String(row[k])===v.slice(3):v.startsWith('lte.')?row[k]<=v.slice(4):v.startsWith('gt.')?row[k]>v.slice(3):true));
  if(opt.method==='POST'){hit=[{id:crypto.randomUUID(),expires_at:new Date(Date.now()+180000).toISOString(),created_at:new Date().toISOString(),...JSON.parse(opt.body)}];rows.push(...hit)}
  if(opt.method==='DELETE')db[table]=rows.filter(row=>!hit.includes(row));
  if(opt.method==='PATCH')hit.forEach(row=>Object.assign(row,JSON.parse(opt.body)));
  return Response.json(hit);
};
const origin='http://localhost:3187';
async function api(body,authorization,site=origin){
  let status=0,result;
  await handler({method:'POST',headers:{host:'localhost:3187',origin:site,'content-type':'application/json',authorization},body},{setHeader(){},status(n){status=n;return this},json(v){result=v}});
  return {status,json:result};
}
assert.equal((await api({action:'passkey.list'})).status,403);
assert.equal((await api({action:'passkey.start'},null,'https://other.invalid')).status,403);
const browser=await chromium.launch({channel:'chrome',headless:true});
try{
const page=await browser.newPage({viewport:{width:1366,height:860}});
page.setDefaultTimeout(7500);
page.on('pageerror',e=>console.log('page error',e.message));
const cdp=await page.context().newCDPSession(page);
await cdp.send('WebAuthn.enable');
await cdp.send('WebAuthn.addVirtualAuthenticator',{options:{protocol:'ctap2',transport:'internal',hasResidentKey:true,hasUserVerification:true,isUserVerified:true,automaticPresenceSimulation:true}});
let last;
await page.route('**/api/login',async r=>{
 const request=r.request(),body=request.postDataJSON();
 if(body.action==='passkey.finish')last=body;
 const response=await api(body,request.headers().authorization);
 console.log(body.action||'password',response.status,response.json.error||'');
 await r.fulfill(response)
});
await page.goto(origin);
await page.locator('.entry-profile').nth(1).click();
assert.equal(await page.locator('.entry-passkey').count(),0);
await page.locator('.identity-back').click();
const click=name=>page.getByRole('button',{name,exact:true}).first().click();
await page.locator('.entry-profile').first().click();
await page.locator('#access-code').fill('preview');await click('Sign in');await page.waitForSelector('.crm-main');
async function settings(){await page.goto(origin+'/#/team-settings?section=passkeys');await page.waitForSelector('.key-settings')}
await settings();await click('Add passkey');
const password=page.getByLabel('Current Admin password');
await password.fill('wrong');await click('Create passkey');await page.getByText('Enter your current Admin password.').waitFor();
await password.fill('preview');await click('Create passkey');
await page.locator('.key-settings article').waitFor();

async function signOut(){await page.evaluate(()=>localStorage.clear());await page.reload();await page.locator('.entry-profile').first().click()}
await signOut();await click('Sign in with a passkey');await page.waitForSelector('.crm-main');
assert.equal((await api(last)).status,403);
await settings();await page.getByText(/Last used/).waitFor();
await page.locator('.key-settings article button').click();await password.fill('preview');await click('Remove passkey');
await page.getByText(/Passkey removed/).waitFor();assert.equal(db.crm_admin_keys.length,0);
await signOut();await click('Sign in with a passkey');await page.getByText(/Passkey verification failed/).waitFor();
console.log('PASS virtual registration, UV login, session, replay denial, revocation, revoked key denial')
}finally{await browser.close()}
