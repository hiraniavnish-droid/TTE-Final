import React, {useEffect, useRef} from 'react';

type Phase='typing'|'checking'|'error'|'verified';

// The targets come from the supplied artwork, never the user's device or input.
export function IdentityDust({step,state}:{step:number;state:Phase}){
  const canvas=useRef<HTMLCanvasElement>(null);
  const phase=useRef({step,state});
  const wake=useRef(()=>{});
  useEffect(()=>{phase.current={step,state};wake.current()},[step,state]);
  useEffect(()=>{
    const el=canvas.current;
    if(!el)return;
    const ctx=el.getContext('2d');
    if(!ctx)return;
    const reduced=matchMedia('(prefers-reduced-motion: reduce)');
    let disposed=false,frame=0,started=0,from=0,to=0,progress=0;
    const photo=new Image();
    photo.onload=()=>{
      if(disposed)return;
      const sample=document.createElement('canvas');
      sample.width=180;sample.height=214;
      const source=sample.getContext('2d');
      if(!source)return;
      source.drawImage(photo,0,0,180,214);
      const pixels=source.getImageData(0,0,180,214).data;
      const check=el.parentElement?.querySelector<SVGPathElement>('.identity-check path');
      const length=check?.getTotalLength()||0;
      const dots: {x:number;y:number;seed:number;size:number;endX:number;endY:number}[]=[];
      for(let y=2;y<214;y+=2)for(let x=2;x<180;x+=2){
        if(pixels[(y*180+x)*4]<135||Math.random()>.44)continue;
        const seed=Math.random(),p=check?.getPointAtLength(length*(1-seed));
        dots.push({x:36+x*1.6,y:38+y*1.6,seed,size:1+Math.random()*2,
          endX:p?72+p.x*9:180,endY:p?84+p.y*10.5:210});
      }
      function render(now:number){
        if(!ctx)return;
        const {state}=phase.current;
        const elapsed=now-started;
        progress=from+(to-from)*(1-Math.pow(1-Math.min(1,elapsed/260),3));
        ctx.clearRect(0,0,360,420);
        ctx.fillStyle=state==='verified'?'#8dffce':state==='error'?'#ff8583':'#d3edff';
        for(const d of dots){
          const ahead=progress-d.y/420;
          let x=d.x,y=d.y,alpha=0;
          if(state==='verified'||state==='error'){
            const t=Math.min(1,Math.max(0,(elapsed-d.y-60*d.seed)/238));
            const u=t*t*(3-2*t);
            const drift=Math.sin(Math.PI*t);
            alpha=drift*.96;
            x+=((state==='verified'?d.endX:180+(d.x-180)*1.65)-x)*u+drift*22*Math.sin(d.seed*24);
            y+=((state==='verified'?d.endY:440)-y)*u;
          }else if(ahead>-.22&&ahead<.13){
            const t=Math.max(0,-ahead/.22);
            alpha=Math.max(0,1-Math.abs(ahead)*5)*(.45+.55*d.seed);
            x+=t*t*(180-x+95*Math.sin(d.seed*20+elapsed*.008));
            y+=t*t*(430-y);
          }
          if(alpha>.01){ctx.globalAlpha=alpha;ctx.fillRect(x,y,d.size,d.size)}
        }
        if(elapsed<(state==='typing'?280:700))frame=requestAnimationFrame(render);
        else ctx.clearRect(0,0,360,420);
      }
      wake.current=()=>{
        cancelAnimationFrame(frame);
        if((phase.current.state==='typing'&&!phase.current.step)||reduced.matches||document.documentElement.dataset.motion==='quiet'){ctx.clearRect(0,0,360,420);return}
        from=progress;to=phase.current.state==='typing'?phase.current.step/7:1;
        started=performance.now();frame=requestAnimationFrame(render);
      };
      wake.current();
    };
    photo.src='/horizon/ridges.jpg';
    return ()=>{disposed=true;cancelAnimationFrame(frame);wake.current=()=>{}};
  },[]);
  return <canvas ref={canvas} width={360} height={420}/>;
}
