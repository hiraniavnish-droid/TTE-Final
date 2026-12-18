import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Check, Clock, Download, Eye, Loader2, Receipt, RefreshCw, X } from 'lucide-react';
import toast from 'react-hot-toast';
import { useAuth } from '../contexts/AuthContext';
import { canIssue, listReceipts, money, previewReceipt, receiptDate, saveReceipt,
  type PaymentSnapshot, type ReceiptAction, type ReceiptRecord } from '../lib/receipts';
import { generateReceiptPdf } from '../utils/generateReceiptPdf';
import { Button } from './ui/Button';
import { Modal } from './ui/Modal';
import '../styles/receipts.css';

type Dialog = {action: ReceiptAction; snapshot: PaymentSnapshot; record?: ReceiptRecord};
const labels = {request:'Request receipt',issue:'Generate receipt',approve:'Approve & issue',reject:'Reject request',cancel:'Cancel receipt'};

function DownloadActions({record}: {record: ReceiptRecord}) {
  const open = (view: boolean) => generateReceiptPdf(record,view).catch(() =>
    toast.error('Could not open the PDF. The receipt is saved. Try downloading it again.'));
  return <>
    <Button size="sm" variant="secondary" onClick={()=>open(true)}><Eye size={15}/>View</Button>
    <Button size="sm" onClick={()=>open(false)}><Download size={15}/>PDF</Button>
  </>;
}

export function ReceiptDetails({snapshot:p}: {snapshot: PaymentSnapshot}) {
  return <div className="receipt-preview">
    <div><strong>{money(p.amount)}</strong><b>{p.tteId}</b></div>
    <span>{p.customer}</span>
    <small>{receiptDate(p.paidAt)} · {p.method}{p.destination && ' · '+p.destination}</small>
    <small>Reference · {p.reference}</small>
  </div>;
}

// One list and one dialog per screen, even when displaying hundreds of payments.
export function useReceiptActions(leadId?: string) {
  const {user}=useAuth();
  const reviewer=canIssue(user);
  const [records,setRecords]=useState<ReceiptRecord[]>([]);
  const [status,setStatus]=useState<'loading'|'ready'|'error'>('loading');
  const [dialog,setDialog]=useState<Dialog|null>(null);
  const [issued,setIssued]=useState<ReceiptRecord|null>(null);
  const [reason,setReason]=useState('');
  const [busy,setBusy]=useState('');
  const [error,setError]=useState('');
  const sequence=useRef(0);
  const refresh=useCallback(async()=>{
    const current=++sequence.current;
    try {
      const {documents}=await listReceipts(leadId);
      if (sequence.current!==current) return;
      setRecords(documents);
      setStatus('ready');
    } catch { if(sequence.current===current) setStatus('error'); }
  },[leadId,user?.id]);

  useEffect(()=>{
    setStatus('loading');
    setRecords([]);
    setIssued(null);
    setDialog(null);
    refresh();
    window.addEventListener('focus',refresh);
    return ()=>{sequence.current++; window.removeEventListener('focus',refresh);};
  },[refresh]);

  const byPayment=useMemo(()=>{
    const map=new Map<string,ReceiptRecord>();
    for(const record of records) {
      if(!map.has(record.payment_id) || ['issued','pending'].includes(record.status)) map.set(record.payment_id,record);
    }
    return map;
  },[records]);

  function show(next:Dialog) {
    setReason(''); setError(''); setDialog(next);
  }
  async function start(paymentId:string) {
    setBusy(paymentId);
    try {
      const {snapshot}=await previewReceipt(paymentId);
      show({action:reviewer?'issue':'request',snapshot});
    } catch(e:any) { toast.error(e.message); }
    finally {setBusy('');}
  }
  async function confirm() {
    if (!dialog || busy) return;
    const {action,snapshot,record}=dialog;
    setBusy(snapshot.paymentId);
    setError('');
    try {
      const {document}=await saveReceipt(action,snapshot,record?.id,reason.trim());
      window.dispatchEvent(new Event('tte:receipt-change'));
      sequence.current++;
      setRecords(prev=>[document,...prev.filter(r=>r.id!==document.id)]);
      setDialog(null);
      if(document.status==='issued') setIssued(document);
      else toast.success(action==='request'?'Sent to Avnish and Dhruv for approval.':action==='reject'?'Request rejected.':'Receipt cancelled.');
    } catch(e:any) { setError(e.message); }
    finally {setBusy(''); refresh();}
  }

  function actions(paymentId:string, record=byPayment.get(paymentId), compact=false) {
    const review=(action:ReceiptAction)=>record && show({action,record,snapshot:record.receipt_snapshot});
    if(status==='loading') return <span role="status" className="text-xs">Loading receipts…</span>;
    if(status==='error') return <Button variant="secondary" size="sm" onClick={refresh}><RefreshCw size={14}/>Retry receipts</Button>;
    return <div className="receipt-actions">
      {record?.status==='issued' ? <>
        {!compact && <span className="receipt-pill">{record.number}</span>}
        <DownloadActions record={record}/>
        {user?.role==='admin' && !compact && <Button variant="ghost" size="sm" onClick={()=>review('cancel')}>Cancel receipt</Button>}
      </> : record?.status==='pending' ? reviewer ? <>
        <Button size="sm" variant="secondary" onClick={()=>review('reject')}><X size={14}/>Reject</Button>
        <Button size="sm" onClick={()=>review('approve')}><Check size={14}/>Approve</Button>
      </> : <span className="receipt-pill"><Clock size={14}/>Pending approval</span> : <>
        {record && !compact && <small>{record.status==='cancelled'?'Cancelled':'Rejected'} · {record.cancellation_reason || record.rejection_reason || 'You can request a new receipt.'}</small>}
        <Button size="sm" variant="secondary" disabled={!!busy} onClick={()=>start(paymentId)}>
          {busy===paymentId?<Loader2 className="animate-spin" size={15}/>:<Receipt size={15}/>}
          {reviewer?labels.issue:labels.request}
        </Button>
      </>}
    </div>;
  }

  const action=dialog?.action;
  const negative=action==='reject'||action==='cancel';
  const modals=<>
    <Modal isOpen={!!dialog} onClose={()=>!busy && setDialog(null)} title={action?labels[action]:''}>
      {dialog && <div className="receipt-confirm">
        <ReceiptDetails snapshot={dialog.snapshot}/>
        {dialog.record && <small>Requested by {dialog.record.requested_by} · {dialog.record.number || receiptDate(dialog.record.requested_at)}</small>}
        <p>{action==='request'?'Avnish or Dhruv can approve this payment receipt. You can download it here or in Approvals once it’s issued.':
          action==='cancel'?'The payment stays recorded. This receipt number will be marked cancelled and cannot be reused.':
          action==='reject'?'The requester will see your reason. No receipt number will be used.':
          'Confirm the amount and TTE ID. This will issue the next receipt number immediately. You can then view or download the PDF.'}</p>
        {negative && <label>Reason {action==='cancel'?'(required)':'(optional)'}
          <textarea maxLength={300} rows={2} value={reason} onChange={event=>setReason(event.target.value)}/>
        </label>}
        {error && <p role="alert">{error}</p>}
        <div className="receipt-actions">
          <Button variant="secondary" disabled={!!busy} onClick={()=>setDialog(null)}>Back</Button>
          <Button variant={negative?'danger':'primary'} disabled={!!busy || (action==='cancel'&&!reason.trim())} onClick={confirm}>
            {busy && <Loader2 size={16} className="animate-spin"/>}
            {action==='request'?'Send for approval':action==='issue'?'Confirm & issue':labels[dialog.action]}
          </Button>
        </div>
      </div>}
    </Modal>
    <Modal isOpen={!!issued} onClose={()=>setIssued(null)} title="Receipt issued">
      {issued && <div className="receipt-confirm">
        <strong>{issued.number}</strong>
        <ReceiptDetails snapshot={issued.receipt_snapshot}/>
        <div className="receipt-actions"><Button variant="ghost" size="sm" onClick={()=>setIssued(null)}>Done</Button><DownloadActions record={issued}/></div>
      </div>}
    </Modal>
  </>;
  return {actions,modals,records,refresh,status,reviewer,byPayment};
}
