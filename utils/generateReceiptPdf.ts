import type { ReceiptRecord } from '../lib/receipts';
import { money, receiptDate } from '../lib/receipts';

async function artwork(path: string) {
  const image = new Image();
  image.src = path;
  await image.decode();
  const canvas = document.createElement('canvas');
  canvas.width = Math.min(image.naturalWidth,path.endsWith('.webp')?400:1050);
  canvas.height = Math.round(image.naturalHeight*canvas.width/image.naturalWidth);
  canvas.getContext('2d')!.drawImage(image, 0, 0, canvas.width,canvas.height);
  return canvas.toDataURL('image/png');
}

export async function receiptPdf(record: ReceiptRecord) {
  if (record.status !== 'issued' || !record.number || !record.approved_at || !record.receipt_snapshot.tteId)
    throw new Error('Only an issued receipt can be downloaded.');
  const [{ jsPDF }, logo, compass] = await Promise.all([
    import('jspdf'), artwork('/brand/wordmark-white.png'), artwork('/atlas-art/compass.webp'),
  ]);
  const doc = new jsPDF({unit:'mm', format:'a4', compress:true});
  const p = record.receipt_snapshot;
  doc.setProperties({title: 'Payment receipt ' + record.number + ' | ' + p.tteId, author:'The Tourism Experts LLP'});
  const ink='#102948', muted='#506785', blue='#2055A0', white='#ffffff', ice='#C5DEFF';
  // Standard PDF fonts lack Indic glyphs. Let the browser shape Unicode text
  // at print resolution. Keep Latin references and IDs searchable.
  function text(value: string, x: number, y: number, size=11, color=ink, bold=false, right=false, width=174) {
    const line = value.replace(/\s+/g,' ').trim();
    doc.setFont('helvetica',bold?'bold':'normal').setFontSize(size).setTextColor(color);
    if (/[^\x20-\x7E]/.test(line)) {
      const c=document.createElement('canvas');
      const ctx=c.getContext('2d')!;
      const font=(bold?'700':'400')+' 120px Arial, sans-serif';
      ctx.font=font;
      c.width=Math.ceil(ctx.measureText(line).width)+12; c.height=190;
      ctx.font=font; ctx.fillStyle=color; ctx.fillText(line,4,136);
      const scale=Math.min(width/c.width,size*25.4/72/120);
      doc.addImage(c.toDataURL('image/png'),'PNG',right?x-scale*c.width:x,y-136*scale,c.width*scale,c.height*scale);
      return;
    }
    doc.setFontSize(Math.min(size,size*width/doc.getTextWidth(line)));
    doc.text(line,x,y,{align:right?'right':'left'});
  }
  function waves(y:number, color:string) {
    doc.setLineWidth(0.17).setDrawColor(color);
    for(let i=0;i<23;i++) {
      doc.moveTo(0,y+i*0.76);
      doc.curveTo(60,y+21+i*0.38,119,y-22+i*1.6,210,y-4+i*0.42);
      doc.stroke();
    }
  }
  doc.setFillColor(ink).rect(0,0,210,64,'F');
  doc.saveGraphicsState();
  doc.rect(0,0,210,64,null).clip().discardPath();
  waves(47,'#254870');
  doc.restoreGraphicsState();
  doc.addImage(logo,'PNG',16,13,74,9.49);
  text('RECEIPT NO.',194,16,8,ice,true,true);
  text(record.number,194,23,14,white,true,true);
  text('Payment receipt',16,48,30,white,true);
  text('Issued on '+receiptDate(record.approved_at),194,48,11,white,false,true);

  doc.setFillColor('#EDF5FF').roundedRect(16,75,178,41,4,4,'F');
  doc.addImage(compass,'PNG',151,77,37,37);
  text('AMOUNT RECEIVED',23,87,9,blue,true);
  text(money(p.amount),23,104,30,ink,true,false,124);
  text('RECEIVED FROM',16,131,9,muted,true);
  text('TTE ID',194,131,9,muted,true,true);
  const split = (s:string, max:number) => {
    const chars = Array.from(s.trim());
    if(chars.length<=max) return [s];
    const first=chars.slice(0,max).join('');
    const at=first.lastIndexOf(' ') > max*0.6 ? first.lastIndexOf(' ') : max;
    return [chars.slice(0,at).join(''),chars.slice(at).join('')];
  };
  split(p.customer,42).forEach((part,i)=>text(part,16,140+i*6,15,ink,true,false,126));
  text(p.tteId,194,140,15,blue,true,true,48);
  const rows = [
    ['Payment date',receiptDate(p.paidAt)],['Payment method',p.method],
    ['Transaction reference',p.reference],['Destination',p.destination || 'Travel booking'],
  ];
  rows.forEach(([label,value],i)=>{
    const y=153+i*16;
    doc.setDrawColor('#D8E3F1').setLineWidth(0.25).line(16,y,194,y);
    text(label,16,y+9.5,10,muted);
    const lines=split(value,60);
    lines.forEach((part,j)=>text(part,194,y+(lines.length===2?6.5:9.5)+5*j,11,ink,true,true,124));
  });
  doc.setDrawColor('#D8E3F1').line(16,217,194,217);
  text('Thank you for travelling with us.',16,233,16,ink,true);
  text('This receipt acknowledges the payment shown above. It does not confirm full settlement.',16,241,10,muted);
  doc.setFillColor('#F4F8FD').rect(0,253,210,44,'F');
  waves(289,'#D9E7F8');
  text('The Tourism Experts LLP',16,264,11,ink,true);
  text('GSTIN  24ABAFT3344B1ZQ',194,264,9,muted,true,true);
  text('805, D&C Dynasty, Gate Road, Navrangpura Cross Road, Ahmedabad, Gujarat 380009, India',16,272,9,muted);
  text('+91 92747 30220   /   ceo@thetourismexperts.com',16,279,9,blue,true);
  return doc;
}

export async function generateReceiptPdf(record: ReceiptRecord, view=false) {
  const tab = view ? window.open('', '_blank') : null;
  try {
    const pdf = await receiptPdf(record);
    if (tab) {
      const url=URL.createObjectURL(pdf.output('blob'));
      tab.location.replace(url);
      setTimeout(()=>URL.revokeObjectURL(url),120000);
    } else pdf.save(record.number!.replaceAll('/','-')+'-'+record.receipt_snapshot.tteId+'.pdf');
  } catch(error) {
    tab?.close();
    throw error;
  }
}
