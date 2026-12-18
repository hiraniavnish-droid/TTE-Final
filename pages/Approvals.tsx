import {ReceiptAlerts} from '../components/ReceiptAlerts';
import {useSearchParams} from 'react-router-dom';
import React, {useEffect, useState} from 'react';
import {Link} from 'react-router-dom';
import {ArrowUpRight, RefreshCw, Search} from 'lucide-react';
import {PageArt} from '../components/ui/AtlasArt';
import {Button} from '../components/ui/Button';
import {Card} from '../components/ui/Card';
import {useReceiptActions} from '../components/ReceiptActions';
import {money,receiptDate,type ReceiptRecord} from '../lib/receipts';
import '../styles/work-areas.css';

export default function Approvals() {
  const {actions,modals,records,refresh,status,reviewer}=useReceiptActions();
  const [params,setParams]=useSearchParams();
  const selected=params.get('receipt');
  const [filter,setFilter]=useState<ReceiptRecord['status']>('pending');
  const [search,setSearch]=useState('');
  useEffect(()=>{
    const timer=window.setInterval(()=>{if(!document.hidden) refresh();},60000);
    return ()=>window.clearInterval(timer);
  },[refresh]);
  useEffect(()=>{
    const match=records.find(r=>r.id===selected);
    if(match)setFilter(match.status);
  },[selected,records]);
  const shown=records.filter(r=>(!selected || r.id===selected) && r.status===filter && [
    r.receipt_snapshot.customer,r.receipt_snapshot.tteId,r.receipt_snapshot.reference,r.requested_by,r.number,
  ].join(' ').toLowerCase().includes(search.trim().toLowerCase()));
  return <div className="approval-desk max-w-6xl mx-auto pb-20">
    <div className="work-heading atlas-heading flex items-center justify-between gap-3">
      <div className="atlas-title-line"><PageArt object="checklist"/><div>
        <h1 className="font-bold text-2xl">Approvals</h1>
        <p className="text-sm">{reviewer?'Review payment receipts and find issued copies.':'Track receipt requests and download approved PDFs.'}</p>
      </div></div>
      <Button size="sm" variant="secondary" aria-label="Refresh receipts" onClick={refresh}><RefreshCw size={16}/></Button>
    </div>
    <div className="receipt-tools">
      <ReceiptAlerts/>
      <div>{(['pending','issued','rejected','cancelled'] as const).map(key=>
        <button key={key} aria-pressed={filter===key} onClick={()=>{setParams({});setFilter(key);}}>{key} <b>{records.filter(r=>r.status===key).length}</b></button>)}</div>
      <label><Search size={16}/><input type="search" value={search} aria-label="Search receipts" onChange={e=>setSearch(e.target.value)} placeholder="Name, TTE ID or reference"/></label>
    </div>
    {selected && <Button size="sm" variant="secondary" onClick={()=>setParams({})}>Show all receipts</Button>}
    {status==='error'?<Card role="alert">Couldn’t load receipts. <button className="underline" onClick={refresh}>Try again</button></Card>:
      status==='loading'?<Card role="status">Loading receipts…</Card>:
      !shown.length?<Card className="text-center py-12">
        <img src="/atlas-art/inbox.webp" width="88" alt="" className="mx-auto"/>
        <h2 className="font-bold mt-3">{search?'No matching receipts':'No '+filter+' receipts'}</h2>
        <p>{search?'Try another name or reference.':'Open a paid transaction to '+(reviewer?'generate':'request')+' a receipt.'}</p>
        <Link to="/payments" className="inline-flex items-center mt-3 font-semibold">Payments <ArrowUpRight size={16}/></Link>
      </Card>:shown.map(r=>{
        const p=r.receipt_snapshot;
        return <Card key={r.id} className="receipt-row">
          <div><Link to={'/leads/'+r.lead_id}>{p.tteId} <ArrowUpRight size={14}/></Link>
            <h2>{p.customer}</h2><p>{p.destination}</p></div>
          <div><strong>{money(p.amount)}</strong><p>{p.method} · {receiptDate(p.paidAt)}</p><p>{p.reference}</p></div>
          <div><strong>{r.number || 'Requested '+receiptDate(r.requested_at)}</strong>
            <p>By {r.requested_by}</p>
            {r.approved_by && <p>Issued by {r.approved_by} · {receiptDate(r.approved_at!)}</p>}
            {r.rejected_by && <p>Rejected by {r.rejected_by} {r.rejection_reason}</p>}
            {r.cancelled_by && <p>Cancelled by {r.cancelled_by} · {r.cancellation_reason}</p>}
          </div>
          {(filter==='issued'||filter==='pending') && actions(r.payment_id,r,true)}
        </Card>;
      })}
    {modals}
  </div>;
}
