/*
 * Generador mínimo de PDF (sin dependencias)
 * Texto en Helvetica (WinAnsi), líneas, rectángulos e imágenes JPEG.
 * Coordenadas en mm, origen arriba a la izquierda. Página A4.
 * Autor: Ing. Javier Gregorio · Licencia MIT
 */
const PDF=(()=>{
  // Anchos de Helvetica y Helvetica-Bold (caracteres 32 a 126, en 1/1000 em)
  const HR=[278,278,355,556,556,889,667,191,333,333,389,584,278,333,278,278,556,556,556,556,556,556,556,556,556,556,278,278,584,584,584,556,1015,667,667,722,722,667,611,778,722,278,500,667,556,833,722,778,667,778,722,667,611,722,667,944,667,667,611,278,278,278,469,556,333,556,556,500,556,556,278,556,556,222,222,500,222,833,556,556,556,556,333,500,278,556,500,722,500,500,500,334,260,334,584];
  const HB=[278,333,474,556,556,889,722,238,333,333,389,584,278,333,278,278,556,556,556,556,556,556,556,556,556,556,333,333,584,584,584,611,975,722,722,722,722,667,611,778,722,278,556,722,611,833,722,778,667,778,722,667,611,722,667,944,667,667,611,333,278,333,584,556,333,556,611,556,611,556,333,611,611,278,278,556,278,889,611,611,611,611,389,556,333,611,556,778,556,556,500,389,280,389,584];
  const W1252={0x20AC:0x80,0x201A:0x82,0x201E:0x84,0x2026:0x85,0x2018:0x91,0x2019:0x92,0x201C:0x93,0x201D:0x94,0x2022:0x95,0x2013:0x96,0x2014:0x97,0x2122:0x99};
  const FALL={'✓':'v','ᵢ':'i','ᴾ':'P','\u0304':'','⇐':'<='};
  // Letras griegas y símbolos matemáticos: fuente Symbol estándar [código, ancho]
  const SYM={'π':[0x70,549],'Δ':[0x44,612],'β':[0x62,549],'α':[0x61,631],'γ':[0x67,411],'η':[0x68,603],'Σ':[0x53,592],'σ':[0x73,603],'μ':[0x6D,576],'τ':[0x74,439],'∫':[0xF2,274],'√':[0xD6,549],'∞':[0xA5,713],'≤':[0xA3,549],'≥':[0xB3,549],'≈':[0xBB,549],'→':[0xAE,987],'⇒':[0xDE,987],'∂':[0xB6,494],'−':[0x2D,549],'′':[0xA2,247]};
  // Superíndices y subíndices: se dibujan como dígitos pequeños desplazados
  const SUPS={'⁰':'0','¹':'1','²':'2','³':'3','⁴':'4','⁵':'5','⁶':'6','⁷':'7','⁸':'8','⁹':'9','⁻':'-'};
  const SUBS={'₀':'0','₁':'1','₂':'2','₃':'3','₄':'4','₅':'5','₆':'6','₇':'7','₈':'8','₉':'9'};
  // Marcas U+E000/E001 encierran superíndices y U+E002/E003 subíndices de cualquier texto
  function runs(str){
    const out=[]; let mode=0;
    for(const ch of String(str)){
      if(ch==='\uE000'){ mode=1; continue; }
      if(ch==='\uE002'){ mode=2; continue; }
      if(ch==='\uE001'||ch==='\uE003'){ mode=0; continue; }
      let k=mode, c=ch;
      if(SUPS[ch]!==undefined){ k=1; c=SUPS[ch]; } else if(SUBS[ch]!==undefined){ k=2; c=SUBS[ch]; }
      const sym=SYM[c]?1:0, last=out[out.length-1];
      if(last&&last.k===k&&last.sym===sym) last.t+=c; else out.push({k,sym,t:c});
    }
    return out;
  }
  const SPECIAL={0x80:556,0x82:222,0x84:333,0x85:1000,0x91:222,0x92:222,0x93:333,0x94:333,0x95:350,0x96:556,0x97:1000,0x99:1000,0xA0:278,0xA1:333,0xB0:400,0xB1:584,0xB2:333,0xB3:333,0xB5:556,0xB7:278,0xB9:333,0xBA:365,0xAA:370,0xBF:611,0xD7:584,0xAB:556,0xBB:556};
  function enc(s){
    let o='';
    for(const ch of String(s)){
      const c=ch.codePointAt(0);
      if(c>=32&&c<127) o+=ch;
      else if(c>=160&&c<=255) o+=String.fromCharCode(c);
      else if(W1252[c]) o+=String.fromCharCode(W1252[c]);
      else if(FALL[ch]) o+=FALL[ch];
      else if(c===10||c===9) o+=' ';
      else o+='?';
    }
    return o;
  }
  function cw(code,bold){
    const T=bold?HB:HR;
    if(code>=32&&code<127) return T[code-32];
    if(SPECIAL[code]) return SPECIAL[code];
    const base=String.fromCharCode(code).normalize('NFD').charAt(0);
    const b=base.charCodeAt(0);
    return b>=32&&b<127?T[b-32]:556;
  }
  const PT=72/25.4, PW=210, PH=297;
  function runW(r,bold){ let w=0; if(r.sym) for(const c of r.t) w+=SYM[c][1]; else { const e=enc(r.t); for(let i=0;i<e.length;i++) w+=cw(e.charCodeAt(i),bold); } return w*(r.k?0.68:1); }
  const f=n=>(Math.round(n*1000)/1000).toString();

  function create(){
    const pages=[], images=[]; let cur=null;
    let font='R', size=10, fill=[0,0,0], stroke=[0,0,0];
    const api={
      page(){ cur={ops:[]}; pages.push(cur); font='R'; size=10; return api; },
      go(i){ cur=pages[i]; return api; },
      count(){ return pages.length; },
      font(b,s){ font=b?'B':'R'; if(s) size=s; return api; },
      size(s){ size=s; return api; },
      color(r,g,b){ fill=[r,g,b]; return api; },
      stroke(r,g,b){ stroke=[r,g,b]; return api; },
      width(str,s,b){ let w=0; for(const r of runs(str)) w+=runW(r,b===undefined?font==='B':b); return w/1000*(s||size)/PT; },
      text(x,y,str,opt={}){
        let s=String(str);
        if(opt.maxw){ while(s.length>1&&api.width(s)>opt.maxw) s=s.slice(0,-2)+'…'; }
        const w=api.width(s);
        let xx=opt.align==='center'?x-w/2:opt.align==='right'?x-w:x;
        for(const r of runs(s)){
          const sz=r.k?size*0.68:size, dy=r.k===1?-size*0.36/PT:r.k===2?size*0.14/PT:0;
          const raw=r.sym?[...r.t].map(c=>String.fromCharCode(SYM[c][0])).join(''):enc(r.t);
          const e=raw.replace(/\\/g,'\\\\').replace(/\(/g,'\\(').replace(/\)/g,'\\)');
          cur.ops.push(`BT ${fill.map(v=>f(v/255)).join(' ')} rg /${r.sym?'F3':font==='B'?'F2':'F1'} ${f(sz)} Tf ${f(xx*PT)} ${f((PH-y-dy)*PT)} Td (${e}) Tj ET`);
          xx+=runW(r,font==='B')/1000*size/PT;
        }
        return api;
      },
      lw(w){ cur.ops.push(`${f(w*PT)} w`); return api; },
      dash(on){ cur.ops.push(on?`[${f(on*PT)} ${f(on*PT)}] 0 d`:'[] 0 d'); return api; },
      line(x1,y1,x2,y2){ cur.ops.push(`${stroke.map(v=>f(v/255)).join(' ')} RG ${f(x1*PT)} ${f((PH-y1)*PT)} m ${f(x2*PT)} ${f((PH-y2)*PT)} l S`); return api; },
      rect(x,y,w,h,mode='S'){
        const op=mode==='F'?'f':mode==='FS'?'B':'S';
        cur.ops.push(`${fill.map(v=>f(v/255)).join(' ')} rg ${stroke.map(v=>f(v/255)).join(' ')} RG ${f(x*PT)} ${f((PH-y-h)*PT)} ${f(w*PT)} ${f(h*PT)} re ${op}`);
        return api;
      },
      // jpeg: cadena binaria (cada carácter es un byte)
      image(jpeg,wpx,hpx,x,y,w,h){
        const id=images.length+1; images.push({data:jpeg,w:wpx,h:hpx});
        cur.ops.push(`q ${f(w*PT)} 0 0 ${f(h*PT)} ${f(x*PT)} ${f((PH-y-h)*PT)} cm /Im${id} Do Q`);
        return api;
      },
      save(title){
        const objs=[];
        const add=s=>{ objs.push(s); return objs.length; };
        const cat=add(null), pagesId=add(null);
        const f1=add('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>');
        const f2=add('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>');
        const f3=add('<< /Type /Font /Subtype /Type1 /BaseFont /Symbol >>');
        const imgIds=images.map(im=>add(`<< /Type /XObject /Subtype /Image /Width ${im.w} /Height ${im.h} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${im.data.length} >>\nstream\n${im.data}\nendstream`));
        const xo=imgIds.length?`/XObject << ${imgIds.map((id,i)=>`/Im${i+1} ${id} 0 R`).join(' ')} >>`:'';
        const kids=[];
        for(const p of pages){
          const content=p.ops.join('\n');
          const cid=add(`<< /Length ${content.length} >>\nstream\n${content}\nendstream`);
          kids.push(add(`<< /Type /Page /Parent ${pagesId} 0 R /MediaBox [0 0 ${f(PW*PT)} ${f(PH*PT)}] /Resources << /Font << /F1 ${f1} 0 R /F2 ${f2} 0 R /F3 ${f3} 0 R >> ${xo} >> /Contents ${cid} 0 R >>`));
        }
        objs[cat-1]=`<< /Type /Catalog /Pages ${pagesId} 0 R >>`;
        objs[pagesId-1]=`<< /Type /Pages /Kids [${kids.map(k=>k+' 0 R').join(' ')}] /Count ${kids.length} >>`;
        const info=add(`<< /Title (${enc(title||'').replace(/[()\\]/g,'')}) /Producer (Ensayos de bombeo) >>`);
        let out='%PDF-1.4\n%\xE2\xE3\xCF\xD3\n'; const off=[];
        objs.forEach((o,i)=>{ off.push(out.length); out+=`${i+1} 0 obj\n${o}\nendobj\n`; });
        const xref=out.length;
        out+=`xref\n0 ${objs.length+1}\n0000000000 65535 f \n`+off.map(o=>String(o).padStart(10,'0')+' 00000 n \n').join('');
        out+=`trailer\n<< /Size ${objs.length+1} /Root ${cat} 0 R /Info ${info} 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
        const bytes=new Uint8Array(out.length);
        for(let i=0;i<out.length;i++) bytes[i]=out.charCodeAt(i)&255;
        return bytes;
      }
    };
    return api;
  }
  return {create,enc,W:PW,H:PH};
})();
if(typeof module!=='undefined') module.exports=PDF;
