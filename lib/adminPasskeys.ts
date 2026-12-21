import { startAuthentication, startRegistration } from '@simplewebauthn/browser';
import { staffAuthorization } from './supabase';
import { fetchWithTimeout } from './fetchWithTimeout';

export function supportsPasskeys(){
  return window.isSecureContext && !!window.PublicKeyCredential && !!navigator.credentials &&
    !/; wv\)/.test(navigator.userAgent);
}
export function keyError(error:unknown){
  if(error instanceof Error){
    if(error.name==='InvalidStateError')return 'A passkey is already saved in this password manager.';
    if(error.name==='NotAllowedError'||error.name==='AbortError')return 'Passkey request cancelled or unavailable. You can still use your password.';
    if(error instanceof KeyRequestError)return error.message;
  }
  return 'Could not use a passkey. Check your device settings or use your password.';
}
class KeyRequestError extends Error {}
export async function keyRequest(action:string,data:Record<string,unknown>={}){
  const result=await fetchWithTimeout('/api/login',{
    method:'POST',headers:{'Content-Type':'application/json',...staffAuthorization()},
    body:JSON.stringify({...data,action:'passkey.'+action})
  },20000);
  const json=await result.json();
  if(!result.ok) throw new KeyRequestError(json.error||'Please sign in with your password.');
  return json;
}
export async function authenticateAdmin(localOnly=false){
  const optionsJSON=await keyRequest('start',{localOnly});
  if(optionsJSON.unavailable)return null;
  if(localOnly)optionsJSON.hints=['client-device'];
  const response=await startAuthentication({optionsJSON});
  return keyRequest('finish',{response,challenge:optionsJSON.challenge});
}
export async function registerAdminKey(label:string,password:string){
  const optionsJSON=await keyRequest('register',{password});
  const response=await startRegistration({optionsJSON});
  return keyRequest('save',{label,response,challenge:optionsJSON.challenge});
}
