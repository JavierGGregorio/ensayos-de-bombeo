/*
 * Planillas de campo para cada tipo de ensayo, en Excel (.xlsx) y en PDF.
 * La misma descripción por bloques se dibuja en los dos formatos.
 * Autor: Ing. Javier Gregorio · Licencia MIT
 */
const FieldSheets=(()=>{
  function schedule(total){
    const base=[0.5,1,1.5,2,2.5,3,3.5,4,4.5,5,6,7,8,9,10,12,14,16,18,20,25,30,35,40,45,50,55,60,70,80,90,100,110,120,150,180,210,240,270,300];
    const out=base.filter(t=>t<=total);
    for(let t=360;t<=Math.min(total,1440);t+=60) out.push(t);
    for(let t=1560;t<=Math.min(total,2880);t+=120) out.push(t);
    for(let t=3120;t<=total;t+=240) out.push(t);
    if(!out.length||out[out.length-1]<total) out.push(total);
    return out;
  }
  function stepSchedule(dur){
    const base=[0.5,1,1.5,2,2.5,3,4,5,6,7,8,9,10,12,15,20,25,30,40,50,60,75,90,105,120,150,180,210,240,300,360];
    const out=base.filter(t=>t<=dur);
    if(!out.length||out[out.length-1]<dur) out.push(dur);
    return out;
  }
  const EXTRA=4;

  /* ---------- Descripción de las planillas ---------- */
  function build(type,o,info,tr){
    const T=tr, sheets=[];
    const np=Math.max(0,Math.min(8,+o.np||0)), npts=Math.max(1,Math.min(20,+o.npts||5));
    const durMin=Math.max(10,(+o.durh||24)*60), ns=Math.max(1,Math.min(10,+o.ns||4)), sdur=Math.max(5,+o.sdur||120);
    const title=T('fs.title')+' · '+T('fs.t.'+type);
    const sub=[info.proj,info.site,info.wellP].filter(Boolean).join(' · ');
    const head=name=>[{k:'title',text:name?title+' · '+name:title},{k:'sub',text:sub}];
    const general=[
      {k:'sec',text:T('fs.sec.gen')},
      {k:'fields',items:[{lab:T('fs.proj'),val:info.proj},{lab:T('fs.client')},{lab:T('fs.site'),val:info.site},{lab:T('fs.loc')},{lab:T('fs.date'),val:info.date},{lab:T('fs.weather')},{lab:T('fs.oper')},{lab:T('fs.resp'),val:info.author}]},
      {k:'sec',text:T('fs.sec.well')},
      {k:'fields',items:[{lab:T('fs.id'),val:info.wellP},{lab:T('fs.crs')},{lab:T('fs.x'),id:'wx',kind:'num'},{lab:T('fs.y'),id:'wy',kind:'num'},{lab:T('fs.zref'),kind:'num'},{lab:T('fs.depth'),kind:'num'},{lab:T('fs.diam')},{lab:T('fs.screen')},{lab:T('fs.pump')},{lab:T('fs.qmeth')},{lab:T('fs.lmeth')},{lab:T('fs.aq')}]}
    ];
    const names=['__well',...Array.from({length:np},(_,i)=>'P'+(i+1))];
    const nameOf=n=>n==='__well'?T('fs.pw'):T('fs.pz',n.slice(1));
    // Tabla de puntos con distancia calculada desde las coordenadas
    const ptsTable={k:'table',id:'pts',rows:names.length,cols:[
      {h:T('fs.point'),pre:i=>nameOf(names[i]),kind:'text',ref:'name'},
      {h:'X',kind:'num'},{h:'Y',kind:'num'},
      {h:'r (m)',kind:'fd',ref:'r',f:(r,R,i)=>i===0?null:`IF(OR(B${r}="",C${r}=""),"",SQRT((B${r}-${R('wx')})^2+(C${r}-${R('wy')})^2))`},
      {h:T('fs.col.pdepth'),kind:'num'},{h:T('fs.col.screen')},{h:T('fs.col.ne'),kind:'num',ref:'ne'},{h:T('fs.col.zref'),kind:'num'}]};
    const qTable=n=>({k:'table',rows:n,cols:[
      {h:T('fs.col.hora'),kind:'time'},{h:'t (min)',kind:'num'},{h:T('fs.col.vol'),kind:'num'},{h:T('fs.col.fill'),kind:'num'},
      {h:'Q (L/s)',kind:'fn',f:r=>`IF(OR(C${r}="",D${r}="",D${r}=0),"",C${r}/D${r})`},{h:T('fs.col.meter'),kind:'num'},{h:T('fs.col.obs'),span:2}]});
    const remarks=[{k:'sec',text:T('fs.sec.notes')},{k:'lines',n:4},{k:'note',text:T('fs.check')},{k:'fields',items:[{lab:T('fs.sig')},{lab:T('fs.date')}]}];
    const W8g=[16,12,12,11,13,12,13,13];

    if(type==='const'||type==='rec'){
      const isRec=type==='rec';
      const test=isRec
        ?[{lab:T('fs.stop'),id:'t0',kind:'time'},{lab:T('fs.tp'),id:'tp',kind:'num'},{lab:T('fs.Qmean'),kind:'num'},{lab:T('fs.durh'),val:+o.durh||''},{lab:T('fs.NEtime'),kind:'time'},{lab:T('fs.thick'),kind:'num'}]
        :[{lab:T('fs.start'),id:'t0',kind:'time'},{lab:T('fs.Qplan'),kind:'num'},{lab:T('fs.dur'),val:+o.durh||''},{lab:T('fs.NEtime'),kind:'time'},{lab:T('fs.thick'),kind:'num'},{lab:T('fs.disch'),kind:'num'}];
      const blocks=[...head(),...general,{k:'sec',text:T('fs.sec.test')},{k:'fields',items:test},
        {k:'sec',text:T('fs.sec.pts')},ptsTable,{k:'note',text:T('fs.h.r')}];
      if(!isRec) blocks.push({k:'sec',text:T('fs.sec.q')},qTable(Math.min(24,Math.max(8,Math.round(durMin/60)+4))),{k:'note',text:T('fs.h.q')});
      blocks.push(...remarks);
      sheets.push({name:T('fs.sec.gen'),widths:W8g,blocks});
      const sch=schedule(durMin);
      names.forEach((n,i)=>{
        const nm=nameOf(n);
        const cols=isRec?[
          {h:T('fs.col.n'),kind:'idx'},
          {h:'t′ (min)',pre:j=>sch[j],kind:'t'},
          {h:'s′ (m)',kind:'fn',f:r=>`IF(F${r}="","",F${r}-${R0('ne')})`},
          {h:'t/t′',kind:'fn',f:(r,R)=>`IF(OR(B${r}="",${R('tp')}=""),"",(${R('tp')}+B${r})/B${r})`},
          {h:T('fs.col.hprog'),kind:'ft',f:(r,R)=>`IF(${R('t0')}="","",${R('t0')}+B${r}/1440)`},
          {h:T('fs.col.depth'),kind:'num'},{h:T('fs.col.obs'),span:2}]
          :[
          {h:T('fs.col.n'),kind:'idx'},
          {h:'t (min)',pre:j=>sch[j],kind:'t'},
          {h:'s (m)',kind:'fn',f:r=>`IF(E${r}="","",E${r}-${R0('ne')})`},
          {h:T('fs.col.hprog'),kind:'ft',f:(r,R)=>`IF(${R('t0')}="","",${R('t0')}+B${r}/1440)`},
          {h:T('fs.col.depth'),kind:'num'},{h:'Q (L/s)',kind:'num'},{h:T('fs.col.obs'),span:2}];
        // R0 se resuelve con la fila del punto en la tabla general
        function R0(k){ return `@pts.${i}.${k}`; }
        sheets.push({name:nm,widths:[6,10,10,11,12,14,12,12],blocks:[
          ...head(nm),
          {k:'fields',items:[{lab:T('fs.point'),val:nm},{lab:'r (m)',fref:`@pts.${i}.r`,kind:'fd'},{lab:T('fs.NE'),fref:`@pts.${i}.ne`,kind:'fn'},{lab:isRec?T('fs.stop'):T('fs.start'),fref:'@t0',kind:'ft'}]},
          {k:'note',text:T('fs.h.ne')+' '+T('fs.h.time')+' '+T('fs.h.paste','B','C'),pdf:T('fs.h.ne')},
          {k:'table',freeze:true,rows:sch.length+EXTRA,cols}
        ]});
      });
    }

    if(type==='step'){
      const blocks=[...head(),...general,{k:'sec',text:T('fs.sec.test')},
        {k:'fields',items:[{lab:T('fs.start'),id:'t0',kind:'time'},{lab:T('fs.sdur'),id:'sdur',val:sdur,kind:'num'},{lab:T('fs.NE'),id:'ne',kind:'num'},{lab:T('fs.NEtime'),kind:'time'},{lab:T('fs.thick'),kind:'num'},{lab:T('fs.disch'),kind:'num'}]},
        {k:'sec',text:T('fs.sec.steps')},
        {k:'table',rows:ns,cols:[
          {h:T('fs.col.step'),kind:'idx'},{h:T('fs.col.Qplan'),kind:'num'},{h:T('fs.col.Qmeas'),kind:'num'},
          {h:T('fs.col.hstart'),kind:'ft',f:(r,R,i)=>`IF(${R('t0')}="","",${R('t0')}+${i}*${R('sdur')}/1440)`},
          {h:T('fs.col.hend'),kind:'ft',f:(r,R,i)=>`IF(${R('t0')}="","",${R('t0')}+${i+1}*${R('sdur')}/1440)`},
          {h:T('fs.col.sfin'),kind:'num'},{h:T('fs.col.obs'),span:2}]},
        {k:'sec',text:T('fs.sec.q')},qTable(Math.min(24,ns*3)),{k:'note',text:T('fs.h.q')},...remarks];
      sheets.push({name:T('fs.sec.gen'),widths:W8g,blocks});
      const sch=stepSchedule(sdur), rb=[...head(T('fs.sec.read')),{k:'note',text:T('fs.h.ne')+' '+T('fs.h.time')+' '+T('fs.h.paste','C','D'),pdf:T('fs.h.ne')}];
      for(let n=0;n<ns;n++){
        rb.push({k:'blockhead',text:T('fs.blk.step',n+1)});
        rb.push({k:'table',rows:sch.length+2,cols:[
          {h:T('fs.col.n'),kind:'idx'},
          {h:T('fs.col.tesc'),pre:j=>sch[j],kind:'t'},
          {h:T('fs.col.tacc'),kind:'fn1',f:(r,R)=>`IF(B${r}="","",${n}*${R('sdur')}+B${r})`},
          {h:'s (m)',kind:'fn',f:(r,R)=>`IF(F${r}="","",F${r}-${R('ne')})`},
          {h:T('fs.col.hprog'),kind:'ft',f:(r,R)=>`IF(OR(${R('t0')}="",C${r}=""),"",${R('t0')}+C${r}/1440)`},
          {h:T('fs.col.depth'),kind:'num'},{h:'Q (L/s)',kind:'num'},{h:T('fs.col.obs')}]});
      }
      sheets.push({name:T('fs.sec.read'),widths:[6,11,11,10,11,13,9,18],blocks:rb});
    }

    if(type==='dist'){
      const names2=Array.from({length:npts},(_,i)=>'P'+(i+1));
      const blocks=[...head(),...general,{k:'sec',text:T('fs.sec.test')},
        {k:'fields',items:[{lab:T('fs.start'),kind:'time'},{lab:T('fs.Qmean'),kind:'num'},{lab:T('fs.tmeas'),kind:'num'},{lab:T('fs.NEtime'),kind:'time'},{lab:T('fs.thick'),kind:'num'},{lab:T('fs.disch'),kind:'num'}]},
        {k:'sec',text:T('fs.sec.pts')},
        {k:'note',text:T('fs.h.r')+' '+T('fs.h.ne')+' '+T('fs.h.paste','B','C'),pdf:T('fs.h.ne')},
        {k:'table',rows:npts+2,cols:[
          {h:T('fs.point'),pre:i=>names2[i]||'',kind:'text'},
          {h:'r (m)',kind:'fd',f:(r,R)=>`IF(OR(D${r}="",E${r}=""),"",SQRT((D${r}-${R('wx')})^2+(E${r}-${R('wy')})^2))`},
          {h:'s (m)',kind:'fn',f:r=>`IF(OR(F${r}="",G${r}=""),"",G${r}-F${r})`},
          {h:'X',kind:'num'},{h:'Y',kind:'num'},{h:T('fs.col.ne'),kind:'num'},{h:T('fs.col.nd'),kind:'num'},{h:T('fs.col.hora'),kind:'time'}]},
        ...remarks];
      sheets.push({name:T('fs.sec.gen'),widths:[14,10,10,13,13,13,14,10],blocks});
    }
    return {title,sheets};
  }

  /* ---------- Excel ---------- */
  function toXlsx(doc,footer){
    const XL=XLSX, S=XL.S, wb=XL.book(), refs={};
    const plan=doc.sheets.map(sd=>({sd,ws:wb.sheet(sd.name)}));
    // Primera pasada: posiciones de los campos y tablas referenciables
    const layout=[];
    for(const {sd,ws} of plan){
      let r=1; const pos=[];
      for(const b of sd.blocks){
        pos.push(r);
        if(b.k==='fields'){ b.items.forEach((it,i)=>{ const row=r+Math.floor(i/2), c=i%2?7:3; if(it.id) refs['@'+it.id]=`${ws.q}!$${XL.col(c)}$${row}`; }); r+=Math.ceil(b.items.length/2); }
        else if(b.k==='table'){ b.cols.forEach((c,ci)=>{ if(c.ref) for(let i=0;i<b.rows;i++) refs[`@${b.id}.${i}.${c.ref}`]=`${ws.q}!$${XL.col(colIndex(b,ci))}$${r+1+i}`; }); r+=1+b.rows; }
        else if(b.k==='lines') r+=b.n;
        else r+=1;
        if(b.k==='table'||b.k==='lines') r+=0;
      }
      layout.push(pos);
    }
    const R=k=>refs['@'+k]||'""';
    const sub=f=>f.replace(/@[\w.]+/g,m=>refs[m]||'""');
    plan.forEach(({sd,ws},si)=>{
      ws.widths(sd.widths); if(footer) ws.footer(footer);
      let r=1;
      for(const b of sd.blocks){
        if(b.k==='title'){ ws.set(r,1,b.text,S.title); ws.merge(r,1,r,8); ws.height(r,24); r++; }
        else if(b.k==='sub'){ ws.set(r,1,b.text,S.small); ws.merge(r,1,r,8); r++; }
        else if(b.k==='sec'){ ws.set(r,1,b.text,S.section); ws.merge(r,1,r,8); ws.height(r,18); r++; }
        else if(b.k==='blockhead'){ ws.set(r,1,b.text,S.sub); ws.merge(r,1,r,8); ws.height(r,20); r++; }
        else if(b.k==='note'){ ws.set(r,1,b.text,S.note); ws.merge(r,1,r,8); ws.height(r,Math.min(60,14*Math.ceil(b.text.length/120))); r++; }
        else if(b.k==='lines'){ for(let i=0;i<b.n;i++){ for(let c=1;c<=8;c++) ws.set(r,c,null,S.input); ws.merge(r,1,r,8); ws.height(r,20); r++; } }
        else if(b.k==='fields'){
          b.items.forEach((it,i)=>{
            const row=r+Math.floor(i/2), c=i%2?5:1;
            ws.set(row,c,it.lab,S.label); ws.set(row,c+1,null,S.label); ws.merge(row,c,row,c+1);
            const st=it.fref?(it.kind==='ft'?S.ftime:it.kind==='fd'?S.fdist:S.fnum):it.kind==='time'?S.itime:it.kind==='num'?S.inum:S.input;
            if(it.fref) ws.set(row,c+2,null,st,`IF(${sub(it.fref)}="","",${sub(it.fref)})`);
            else ws.set(row,c+2,it.val===undefined?null:it.val,st);
            ws.set(row,c+3,null,st); ws.merge(row,c+2,row,c+3);
            ws.height(row,18);
          });
          r+=Math.ceil(b.items.length/2);
        }
        else if(b.k==='table'){
          let c=1;
          b.cols.forEach(col=>{ ws.set(r,c,col.h,S.head); if(col.span>1){ for(let k=1;k<col.span;k++) ws.set(r,c+k,null,S.head); ws.merge(r,c,r,c+col.span-1); } c+=col.span||1; });
          ws.height(r,30);
          if(b.freeze) ws.freeze(r);
          for(let i=0;i<b.rows;i++){
            const row=r+1+i; let c=1;
            b.cols.forEach(col=>{
              const span=col.span||1;
              let v=null, st=S.cell, f=null;
              if(col.kind==='idx') v=i+1;
              if(col.pre){ const p=col.pre(i); if(p!==undefined&&p!=='') v=p; if(col.kind==='t') st=S.tnum; }
              if(col.f){ const ff=col.f(row,R,i); if(ff){ f=sub(ff); st=col.kind==='ft'?S.ftime:col.kind==='fd'?S.fdist:col.kind==='fn1'?S.fdist:S.fnum; } }
              if(!col.f&&!col.pre&&col.kind==='time') st=S.itime;
              ws.set(row,c,v,st,f);
              for(let k=1;k<span;k++) ws.set(row,c+k,null,st);
              if(span>1) ws.merge(row,c,row,c+span-1);
              c+=span;
            });
          }
          r+=1+b.rows;
        }
      }
    });
    return wb.save();
  }
  function colIndex(b,ci){ let c=1; for(let k=0;k<ci;k++) c+=b.cols[k].span||1; return c; }

  /* ---------- PDF ---------- */
  function toPdf(doc,tr,footer){
    const M=12, CW=210-2*M, BOT=282;
    const pages=[]; let ops=null, y=0;
    const newPage=()=>{ ops=[]; pages.push(ops); y=M+2; };
    const need=h=>{ if(y+h>BOT){ newPage(); return true; } return false; };
    const wrap=(d,text,w,size,bold)=>{
      const words=String(text).split(/\s+/); const lines=[]; let cur='';
      for(const wd of words){ const t=cur?cur+' '+wd:wd; if(d.width(t,size,bold)<=w||!cur) cur=t; else { lines.push(cur); cur=wd; } }
      if(cur) lines.push(cur); return lines;
    };
    const meas=PDF.create();
    for(const sd of doc.sheets){
      newPage();
      const tot=sd.widths.reduce((a,b)=>a+b,0), cw=sd.widths.map(w=>w/tot*CW);
      const xAt=c=>M+cw.slice(0,c-1).reduce((a,b)=>a+b,0);
      for(const b of sd.blocks){
        if(b.k==='title'){ need(10); const yy=y+5; ops.push(d=>d.font(true,12.5).color(19,33,43).text(M,yy,b.text,{maxw:CW})); y+=8; }
        else if(b.k==='sub'){ if(b.text){ const yy=y+2; ops.push(d=>d.font(false,8.5).color(91,106,116).text(M,yy,b.text,{maxw:CW})); } y+=5; }
        else if(b.k==='sec'){ need(9); const yy=y+1; ops.push(d=>{ d.color(29,78,216).stroke(29,78,216).rect(M,yy,CW,5.6,'F'); d.font(true,8.5).color(255,255,255).text(M+2,yy+4,b.text); }); y+=7.6; }
        else if(b.k==='blockhead'){ need(16); const yy=y+1; ops.push(d=>d.font(true,9.5).color(29,78,216).text(M,yy+4,b.text)); y+=7; }
        else if(b.k==='note'){ const lines=wrap(meas,b.pdf??b.text,CW,7.2,false); need(lines.length*3.4+2); const yy=y; ops.push(d=>{ d.font(false,7.2).color(91,106,116); lines.forEach((l,i)=>d.text(M,yy+3+i*3.4,l)); }); y+=lines.length*3.4+2; }
        else if(b.k==='lines'){ need(b.n*6.5+1); const yy=y; ops.push(d=>{ d.stroke(184,194,204).lw(0.2); for(let i=0;i<=b.n;i++) d.line(M,yy+i*6.5,M+CW,yy+i*6.5); }); y+=b.n*6.5+2; }
        else if(b.k==='fields'){
          const rows=Math.ceil(b.items.length/2), h=9.2;
          for(let rr=0;rr<rows;rr++){
            need(h);
            const yy=y;
            [0,1].forEach(k=>{
              const it=b.items[rr*2+k]; if(!it) return;
              const x0=M+k*(CW/2), w=CW/2-1.5;
              const shade=!!it.fref;
              ops.push(d=>{
                d.stroke(184,194,204).lw(0.2);
                if(shade) d.color(243,244,246).rect(x0,yy,w,h-1.2,'FS'); else d.color(255,255,255).rect(x0,yy,w,h-1.2,'S');
                d.font(false,6.4).color(91,106,116).text(x0+1.2,yy+2.7,it.lab,{maxw:w-2});
                if(it.val!==undefined&&it.val!==null&&it.val!=='') d.font(false,9).color(19,33,43).text(x0+1.2,yy+6.6,String(it.val),{maxw:w-2});
              });
            });
            y+=h;
          }
          y+=1;
        }
        else if(b.k==='table'){
          // columnas con su ancho combinado
          let c=1; const cols=b.cols.map(col=>{ const span=col.span||1, x0=xAt(c), w=cw.slice(c-1,c-1+span).reduce((a,v)=>a+v,0); c+=span; return {...col,x0,w}; });
          const hh=9, rh=5.6;
          const header=()=>{
            const yy=y;
            ops.push(d=>{
              d.stroke(184,194,204).lw(0.2);
              cols.forEach(cl=>{
                d.color(219,230,255).rect(cl.x0,yy,cl.w,hh,'FS');
                const lines=wrap(d,cl.h,cl.w-1.6,6.8,true).slice(0,2);
                d.font(true,6.8).color(19,33,43);
                lines.forEach((l,i)=>d.text(cl.x0+cl.w/2,yy+(lines.length===1?5.6:3.9+i*3.1),l,{align:'center',maxw:cl.w-1}));
              });
            });
            y+=hh;
          };
          need(hh+rh*2); header();
          for(let i=0;i<b.rows;i++){
            if(need(rh)) header();
            const yy=y;
            const vals=cols.map(cl=>cl.kind==='idx'?String(i+1):cl.pre?(cl.pre(i)??''):'');
            ops.push(d=>{
              d.stroke(184,194,204).lw(0.2);
              cols.forEach((cl,k)=>{
                const calc=cl.f&&cl.f(1,()=>'',i)!==null;
                if(calc) d.color(243,244,246).rect(cl.x0,yy,cl.w,rh,'FS'); else d.color(255,255,255).rect(cl.x0,yy,cl.w,rh,'S');
                const v=vals[k];
                if(v!==''){ const s=typeof v==='number'?(tr.num?tr.num(v):String(v)):String(v); d.font(cl.kind==='text',8).color(19,33,43).text(cl.kind==='text'?cl.x0+1.2:cl.x0+cl.w/2,yy+4,s,{align:cl.kind==='text'?'left':'center',maxw:cl.w-1.5}); }
              });
            });
            y+=rh;
          }
          y+=2;
        }
      }
    }
    const d=PDF.create(), n=pages.length;
    pages.forEach((pg,i)=>{
      d.page();
      pg.forEach(fn=>fn(d));
      d.stroke(184,194,204).lw(0.2).line(M,BOT+4,M+CW,BOT+4);
      d.font(false,7).color(91,106,116).text(M,BOT+8,footer||'').text(M+CW,BOT+8,tr('fs.page',i+1,n),{align:'right'});
    });
    return d.save(doc.title);
  }
  return {build,toXlsx,toPdf,schedule,stepSchedule};
})();
if(typeof module!=='undefined') module.exports=FieldSheets;
