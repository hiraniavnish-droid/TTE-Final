import React,{useEffect,useState} from 'react';
import {Link} from 'react-router-dom';
import {ArrowUpRight,Check,Copy,History,MessageCircle,NotebookPen,Phone} from 'lucide-react';
import {useLeads} from '../contexts/LeadContext';
import {useAuth} from '../contexts/AuthContext';
import {LeadAvatar} from './ui/UserAvatar';
import {Modal} from './ui/Modal';
import {Button} from './ui/Button';
import {STATUS_COLUMNS} from '../constants';
import {generateId} from '../utils/helpers';
import type {Lead} from '../types';
import toast from 'react-hot-toast';

export function QuickButton({lead,label}:{lead:Lead;label?:string}){
  return <button title="Quick update" aria-label={'Quick update for '+lead.name} type="button" className="voy-quick"
    onPointerDown={e=>e.stopPropagation()} onKeyDown={e=>e.stopPropagation()}
    onClick={e=>{e.stopPropagation();window.dispatchEvent(new CustomEvent('voy:update',{detail:lead.id}));}}>
    <NotebookPen size={label?17:15}/>{label&&<span>{label}</span>}
  </button>
}
export function useRememberGuest(id?:string){
  const {user}=useAuth();
  useEffect(()=>{
    if(!id||!user)return;
    try{
      const key='voy:recent:'+user.id;
      const ids:string[]=JSON.parse(sessionStorage.getItem(key)||'[]');
      sessionStorage.setItem(key,JSON.stringify([id,...ids.filter(v=>v!==id)].slice(0,6)));
    }catch{}
  },[id,user?.id]);
}
export function ResumeGuests(){
  const {leads}=useLeads();
  const {user}=useAuth();
  let ids:string[]=[];
  try{ids=JSON.parse(sessionStorage.getItem('voy:recent:'+user?.id)||'[]')}catch{}
  const guests=ids.map(id=>leads.find(l=>l.id===id)).filter((l):l is Lead=>!!l);
  if(!guests.length)return null;
  return <nav aria-label="Recently opened guests" className="voy-resume"><span><History size={15}/>Resume</span>
    {guests.map(l=><Link key={l.id} to={'/leads/'+l.id}><LeadAvatar lead={l} size={26}/>{l.name}<small>{l.leadCode}</small></Link>)}</nav>;
}
export function QuickDesk(){
  const [id,select]=useState('');
  const {leads}=useLeads();
  const guest=leads.find(l=>l.id===id);
  useEffect(()=>{
    const show=(e:Event)=>select((e as CustomEvent).detail);
    window.addEventListener('voy:update',show);
    return ()=>window.removeEventListener('voy:update',show);
  },[]);
  return guest?<Editor key={id} lead={guest} close={()=>select('')}/>:null;
}
function Editor({lead,close,drafts}:{drafts?:Map<string,string>;key?:string;lead:Lead;close:()=>void}){
  useRememberGuest(drafts?undefined:lead.id);
  const {interactions,updateLeadStatus,addInteraction}=useLeads();
  const [note,setNote]=useState(drafts?.get(lead.id)||'');
  useEffect(()=>{if(note) drafts?.set(lead.id,note);else drafts?.delete(lead.id)},[note,lead.id,drafts]);
  const [busy,setBusy]=useState(false);
  const [saved,setSaved]=useState(false);
  const [error,setError]=useState('');
  const phone=lead.contact?.phone||'';
  const digits=phone.replace(/\D/g,'');
  const last=interactions.find(i=>i.leadId===lead.id && i.type==='Note');
  const leave=()=>!busy&&(!note.trim()||window.confirm('Discard the unsaved note?'));
  async function save(){
    if(!note.trim()||busy)return;
    setBusy(true);setError('');
    try{
      const ok=await addInteraction({id:generateId(),type:'Note',timestamp:new Date().toISOString(),content:note.trim(),leadId:lead.id});
      if(!ok)throw Error();
      if(drafts?.get(lead.id)===note)drafts.delete(lead.id);setNote('');setSaved(true);
    }catch{setError('Note not saved. Your draft is still here. Please retry.')}
    finally{setBusy(false)}
  }
  const content = (
    <div className="voy-editor">
      <header><LeadAvatar lead={lead} size={52}/><div><strong>{lead.name}</strong><small>{[lead.leadCode,lead.tripDetails.destination,lead.assignedTo].filter(Boolean).join(' · ')}</small></div>
      <Link aria-label="Open full lead" to={'/leads/'+lead.id} onClick={e=>leave()?close():e.preventDefault()}><ArrowUpRight size={19}/></Link></header>
      {digits&&<div className="voy-contact"><button onClick={async()=>{try{await navigator.clipboard.writeText(phone);toast.success('Number copied')}catch{toast.error('Copy unavailable')}}}><Copy size={14}/>{phone}</button>
      <a href={'tel:'+phone}><Phone size={15}/>Call</a><a target="_blank" rel="noreferrer" href={'https://wa.me/'+(digits.length===10?'91':'')+digits}><MessageCircle size={15}/>WhatsApp</a></div>}
      <b>Stage</b>
      <div className="voy-steps">{STATUS_COLUMNS.map(stage=><button key={stage} aria-pressed={lead.status===stage} disabled={busy||stage===lead.status}
        onClick={async()=>{setBusy(true);setError('');try{await updateLeadStatus(lead.id,stage,undefined,lead.status)}catch{setError('Stage could not be updated. Check the current lead and retry.')}finally{setBusy(false)}}}>
        {stage===lead.status&&<Check size={14}/>}{stage}</button>)}</div>
      {last&&<details><summary>Latest note · {last.content.slice(0,46)}{last.content.length>46?'…':''}</summary><p>{last.content}</p></details>}
      <label htmlFor="voy-note">Add a note</label>
      <textarea id="voy-note" rows={3} disabled={busy} value={note} placeholder="What happened with this enquiry?" onChange={e=>{setSaved(false);setNote(e.target.value)}} onKeyDown={e=>{if((e.metaKey||e.ctrlKey)&&e.key==='Enter')save()}}/>
      <div className="voy-options">{['No answer','Call back requested','Quote shared'].map(t=><button key={t} disabled={busy} onClick={()=>{setSaved(false);setNote(v=>v?v+' · '+t:t)}}>{t}</button>)}</div>
      {error&&<p role="alert">{error}</p>}
      <footer><span aria-live="polite">{saved?<><Check size={16}/>Note saved</>:busy?'Saving…':''}</span>{drafts?<Link to={'/leads/'+lead.id}>Full lead <ArrowUpRight size={14}/></Link>:<Button variant="secondary" disabled={busy} onClick={()=>{if(leave())close()}}>Done</Button>}<Button disabled={busy||!note.trim()} onClick={save}>Save note</Button></footer>
    </div>);
  return drafts?content:<Modal isOpen title="Quick update" onClose={()=>{if(leave())close()}}>{content}</Modal>
}

export function AgentInbox({items,drafts}:{items:Lead[];drafts:Map<string,string>}){
  const [id,select]=useState('');
  const [limit,show]=useState(60);
  const current=items.slice(0,limit).find(l=>l.id===id)||items[0];
  if(!current)return null;
  return <div className="st-inbox">
    <div className="st-list" data-workspace-scroll="inbox">
      {items.slice(0,limit).map(l=><button key={l.id} aria-pressed={current.id===l.id} onClick={()=>select(l.id)}>
        <LeadAvatar lead={l} size={42}/><span><strong>{l.name}</strong><small>{[l.leadCode,l.tripDetails.destination].filter(Boolean).join(' · ')}</small></span>
        <span><b>{l.status}</b><small>{l.assignedTo||'Unassigned'}</small></span>
      </button>)}
      {items.length>limit&&<button onClick={()=>show(limit+60)}>Load more guests</button>}
    </div>
    <section><Editor key={current.id} lead={current} close={()=>{}} drafts={drafts}/></section>
  </div>
}
