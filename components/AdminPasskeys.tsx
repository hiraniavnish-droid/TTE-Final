import React,{useEffect,useState} from 'react';
import {Fingerprint, KeyRound, Plus, Trash2} from 'lucide-react';
import {keyRequest,keyError,registerAdminKey,supportsPasskeys} from '../lib/adminPasskeys';
import {Button} from './ui/Button';
import {Modal} from './ui/Modal';
import './admin-passkeys.css';

interface SavedKey{id:string;label:string;created_at:string;last_used:string|null}
const date=(s:string)=>new Date(s).toLocaleDateString('en-IN',{day:'numeric',month:'short',year:'numeric'});
export function AdminPasskeys(){
  const [keys,setKeys]=useState<SavedKey[]|null>(null);
  const [edit,setEdit]=useState<SavedKey|'new'|null>(null);
  const [busy,setBusy]=useState(false);
  const [msg,setMsg]=useState('');
  const [error,setError]=useState('');
  const [label,setLabel]=useState('');
  const [password,setPassword]=useState('');
  async function refresh(){
    try{setKeys((await keyRequest('list')).keys)}
    catch(e){setMsg(keyError(e));setKeys(null)}
  }
  useEffect(()=>{void refresh()},[]);
  function open(key:typeof edit){
    setEdit(key);setError('');setPassword('');
    setLabel(/Android/.test(navigator.userAgent)?'Samsung phone':/Macintosh/.test(navigator.userAgent)?'Mac':'My device');
  }
  async function submit(e:React.FormEvent){
    e.preventDefault();
    if(!edit||busy||!password)return;
    setBusy(true);setError('');
    try{
      if(edit==='new')await registerAdminKey(label.trim(),password);
      else await keyRequest('remove',{id:edit.id,password});
      setMsg(edit==='new'?'Passkey added. You can now use it at sign-in.':'Passkey removed. Existing sessions stay signed in.');
      open(null);await refresh();
    }catch(e){setError(keyError(e))}
    finally{setBusy(false);setPassword('')}
  }
  return <section className="key-settings">
    <header><Fingerprint size={34}/><div><h2>Admin passkeys</h2><p>{location.hostname}</p></div>
    <Button disabled={!supportsPasskeys()||!keys||busy} onClick={()=>open('new')}><Plus size={16}/>Add passkey</Button></header>
    <p>Use Touch ID, your fingerprint or your device screen lock. Your biometric data stays on your device. Your CRM password still works.</p>
    {location.hostname!=='ttecrm.vercel.app'&&<p><strong>Preview only.</strong> When this goes live, add a separate passkey on the live website.</p>}
    {!supportsPasskeys()&&<p>Open this site in Safari or Chrome to add a passkey.</p>}
    {msg&&<p role="status">{msg}</p>}
    {!keys&&msg&&<Button onClick={refresh}>Retry</Button>}
    {keys?.length===0&&<p>No passkeys yet. Add one on your Mac or Samsung phone.</p>}
    {keys?.map(k=><article key={k.id}><KeyRound size={18}/><div><strong>{k.label}</strong>
      <p>Added {date(k.created_at)} · {k.last_used?'Last used '+date(k.last_used):'Not used yet'}</p></div>
      <button aria-label={'Remove '+k.label} onClick={()=>open(k)}><Trash2 size={17}/> Remove</button></article>)}
    <Modal isOpen={!!edit} onClose={()=>{if(!busy)open(null)}} title={edit==='new'?'Add Admin passkey':'Remove passkey'}>
      <form className="key-form" onSubmit={submit}>
        {edit==='new'?<label>Passkey name<input autoFocus required maxLength={48} value={label} onChange={e=>setLabel(e.target.value)}/></label>:
          <p>Remove <strong>{edit?.label}</strong> from this CRM? All synced copies of this passkey will stop working here. Your password and other passkeys will still work.</p>}
        <label>Current Admin password<input type="password" autoComplete="current-password" required value={password} onChange={e=>setPassword(e.target.value)}/></label>
        {error&&<p role="alert">{error}</p>}
        <Button type="submit" disabled={busy||!password||(edit==='new'&&!label.trim())}>{busy?'Please wait…':edit==='new'?'Create passkey':'Remove passkey'}</Button>
      </form>
    </Modal>
  </section>
}
