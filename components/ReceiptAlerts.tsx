import React,{useState,useEffect} from 'react';
import {Bell,BellRing} from 'lucide-react';
import {staffAuthorization} from '../lib/supabase';
import {useAuth} from '../contexts/AuthContext';
import {Button} from './ui/Button';
import toast from 'react-hot-toast';

async function api(action:string,subscription?:PushSubscription){
  const r=await fetch('/api/documents',{method:'POST',headers:{...staffAuthorization(),'Content-Type':'application/json'},body:JSON.stringify({action,subscription})});
  const data=await r.json();
  if(!r.ok) throw Error(data.error);
  return data;
}
export function ReceiptAlerts(){
  const {user}=useAuth();
  const [enabled,setEnabled]=useState(false);
  const [busy,setBusy]=useState(false);
  const supported='serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
  useEffect(()=>{
    if(!supported || !user || Notification.permission!=='granted' || localStorage.getItem('receipt-device')!==user.id)return;
    navigator.serviceWorker.getRegistration('/receipt-alerts/').then(reg=>reg?.pushManager.getSubscription()).then(async sub=>{
      if(sub){await api('subscribe',sub);setEnabled(true);}
    }).catch(()=>setEnabled(false));
  },[user?.id]);
  async function toggle(){
    setBusy(true);
    try{
      if(!supported)throw Error('Open Approvals in Chrome on Android to enable alerts.');
      if(!enabled && await Notification.requestPermission()!=='granted')throw Error('Allow notifications for this site in browser settings.');
      const reg=await navigator.serviceWorker.register('/receipt-worker.js',{scope:'/receipt-alerts/'});
      if(!reg.active){
        const worker=reg.installing||reg.waiting;
        if(!worker)throw Error('Retry when the alert service starts.');
        await new Promise<void>((resolve,reject)=>{
          const timer=setTimeout(()=>reject(Error('Alert service timed out. Please retry.')),12000);
          worker.addEventListener('statechange',()=>{
            if(worker.state==='activated'){clearTimeout(timer);resolve();}
          });
        });
      }
      const key=await api('pushKey');
      let sub=await reg.pushManager.getSubscription();
      if(enabled){
        if(sub){await api('unsubscribe',sub);await sub.unsubscribe();}
        localStorage.removeItem('receipt-device');
        setEnabled(false);
      }else{
        const bytes=Uint8Array.from(atob(key.publicKey.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0));
        sub=sub || await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:bytes});
        await api('subscribe',sub);
        localStorage.setItem('receipt-device',user!.id);
        setEnabled(true);
        await reg.showNotification('Receipt alerts enabled',{body:'You’ll receive updates on this device.',icon:'/brand/favicon.png'});
      }
    }catch(e:any){toast.error(e.message||'Unable to update alerts.');}
    finally{setBusy(false);}
  }
  return <Button disabled={busy} onClick={toggle} size="sm" variant="secondary" aria-pressed={enabled}>
    {enabled?<BellRing size={16}/>:<Bell size={16}/>}{enabled?'Turn off alerts':'Enable alerts'}
  </Button>;
}
