/*
 * Ensayos de bombeo — interfaz
 * Autor: Ing. Javier Gregorio · Licencia MIT
 */
{
const $=id=>document.getElementById(id);
const LOC={es:'es-UY',en:'en-US',pt:'pt-BR'}, LI={es:0,en:1,pt:2};
const STORE='ebombeo-v3';
let st;

/* ---------- Textos y formato ---------- */
const tr=(k,...a)=>{ const e=I18N[k]; const s=e?(e[LI[st.lang]]??e[0]):k; return s.replace(/\{(\d+)\}/g,(m,i)=>a[+i]!==undefined?a[+i]:m); };
// Número con coma o punto decimal; acepta también el signo − (U+2212) y la notación 1,5·10⁻³ que muestra la aplicación, y los
// separadores de miles inequívocos (1.234,5 · 1,234.5 · 1.234.567). Un único punto o una única coma es decimal (1.440 → 1,44; ver parse).
const MIL={'.':/^[-+]?[1-9]\d{0,2}(\.\d{3})+$/,',':/^[-+]?[1-9]\d{0,2}(,\d{3})+$/};
const num=v=>{ if(typeof v==='number') return v; if(v===null||v===undefined) return NaN;
  let s=String(v).replace(/\s/g,'').replace(/−/g,'-').replace(/·10([⁻⁺]?[⁰¹²³⁴⁵⁶⁷⁸⁹]+)$/,(m,e)=>'e'+[...e].map(c=>'-+0123456789'['⁻⁺⁰¹²³⁴⁵⁶⁷⁸⁹'.indexOf(c)]).join('')); if(!s) return NaN;
  const c=s.lastIndexOf(','), d=s.lastIndexOf('.'), k=c>d?'.':',', i=Math.max(c,d);
  if(c>=0&&d>=0) s=MIL[k].test(s.slice(0,i))?s.slice(0,i).split(k).join('')+'.'+s.slice(i+1):'';
  else if(s.indexOf(',')<c||s.indexOf('.')<d) s=MIL[c>=0?',':'.'].test(s)?s.replace(/[.,]/g,''):'';
  else s=s.replace(',','.');
  const x=Number(s); return s&&isFinite(x)?x:NaN; };
// los formateadores se guardan por idioma y decimales: crear las opciones en cada llamada costaba unos 75 µs (la tabla de pares de Thiem
// formatea O(n²) números); es lo mismo que x.toLocaleString(LOC, {…})
const NF={}, fmt=(x,d=0)=>!isFinite(x)?'—':typeof x!=='number'?x.toLocaleString(LOC[st.lang],{minimumFractionDigits:d,maximumFractionDigits:d,useGrouping:false})
  :(NF[st.lang+d]||(NF[st.lang+d]=new Intl.NumberFormat(LOC[st.lang],{minimumFractionDigits:d,maximumFractionDigits:d,useGrouping:false}))).format(x);
// n cifras significativas; como en sci, el exponente sube si el redondeo que se muestra llega a 10^(e+1): sig(9,9999; 3) → 10,0 (no 10,00)
const sig=(x,n=3)=>{ if(!isFinite(x)) return '—'; if(x===0) return fmt(0,0); const f=e=>fmt(x,Math.min(Math.max(0,n-1-e),9));
  const e=Math.floor(Math.log10(Math.abs(x))), s=f(e); return Math.abs(parseFloat(s.replace(',','.')))>=10**(e+1)?f(e+1):s; };
const SUP={'-':'⁻','0':'⁰','1':'¹','2':'²','3':'³','4':'⁴','5':'⁵','6':'⁶','7':'⁷','8':'⁸','9':'⁹'};
const sup=k=>String(k).split('').map(c=>SUP[c]).join('');
// el exponente sube si la mantisa redondeada llega a 10 (o el decimal a 10^(e+1)): 9,9999·10⁻⁵ → 1,00·10⁻⁴ (no 10,00·10⁻⁵) y 0,0099999 → 0,0100
// (como sig, con ese exponente). Se mira en el texto que se muestra: fmt redondea el decimal más corto y no el binario (9,995·10⁻⁷ → 1,00·10⁻⁶)
const sci=(x,n=3)=>{ if(!isFinite(x)) return '—'; if(x===0) return '0'; const d=e=>e>=-2&&e<4, f=e=>d(e)?fmt(x,Math.min(Math.max(0,n-1-e),9)):fmt(x/10**e,n-1)+'·10'+sup(e);
  const e=Math.floor(Math.log10(Math.abs(x))), s=f(e); return Math.abs(parseFloat(s.replace(',','.')))>=(d(e)?10**(e+1):10)?f(e+1):s; };
const cl=x=>isFinite(x)?(+(+x).toPrecision(4)).toLocaleString(LOC[st.lang],{useGrouping:false,maximumFractionDigits:8}):'—';
const nfmt=v=>{ const s=String(+(+v).toPrecision(10)); return st.lang==='en'?s:s.replace('.',','); };
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const tickLog=k=>k>=-2&&k<=3?fmt(10**k,Math.max(0,-k)):'10'+sup(k);
const LN10=Math.LN10, PI=Math.PI;
// Logaritmo de las rectas de ajuste: natural (por omisión) o decimal. Las rectas se ajustan contra log10 (b = pendiente por ciclo);
// con ln la pendiente que se muestra es b/ln 10 (lgk) y la ordenada no cambia (X = 0 en el mismo punto)
const L10=()=>st.opt.lg==='10', lgk=()=>L10()?1:LN10, lgB=()=>L10()?10:Math.E, per=()=>tr(L10()?'k.percyc':'k.perln');
// Rótulo del triángulo de pendiente, con el R² de la recta debajo
const slopeT=(x,y,anchor,lab,r2)=>`<text x="${x}" y="${y}" class="ttl" text-anchor="${anchor}">${lab}${L10()?'':' · Δln = 1'}${isFinite(r2)?`<tspan x="${x}" dy="17">R² = ${fmt(r2,4)}</tspan>`:''}</text>`;
// Mínimo y máximo de un arreglo sin Math.min(...a): con más de ~120 000 valores (un registrador) la llamada desbordaba la pila
const minOf=a=>{ let m=Infinity; for(const v of a){ if(v!==v) return NaN; if(v<m) m=v; } return m; }, maxOf=a=>{ let m=-Infinity; for(const v of a){ if(v!==v) return NaN; if(v>m) m=v; } return m; };

/* ---------- Definiciones ---------- */
const GROUPS=[{k:'conf',m:['theis','jacob','thiem','jdist']},{k:'leaky',m:['walton','hj','deglee']},{k:'libre',m:['theisL','jacobL','boulton','dupuit']},{k:'rec',m:['recline','reccurve']},{k:'step',m:['hb']},{k:'sup',m:['sim','imgdist']}];
const METHODS={
  theis:{ds:'conf.time',kind:'type',type:'theis',reg:'t'},
  jacob:{ds:'conf.time',kind:'jacob',reg:'t'},
  thiem:{ds:'conf.dist',kind:'dist',v:'thiem',reg:'p'},
  jdist:{ds:'conf.dist',kind:'dist',v:'jdist',reg:'t'},
  walton:{ds:'leaky.time',kind:'type',type:'walton',reg:'t'},
  hj:{ds:'leaky.dist',kind:'dist',v:'hj',reg:'p'},
  deglee:{ds:'leaky.dist',kind:'deglee',reg:'p'},
  theisL:{ds:'libre.time',kind:'type',type:'theis',corr:true,reg:'t'},
  jacobL:{ds:'libre.time',kind:'jacob',corr:true,reg:'t'},
  boulton:{ds:'libre.boulton',kind:'type',type:'boulton',reg:'t'},
  dupuit:{ds:'libre.dist',kind:'dist',v:'dupuit',reg:'p'},
  recline:{ds:'rec',kind:'recline',reg:'t'},
  reccurve:{ds:'rec',kind:'reccurve',reg:'t'},
  hb:{ds:'step',kind:'step',reg:'t'},
  sim:{ds:'sim',kind:'sim',reg:'t'},
  imgdist:{ds:'bar.time',kind:'imgdist',reg:'t'}
};
const DSTYPE={'conf.time':'time','leaky.time':'time','libre.time':'time','libre.boulton':'time','bar.time':'time','conf.dist':'dist','leaky.dist':'dist','libre.dist':'dist','rec':'rec','step':'step','sim':'sim'};
const QU=[['86.4','L/s'],['24','m³/h'],['1','m³/d']];
const TU=[['86400','s'],['1440','min'],['24','h'],['1','d']];
const FAM={walton:[0.01,0.05,0.1,0.2,0.5,1,1.5,2,2.5],boulton:[0.1,0.2,0.4,0.6,1,1.5,2,3]};

/* ---------- Estado ---------- */
function fromExample(key,ex){
  const d=ex.d, t=DSTYPE[key];
  const n=v=>v===undefined||v===null||v===''?'':nfmt(v);
  const txt=rows=>rows.map(r=>r.map(v=>typeof v==='number'?nfmt(v):v).join('\t')).join('\n');
  if(t==='time') return {exid:ex.id,Q:n(d.Q),Qu:d.Qu,Tu:d.Tu,D:n(d.D),Dp:n(d.Dp),act:d.act||0,obs:d.obs.map(o=>({name:o.name,r:n(o.r),txt:txt(o.data),off:[],m:{}}))};
  if(t==='dist') return {exid:ex.id,Q:n(d.Q),Qu:d.Qu,Tu:d.Tu||'1440',t:n(d.t),D:n(d.D),Dp:n(d.Dp),rw:n(d.rw),txt:txt(d.data),off:(d.ex||[]).slice(),m:{}};
  if(t==='rec') return {exid:ex.id,Q:n(d.Q),Qu:d.Qu,Tu:d.Tu,tp:n(d.tp),r:n(d.r),txt:txt(d.data),off:[],m:{}};
  if(t==='step') return {exid:ex.id,Qu:d.Qu,Tu:d.Tu,dur:n(d.dur),dt:n(d.dt),tfit:n(d.tfit),Qdes:n(d.Qdes),Qs:d.Qs.map(n).join('\n'),txt:txt(d.data),off:[],m:{}};
  return {exid:ex.id,T:n(d.T),S:n(d.S),t:n(d.t),rw:n(d.rw),bnd:d.bnd,bx:n(d.bx),target:n(d.target),wells:txt(d.wells),pts:txt(d.pts),m:{}};
}
function fresh(lang){
  st={v:3,lang:lang||'es',info:{proj:'',site:'',wellP:'',date:'',author:''},group:'conf',method:'theis',gm:{},opt:{res:'s',ulim:'0.01',lg:'ln',theme:'auto',inv:false,deriv:true,fix:false,origin:true,leaky:true,view:'abaco'},fs:{type:'const',np:3,durh:24,ns:4,sdur:120,npts:5},ds:{}};
  for(const k in DSTYPE) st.ds[k]=fromExample(k,EXAMPLES[k][0]);
  return st;
}
// Estado leído (del almacenamiento o de un archivo de proyecto): se completa con los valores por omisión y se validan sus conjuntos de
// datos, porque un archivo editado a mano (o de otra herramienta) podía dejar métodos que fallaban o la página sin poder abrirse.
// Un conjunto sin sus datos (lista de pozos vacía, texto ausente) vuelve al ejemplo y se cuenta (devuelve cuántos: un archivo así no se
// abre, al cargar la página se conservan los demás); los campos que faltan quedan vacíos (las unidades y el borde, como en el ejemplo); el
// pozo activo, los puntos excluidos, los tramos (dos tiempos positivos crecientes), t* y la forma se validan
function adopt(j,lang){
  const base=fresh(LI[j.lang]!==undefined?j.lang:lang); st={...base,...j,opt:{...base.opt,...j.opt},fs:{...base.fs,...j.fs},info:{...base.info,...j.info},ds:{...base.ds,...j.ds}};
  // estados anteriores a la opción de logaritmo: pasan al eje de descensos hacia arriba (el valor por omisión actual)
  if(!j.opt||j.opt.lg===undefined) st.opt.inv=false;
  if(st.opt.lg!=='10') st.opt.lg='ln'; if(!['auto','light','dark'].includes(st.opt.theme)) st.opt.theme='auto';
  if(LI[st.lang]===undefined) st.lang=base.lang; if(!METHODS[st.method]) st.method='theis'; st.group=(GROUPS.find(g=>g.m.includes(st.method))||GROUPS[0]).k;
  const str=v=>typeof v==='string'||typeof v==='number', pos=v=>typeof v==='number'&&v>0&&v<Infinity, obj=v=>!!v&&typeof v==='object'&&!Array.isArray(v);
  const fm=h=>{ if(!Array.isArray(h.off)) h.off=[]; if(!obj(h.m)) h.m={}; for(const k in h.m){ const m=h.m[k]; if(!obj(m)){ delete h.m[k]; continue; }
    if(m.rg!=null&&!(Array.isArray(m.rg)&&m.rg.length===2&&m.rg.every(pos)&&m.rg[0]<m.rg[1])) m.rg=null; if(m.ts!=null&&!pos(m.ts)) m.ts=null; if(m.sh!=null&&!(Array.isArray(m.sh)&&m.sh.every(pos))) delete m.sh; } };
  let bad=0;
  for(const k in DSTYPE){
    const t=DSTYPE[k], d=st.ds[k], ex=base.ds[k];
    if(!obj(d)||(t==='time'?!(Array.isArray(d.obs)&&d.obs.length&&d.obs.every(obj)):t==='sim'?!(str(d.wells)&&str(d.pts)):!str(d.txt)||t==='step'&&!str(d.Qs))){ st.ds[k]=ex; bad++; continue; }
    for(const f in ex) if(typeof ex[f]==='string'&&!str(d[f])) d[f]=/^(Qu|Tu|bnd)$/.test(f)?ex[f]:'';
    if(t==='time'){ d.act=Math.max(0,Math.min(d.obs.length-1,Math.floor(+d.act)||0)); d.obs.forEach((o,i)=>{ for(const f of ['name','r','txt']) if(!str(o[f])) o[f]=f==='name'?'P'+(i+1):''; fm(o); }); }
    else if(t==='sim'){ if(!obj(d.m)) d.m={}; } else fm(d);
  }
  return bad;
}
function load(){
  try{ const j=JSON.parse(localStorage.getItem(STORE)||'null'); if(j&&j.v===3&&j.ds){ adopt(j,'es'); return; } }catch(e){}
  fresh('es');
}
const save=()=>{ try{ localStorage.setItem(STORE,JSON.stringify(st)); }catch(e){} };

const M=()=>METHODS[st.method], DS=()=>st.ds[M().ds];
const Qd=ds=>num(ds.Q)*num(ds.Qu);
const tf=ds=>num(ds.Tu)||1440;
const tuL=ds=>(TU.find(u=>u[0]===ds.Tu)||TU[1])[1];
const obsOf=ds=>ds.obs[Math.max(0,Math.min(ds.act||0,ds.obs.length-1))];
const mst=(h,k)=>{ h.m=h.m||{}; return h.m[k]||(h.m[k]={}); };

/* ---------- Datos pegados ----------
 * Una fila por línea (fin de línea \n, \r\n o \r). Columnas separadas por tabuladores, punto y coma o espacios; en una línea sin
 * tabuladores ni punto y coma, la coma separa columnas (CSV) si no hay espacios ('0.5,1.2,7'), o si toda coma va seguida de un espacio
 * (o del fin de línea) y ninguna columna queda con espacios ('0.5, 1.2'); si no, es decimal ('0,5 1,2 7'; '12 ,5' → 12 y 0,5; '0,5, 1,2'
 * y '0.5 ,1.2' no se leen); como antes, una sola columna con una única coma se parte en ella ('0.5,1.2;'). Así toda fila que se leía
 * antes se sigue separando igual. Números según num(). Un número con un solo
 * separador seguido de tres cifras (1.440, 1,440) se lee con separador de miles solo si otro número de la misma línea muestra el
 * decimal opuesto: '1.440⇥0,5' → 1440; '1.440⇥0.5' → 1,44. Si en otra fila ese separador se lee como decimal (un decimal sin
 * ambigüedad, '2⇥1.31', o un número así sin esa pista, '2⇥1.375', salvo en la última línea sin fin de línea, que puede estar a medio
 * escribir), una de las dos lecturas está mal: las filas leídas como miles se anotan en .mil y se avisan con say(), sin cambiar su
 * valor ('1⇥0,5', '0,5⇥1.250' → 1250, '2⇥1.31').
 * Las líneas que empiezan con un número y no se pueden leer se anotan en .skip (números de línea) y se avisan con say(), salvo la
 * última si está incompleta y sin fin de línea (un solo valor, o el segundo vacío, un signo o el comienzo de un número después de un
 * primero válido: '1⇥.', '1⇥1.2e-', '0,5⇥1,5·10⁻'; la fila que se está escribiendo).
 * Los últimos textos leídos quedan en memoria (LRU), porque un redibujo pide los mismos datos varias veces: no modificar el resultado.
 */
const cols=l=>{ l=String(l).replace(/−/g,'-').trim(); const c=/,/.test(l)&&!/[\t;]/.test(l)&&(!/\s/.test(l)||!/,\S/.test(l))?l.split(/\s*,\s*/):null; if(c&&!c.some(t=>/\s/.test(t))) return c;
  const tk=l.split(/[\s;]+/).filter(Boolean); return tk.length===1&&(tk[0].match(/,/g)||[]).length===1?tk[0].split(','):tk; };
const DEC={',':/^[-+]?(\d*,\d+(e[-+]?\d+)?|[1-9]\d{0,2}(\.\d{3})+,\d*)$/i,'.':/^[-+]?(\d*\.\d+(e[-+]?\d+)?|[1-9]\d{0,2}(,\d{3})+\.\d*)$/i};
const G3={',':/^[-+]?[1-9]\d{0,2},\d{3}$/,'.':/^[-+]?[1-9]\d{0,2}\.\d{3}$/};
const hasDec=(tk,k)=>tk.some(t=>DEC[k].test(t)&&!G3[k].test(t));
const PRE=/^[-+]?\d*[.,]?\d*([eE][-+]?|·(10?[⁻⁺]?)?)?$/; // número a medio escribir: signo, separador, exponente o ·10⁻ incompletos
const PC=new Map();
function parse(txt){
  txt=String(txt||''); let out=PC.get(txt);
  if(out){ PC.delete(txt); PC.set(txt,out); return out; }
  out=[]; out.skip=[]; let i=0; const lines=txt.split(/\r\n?|\n/), mil={'.':[],',':[]}, dec={};
  lines.forEach((line,n)=>{
    let tk=cols(line), g='';
    if(tk.some(t=>G3['.'].test(t)||G3[','].test(t))){ const k=hasDec(tk,',')&&!hasDec(tk,'.')?'.':hasDec(tk,'.')&&!hasDec(tk,',')?',':''; if(k&&tk.some(t=>G3[k].test(t))){ tk=tk.map(t=>G3[k].test(t)?t.replace(k,''):t); g=k; } }
    const a=num(tk[0]), b=num(tk[1]);
    if(tk.length>=2&&isFinite(a)&&isFinite(b)){ out.push({a,b,c:num(tk[2]),i}); i++; if(g) mil[g].push(n+1); for(const k of '.,') if(tk.some(t=>DEC[k].test(t)&&(n<lines.length-1||!G3[k].test(t)))) dec[k]=true; }
    else if(/^\s*["']?[-+−]?[.,]?\d/.test(line)&&!(n===lines.length-1&&(tk.filter(Boolean).length<2||/^[-+]?$/.test(tk[1])||isFinite(a)&&PRE.test(tk[1])))) out.skip.push(n+1);
  });
  out.mil=[...(dec['.']?mil['.']:[]),...(dec[',']?mil[',']:[])].sort((x,y)=>x-y); // filas leídas como miles con ese separador decimal en otra fila
  if(PC.size>=8) PC.delete(PC.keys().next().value);
  PC.set(txt,out);
  const ln=k=>lines[k-1].trim().replace(/\s+/g,' ').slice(0,40), ms=[...(out.skip.length?[tr('msg.skip',out.skip.length,out.skip[0],ln(out.skip[0]))]:[]),...(out.mil.length?[tr('msg.mil',out.mil.length,out.mil[0],ln(out.mil[0]))]:[])];
  if(ms.length) say(ms.join(' '));
  return out;
}
// Las últimas 4 series quedan en memoria (clave: texto, unidad de tiempo, D y puntos excluidos), porque un redibujo pide la misma
// serie varias veces: cada llamada devuelve un arreglo nuevo, pero los puntos son compartidos y no se deben modificar.
const TC=[];
function tpts(ds,o,corr){
  const txt=String(o.txt||''), D=corr?num(ds.D):NaN, f=tf(ds), k=f+'|'+D+'|'+JSON.stringify(o.off||[]);
  let e=TC.find(e=>e.txt===txt&&e.k===k);
  if(!e){ const off=new Set(o.off||[]); e={txt,k,v:parse(txt).map(p=>({t:p.a,s:D>0?Core.corrLibre(p.b,D):p.b,raw:p.b,i:p.i,on:!off.has(p.i),td:p.a/f})).filter(p=>p.t>0)}; TC.unshift(e); TC.length=Math.min(TC.length,4); }
  return e.v.slice();
}
const inR=(v,rg)=>!rg||(v>=rg[0]*0.99999&&v<=rg[1]*1.00001);
function toggle(h,i){ const s=new Set(h.off||[]); s.has(i)?s.delete(i):s.add(i); h.off=[...s]; }

// Derivada logarítmica de Bourdet (L en unidades de ln t)
function bourdet(P,L=0.2){
  const p=P.filter(q=>q.t>0).slice().sort((a,b)=>a.t-b.t), n=p.length, out=[], lt=p.map(q=>Math.log(q.t));
  // j: último punto (≥ 1) a L o más antes de i, si no 0; k: primer punto (≤ n−2) a L o más después de i, si no n−1.
  // Ambos solo avanzan con i, así que el cálculo es lineal también con series de registradores de miles de puntos.
  for(let i=1,j=0,k=1;i<n-1;i++){
    const x=lt[i];
    while(j<i-1&&x-lt[j+1]>=L) j++;
    if(k<=i) k=i+1; while(k<n-1&&lt[k]-x<L) k++;
    const d1=x-lt[j], d2=lt[k]-x;
    if(!(d1>0&&d2>0)) continue;
    const m1=(p[i].s-p[j].s)/d1, m2=(p[k].s-p[i].s)/d2;
    out.push({t:p[i].t,d:(m1*d2+m2*d1)/(d1+d2)});
  }
  return out;
}

// Curvas tipo adimensionales en memoria: W y dW/d ln(1/u) en función de log10(1/u)
// Se descarta la usada hace más tiempo (LRU): las curvas de la familia, pedidas en cada cuadro, no se recalculan al mover un control
const CC=new Map();
function fcurve(key,f,l0=-1.5,l1=10){
  if(CC.has(key)){ const c=CC.get(key); CC.delete(key); CC.set(key,c); return c; }
  if(CC.size>160) CC.delete(CC.keys().next().value);
  const c=[], n=Math.round((l1-l0)/0.025);
  for(let i=0;i<=n;i++){ const lx=l0+i*0.025; c.push({lx,w:f(10**-lx)}); }
  for(let i=0;i<c.length;i++){ const a=c[Math.max(0,i-1)], b=c[Math.min(c.length-1,i+1)]; c[i].dw=(b.w-a.w)/((b.lx-a.lx)*LN10); }
  CC.set(key,c); return c;
}
const curve=(type,sh)=>fcurve(type+'|'+sh.map(v=>(+v).toPrecision(4)).join(','),u=>Core.TYPE[type].f(u,sh));
let freezeR=null;
const FAMA={walton:[0.01,0.03,0.05,0.1,0.15,0.2,0.3,0.4,0.5,0.6,0.7,0.8,0.9,1,1.5,2,2.5],boulton:[0.1,0.2,0.3,0.4,0.6,0.8,1,1.5,2,2.5,3]};
function famLabels(F,items){
  let g=''; const used=[];
  const box=(x,w,a)=>a==='middle'?[x-w/2,x+w/2]:a==='start'?[x,x+w]:[x-w,x];
  const hit=(b,y)=>used.some(u=>Math.abs(u.y-y)<11&&u.b[0]<b[1]+4&&b[0]<u.b[1]+4);
  const list=items.slice().sort((a,b)=>(b.bold?1:0)-(a.bold?1:0)||a.y-b.y);
  for(const it of list){
    if(!(it.y>F.T+10&&it.y<F.T+F.ph-4)) continue;
    const w=String(it.text).length*(it.bold?7:6)+2, a=it.anchor||'end';
    let x=it.x, b=box(x,w,a), k=0;
    while(hit(b,it.y)&&k<5){ x-=w+8; b=box(x,w,a); k++; }
    if(hit(b,it.y)||b[0]<F.L+4) continue;
    used.push({y:it.y,b});
    g+=`<text class="fam${it.bold?' famb':''}" x="${x}" y="${it.y-3}" text-anchor="${a}">${it.text}</text>`;
  }
  return g;
}
// Ejes de los datos reales sobre el ábaco (arriba y a la derecha)
// Las décadas se cuentan con logaritmos para no desbordar con escalas extremas (L = 1,8·10³⁰⁸ en De Glee colgaba la pestaña);
// con una escala no finita no hay eje, y nunca se recorren más de 400 décadas
function dataAxes(F,sx,sy,xl,yl){
  let g='', ex='';
  const at=(k,s)=>{ const v=10**k/s; return v>0&&v<Infinity?v:10**(k-Math.log10(s)); };
  const lx=Math.log10(sx), kx0=Math.floor(F.x0+lx)-1, kx1=Math.ceil(F.x1+lx)+1;
  for(let k=kx0;k<=kx1&&k-kx0<400;k++){ const x=F.X(at(k,sx)); if(!(x>=F.L-1&&x<=F.L+F.pw+1)) continue; g+=`<line class="ov" x1="${x}" x2="${x}" y1="${F.T}" y2="${F.T+F.ph}"/>`; ex+=`<text class="ovt" x="${x}" y="${F.T-9}" text-anchor="middle">${tickLog(k)}</text>`; }
  const ly=Math.log10(sy), ky0=Math.floor(F.y0+ly)-1, ky1=Math.ceil(F.y1+ly)+1;
  for(let k=ky0;k<=ky1&&k-ky0<400;k++){ const y=F.Y(at(k,sy)); if(!(y>=F.T-1&&y<=F.T+F.ph+1)) continue; g+=`<line class="ov" y1="${y}" y2="${y}" x1="${F.L}" x2="${F.L+F.pw}"/>`; ex+=`<text class="ovt" x="${F.L+F.pw+6}" y="${y+4}">${tickLog(k)}</text>`; }
  ex+=`<text class="ovt ttl" x="${F.L+F.pw+F.R-4}" y="${F.T-9}" text-anchor="end">${esc(xl)}</text><text class="ovt ttl" transform="translate(${F.L+F.pw+F.R-6} ${F.T+F.ph/2}) rotate(-90)" text-anchor="middle">${esc(yl)}</text>`;
  return {g,ex};
}

/* ---------- Gráficos ---------- */
let clipN=0;
// Paso redondo (1, 2, 2,5 o 5 por una potencia de 10); 1 si x no es un número positivo finito
const nice=x=>{ if(!(x>0&&x<Infinity)) return 1; const e=Math.max(-323,Math.floor(Math.log10(x))), f=x/10**e; return (f<=1?1:f<=2?2:f<=2.5?2.5:f<=5?5:10)*10**e; };
// Rango lineal [a, b, paso]; con datos no finitos o que desbordan devuelve un rango válido (con NaN, frame no terminaba)
function linR(lo,hi,n){ if(!isFinite(lo)) lo=0; if(!(hi>lo&&hi<Infinity)) hi=lo+Math.max(1,Math.abs(lo)*1e-9); const s=nice((hi-lo)/n), a=Math.floor(lo/s+1e-9)*s, b=Math.ceil(hi/s-1e-9)*s; return b>a&&isFinite(a)&&isFinite(b)?[a,b,s]:[0,1,nice(1/n)]; }
// Rango logarítmico en décadas enteras; siempre finito (sin desbordar con valores extremos) y sin límite de cantidad de valores
function logR(vals,pad=1.3,min=2){ let lo=Infinity, hi=0; for(const x of vals) if(x>0&&isFinite(x)){ if(x<lo) lo=x; if(x>hi) hi=x; } if(!(hi>0)) return [0,2]; const la=Math.log10(lo/pad), lb=Math.log10(hi*pad); let a=Math.floor(isFinite(la)?la:Math.log10(lo)-Math.log10(pad)), b=Math.ceil(isFinite(lb)?lb:Math.log10(hi)+Math.log10(pad)); while(b-a<min) a--; return [a,b]; }
// Decimales que necesita el paso de las marcas (2,5 → 1; 0,25 → 2; 50 → 0)
const stepDec=s=>{ for(let d=0;d<9;d++){ const x=s*10**d; if(Math.abs(x-Math.round(x))<1e-6*Math.max(1,x)) return d; } return 9; };
const tickLin=(v,s)=>fmt(v,stepDec(s));
function frame(W,H,o){
  const sm=W<520, L=sm?46:60, R=o.right?(sm?40:54):16, T=o.top===2?46:o.top?30:14, B=42;
  const pw=Math.max(20,W-L-R), ph=Math.max(20,H-T-B);
  const fx=o.xlog?Math.log10:v=>v, fy=o.ylog?Math.log10:v=>v;
  // Un rango no finito o vacío (datos imposibles), o en escala logarítmica fuera de ±400 décadas, pasa a [0, 1]; un paso inválido se
  // recalcula y cada bucle de marcas tiene un tope: el gráfico siempre termina
  const rg=(r,lg)=>isFinite(r[0])&&isFinite(r[1])&&r[1]>r[0]&&(!lg||r[0]>-400&&r[1]<400)?r:[0,1], stp=(s,a,b)=>s>0&&(b-a)/s<=50?s:nice((b-a)/5);
  const [x0,x1]=rg(o.x,o.xlog), [y0,y1]=rg(o.y,o.ylog);
  const X=v=>L+(fx(v)-x0)/(x1-x0)*pw;
  const Y=o.inv?v=>T+(fy(v)-y0)/(y1-y0)*ph:v=>T+(y1-fy(v))/(y1-y0)*ph;
  const ix=px=>{ const q=x0+(px-L)/pw*(x1-x0); return o.xlog?10**q:q; };
  const iy=py=>{ const q=o.inv?y0+(py-T)/ph*(y1-y0):y1-(py-T)/ph*(y1-y0); return o.ylog?10**q:q; };
  let g='';
  if(o.xlog){
    const span=x1-x0;
    if(span<0.999){
      // Rango ampliado de menos de un ciclo: marcas lineales dentro del eje logarítmico
      const a=10**x0, b=10**x1, s=nice((b-a)/(sm?3:5)), h=s/2;
      for(let i=Math.ceil(a/h-1e-9),n=0;n<200;i++,n++){ const v=i*h; if(!(v<=b*(1+1e-9))) break; if(!(v>0)) continue; const maj=i%2===0; g+=`<line class="${maj?'gM':'gm'}" x1="${X(v)}" x2="${X(v)}" y1="${T}" y2="${T+ph}"/>`; if(maj) g+=`<text x="${X(v)}" y="${T+ph+17}" text-anchor="middle">${tickLin(v,s)}</text>`; }
    }else{
      const every=span>(sm?4:8)?2:1, kA=Math.floor(x0+1e-9), kB=Math.min(Math.ceil(x1-1e-9),kA+400), mid=span<1.6;
      for(let k=kA;k<=kB;k++) for(let m=1;m<10;m++){
        const lv=k+Math.log10(m); if(lv<x0-1e-9||lv>x1+1e-9) continue;
        const x=X(m*10**k); g+=`<line class="${m===1?'gM':'gm'}" x1="${x}" x2="${x}" y1="${T}" y2="${T+ph}"/>`;
        if(m===1){ if((k-kA)%every===0) g+=`<text x="${x}" y="${T+ph+17}" text-anchor="middle">${tickLog(k+(o.xshift||0))}</text>`; }
        else if(mid&&(m===2||m===5)) g+=`<text x="${x}" y="${T+ph+17}" text-anchor="middle">${sig(m*10**k,1)}</text>`;
      }
    }
  }else{
    const s=stp(o.xs,x0,x1), h=s/2;
    for(let i=Math.ceil(x0/h-1e-9),n=0;n<200;i++,n++){ const v=(i*h)||0; if(!(v<=x1+1e-9)) break; const maj=i%2===0; g+=`<line class="${maj?'gM':'gm'}" x1="${X(v)}" x2="${X(v)}" y1="${T}" y2="${T+ph}"/>`; if(maj&&(!sm||i%4===0)) g+=`<text x="${X(v)}" y="${T+ph+17}" text-anchor="middle">${tickLin(v,s)}</text>`; }
  }
  if(o.ylog){
    for(let k=y0;k<=Math.min(y1,y0+400);k++){
      for(let m=1;m<10;m++){ if(k===y1&&m>1) break; const y=Y(m*10**k); g+=`<line class="${m===1?'gM':'gm'}" y1="${y}" y2="${y}" x1="${L}" x2="${L+pw}"/>`; }
      g+=`<text x="${L-7}" y="${Y(10**k)+4}" text-anchor="end">${tickLog(k)}</text>`;
    }
  }else{
    const s=stp(o.ys,y0,y1), h=s/2;
    for(let i=Math.ceil(y0/h-1e-9),n=0;n<200;i++,n++){ const v=(i*h)||0; if(!(v<=y1+1e-9)) break; const maj=i%2===0; g+=`<line class="${maj?'gM':'gm'}" y1="${Y(v)}" y2="${Y(v)}" x1="${L}" x2="${L+pw}"/>`; if(maj) g+=`<text x="${L-7}" y="${Y(v)+4}" text-anchor="end">${tickLin(v,s)}</text>`; }
  }
  g+=`<rect class="ax" x="${L}" y="${T}" width="${pw}" height="${ph}"/>`;
  g+=`<text x="${L+pw/2}" y="${H-6}" text-anchor="middle">${esc(o.xl)}</text>`;
  g+=`<text transform="translate(13 ${T+ph/2}) rotate(-90)" text-anchor="middle">${esc(sm&&o.yls||o.yl)}</text>`; // yls: título corto para gráficos angostos
  const id='cp'+(++clipN);
  return {L,R,T,B,pw,ph,X,Y,ix,iy,x0,x1,y0,y1,g,sm,clip:`<defs><clipPath id="${id}"><rect x="${L}" y="${T}" width="${pw}" height="${ph}"/></clipPath></defs><g clip-path="url(#${id})">`};
}
const empty=(W,H,msg)=>({svg:`<text x="${W/2}" y="${H/2}" text-anchor="middle">${esc(msg)}</text>`,geo:null});
const pathOf=pts=>pts.map((p,i)=>(i?'L':'M')+p[0].toFixed(1)+' '+Math.max(-1e4,Math.min(1e4,p[1])).toFixed(1)).join('');
function handles(F,rg,cls){ let g=''; for(const t of rg){ const x=F.X(t); if(x<F.L-1||x>F.L+F.pw+1) continue; g+=`<line class="${cls||'hd'}" x1="${x}" x2="${x}" y1="${F.T}" y2="${F.T+F.ph}"/><rect class="${cls?'hg2':'hg'}" x="${x-5}" y="${F.T+F.ph-30}" width="10" height="26" rx="3"/>`; } return g; }
function rangeShade(F,rg){ const a=Math.max(F.L,F.X(rg[0])), b=Math.min(F.L+F.pw,F.X(rg[1])); return `<rect class="rng" x="${a}" y="${F.T}" width="${Math.max(0,b-a)}" height="${F.ph}"/>`; }
// en los métodos corregidos (D > 0) los puntos y la derivada son del descenso corregido s′
function legend(x,y,deriv){ if(!deriv) return ''; const c=M().corr&&num(DS().D)>0?'c':''; return `<circle class="pt" cx="${x+4}" cy="${y-4}" r="3.6"/><text x="${x+12}" y="${y}">${esc(tr('lg.s'+c))}</text><circle class="dv" cx="${x+4}" cy="${y+14}" r="3.4"/><text x="${x+12}" y="${y+18}">${esc(tr('lg.d'+c))}</text>`; }

/* ---------- Ajustes auxiliares ---------- */
// Submuestra de una serie larga (registradores): a lo sumo n puntos repartidos en log t, ordenados por t (el primero de cada
// intervalo de ancho rango/(n − 1) en ln t). Las series de n puntos o menos vuelven sin cambios.
function logSub(P,n){
  if(P.length<=n) return P;
  const Q=P.slice().sort((a,b)=>a.t-b.t), l0=Math.log(Q[0].t), d=(Math.log(Q[Q.length-1].t)-l0)/(n-1), out=[];
  if(!(d>0)) return Q.slice(0,n);
  let k=-1; for(const p of Q){ const j=Math.round((Math.log(p.t)-l0)/d); if(j>k){ out.push(p); k=j; } }
  return out;
}
function initType(type,P,sh){
  // búsqueda en grilla de B con A óptimo en forma cerrada; es solo el punto de partida, así que bastan 40 puntos repartidos en log t
  P=logSub(P,40);
  const f=Core.TYPE[type].f; let best=null;
  const t0=Math.log10(minOf(P.map(p=>p.t))), t1=Math.log10(maxOf(P.map(p=>p.t)));
  for(let lb=t0-4;lb<=t1+1;lb+=0.1){
    const B=10**lb, w=P.map(p=>f(B/p.t,sh));
    let sw=0,ww=0; P.forEach((p,i)=>{ sw+=p.s*w[i]; ww+=w[i]*w[i]; });
    if(!(ww>0)) continue;
    const A=sw/ww; let e=0; P.forEach((p,i)=>{ e+=(Math.log(p.s)-Math.log(Math.max(A*w[i],1e-12)))**2; });
    if(!best||e<best.e) best={A,B,e};
  }
  return best;
}
// Ajuste automático. Arranques: el punto actual, si lo hay (el ajuste anterior al rehacerlo, o el arrastrado al pulsar Ajustar), y la
// grilla de initType con la forma actual; en Boulton, cuyo objetivo tiene mínimos locales en el interior y junto a las cotas, también
// con cada forma de BGRID (r/B = 0,01 lleva a datos sin drenaje diferido, con r/B y Sy/S en sus cotas mínimas); en Walton, si se llega
// al tope o r/L queda en (o junto a) 3, con r/L ∈ {0,01; 0,3; 1; 2; 3}. Al rehacer en silencio un ajuste automático de forma libre
// (cambiaron los puntos, el tramo o D), la grilla de Boulton se omite solo si el anterior y el rehecho desde él quedan en el interior,
// sin tope y con la forma bien determinada (errores estándar de ln Sy y ln B de hasta 1, como en res), y la selección no creció: sigue
// ese mínimo, y un toque o una barra no recorre las doce formas. Si no (una cota, la forma mal determinada, una barra hacia afuera o
// puntos que vuelven) la recorre: siguiendo el mínimo de una selección más corta, al volver la barra el ajuste podía quedar en uno
// equivocado (S de 70 a 90 veces menor, con un aviso que culpaba a los datos). Gana el menor objetivo del
// modo de residuos activo (s o log s); ante un empate queda el primero (así, rehacer un ajuste que ya corresponde a la selección lo
// deja prácticamente igual). Series largas (registradores): se ajusta una submuestra de a lo sumo NSUB puntos repartidos en log t,
// los arranques se exploran con NEXP de ellos y el mejor se refina con los NSUB; el RMS y los puntos usados se informan con toda la
// selección (en res). silent: sin mensajes.
// Guarda en m: A, B, sh, se (de ln A, ln B y ln forma), seS (de ln S), cov, bnd (parámetros en una cota), capped, nfit (puntos ajustados),
// nsel (seleccionados) y key (la selección ajustada, typeKey).
const NSUB=300, NEXP=40, BGRID=[0.01,0.1,0.3,1].flatMap(a=>[10,100,1000].map(b=>[a,b]));
// Selección con que se hace un ajuste automático: puntos excluidos, tramo, D de la corrección (métodos corregidos), modo de residuos y
// forma fija. Si cambia (barras, puntos, 'Incluir todos', D, opciones o puntos excluidos en otro método del mismo pozo), ensureType
// rehace el ajuste automático; res() da la nota de ajuste automático y los ± solo si coincide. El tramo está en los números del usuario
// y B en días: al cambiar la unidad de tiempo se reescala B (onField) y no hace falta rehacerlo. Q y r no entran: T y S se calculan al
// mostrarlos con los valores actuales.
const typeKey=(ds,o,m)=>{ const D=num(ds.D); return [(o.off||[]).slice().sort((a,b)=>a-b),m.rg,M().corr&&D>0?D:0,st.opt.res,Core.TYPE[M().type].shape.length&&st.opt.fix?1:0].join('|'); };
// Parámetro i de la forma en una cota del ábaco o a menos de tol de ella en ln (lm marca solo la cota exacta y a veces para un poco
// antes, p. ej. r/B = 2,9973): −1 en la mínima, 1 en la máxima, 0 en el interior
const atB=(type,sh,i,tol)=>{ const s=Core.TYPE[type].shape[i], l=Math.log(sh[i]); return l-Math.log(s.min)<=tol?-1:Math.log(s.max)-l<=tol?1:0; };
// Estado de un ajuste de curva tipo para res y los subtítulos de los gráficos. au: ajuste automático de la selección actual; bd: forma
// en una cota del ábaco (atB); seS: error estándar de ln S; wS: aviso de S no determinado ('' si S vale; entonces se muestra '—'):
// Boulton con r/B en la cota superior (los datos solo fijan S + Sy), B en su cota, o error estándar de ln S de más de ln 10.
function typeDet(ds,o,m,type,S){
  const au=!!(m.auto&&m.se&&m.key===typeKey(ds,o,m)), bd=Core.TYPE[type].shape.map((s,i)=>au&&m.bnd&&m.bnd.length>2+i?atB(type,m.sh,i,1e-3):0);
  const seS=au?m.seS??Math.hypot(m.se[0],m.se[1]):NaN;
  const wS=type==='boulton'&&bd[0]>0?tr('k.bS',sci(S,3),sci(S*(1+m.sh[1]),3)):au&&m.bnd&&m.bnd[1]?tr('k.rcbnd','S',sci(S,3)):seS>LN10&&seS<Infinity?tr('k.rcse','S',sci(S,3)):'';
  return {au,bd,seS,wS};
}
const cmpB=k=>k>0?'≤ ':k<0?'≥ ':''; // prefijo de un valor que solo queda acotado (forma en una cota)
function fitTypeNow(ds,o,m,silent){
  const type=M().type, nsh=Core.TYPE[type].shape.length, fix=st.opt.fix, mode=st.opt.res, f=Core.TYPE[type].f;
  const P=tpts(ds,o,M().corr).filter(p=>p.on&&p.s>0&&inR(p.t,m.rg));
  if(P.length<3+(fix?0:nsh)){ if(!silent) say(tr('msg.need3')); return false; }
  const pts=logSub(P,NSUB).map(p=>({t:p.td,s:p.s})), ex=logSub(pts,NEXP);
  const ob=(c,Q)=>Q.reduce((a,p)=>{ const v=c.A*f(c.B/p.t,c.sh); return a+(mode==='log'?(Math.log(p.s)-Math.log(Math.max(v,1e-300)))**2:(p.s-v)**2); },0);
  const fit=(Q,A0,B0,sh,b)=>{ const c=Core.fitType(type,Q,A0,B0,sh,mode,fix); return c.A>0&&c.B>0&&isFinite(c.rms)&&isFinite(c.ob=ob(c,Q))&&(!b||c.ob<b.ob*(1-1e-9))?c:b; };
  // estado de la forma de un ajuste: en qué cota queda (o a menos de 1 % en ln de ella) cada parámetro. pv: el del ajuste automático
  // que se rehace, si convergió con la forma libre y el mismo modo de residuos (el penúltimo campo de su clave; otro modo es otro objetivo)
  const sb=c=>c.sh.map((_,i)=>atB(type,c.sh,i,0.01)).join(), pv=silent&&m.auto&&!m.capped&&m.bnd&&m.bnd.length===2+nsh&&String(m.key).endsWith(`|${mode}|0`)?sb(m):null;
  let best=m.A>0&&m.B>0&&isFinite(m.A*m.B)?fit(pts,m.A,m.B,m.sh,null):null, e=ex===pts?best:null;
  const from=sh=>{ const g=initType(type,ex,sh); if(g) e=fit(ex,g.A,g.B,sh,e); };
  from(m.sh);
  const sq=(V,g)=>Math.sqrt(Math.max(0,g.reduce((a,x,i)=>a+x*g.reduce((b,y,j)=>b+y*V[i][j],0),0))), poor=c=>!c.cov||c.cov.length!==4||sq(c.cov,[-1,1,0,1])>1||sq(c.cov,[0,0,-1,0])>1;
  if(!fix&&type==='boulton'&&!(pv!==null&&!/1/.test(pv)&&best&&!best.capped&&sb(best)===pv&&P.length<=m.nsel&&!poor(best))) BGRID.forEach(sh=>from(sh));
  if(!fix&&type==='walton'&&e&&(e.capped||atB(type,e.sh,0,0.01)>0)) for(const a of [0.01,0.3,1,2,3]) from([a]);
  best=ex===pts?e:e?fit(pts,e.A,e.B,e.sh,best):best;
  if(!best) return false;
  Object.assign(m,{A:best.A,B:best.B,sh:best.sh,auto:true,se:best.se,seS:best.seS,cov:best.cov,bnd:best.bnd,capped:best.capped,nfit:pts.length,nsel:P.length,key:typeKey(ds,o,m)});
  return true;
}
// Prepara el ajuste del método activo. Un ajuste automático cuya selección cambió se rehace aquí, con cada dibujo, salvo mientras se
// arrastra una barra del tramo (se rehace al soltarla: up() dibuja ya sin arrastre) o si el botón Ajustar lo va a hacer enseguida
// (now); si ya no se puede ajustar (pocos puntos) queda como manual. Los ajustes manuales (arrastrados o con la forma elegida) no se tocan.
function ensureType(ds,o,now){
  const m=mst(o,st.method), ty=Core.TYPE[M().type];
  const P=tpts(ds,o,M().corr).filter(p=>p.s>0);
  if(!P.length) return null;
  if(!m.rg) m.rg=[minOf(P.map(p=>p.t)),maxOf(P.map(p=>p.t))];
  if(!m.sh||m.sh.length!==ty.shape.length) m.sh=ty.shape.map(s=>s.def);
  if(!(m.A>0&&m.B>0)) fitTypeNow(ds,o,m,true);
  else if(m.auto&&!now&&!(drag&&drag.h&&drag.moved)&&m.key!==typeKey(ds,o,m)&&!fitTypeNow(ds,o,m,true)) m.auto=false;
  if(!(m.A>0&&m.B>0)){ const ss=P.map(p=>p.s).sort((a,b)=>a-b), tt=P.map(p=>p.td).sort((a,b)=>a-b); m.A=ss[ss.length>>1]; m.B=tt[tt.length>>1]; }
  return m;
}
function jacobDefault(ds,o,P){
  // Tramo inicial de la recta: desde el primer tiempo con u < ulim hasta el final (los datos pueden venir en cualquier orden)
  const r=num(o.r), Q=Qd(ds), on=P.filter(p=>p.on&&p.s>0).sort((a,b)=>a.t-b.t);
  const tmin=minOf(P.map(p=>p.t)), tmax=maxOf(P.map(p=>p.t));
  if(on.length<4||!(r>0&&Q>0)) return [tmin,tmax];
  const pts=logSub(on,NSUB).map(p=>({t:p.td,s:p.s})), g=initType('theis',pts,[]);
  if(!g) return [tmin,tmax];
  const f=Core.fitType('theis',pts,g.A,g.B,[],'s',true), T=Q/(4*PI*f.A), S=4*T*f.B/(r*r);
  const ok=on.filter(p=>r*r*S/(4*T*p.td)<num(st.opt.ulim));
  if(ok.length>=4) return [ok[0].t,tmax];
  const k=Math.max(0,on.length-Math.max(4,Math.round(on.length*0.4)));
  return [on[k].t,tmax];
}

/* ---------- Métodos ---------- */
const K={};

// Curvas tipo en el tiempo: Theis, Walton, Boulton
K.type={
  hint:()=>st.opt.view==='abaco'?tr(M().type==='boulton'?'h.abacoB':'h.abaco'):tr('h.type'),
  fit:true, views:true,
  draw:(W,H)=>st.opt.view==='abaco'?K.type.drawAbaco(W,H):K.type.drawData(W,H),
  drawAbaco(W,H){
    const ds=DS(), o=obsOf(ds), r=num(o.r), Q=Qd(ds);
    if(!(Q>0)||!(r>0)) return empty(W,H,tr('msg.nodata'));
    const m=ensureType(ds,o); if(!m) return empty(W,H,tr('msg.nodata'));
    const type=M().type;
    if(type==='boulton') return K.type.drawBoulton(W,H,ds,o,m);
    const P=tpts(ds,o,M().corr).filter(p=>p.s>0), dv=st.opt.deriv?bourdet(P.filter(p=>p.on)).filter(d=>d.d>0):[];
    const A=m.A, B=m.B, sx=B*tf(ds);
    let R=freezeR;
    if(!R){ const [a,b]=logR(P.map(p=>p.td/B),1.3,1), [c,d]=logR(P.map(p=>p.s/A),1.3,1); R={x:[Math.min(-1,a),Math.max(type==='walton'?5:4,b)],y:[Math.min(-2,c),Math.max(type==='walton'?2:1,d)]}; }
    const F=frame(W,H,{xlog:1,ylog:1,x:R.x,y:R.y,top:1,right:1,xl:'1/u',yl:type==='walton'?'W(u, r/L)':'W(u)'});
    const ax=dataAxes(F,sx,A,`t (${tuL(ds)})`,M().corr&&num(ds.D)>0?'s′ (m)':'s (m)');
    const rgx=m.rg.map(t=>t/sx);
    let g=F.g+rangeShade(F,rgx)+F.clip+ax.g, labs=[];
    const path=c=>pathOf(c.filter(q=>q.w>10**(R.y[0]-0.5)&&q.lx>=R.x[0]-0.1&&q.lx<=R.x[1]+0.1).map(q=>[F.X(10**q.lx),F.Y(q.w)]));
    const endLab=(c,text,bold)=>{ const q=c.filter(q=>q.lx<=R.x[1]).pop(); if(q&&q.w>0) labs.push({x:F.L+F.pw-4,y:F.Y(q.w),text,bold}); };
    if(type==='walton'){
      const th=fcurve('theis|',u=>Core.W(u)); g+=`<path class="cf2" d="${path(th)}"/>`; endLab(th,'Theis');
      for(const v of FAMA.walton){ const c=curve('walton',[v]); g+=`<path class="cf2" d="${path(c)}"/>`; endLab(c,fmt(v,v<0.1?2:v<1?2:1).replace(/0+$/,'').replace(/[.,]$/,'')); }
    }
    const c=curve(type,m.sh);
    if(st.opt.deriv) g+=`<path class="dvl" d="${pathOf(c.filter(q=>q.dw>10**(R.y[0]-0.5)&&q.lx>=R.x[0]-0.1&&q.lx<=R.x[1]+0.1).map(q=>[F.X(10**q.lx),F.Y(q.dw)]))}"/>`;
    g+=`<path class="cv" d="${path(c)}"/>`;
    if(type==='walton') endLab(c,`r/L = ${sig(m.sh[0],2)}`,true);
    g+=`<circle class="mp" cx="${F.X(1)}" cy="${F.Y(1)}" r="6"/><text class="ovt ttl" x="${F.X(1)+9}" y="${F.Y(1)-9}">A</text>`;
    for(const d of dv) g+=`<circle class="dv" cx="${F.X(d.t/sx)}" cy="${F.Y(d.d/A)}" r="3.2"/>`;
    for(const p of P){ const use=p.on&&inR(p.t,m.rg); g+=use?`<circle class="pt" cx="${F.X(p.t/sx)}" cy="${F.Y(p.s/A)}" r="3.8"/>`:`<circle class="px" cx="${F.X(p.t/sx)}" cy="${F.Y(p.s/A)}" r="3.8"/>`; }
    g+='</g>'+famLabels(F,labs)+handles(F,rgx)+ax.ex;
    const T=Q/(4*PI*A), S=4*T*B/(r*r), uS=!!typeDet(ds,o,m,type,S).wS;
    g+=`<text x="${F.L+10}" y="${F.T+20}" class="ttl">${esc(F.sm?tr('ab.'+type).split(' · ')[0]:tr('ab.'+type))}</text><text x="${F.L+10}" y="${F.T+38}">${esc(o.name)} · r = ${cl(r)} m · T = ${sig(T,3)} m²/d · S = ${uS?'—':sci(S,3)}</text>`+legend(F.L+10,F.T+58,st.opt.deriv);
    return {svg:g,geo:{F,handles:m.rg.map((t,i)=>({px:F.X(t/sx),set:v=>{ const tv=v*sx; m.rg[i]=i===0?Math.min(tv,m.rg[1]*0.98):Math.max(tv,m.rg[0]*1.02); }})),
      drag:{start:()=>{ freezeR=R; return {A:m.A,B:m.B}; },move:(dx,dy,s0)=>{ m.B=s0.B*10**(-dx/F.pw*(R.x[1]-R.x[0])); m.A=s0.A*10**(dy/F.ph*(R.y[1]-R.y[0])); m.auto=false; },end:()=>{ freezeR=null; }},
      picks:P.map(p=>({px:F.X(p.t/sx),py:F.Y(p.s/A),toggle:()=>toggle(o,p.i)}))}};
  },
  drawBoulton(W,H,ds,o,m){
    const OFF=3, R={x:[-1,7],y:[-2,2]}, Q=Qd(ds), r=num(o.r);
    const F=frame(W,H,{xlog:1,ylog:1,x:R.x,y:R.y,top:2,xl:'1/uB',yl:'W(u, r/B)',xshift:-OFF});
    let g=F.g+F.clip, ex='', labs=[];
    for(let k=R.x[0];k<=R.x[1];k++) ex+=`<text x="${F.X(10**k)}" y="${F.T-9}" text-anchor="middle">${tickLog(k)}</text>`;
    ex+=`<text class="ttl" x="${F.L+F.pw/2}" y="${F.T-27}" text-anchor="middle">1/uA</text>`;
    const clip=(pts)=>pts.filter(p=>p[0]>=F.L-20&&p[0]<=F.L+F.pw+20&&p[1]>-1e4);
    const comp=rB=>{
      const a=fcurve('bA|'+rB,u=>Core.Wh(u,rB)), b=fcurve('bB|'+rB,u=>Core.WbB(u,rB),R.x[0]-OFF-0.5,R.x[1]-OFF+0.5), pl=2*Core.K0(rB);
      const la=(a.find(q=>q.w>=0.99*pl)||a[a.length-1]).lx, lb=(b.slice().reverse().find(q=>q.w<=1.01*pl)||b[0]).lx+OFF;
      const xs=la<lb?(la+lb)/2:la;
      const pts=[...a.filter(q=>q.lx<=xs).map(q=>[F.X(10**q.lx),F.Y(q.w)]),...b.filter(q=>q.lx+OFF>xs).map(q=>[F.X(10**(q.lx+OFF)),F.Y(q.w)])];
      return {pts:clip(pts.filter(p=>isFinite(p[1]))),xs,pl};
    };
    const thA=fcurve('theis|',u=>Core.W(u)), thB=thA;
    g+=`<path class="cf2" d="${pathOf(thA.filter(q=>q.w>0.005&&q.lx<=R.x[1]).map(q=>[F.X(10**q.lx),F.Y(q.w)]))}"/>`;
    g+=`<path class="cf2" d="${pathOf(thB.filter(q=>q.w>0.005&&q.lx+OFF<=R.x[1]+0.1).map(q=>[F.X(10**(q.lx+OFF)),F.Y(q.w)]))}"/>`;
    FAMA.boulton.forEach((v,i)=>{ const c=comp(v); g+=`<path class="cf2" d="${pathOf(c.pts)}"/>`; labs.push({x:F.X(10**c.xs),y:F.Y(c.pl),text:(i===0?'r/B = ':'')+fmt(v,1),anchor:'middle'}); });
    // datos: los tempranos sobre las curvas A (S) y los tardíos sobre las curvas B (Sy)
    const P=tpts(ds,o,false).filter(p=>p.s>0), A=m.A, BA=m.B, BB=m.B*m.sh[1];
    const mc=curve('boulton',m.sh), pl=2*Core.K0(m.sh[0]);
    const cand=mc.filter(q=>q.w>=0.5*pl&&q.dw>0); const qmin=cand.length?cand.reduce((a,b)=>b.dw<a.dw?b:a):null;
    const tsplit=qmin?10**qmin.lx*BA:Infinity, ls=qmin?qmin.lx:Infinity;
    // curva resaltada: el modelo ajustado, con su Sy/S, partido y desplazado como los datos (las finas son el límite Sy/S → ∞)
    const mpath=(c,x)=>pathOf(clip(c.filter(q=>q.w>0.005).map(q=>[F.X(x(q.lx)),F.Y(q.w)])));
    g+=`<path class="cv" d="${mpath(mc.filter(q=>q.lx<=ls),lx=>10**lx)}"/><path class="cv" d="${mpath(mc.filter(q=>q.lx>=ls),lx=>10**(OFF+lx)/m.sh[1])}"/>`;
    const picks=[];
    for(const p of P){
      const isA=p.td<=tsplit, x=isA?p.td/BA:10**OFF*p.td/BB, y=p.s/A, use=p.on&&inR(p.t,m.rg);
      g+=!use?`<circle class="px" cx="${F.X(x)}" cy="${F.Y(y)}" r="3.8"/>`:isA?`<circle class="pt" cx="${F.X(x)}" cy="${F.Y(y)}" r="3.8"/>`:`<circle class="pB" cx="${F.X(x)}" cy="${F.Y(y)}" r="3.6"/>`;
      picks.push({px:F.X(x),py:F.Y(y),toggle:()=>toggle(o,p.i)});
    }
    g+='</g>'+famLabels(F,labs)+ex;
    g+=`<text class="fam" x="${F.X(10**-0.35)-6}" y="${F.Y(Core.W(10**0.35))}" text-anchor="end">Theis (A)</text><text class="fam" x="${F.X(10**(OFF+0.15))+8}" y="${F.Y(Core.W(10**-0.15))}">Theis (B)</text>`;
    const T=Q/(4*PI*A), S=4*T*BA/(r*r), td=typeDet(ds,o,m,'boulton',S); // S y Sy como en los resultados: '—' si S no queda determinado, ≤/≥ con Sy/S en una cota
    g+=`<text x="${F.L+10}" y="${F.T+20}" class="ttl">${esc(F.sm?tr('ab.boulton').split(' · ')[0]:tr('ab.boulton'))}</text><text x="${F.L+10}" y="${F.T+38}">${esc(o.name)} · r = ${cl(r)} m · T = ${sig(T,3)} m²/d · S = ${td.wS?'—':sci(S,3)} · Sy = ${cmpB(-td.bd[1])}${sig(S*m.sh[1],3)}</text>`;
    g+=`<circle class="pt" cx="${F.L+14}" cy="${F.T+52}" r="3.6"/><text x="${F.L+22}" y="${F.T+56}">uA = r²S/(4Tt)</text><circle class="pB" cx="${F.L+14}" cy="${F.T+70}" r="3.4"/><text x="${F.L+22}" y="${F.T+74}">uB = r²Sy/(4Tt)</text>`;
    if(!F.sm) g+=`<line class="cv" x1="${F.L+8}" y1="${F.T+88}" x2="${F.L+21}" y2="${F.T+88}"/><text x="${F.L+27}" y="${F.T+92}">r/B = ${sig(m.sh[0],2)} · Sy/S = ${sig(m.sh[1],2)}</text>`; // en pantallas angostas tapaba las curvas
    return {svg:g,geo:{F,handles:[],drag:null,picks}};
  },
  drawData(W,H){
    const ds=DS(), o=obsOf(ds), r=num(o.r), Q=Qd(ds);
    if(!(Q>0)||!(r>0)) return empty(W,H,tr('msg.nodata'));
    const m=ensureType(ds,o); if(!m) return empty(W,H,tr('msg.nodata'));
    const type=M().type, P=tpts(ds,o,M().corr).filter(p=>p.s>0), dv=st.opt.deriv?bourdet(P.filter(p=>p.on)).filter(d=>d.d>0):[];
    const [x0,x1]=logR(P.map(p=>p.t)), [y0,y1]=logR([...P.map(p=>p.s),...dv.map(d=>d.d)]);
    const F=frame(W,H,{xlog:1,ylog:1,x:[x0,x1],y:[y0,y1],top:1,right:1,xl:tr('ax.t',tuL(ds)),yl:tr(M().corr&&num(ds.D)>0?'ax.sc':'ax.s'),yls:M().corr&&num(ds.D)>0?'s′ (m)':''});
    const Bt=m.B*tf(ds), A=m.A;
    let g=F.g+rangeShade(F,m.rg)+F.clip, ex='';
    for(let k=Math.floor(x0-Math.log10(Bt))-1;k<=Math.ceil(x1-Math.log10(Bt))+1&&isFinite(k);k++){ const x=F.X(10**k*Bt); if(!(x>=F.L-1&&x<=F.L+F.pw+1)) continue; g+=`<line class="ov" x1="${x}" x2="${x}" y1="${F.T}" y2="${F.T+F.ph}"/>`; ex+=`<text class="ovt" x="${x}" y="${F.T-9}" text-anchor="middle">${tickLog(k)}</text>`; }
    for(let k=Math.floor(y0-Math.log10(A))-1;k<=Math.ceil(y1-Math.log10(A))+1&&isFinite(k);k++){ const y=F.Y(10**k*A); if(!(y>=F.T-1&&y<=F.T+F.ph+1)) continue; g+=`<line class="ov" y1="${y}" y2="${y}" x1="${F.L}" x2="${F.L+F.pw}"/>`; ex+=`<text class="ovt" x="${F.L+F.pw+6}" y="${y+4}">${tickLog(k)}</text>`; }
    const pts=c=>c.filter(q=>q.w>1e-9).map(q=>[F.X(10**q.lx*Bt),F.Y(A*q.w)]);
    if(FAM[type]){ for(const v of FAM[type]){ const sh=type==='walton'?[v]:[v,m.sh[1]]; g+=`<path class="cf" d="${pathOf(pts(curve(type,sh)))}"/>`; } }
    const c=curve(type,m.sh);
    if(st.opt.deriv) g+=`<path class="dvl" d="${pathOf(c.filter(q=>q.dw>1e-9).map(q=>[F.X(10**q.lx*Bt),F.Y(A*q.dw)]))}"/>`;
    g+=`<path class="cv" d="${pathOf(pts(c))}"/>`;
    const mx=F.X(Bt), my=F.Y(A);
    g+=`<circle class="mp" cx="${mx}" cy="${my}" r="6"/>`;
    if(mx>F.L+10&&mx<F.L+F.pw-120&&my>F.T+20&&my<F.T+F.ph) g+=`<text class="ovt ttl" x="${mx+10}" y="${my-10}">A</text>`;
    for(const d of dv) g+=`<circle class="dv" cx="${F.X(d.t)}" cy="${F.Y(d.d)}" r="3.2"/>`;
    for(const p of P){ const use=p.on&&inR(p.t,m.rg); g+=use?`<circle class="pt" cx="${F.X(p.t)}" cy="${F.Y(p.s)}" r="3.6"/>`:`<circle class="px" cx="${F.X(p.t)}" cy="${F.Y(p.s)}" r="3.6"/>`; }
    g+='</g>'+handles(F,m.rg)+ex;
    const tags={theis:['1/u','W(u)'],walton:['1/u','W(u, r/L)'],boulton:['1/uA','W(uA, r/B)']}[type];
    g+=`<text class="ovt ttl" x="${W-4}" y="${F.T-9}" text-anchor="end">${tags[0]}</text>`;
    g+=`<text class="ovt ttl" transform="translate(${W-6} ${F.T+F.ph/2}) rotate(-90)" text-anchor="middle">${tags[1]}</text>`;
    const lab=`${esc(o.name)} · r = ${cl(r)} m`+(type==='walton'?` · r/L = ${sig(m.sh[0],2)}`:type==='boulton'?` · r/B = ${sig(m.sh[0],2)} · Sy/S = ${sig(m.sh[1],2)}`:'');
    g+=`<text x="${F.L+10}" y="${F.T+20}" class="ttl">${lab}</text>`+legend(F.L+10,F.T+40,st.opt.deriv);
    return {svg:g,geo:{F,handles:m.rg.map((t,i)=>({px:F.X(t),set:v=>{ m.rg[i]=i===0?Math.min(v,m.rg[1]*0.98):Math.max(v,m.rg[0]*1.02); }})),
      drag:{start:()=>({A:m.A,B:m.B}),move:(dx,dy,s)=>{ m.B=s.B*10**(dx/F.pw*(x1-x0)); m.A=s.A*10**(-dy/F.ph*(y1-y0)); m.auto=false; }},
      picks:P.map(p=>({px:F.X(p.t),py:F.Y(p.s),toggle:()=>toggle(o,p.i)}))}};
  },
  res(){
    const ds=DS(), o=obsOf(ds), m=o.m&&o.m[st.method], r=num(o.r), Q=Qd(ds);
    if(!m||!(m.A>0)||!(Q>0)||!(r>0)) return null;
    const type=M().type, T=Q/(4*PI*m.A), S=4*T*m.B/(r*r), D=num(ds.D), Dp=num(ds.Dp), sc=M().corr&&D>0?'s′':'s';
    const P=tpts(ds,o,M().corr).filter(p=>p.on&&p.s>0&&inR(p.t,m.rg)), f=Core.TYPE[type].f;
    const rms=P.length?Math.sqrt(P.reduce((a,p)=>a+(p.s-m.A*f(m.B/p.td,m.sh))**2,0)/P.length):NaN;
    // Ajuste automático: errores estándar linealizados de T (ln A) y de S (ln S = ln B − ln A + cte., con la covarianza; seS de fitType),
    // y forma ajustada en una cota del ábaco o a menos de 0,1 % de ella (bd: −1 en la mínima, 1 en la máxima), con la que L y c (o Sy y
    // B) solo quedan acotados (≥ o ≤). Con la forma libre y en el interior, intervalo aproximado de ±1 error estándar de ln L, ln c, ln Sy
    // y ln B con la covarianza (gradientes respecto de ln A, ln B y ln forma); el linealizado describe bien el centro, pero las colas de
    // r/L son más largas, y con errores de más de 1 (un factor e) no vale: entonces se avisa que los datos definen mal la forma.
    // Solo para un ajuste automático de la selección actual (typeKey); mientras se arrastra una barra queda pendiente y no lleva nota.
    // Un error estándar que no es finito y positivo no se da (sing): con la matriz de covarianza singular (todas las lecturas en el tramo
    // estacionario de Walton, o en uno o dos tiempos) lm da NaN, que al guardar queda null, o 0 si recorta una varianza negativa; se avisa
    // que los datos no determinan todos los parámetros. S no queda determinado (uS: '—' y el aviso wS) en Boulton con r/B en la cota
    // superior (los datos solo fijan S + Sy), con B en su cota (datos degenerados, p. ej. un mismo descenso en todas las lecturas) o si su
    // error estándar pasa de un factor 10 (ln 10, como en la curva de recuperación).
    const cur=m.key===typeKey(ds,o,m), {au,bd,seS,wS}=typeDet(ds,o,m,type,S), ok=e=>e>0&&e<Infinity, seT=au?m.se[0]:NaN, sing=au&&!(ok(seT)&&ok(seS));
    const fS=e=>sci(S,3).includes('·10')?sci(e,2):sig(e,2); // el error de S con el formato de S (0,118 ± 0,0042; 1,13·10⁻⁴ ± 1,1·10⁻⁵)
    const shp=Core.TYPE[type].shape, cmp=cmpB;
    const uS=!!wS, eT=ok(seT)?T*seT:NaN, eS=!uS&&ok(seS)?S*seS:NaN, pm=(e,v)=>ok(e)?` ± ${v}`:'';
    const V=au&&!bd.some(Boolean)&&m.cov&&m.cov.length===2+shp.length?m.cov:null, sq=g=>Math.sqrt(Math.max(0,g.reduce((a,x,i)=>a+x*g.reduce((b,y,j)=>b+y*V[i][j],0),0)));
    const span=(v,e)=>{ const n=Math.max(2,Math.min(4,2-Math.floor(Math.log10(e)))); return [sci(v*Math.exp(-e),n),sci(v*Math.exp(e),n)]; }, warn=[], notes=[];
    const cells=[[tr('r.T'),`${sig(T,3)} <small>m²/d</small>`],[tr('r.S'),uS?'—':sci(S,3)]];
    const lines=[[tr('r.T'),sig(T,3)+pm(eT,sig(eT,2))+' m²/d'],[tr('r.S'),uS?'—':sci(S,3)+pm(eS,fS(eS))]];
    if(sing) warn.push(tr('k.se0')); if(wS) warn.push(wS);
    let extra='';
    if(type==='walton'){ const L=r/m.sh[0], c=L*L/T, b=bd[0]; cells.push([tr('r.L'),`${cmp(b)}${sig(L,3)} <small>m</small>`],[tr('r.c'),`${cmp(b)}${sig(c,3)} <small>d</small>`]); lines.push(['r/L',sig(m.sh[0],3)],[tr('r.L'),cmp(b)+sig(L,3)+' m'],[tr('r.c'),cmp(b)+sig(c,3)+' d']); extra+=`<p>${esc(tr('k.walton',sig(m.sh[0],4),sig(L,3),sig(c,3)))}</p>`; if(Dp>0){ cells.push([tr('r.Kp'),`${cmp(-b)}${sci(Dp/c,3)} <small>m/d</small>`]); lines.push([tr('r.Kp'),cmp(-b)+sci(Dp/c,3)+' m/d']); extra+=`<p>${esc(tr('k.kp',sig(Dp,3),sci(Dp/c,3)))}</p>`; }
      if(b) warn.push(b<0?tr('k.wL0',cl(shp[0].min),sig(L,3),sci(c,3)):tr('k.wL1',cl(shp[0].max))); else if(V){ const eL=sq([0,0,-1]), ec=sq([1,0,-2]); if(eL<=1&&ec<=1) notes.push(tr('k.seW',...span(L,eL),...span(c,ec))); else warn.push(tr('k.seW0')); } }
    if(type==='boulton'&&st.opt.view==='abaco') extra+=`<p class="note">${esc(tr('k.bsplit'))}</p>`;
    if(type==='boulton'){ const Sy=S*m.sh[1], B=r/m.sh[0], al=T/(B*B*Sy), a0=bd[0], a1=-bd[1], ka=a0&&a1&&a0!==a1?'':cmp(a0||a1); cells.push([tr('r.Sy'),cmp(a1)+sig(Sy,3)],[tr('r.B'),`${cmp(a0)}${sig(B,3)} <small>m</small>`]); lines.push([tr('r.Sy'),cmp(a1)+sig(Sy,3)],['r/B',sig(m.sh[0],3)],[tr('r.B'),cmp(a0)+sig(B,3)+' m'],['1/α',ka+sig(1/al,3)+' d']); extra+=`<p>${esc(tr('k.boulton',sig(m.sh[0],3),sig(m.sh[1],3),sig(Sy,3),sig(B,3),sig(1/al,3)))}</p>`;
      bd.forEach((b,i)=>{ if(b) warn.push(tr('k.bB',shp[i].lab,cl(b<0?shp[i].min:shp[i].max))); }); if(V){ const ey=sq([-1,1,0,1]), eB=sq([0,0,-1,0]); if(ey<=1&&eB<=1) notes.push(tr('k.seB',...span(Sy,ey),...span(B,eB))); else warn.push(tr('k.seB0')); } }
    if(au&&m.capped) warn.push(tr('k.cap'));
    if(au&&m.nfit<m.nsel) notes.push(tr('k.sub',m.nfit,m.nsel));
    if(D>0){ cells.push([tr('r.K'),`${sig(T/D,3)} <small>m/d</small>`]); lines.push([tr('r.K'),sig(T/D,3)+' m/d']); }
    cells.push([tr('r.rms'),`${sig(rms*1000,2)} <small>mm</small>`],[tr('r.n'),String(P.length)]);
    lines.push([tr('r.rms'),sig(rms*1000,2)+' mm'],[tr('r.n'),String(P.length)],[tr('rp.range'),`${sig(m.rg[0],3)} – ${sig(m.rg[1],3)} ${tuL(ds)}`]);
    const Bt=m.B*tf(ds), sm=sc==='s′'?tpts(ds,o,false).reduce((a,p)=>Math.max(a,p.s),0):0, sD=sc==='s′'&&sm>=D?tr('k.sD',sig(sm,3),'D',sig(D,3)):'';
    let h=`<h2>${esc(tr('k.t.type'))} · ${esc(tr('m.'+st.method))}</h2>`;
    if(M().corr) h+=`<p>${esc(D>0?tr('k.corr',sig(D,3)):tr('k.needD'))}</p>`;
    if(sD) h+=`<p class="bad">${esc(sD)}</p>`;
    h+=`<p>${esc(tr('k.mp',sig(m.A,4),sig(Bt,4),tuL(ds),sc))}</p>`;
    h+=`<p class="eq">T = Q·W / (4π·${sc}) = ${fmt(Q,1)} m³/d · 1 / (4π · ${sig(m.A,4)} m) = <b>${sig(T,3)} m²/d</b></p>`;
    h+=`<p class="eq">S = 4·T·t·u / r² = 4 · ${sig(T,3)} · ${sci(m.B,4)} d · 1 / (${sig(r,3)} m)² = ${uS?sci(S,3)+' ('+esc(tr('k.nd'))+')':'<b>'+sci(S,3)+'</b>'}</p>`+extra;
    // modo de residuos del ajuste, con s′ en los métodos corregidos (se ajustan los descensos corregidos)
    const rs=tr(st.opt.res==='s'?'o.res.s':'o.res.log').replace(/ s$/,' '+sc);
    if(cur||!m.auto) notes.unshift(!au?tr('k.manual'):sing?tr('k.auto0',rs):uS?tr('k.autoT',rs,sig(eT,2)):tr('k.auto',rs,sig(eT,2),fS(eS)));
    h+=warn.map(t=>`<p class="bad">${esc(t)}</p>`).join('')+notes.map(t=>`<p class="note">${esc(t)}</p>`).join('');
    const calcT=[`T = Q·W/(4·pi·${sc}) = ${fmt(Q,1)}/(4·pi·${sig(m.A,4)}) = ${sig(T,3)} m²/d`,`S = 4·T·t·u/r² = 4·${sig(T,3)}·${sci(m.B,4)} d/${sig(r,3)}² = ${sci(S,3)}${uS?' ('+tr('k.nd')+')':''}`,...[sD,...warn,...notes].filter(Boolean)];
    return {cells,lines,calc:h,calcT,point:o};
  },
  controls(){
    const type=M().type, sh=Core.TYPE[type].shape; if(!sh.length) return '';
    const o=obsOf(DS()), m=o.m&&o.m[st.method]; if(!m||!m.sh) return '';
    return sh.map((s,i)=>`<label>${s.lab}<input type="range" data-sh="${i}" min="${Math.log10(s.min)}" max="${Math.log10(s.max)}" step="0.01" value="${Math.log10(m.sh[i])}"><output>${sig(m.sh[i],3)}</output></label>`).join('');
  },
  opts:()=>optRes()+optChk('fix','o.fix',Core.TYPE[M().type].shape.length>0)+optChk('deriv','o.deriv',true),
  doFit(){ const ds=DS(), o=obsOf(ds), m=ensureType(ds,o,true); if(m&&fitTypeNow(ds,o,m,false)) say(tr('msg.fitted'),true); }
};

// Recta de Cooper-Jacob (también corregida para acuífero libre)
function jacobFit(ds,o,m){
  const P=tpts(ds,o,M().corr).filter(p=>p.on&&inR(p.t,m.rg));
  if(P.length<2||P.every(p=>p.td===P[0].td)) return null; // con un solo tiempo no hay recta (el resto de coma flotante de la media daba una pendiente falsa, finita o infinita)
  const l=Core.linfit(P.map(p=>Math.log10(p.td)),P.map(p=>p.s)); if(!l||!(l.b>0&&l.b<Infinity)) return null;
  const Q=Qd(ds), r=num(o.r), T=LN10*Q/(4*PI*l.b), t0=10**(-l.a/l.b), S=2.25*T*t0/(r*r);
  const umax=r*r*S/(4*T*minOf(P.map(p=>p.td)));
  return {a:l.a,b:l.b,r2:l.r2,T,t0,S,umax,n:P.length,rms:l.rms};
}
K.jacob={
  hint:()=>tr('h.line'),
  draw(W,H){
    const ds=DS(), o=obsOf(ds), r=num(o.r), Q=Qd(ds);
    if(!(Q>0)||!(r>0)) return empty(W,H,tr('msg.nodata'));
    const P=tpts(ds,o,M().corr); if(P.length<2) return empty(W,H,tr('msg.need2'));
    const m=mst(o,st.method); if(!m.rg) m.rg=jacobDefault(ds,o,P);
    const dv=st.opt.deriv?bourdet(P.filter(p=>p.on&&p.s>0)).filter(d=>d.d>0):[];
    const j=jacobFit(ds,o,m);
    let [x0,x1]=logR(P.map(p=>p.t));
    if(j){ const l0=Math.floor(Math.log10(j.t0*tf(ds))); if(l0<x0&&l0>=x0-2) x0=l0; }
    const [y0,y1,ys]=linR(0,maxOf(P.map(p=>p.s))*1.06,6);
    const sc=M().corr&&num(ds.D)>0?'s′':'s', F=frame(W,H,{xlog:1,x:[x0,x1],y:[y0,y1],ys,inv:st.opt.inv,xl:tr('ax.t',tuL(ds)),yl:tr(sc==='s′'?'ax.sc':'ax.s'),yls:sc==='s′'?'s′ (m)':''});
    let g=F.g+rangeShade(F,m.rg)+F.clip;
    if(j){
      const sAt=t=>j.a+j.b*Math.log10(t/tf(ds)), ta=10**x0, tb=10**x1;
      if(st.opt.deriv) g+=`<line class="dvl" x1="${F.X(m.rg[0])}" x2="${F.X(m.rg[1])}" y1="${F.Y(j.b/LN10)}" y2="${F.Y(j.b/LN10)}"/>`;
      g+=`<line class="cv ln" x1="${F.X(ta)}" y1="${F.Y(sAt(ta))}" x2="${F.X(tb)}" y2="${F.Y(sAt(tb))}"/>`;
      const t0=j.t0*tf(ds);
      if(F.X(t0)>=F.L) g+=`<circle class="mp" cx="${F.X(t0)}" cy="${F.Y(0)}" r="6"/><text class="ovt ttl" x="${F.X(t0)+9}" y="${F.Y(0)+(st.opt.inv?20:-10)}">t₀ = ${sig(t0,3)} ${tuL(ds)}</text>`;
      const k=Math.max(x0,Math.min(Math.ceil(Math.log10(m.rg[0])),x1-1)), edge=k+1>=x1;
      const a2=10**k, b2=a2*lgB(), xr=F.X(b2);
      g+=`<line class="fl" x1="${F.X(a2)}" y1="${F.Y(sAt(a2))}" x2="${xr}" y2="${F.Y(sAt(a2))}"/><line class="fl" x1="${xr}" y1="${F.Y(sAt(a2))}" x2="${xr}" y2="${F.Y(sAt(b2))}"/>`;
      g+=slopeT(edge?xr-6:xr+6,(F.Y(sAt(a2))+F.Y(sAt(b2)))/2+4,edge?'end':'start',`Δ${sc} = ${sig(j.b/lgk(),3)} m`,j.r2);
    }
    for(const d of dv) g+=`<circle class="dv" cx="${F.X(d.t)}" cy="${F.Y(d.d)}" r="3.2"/>`;
    for(const p of P){ const use=p.on&&inR(p.t,m.rg); g+=use?`<circle class="pt" cx="${F.X(p.t)}" cy="${F.Y(p.s)}" r="3.6"/>`:`<circle class="px" cx="${F.X(p.t)}" cy="${F.Y(p.s)}" r="3.6"/>`; }
    g+='</g>'+handles(F,m.rg);
    const ly=st.opt.inv?F.T+F.ph-44:F.T+20;
    g+=`<text x="${F.L+10}" y="${ly}" class="ttl">${esc(o.name)} · r = ${cl(r)} m</text>`+legend(F.L+10,ly+20,st.opt.deriv);
    return {svg:g,geo:{F,handles:m.rg.map((t,i)=>({px:F.X(t),set:v=>{ m.rg[i]=i===0?Math.min(v,m.rg[1]*0.98):Math.max(v,m.rg[0]*1.02); }})),drag:null,picks:P.map(p=>({px:F.X(p.t),py:F.Y(p.s),toggle:()=>toggle(o,p.i)}))}};
  },
  res(){
    const ds=DS(), o=obsOf(ds), m=o.m&&o.m[st.method]; if(!m||!m.rg) return null;
    const j=jacobFit(ds,o,m); if(!j) return null;
    const Q=Qd(ds), r=num(o.r), D=num(ds.D), ok=j.umax<num(st.opt.ulim), t0=j.t0*tf(ds), sc=M().corr&&D>0?'s′':'s';
    const sm=sc==='s′'?tpts(ds,o,false).reduce((a,p)=>Math.max(a,p.s),0):0, sD=sc==='s′'&&sm>=D?tr('k.sD',sig(sm,3),'D',sig(D,3)):'';
    const cells=[[tr('r.T'),`${sig(j.T,3)} <small>m²/d</small>`],[tr('r.S'),sci(j.S,3)]];
    const lines=[[tr('r.T'),sig(j.T,3)+' m²/d'],[tr('r.S'),sci(j.S,3)]];
    if(D>0){ cells.push([tr('r.K'),`${sig(j.T/D,3)} <small>m/d</small>`]); lines.push([tr('r.K'),sig(j.T/D,3)+' m/d']); }
    cells.push(['R²',fmt(j.r2,4)],[tr('r.rms'),`${sig(j.rms*1000,2)} <small>mm</small>`],[tr('r.n'),String(j.n)]);
    lines.push(['R²',fmt(j.r2,4)],[tr('r.rms'),sig(j.rms*1000,2)+' mm'],[tr('r.n'),String(j.n)],[tr('rp.range'),`${sig(m.rg[0],3)} – ${sig(m.rg[1],3)} ${tuL(ds)}`]);
    let h=`<h2>${esc(tr('k.t.jacob'))}</h2>`;
    if(M().corr) h+=`<p>${esc(D>0?tr('k.corr',sig(D,3)):tr('k.needD'))}</p>`;
    if(sD) h+=`<p class="bad">${esc(sD)}</p>`;
    const lg=L10(), bn=j.b/lgk();
    h+=`<p>${esc(tr(sc==='s′'?'k.jlineC':'k.jline',sig(m.rg[0],3),sig(m.rg[1],3),tuL(ds),sig(bn,4),sig(t0,4),lg?'Δ'+sc:'b',per()))}</p>`;
    h+=lineP(tr(lg?'k.xlogt':'k.xlnt',tuL(ds)),sc,j.a-j.b*Math.log10(tf(ds)),bn,j.r2);
    // T con la constante que se usa, ln 10 = 2,3026 (con 2,303 el T mostrado no siempre sale de los números mostrados)
    const c1=fmt(LN10,4), c2=fmt(2.25,2);
    h+=lg?`<p class="eq">T = ${c1}·Q / (4π·Δ${sc}) = ${c1} · ${fmt(Q,1)} m³/d / (4π · ${sig(j.b,4)} m) = <b>${sig(j.T,3)} m²/d</b></p>`
      :`<p class="eq">T = Q / (4π·b) = ${fmt(Q,1)} m³/d / (4π · ${sig(bn,4)} m) = <b>${sig(j.T,3)} m²/d</b></p>`;
    h+=`<p class="eq">S = 2,25·T·t₀ / r² = 2,25 · ${sig(j.T,3)} · ${sci(j.t0,4)} d / (${sig(r,3)} m)² = <b>${sci(j.S,3)}</b></p>`.replace(/2,25/g,st.lang==='en'?'2.25':'2,25');
    h+=`<p class="${ok?'ok':'bad'}">${esc(tr(ok?'k.uok':'k.ubad',sci(j.umax,2),fmt(num(st.opt.ulim),2)))}</p>`;
    if(st.opt.deriv) h+=`<p class="note">${esc(tr(lg?'k.deriv':'k.derivln',sig(j.b/LN10,3),sc))}</p>`;
    const calcT=[lg?`T = ${c1}·Q/(4·pi·d${sc}) = ${c1}·${fmt(Q,1)}/(4·pi·${sig(j.b,4)}) = ${sig(j.T,3)} m²/d`:`T = Q/(4·pi·b) = ${fmt(Q,1)}/(4·pi·${sig(bn,4)}) = ${sig(j.T,3)} m²/d`,`S = ${c2}·T·t0/r² = ${c2}·${sig(j.T,3)}·${sci(j.t0,4)} d/${sig(r,3)}² = ${sci(j.S,3)}`,sD,tr(ok?'k.uok':'k.ubad',sci(j.umax,2),fmt(num(st.opt.ulim),2))].filter(Boolean);
    return {cells,lines,calc:h,calcT,point:o};
  },
  opts:()=>optLg()+optUlim()+optChk('inv','o.inv',true)+optChk('deriv','o.deriv',true)
};

// Distancia al pozo imagen (bordes)
K.imgdist={
  hint:()=>tr('h.img'),
  calc(ds,o,m){
    const j=jacobFit(ds,o,m); if(!j) return null;
    const P=tpts(ds,o,false).filter(p=>p.on).sort((a,b)=>a.t-b.t), Q=Qd(ds);
    // t* no pasa de la última lectura incluida: más allá el descenso observado quedaría congelado. Un t* guardado dentro del tramo (lo deja
    // «incluir todos», que reinicia el tramo, o la barra con las lecturas tardías excluidas) vale como sin fijar: la última lectura incluida
    const tOn=P.length?P[P.length-1].t:NaN, ts=m.ts>m.rg[1]*1.00001?Math.min(m.ts,tOn):tOn, sObs=Core.interpLog(P,ts), sLine=j.a+j.b*Math.log10(ts/tf(ds)), si=sObs-sLine;
    // after = false: ninguna lectura incluida queda después del tramo (exclusiones), t* cae dentro de él y sᵢ no mide el borde
    const after=ts>m.rg[1]*1.00001, none=!after||Math.abs(si)<Math.max(0.005,0.01*Math.abs(sObs));
    // sᵢ = Q/(4πT)·W(u′) con W completa: la forma logarítmica subestima r′ cuando u′ no es pequeño
    const wi=4*PI*j.T*Math.abs(si)/Q, up=none?NaN:Core.Winv(wi), ri=Math.sqrt(4*j.T*(ts/tf(ds))*up/j.S);
    // parte de la pendiente que ya aporta el pozo imagen al final del tramo de Jacob: e^(−u′)
    const img=Math.exp(-ri*ri*j.S/(4*j.T*m.rg[1]/tf(ds)));
    return {...j,ts,sObs,sLine,si,none,after,wi,up,ri,img,type:si>0?'barrera':'recarga'};
  },
  draw(W,H){
    const ds=DS(), o=obsOf(ds), r=num(o.r), Q=Qd(ds);
    if(!(Q>0)||!(r>0)) return empty(W,H,tr('msg.nodata'));
    const P=tpts(ds,o,false); if(P.length<3) return empty(W,H,tr('msg.need3'));
    const m=mst(o,'imgdist'), ts=P.map(p=>p.t), tmin=minOf(ts), tmax=maxOf(ts), lt=Math.log10(tmin), sp=Math.log10(tmax)-lt;
    if(!m.rg) m.rg=[10**(lt+0.3*sp),10**(lt+0.55*sp)];
    // t* sin fijar o dentro del tramo (como en calc): la última lectura; se guarda, para que no reaparezca si luego se acorta el tramo
    if(!(m.ts>m.rg[1]*1.00001)) m.ts=tmax;
    // t* efectivo: no pasa de la última lectura incluida (como en calc)
    const on=P.filter(p=>p.on), tOn=on.length?maxOf(on.map(p=>p.t)):tmax, tsE=Math.min(m.ts,tOn);
    const c=K.imgdist.calc(ds,o,m);
    const dv=st.opt.deriv?bourdet(P.filter(p=>p.on&&p.s>0)).filter(d=>d.d>0):[];
    let [x0,x1]=logR(ts);
    const [y0,y1,ysp]=linR(0,maxOf(P.map(p=>p.s))*1.06,6);
    const F=frame(W,H,{xlog:1,x:[x0,x1],y:[y0,y1],ys:ysp,inv:st.opt.inv,xl:tr('ax.t',tuL(ds)),yl:tr('ax.s')});
    let g=F.g+rangeShade(F,m.rg)+F.clip;
    if(c){
      const sAt=t=>c.a+c.b*Math.log10(t/tf(ds));
      g+=`<line class="cd ln" x1="${F.X(10**x0)}" y1="${F.Y(sAt(10**x0))}" x2="${F.X(10**x1)}" y2="${F.Y(sAt(10**x1))}"/>`;
      if(!c.none&&isFinite(c.ri)){
        const sg=c.type==='barrera'?1:-1, mod=[], md=[];
        for(let i=0;i<=200;i++){ const t=10**(x0+(x1-x0)*i/200), td=t/tf(ds); const s=Core.sTheis(Q,c.T,c.S,r,td)+sg*Core.sTheis(Q,c.T,c.S,c.ri,td); mod.push([F.X(t),F.Y(s)]); const d=Q/(4*PI*c.T)*(Math.exp(-r*r*c.S/(4*c.T*td))+sg*Math.exp(-c.ri*c.ri*c.S/(4*c.T*td))); if(d>0) md.push([F.X(t),F.Y(d)]); }
        if(st.opt.deriv) g+=`<path class="dvl" d="${pathOf(md)}"/>`;
        g+=`<path class="cv" d="${pathOf(mod)}"/>`;
      }
      const xs=F.X(c.ts);
      if(c.after) g+=`<line class="fl" x1="${xs+8}" x2="${xs+8}" y1="${F.Y(c.sLine)}" y2="${F.Y(c.sObs)}"/><text x="${xs+12}" y="${(F.Y(c.sLine)+F.Y(c.sObs))/2+4}" class="ttl">sᵢ</text>`;
    }
    for(const d of dv) g+=`<circle class="dv" cx="${F.X(d.t)}" cy="${F.Y(d.d)}" r="3.2"/>`;
    for(const p of P){ const use=p.on&&inR(p.t,m.rg); g+=use?`<circle class="pt" cx="${F.X(p.t)}" cy="${F.Y(p.s)}" r="3.6"/>`:`<circle class="px" cx="${F.X(p.t)}" cy="${F.Y(p.s)}" r="3.6"/>`; }
    g+='</g>'+handles(F,m.rg)+handles(F,[tsE],'hd2');
    const ly=st.opt.inv?F.T+F.ph-44:F.T+20;
    g+=`<text x="${F.L+10}" y="${ly}" class="ttl">${esc(o.name)} · r = ${cl(r)} m${c&&isFinite(c.r2)?' · R² = '+fmt(c.r2,4):''}</text>`+legend(F.L+10,ly+20,st.opt.deriv);
    // el tramo de Jacob termina antes de t*, y t* queda entre el tramo y la última lectura incluida; el tramo nunca se invierte, aunque
    // las exclusiones dejen la última lectura incluida antes de su inicio (calc lo avisa con after = false)
    const hs=m.rg.map((t,i)=>({px:F.X(t),set:v=>{ m.rg[i]=i===0?Math.min(v,m.rg[1]*0.98):Math.max(m.rg[0]*1.02,Math.min(v,tsE/1.02)); }}));
    hs.push({px:F.X(tsE),set:v=>{ m.ts=Math.min(tOn,Math.max(v,m.rg[1]*1.02)); }});
    return {svg:g,geo:{F,handles:hs,drag:null,picks:P.map(p=>({px:F.X(p.t),py:F.Y(p.s),toggle:()=>toggle(o,p.i)}))}};
  },
  res(){
    const ds=DS(), o=obsOf(ds), m=o.m&&o.m.imgdist; if(!m||!m.rg) return null;
    const c=K.imgdist.calc(ds,o,m); if(!c) return null;
    const Q=Qd(ds), r=num(o.r);
    const cells=[[tr('r.T'),`${sig(c.T,3)} <small>m²/d</small>`],[tr('r.S'),sci(c.S,3)],[tr('r.ri'),c.none?'—':`${sig(c.ri,3)} <small>m</small>`],[tr('r.bnd'),!c.after?'—':esc(c.none?tr('bnd.none'):tr('bnd.'+c.type))]];
    const lines=[[tr('r.T'),sig(c.T,3)+' m²/d'],[tr('r.S'),sci(c.S,3)],[tr('r.ri'),c.none?'-':sig(c.ri,3)+' m'],[tr('r.bnd'),!c.after?'-':c.none?tr('bnd.none'):tr('bnd.'+c.type)]];
    let h=`<h2>${esc(tr('k.t.img'))}</h2>`;
    lines.push(['R²',fmt(c.r2,4)]);
    h+=`<p>${esc(tr('k.jline',sig(m.rg[0],3),sig(m.rg[1],3),tuL(ds),sig(c.b/lgk(),4),sig(c.t0*tf(ds),4),L10()?'Δs':'b',per()))}</p>`;
    h+=lineP(tr(L10()?'k.xlogt':'k.xlnt',tuL(ds)),'s',c.a-c.b*Math.log10(tf(ds)),c.b/lgk(),c.r2);
    h+=`<p class="eq">T = ${sig(c.T,3)} m²/d · S = ${sci(c.S,3)}</p>`;
    // con estos T, S y r′, u < ulim recién desde tu y el pozo imagen pesa más del 5 % desde tb (d): sin dos lecturas entre ambos no hay tramo que cumpla
    // las dos comprobaciones y correr las barras no sirve (con u ≥ 0,1 en el tramo, T, S y sobre todo r′ están demasiado sesgados para saberlo: primero va la barra izquierda)
    // (un límite de u mayor solo se sugiere si las opciones lo tienen)
    const ul=num(st.opt.ulim), ok=c.umax<ul, tu=r*r*c.S/(4*c.T*ul), tb=c.ri*c.ri*c.S/(4*c.T*Math.log(20)), nowin=isFinite(tb)&&c.umax<0.1&&tpts(ds,o,false).filter(p=>p.on&&p.td>tu&&p.td<=tb).length<2;
    const uT=nowin?tr('k.img6',sci(c.umax,2),fmt(100*c.img,c.img<0.1?1:0),fmt(ul,2),sig(tu*tf(ds),3),sig(tb*tf(ds),3),tuL(ds))+' '+(ULIM.some(v=>+v>ul)?tr('k.img6u'):tr('k.img6a')):tr(ok?'k.uok':'k.ubad',sci(c.umax,2),fmt(ul,2));
    const k1=c.after?tr('k.img1',sig(c.ts,3),tuL(ds),fmt(c.sObs,3),fmt(c.sLine,3),sig(c.si,3)):tr('k.img7',sig(m.rg[1],3),tuL(ds)), tsd=c.ts/tf(ds), calcT=[uT,k1];
    h+=`<p class="${ok&&!nowin?'ok':'bad'}">${esc(uT)}</p><p${c.after?'':' class="bad"'}>${esc(k1)}</p>`;
    if(c.none){ if(c.after){ h+=`<p>${esc(tr('k.noimg'))}</p>`; calcT.push(tr('k.noimg')); } }
    else{
      h+=`<p class="eq">W(u′) = 4πT·|sᵢ|/Q = ${sig(c.wi,4)} → u′ = ${sci(c.up,3)}</p>`;
      h+=`<p class="eq">r′ = √(4T·t*·u′/S) = √(4 · ${sig(c.T,3)} m²/d · ${sig(tsd,4)} d · ${sci(c.up,3)} / ${sci(c.S,3)}) = <b>${sig(c.ri,3)} m</b></p>`;
      if(c.up>0.5) h+=`<p class="note">${esc(tr('k.img5',sig(c.up,2)))}</p>`;
      h+=`<p>${esc(tr(c.type==='barrera'?'k.img.bar':'k.img.rech'))} ${esc(tr('k.img2',sig(c.ri/2,3)))}</p>`;
      calcT.push(`W(u') = 4·pi·T·|si|/Q = ${sig(c.wi,4)}; u' = ${sci(c.up,3)}`,`r' = sqrt(4·T·t*·u'/S) = sqrt(4·${sig(c.T,3)}·${sig(tsd,4)} d·${sci(c.up,3)}/${sci(c.S,3)}) = ${sig(c.ri,3)} m`);
      // el pozo imagen ya inclina la recta al final del tramo: T, S y r′ quedan sesgados
      if(c.img>0.05&&!nowin){ const ms=tr('k.img4',fmt(100*c.img,0)); h+=`<p class="bad">${esc(ms)}</p>`; calcT.push(ms); }
    }
    if(st.opt.deriv) h+=`<p class="note">${esc(tr('k.img3'))}</p>`;
    return {cells,lines,calc:h,calcT,point:o};
  },
  opts:()=>optLg()+optUlim()+optChk('inv','o.inv',true)+optChk('deriv','o.deriv',true)
};

// Distancia-descenso: Thiem, Jacob, Hantush-Jacob y Thiem-Dupuit
function distPts(ds){ const off=new Set(ds.off||[]); return parse(ds.txt).filter(p=>p.a>0).map(p=>({r:p.a,s:p.b,i:p.i,on:!off.has(p.i)})); }
// En Thiem-Dupuit un descenso s ≥ H₀ es imposible (H₀² − h² deja de crecer con s): esos puntos no se ajustan ni se dibujan
function distFit(ds){
  const v=M().v, H0=num(ds.D), P=distPts(ds).filter(p=>p.on&&(v!=='dupuit'||p.s<H0));
  if(P.length<2) return null;
  const yv=p=>v==='dupuit'?H0*H0-(H0-p.s)**2:p.s;
  if(v==='dupuit'&&!(H0>0)) return null;
  const l=Core.linfit(P.map(p=>Math.log10(p.r)),P.map(yv)); if(!l||!(l.b<0)) return null;
  return {a:l.a,b:l.b,r0:10**(-l.a/l.b),P,rms:l.rms,r2:l.r2,yv};
}
K.dist={
  hint:()=>tr('h.dist'),
  draw(W,H){
    const ds=DS(), v=M().v, Q=Qd(ds), H0=num(ds.D);
    let P=distPts(ds);
    if(!(Q>0)||P.length<2) return empty(W,H,tr('msg.nodata'));
    if(v==='dupuit'&&!(H0>0)) return empty(W,H,tr('k.needH0'));
    if(v==='dupuit'){ const sm=maxOf(P.map(p=>p.s)); P=P.filter(p=>p.s<H0); if(P.length<2) return empty(W,H,tr('k.sD',sig(sm,3),'H₀',sig(H0,3))); }
    const f=distFit(ds), yv=p=>v==='dupuit'?H0*H0-(H0-p.s)**2:p.s;
    let [x0,x1]=logR(P.map(p=>p.r),1.5,2);
    if(f&&f.r0>0){ const l=Math.ceil(Math.log10(f.r0*1.3)); if(l>x1&&l<=x1+2) x1=l; }
    const [y0,y1,ys]=linR(0,maxOf(P.map(yv))*1.08,6);
    const F=frame(W,H,{xlog:1,x:[x0,x1],y:[y0,y1],ys,xl:tr('ax.r'),yl:v==='dupuit'?'H₀² − h² (m²)':tr('ax.s')});
    let g=F.g+F.clip;
    if(f){
      const yAt=r=>f.a+f.b*Math.log10(r), ra=10**x0, rb=Math.min(10**x1,f.r0);
      g+=`<line class="cv ln" x1="${F.X(ra)}" y1="${F.Y(yAt(ra))}" x2="${F.X(rb)}" y2="${F.Y(yAt(rb))}"/>`;
      if(F.X(f.r0)<=F.L+F.pw) g+=`<circle class="mp" cx="${F.X(f.r0)}" cy="${F.Y(0)}" r="6"/><text class="ovt ttl" x="${F.X(f.r0)-8}" y="${F.Y(0)-12}" text-anchor="end">${v==='thiem'||v==='dupuit'?'R':'r₀'} = ${sig(f.r0,3)} m</text>`;
      let k=Math.floor(Math.log10(minOf(f.P.map(p=>p.r))))+1; if(10**(k+1)>rb) k=Math.max(x0,Math.floor(Math.log10(rb))-1);
      const a2=10**k, b2=a2*lgB(), xa=F.X(a2);
      g+=`<line class="fl" x1="${xa}" y1="${F.Y(yAt(a2))}" x2="${F.X(b2)}" y2="${F.Y(yAt(a2))}"/><line class="fl" x1="${F.X(b2)}" y1="${F.Y(yAt(a2))}" x2="${F.X(b2)}" y2="${F.Y(yAt(b2))}"/>`;
      g+=slopeT(F.X(b2)+6,(F.Y(yAt(a2))+F.Y(yAt(b2)))/2+4,'start',`Δ = ${sig(-f.b/lgk(),3)}${v==='dupuit'?' m²':' m'}`,f.r2);
    }
    for(const p of P) g+=p.on?`<circle class="pt" cx="${F.X(p.r)}" cy="${F.Y(yv(p))}" r="4"/>`:`<circle class="px" cx="${F.X(p.r)}" cy="${F.Y(yv(p))}" r="4"/>`;
    g+='</g>';
    return {svg:g,geo:{F,handles:[],drag:null,picks:P.map(p=>({px:F.X(p.r),py:F.Y(yv(p)),toggle:()=>toggle(ds,p.i)}))}};
  },
  res(){
    const ds=DS(), v=M().v, f=distFit(ds); if(!f) return null;
    const Q=Qd(ds), D=num(ds.D), Dp=num(ds.Dp);
    const cells=[], lines=[]; let h='', calcT=[];
    const dec=st.lang==='en'?'.':',', k10=fmt(LN10,4); // ln 10 = 2,3026, la constante que se usa
    if(v!=='dupuit'){
      const ds_=-f.b, T=LN10*Q/(2*PI*ds_), lg=L10(), bn=ds_/lgk(), sy=lg?'Δs':'−b';
      cells.push([tr('r.T'),`${sig(T,3)} <small>m²/d</small>`]); lines.push([tr('r.T'),sig(T,3)+' m²/d']);
      h=`<h2>${esc(tr('k.t.'+v))} · ${esc(tr('reg.'+M().reg))}</h2>`;
      h+=lg?`<p class="eq">T = ${k10}·Q / (2π·Δs) = ${k10} · ${fmt(Q,1)} m³/d / (2π · ${sig(ds_,4)} m) = <b>${sig(T,3)} m²/d</b></p>`
        :`<p class="eq">T = −Q / (2π·b) = ${fmt(Q,1)} m³/d / (2π · ${sig(bn,4)} m) = <b>${sig(T,3)} m²/d</b></p>`;
      calcT.push(lg?`T = ${k10}·Q/(2·pi·ds) = ${k10}·${fmt(Q,1)}/(2·pi·${sig(ds_,4)}) = ${sig(T,3)} m²/d`:`T = -Q/(2·pi·b) = ${fmt(Q,1)}/(2·pi·${sig(bn,4)}) = ${sig(T,3)} m²/d`);
      if(v==='thiem'){
        cells.push([tr('r.R'),`${sig(f.r0,3)} <small>m</small>`]); lines.push([tr('r.R'),sig(f.r0,3)+' m']);
        h=h.replace('</h2>','</h2>'+`<p>${esc(tr('k.thiemfit',sig(bn,4),sig(f.r0,3),sy,per()))}</p>`);
        const P=f.P.slice().sort((a,b)=>a.r-b.r), rows=[]; let sum=0, eq=0;
        // los pares a la misma distancia no dan T (ln(r₂/r₁) = 0): se omiten y se avisa
        for(let i=0;i<P.length;i++) for(let k=i+1;k<P.length;k++){ const a=P[i],b=P[k]; if(a.r===b.r){ eq++; continue; } if(a.s===b.s) continue; const Tp=Q*Math.log(b.r/a.r)/(2*PI*(a.s-b.s)); rows.push([a,b,Tp]); sum+=Tp; }
        if(rows.length){ h+=`<p>${esc(tr('k.pairs'))}</p><div class="scroll"><table><thead><tr><th>r₁ (m)</th><th>r₂ (m)</th><th>s₁ (m)</th><th>s₂ (m)</th><th>T (m²/d)</th></tr></thead><tbody>${rows.map(([a,b,Tp])=>`<tr><td>${sig(a.r,3)}</td><td>${sig(b.r,3)}</td><td>${fmt(a.s,3)}</td><td>${fmt(b.s,3)}</td><td>${sig(Tp,3)}</td></tr>`).join('')}<tr><td>${esc(tr('k.mean'))}</td><td></td><td></td><td></td><td><b>${sig(sum/rows.length,3)}</b></td></tr></tbody></table></div>`; lines.push([tr('k.pairs')+' · '+tr('k.mean'),sig(sum/rows.length,3)+' m²/d']); }
        if(eq) h+=`<p class="note">${esc(tr('k.pairsr',eq))}</p>`;
      }
      if(v==='jdist'){
        const t=num(ds.t)/tf(ds);
        if(t>0){ const S=2.25*T*t/(f.r0*f.r0), umax=maxOf(f.P.map(p=>p.r))**2*S/(4*T*t), ok=umax<num(st.opt.ulim);
          cells.push([tr('r.S'),sci(S,3)]); lines.push([tr('r.S'),sci(S,3)]);
          h+=`<p class="eq">S = 2${dec}25·T·t / r₀² = 2${dec}25 · ${sig(T,3)} · ${sig(t,4)} d / (${sig(f.r0,4)} m)² = <b>${sci(S,3)}</b></p>`;
          h+=`<p class="${ok?'ok':'bad'}">u = r²S/(4Tt) ≤ ${sci(umax,2)} ${ok?'<':'≥'} ${fmt(num(st.opt.ulim),2)}</p>`;
          calcT.push(`S = ${fmt(2.25,2)}·T·t/r0² = ${sci(S,3)}`);
        } else h+=`<p class="bad">${esc(tr('k.needt'))}</p>`;
        h=h.replace('</h2>','</h2>'+`<p>${esc(tr('k.hjfit',sig(bn,4),sig(f.r0,3),sy,per()).split(';')[0])}; r₀ = ${sig(f.r0,3)} m.</p>`);
      }
      if(v==='hj'){
        // r/L ≤ 0,05 (Kruseman y de Ridder); hasta 0,16 el descenso tiene error de ~1 % o menos, pero L y c, de la recta prolongada hasta
        // s = 0, quedan sobrestimados. El nivel se decide con el r/L redondeado a 2 cifras que se muestra, para que valor y mensaje coincidan
        const L=f.r0/1.123, c=L*L/T, mx=+(maxOf(f.P.map(p=>p.r))/L).toPrecision(2), lv=mx<=0.05?0:mx<0.16?1:2;
        cells.push([tr('r.L'),`${sig(L,3)} <small>m</small>`],[tr('r.c'),`${sig(c,3)} <small>d</small>`]); lines.push([tr('r.L'),sig(L,3)+' m'],[tr('r.c'),sig(c,3)+' d']);
        h=h.replace('</h2>','</h2>'+`<p>${esc(tr('k.hjfit',sig(bn,4),sig(f.r0,3),sy,per()))}</p>`);
        h+=`<p class="eq">L = r₀/1${dec}123 = <b>${sig(L,3)} m</b> · c = L²/T = <b>${sig(c,3)} d</b></p>`;
        h+=`<p class="${lv?'bad':'ok'}">${esc(tr('k.hjok',sig(mx,2),tr(['k.hjgood','k.hjwarn','k.hjbad'][lv])))}</p>`;
        calcT.push(`L = r0/${fmt(1.123,3)} = ${sig(L,3)} m; c = L²/T = ${sig(c,3)} d`);
        if(Dp>0){ cells.push([tr('r.Kp'),`${sci(Dp/c,3)} <small>m/d</small>`]); lines.push([tr('r.Kp'),sci(Dp/c,3)+' m/d']); h+=`<p>${esc(tr('k.kp',sig(Dp,3),sci(Dp/c,3)))}</p>`; }
      }
      if(D>0&&v!=='hj'){ cells.push([tr('r.K'),`${sig(T/D,3)} <small>m/d</small>`]); lines.push([tr('r.K'),sig(T/D,3)+' m/d']); }
    }else{
      const bl=f.b/LN10, Kc=-Q/(PI*bl), R=f.r0, T0=Kc*D;
      cells.push([tr('r.K'),`${sig(Kc,3)} <small>m/d</small>`],[tr('r.T0'),`${sig(T0,3)} <small>m²/d</small>`],[tr('r.R'),`${sig(R,3)} <small>m</small>`]);
      lines.push([tr('r.K'),sig(Kc,3)+' m/d'],[tr('r.T0'),sig(T0,3)+' m²/d'],[tr('r.R'),sig(R,3)+' m']);
      h=`<h2>${esc(tr('k.t.dupuit'))} · ${esc(tr('reg.p'))}</h2><p>${esc(tr('k.dup',sig(bl,4),sig(R,3),L10()?` (Δ = ${sig(-f.b,4)} m² ${per()})`:''))}</p>`;
      const sm=maxOf(distPts(ds).map(p=>p.s)), sD=sm>=D?tr('k.sD',sig(sm,3),'H₀',sig(D,3)):''; if(sD) h+=`<p class="bad">${esc(sD)}</p>`;
      h+=`<p class="eq">K = −Q / (π·pendiente) = ${fmt(Q,1)} m³/d / (π · ${sig(-bl,4)} m²) = <b>${sig(Kc,3)} m/d</b> · T₀ = K·H₀ = <b>${sig(T0,3)} m²/d</b></p>`.replace('pendiente',st.lang==='en'?'slope':st.lang==='pt'?'inclinação':'pendiente');
      calcT.push(`K = -Q/(pi·b) = ${sig(Kc,3)} m/d; T0 = K·H0 = ${sig(T0,3)} m²/d; R = ${sig(R,3)} m`); if(sD) calcT.push(sD);
      const lt=Core.linfit(f.P.map(p=>Math.log10(p.r)),f.P.map(p=>p.s));
      let Tt=NaN,Rt=NaN;
      if(lt&&lt.b<0){ Tt=LN10*Q/(2*PI*-lt.b); Rt=10**(-lt.a/lt.b); h+=`<p>${esc(tr('k.dupthiem',sig(Tt,3),sig(Rt,3)))}</p>`; lines.push(['T (Thiem)',sig(Tt,3)+' m²/d']); }
      const rw=num(ds.rw);
      if(rw>0&&isFinite(Tt)){
        const swT=Q/(2*PI*Tt)*Math.log(Rt/rw), hw=Math.sqrt(Math.max(0,D*D-Q/(PI*Kc)*Math.log(R/rw))), swD=D-hw;
        h+=`<p>${esc(tr('k.pred',sig(rw,3),fmt(swT,2),fmt(swD,2),`${sig(Q/24/swT,3)} / ${sig(Q/24/swD,3)}`))}</p>`;
        lines.push([tr('r.swr',sig(rw,3)),`${fmt(swT,2)} m (Thiem) · ${fmt(swD,2)} m (Dupuit)`]);
      }
    }
    h=v==='dupuit'?h.replace('<p class="eq">K = ',lineP(tr('k.xlnr'),'H₀² − h²',f.a,f.b/LN10,f.r2)+'<p class="eq">K = '):h.replace('<p class="eq">T = ',lineP(tr(L10()?'k.xlogr':'k.xlnr'),'s',f.a,f.b/lgk(),f.r2)+'<p class="eq">T = ');
    cells.push(['R²',fmt(f.r2,4)],[tr('r.n'),String(f.P.length)]); lines.push(['R²',fmt(f.r2,4)],[tr('r.n'),String(f.P.length)]);
    return {cells,lines,calc:h,calcT};
  },
  opts:()=>optLg()+(M().v==='jdist'?optUlim():'')
};

// De Glee: s = Q/(2πT)·K0(r/L)
K.deglee={
  hint:()=>st.opt.view==='abaco'?tr('h.abacoD'):tr('h.deglee'), fit:true, views:true,
  draw:(W,H)=>st.opt.view==='abaco'?K.deglee.drawAbaco(W,H):K.deglee.drawData(W,H),
  drawAbaco(W,H){
    const ds=DS(), Q=Qd(ds), P=distPts(ds).filter(p=>p.s>0);
    if(!(Q>0)||P.length<2) return empty(W,H,tr('msg.nodata'));
    const m=K.deglee.ensure(ds); if(!(m.A>0)) return empty(W,H,tr('msg.need3'));
    let R=freezeR;
    if(!R){ const [a,b]=logR(P.map(p=>p.r/m.L),1.3,1), [c,d]=logR(P.map(p=>p.s/m.A),1.3,1); R={x:[Math.min(-3,a),Math.max(1,b)],y:[Math.min(-2,c),Math.max(1,d)]}; }
    const F=frame(W,H,{xlog:1,ylog:1,x:R.x,y:R.y,top:1,right:1,xl:'r/L',yl:'K₀(r/L)'});
    const ax=dataAxes(F,m.L,m.A,'r (m)','s (m)');
    let g=F.g+F.clip+ax.g;
    const pts=[]; for(let i=0;i<=300;i++){ const x=10**(R.x[0]+(R.x[1]-R.x[0])*i/300), k0=Core.K0(x); if(k0>10**(R.y[0]-0.5)) pts.push([F.X(x),F.Y(k0)]); }
    g+=`<path class="cv" d="${pathOf(pts)}"/><circle class="mp" cx="${F.X(1)}" cy="${F.Y(1)}" r="6"/><text class="ovt ttl" x="${F.X(1)+9}" y="${F.Y(1)-9}">A</text>`;
    const all=distPts(ds).filter(p=>p.s>0);
    for(const p of all) g+=p.on?`<circle class="pt" cx="${F.X(p.r/m.L)}" cy="${F.Y(p.s/m.A)}" r="4"/>`:`<circle class="px" cx="${F.X(p.r/m.L)}" cy="${F.Y(p.s/m.A)}" r="4"/>`;
    const v=K.deglee.vals(ds,m), vl=(x,u)=>isFinite(x)?sig(x,3)+' '+u:'—';
    g+='</g>'+ax.ex+`<text x="${F.L+10}" y="${F.T+F.ph-30}" class="ttl">${esc(tr('ab.deglee'))}</text><text x="${F.L+10}" y="${F.T+F.ph-12}">T = ${vl(v.T,'m²/d')} · L = ${vl(v.L,'m')} · c = ${vl(v.c,'d')}</text>`;
    return {svg:g,geo:{F,handles:[],drag:{start:()=>{ freezeR=R; return {A:m.A,L:m.L}; },move:(dx,dy,s0)=>{ m.L=s0.L*10**(-dx/F.pw*(R.x[1]-R.x[0])); m.A=s0.A*10**(dy/F.ph*(R.y[1]-R.y[0])); m.auto=false; },end:()=>{ freezeR=null; }},picks:all.map(p=>({px:F.X(p.r/m.L),py:F.Y(p.s/m.A),toggle:()=>toggle(ds,p.i)}))}};
  },
  // Puntos activos y criterio con que se hizo el ajuste automático. Si cambian (un punto tocado aquí o en Hantush-Jacob, que comparte
  // los datos, 'Incluir todos los puntos' u otro criterio de ajuste) se rehace; si no se puede (menos de 3 puntos), res() lo da como manual
  key:ds=>[...(ds.off||[])].sort((a,b)=>a-b).join()+'|'+st.opt.res,
  // Valores que quedan determinados (res() y el rótulo del ábaco): el ajuste automático vigente (con los puntos y el criterio actuales)
  // con A o L en una cota no determina T, L ni c; con L en la superior (10⁶·r máx.) K₀ es casi constante y T = Q/(2πA) depende de la cota
  vals(ds,m){
    const rx=maxOf(distPts(ds).filter(p=>p.on&&p.s>0).map(p=>p.r)), au=m.auto&&m.key===K.deglee.key(ds), bd=au&&m.bnd||[], nd=!!(bd[0]||bd[1]);
    const T=nd?NaN:Qd(ds)/(2*PI*m.A), L=nd?NaN:m.L; return {au,nd,hi:!!bd[1]&&m.L>rx,T,L,c:L*L/T};
  },
  ensure(ds){
    const m=mst(ds,'deglee'); if(m.A>0&&m.L>0&&(!m.auto||m.key===K.deglee.key(ds))) return m;
    K.deglee.doFit(true); return m;
  },
  doFit(silent){
    const ds=DS(), m=mst(ds,'deglee'), P=distPts(ds).filter(p=>p.on&&p.s>0);
    if(P.length<3){ if(!silent) say(tr('msg.need3')); return; }
    let best=null; const r0=Math.log10(minOf(P.map(p=>p.r))), r1=Math.log10(maxOf(P.map(p=>p.r)));
    for(let lL=r0-1;lL<=r1+3;lL+=0.05){ const L=10**lL, w=P.map(p=>Core.K0(p.r/L)); let sw=0,ww=0; P.forEach((p,i)=>{ sw+=p.s*w[i]; ww+=w[i]*w[i]; }); if(!(ww>0)) continue; const A=sw/ww; let e=0; P.forEach((p,i)=>{ e+=(p.s-A*w[i])**2; }); if(!best||e<best.e) best={A,L,e}; }
    if(!best) return;
    const f=Core.fitDeGlee(P,best.A,best.L,st.opt.res);
    Object.assign(m,{A:f.A,L:f.L,auto:true,se:f.se,bnd:f.bnd,capped:f.capped,key:K.deglee.key(ds)});
    if(!silent) say(tr('msg.fitted'),true);
  },
  drawData(W,H){
    const ds=DS(), Q=Qd(ds), P=distPts(ds).filter(p=>p.s>0);
    if(!(Q>0)||P.length<2) return empty(W,H,tr('msg.nodata'));
    const m=K.deglee.ensure(ds); if(!(m.A>0)) return empty(W,H,tr('msg.need3'));
    const [x0,x1]=logR(P.map(p=>p.r),1.5,2), [y0,y1]=logR(P.map(p=>p.s),1.5,2);
    const F=frame(W,H,{xlog:1,ylog:1,x:[x0,x1],y:[y0,y1],top:1,right:1,xl:tr('ax.r'),yl:tr('ax.s')});
    let g=F.g+F.clip, ex='';
    // con L o A no finitos (o 0) no hay eje r/L ni K₀: los bucles terminan en vez de colgar la pestaña
    for(let k=Math.floor(x0-Math.log10(m.L))-1;k<=Math.ceil(x1-Math.log10(m.L))+1&&isFinite(k);k++){ const x=F.X(10**k*m.L); if(!(x>=F.L-1&&x<=F.L+F.pw+1)) continue; g+=`<line class="ov" x1="${x}" x2="${x}" y1="${F.T}" y2="${F.T+F.ph}"/>`; ex+=`<text class="ovt" x="${x}" y="${F.T-9}" text-anchor="middle">${tickLog(k)}</text>`; }
    for(let k=Math.floor(y0-Math.log10(m.A))-1;k<=Math.ceil(y1-Math.log10(m.A))+1&&isFinite(k);k++){ const y=F.Y(10**k*m.A); if(!(y>=F.T-1&&y<=F.T+F.ph+1)) continue; g+=`<line class="ov" y1="${y}" y2="${y}" x1="${F.L}" x2="${F.L+F.pw}"/>`; ex+=`<text class="ovt" x="${F.L+F.pw+6}" y="${y+4}">${tickLog(k)}</text>`; }
    const pts=[]; for(let i=0;i<=240;i++){ const r=10**(x0+(x1-x0)*i/240), k0=Core.K0(r/m.L); if(k0>1e-9) pts.push([F.X(r),F.Y(m.A*k0)]); }
    g+=`<path class="cv" d="${pathOf(pts)}"/><circle class="mp" cx="${F.X(m.L)}" cy="${F.Y(m.A)}" r="6"/>`;
    for(const p of distPts(ds).filter(p=>p.s>0)) g+=p.on?`<circle class="pt" cx="${F.X(p.r)}" cy="${F.Y(p.s)}" r="4"/>`:`<circle class="px" cx="${F.X(p.r)}" cy="${F.Y(p.s)}" r="4"/>`;
    g+='</g>'+ex+`<text class="ovt ttl" x="${W-4}" y="${F.T-9}" text-anchor="end">r/L</text><text class="ovt ttl" transform="translate(${W-6} ${F.T+F.ph/2}) rotate(-90)" text-anchor="middle">K₀(r/L)</text>`;
    return {svg:g,geo:{F,handles:[],drag:{start:()=>({A:m.A,L:m.L}),move:(dx,dy,s)=>{ m.L=s.L*10**(dx/F.pw*(x1-x0)); m.A=s.A*10**(-dy/F.ph*(y1-y0)); m.auto=false; }},picks:P.map(p=>({px:F.X(p.r),py:F.Y(p.s),toggle:()=>toggle(ds,p.i)}))}};
  },
  res(){
    const ds=DS(), Q=Qd(ds), Dp=num(ds.Dp), m=K.deglee.ensure(ds); if(!(m.A>0)) return null;
    const P=distPts(ds).filter(p=>p.on&&p.s>0), {au,nd,hi,T,L,c}=K.deglee.vals(ds,m);
    const rms=P.length?Math.sqrt(P.reduce((a,p)=>a+(p.s-m.A*Core.K0(p.r/m.L))**2,0)/P.length):NaN;
    const vc=(x,u)=>isFinite(x)?`${sig(x,3)} <small>${u}</small>`:'—', vl=(x,u)=>isFinite(x)?sig(x,3)+' '+u:'—';
    const cells=[[tr('r.T'),vc(T,'m²/d')],[tr('r.L'),vc(L,'m')],[tr('r.c'),vc(c,'d')]];
    const lines=[[tr('r.T'),vl(T,'m²/d')],[tr('r.L'),vl(L,'m')],[tr('r.c'),vl(c,'d')]];
    let h=`<h2>${esc(tr('k.t.deglee'))} · ${esc(tr('reg.p'))}</h2><p>${esc(tr('k.dgmp',sig(m.A,4),sig(m.L,4)))}</p>`;
    if(!nd) h+=`<p class="eq">T = Q·K₀ / (2π·s) = ${fmt(Q,1)} m³/d · 1 / (2π · ${sig(m.A,4)} m) = <b>${sig(T,3)} m²/d</b></p><p class="eq">L = r = <b>${sig(m.L,3)} m</b> · c = L²/T = <b>${sig(c,3)} d</b></p>`;
    if(Dp>0&&c>0){ cells.push([tr('r.Kp'),`${sci(Dp/c,3)} <small>m/d</small>`]); lines.push([tr('r.Kp'),sci(Dp/c,3)+' m/d']); h+=`<p>${esc(tr('k.kp',sig(Dp,3),sci(Dp/c,3)))}</p>`; }
    const calcT=[`T = Q·K0/(2·pi·s) = ${vl(T,'m²/d')}; L = ${vl(L,'m')}; c = L²/T = ${vl(c,'d')}`];
    for(const w of [hi?tr('k.dgLhi',sig(m.L,3)):nd?tr('k.dgbnd'):'',au&&m.capped?tr('k.dgcap'):'']) if(w){ h+=`<p class="bad">${esc(w)}</p>`; calcT.push(w); }
    h+=au?'':`<p class="note">${esc(tr('k.manual'))}</p>`;
    cells.push([tr('r.rms'),`${sig(rms*1000,2)} <small>mm</small>`],[tr('r.n'),String(P.length)]); lines.push([tr('r.rms'),sig(rms*1000,2)+' mm'],[tr('r.n'),String(P.length)]);
    return {cells,lines,calc:h,calcT};
  },
  opts:()=>optRes()
};

// Recuperación de Theis (recta) y ajuste de curva
function recPts(ds){ const tp=num(ds.tp), off=new Set(ds.off||[]); return parse(ds.txt).filter(p=>p.a>0).map(p=>({tp:p.a,s:p.b,x:(tp+p.a)/p.a,i:p.i,on:!off.has(p.i)})); }
// r2c: R² centrado (1 − RSS/TSS), el que se muestra; con la recta por (0, 0), el R² sin centrar (r2) se acerca a 1 aunque el ajuste sea malo.
// Con todos los s′ iguales (TSS = 0) y la recta por (0, 0) sin pasar por ellos, el R² centrado no está definido: NaN ('—'), no 1
function recFit(ds,m,origin=st.opt.origin){
  const P=recPts(ds).filter(p=>p.on&&p.s>0&&inR(p.x,m.rg)); if(P.length<(origin?1:2)) return null;
  const l=Core.linfit(P.map(p=>Math.log10(p.x)),P.map(p=>p.s),origin); if(!l||!(l.b>0)) return null;
  return {a:l.a,b:l.b,n:P.length,rms:l.rms,r2:l.r2,r2c:P.every(p=>p.s===P[0].s)&&l.rms>0?NaN:l.r2c,T:LN10*Qd(ds)/(4*PI*l.b),SS:origin?1:10**(l.a/l.b)};
}
function recAxes(W,H,ds,P,extra){
  const [x0,x1]=[0,Math.max(1,Math.ceil(Math.log10(maxOf(P.map(p=>p.x))*1.2)))];
  const [y0,y1,ys]=linR(0,maxOf(P.map(p=>p.s).concat(extra||[]))*1.08,6);
  const F=frame(W,H,{xlog:1,x:[x0,x1],y:[y0,y1],ys,top:1,xl:'t/t′  (t = tp + t′)',yl:tr('ax.sr')});
  let top='';
  // a lo sumo 711 marcas (e⁷¹⁰ ≈ 10³⁰⁸), y ninguna fuera del eje: con tp enorme y t′ diminuto el bucle colgaba la pestaña
  for(let k=0;k<=710&&Math.exp(k)<=10**x1*1.0001;k++){ const x=F.X(Math.exp(k)); if(!(x<=F.L+F.pw+1)) break; top+=`<line class="ov" x1="${x}" x2="${x}" y1="${F.T}" y2="${F.T+5}"/><text class="ovt" x="${x}" y="${F.T-9}" text-anchor="middle">${k}</text>`; }
  top+=`<text class="ovt ttl" x="${F.L+F.pw}" y="${F.T-9}" text-anchor="end" dx="${F.R-2}">ln(t/t′)</text>`;
  F.topLn=top;
  return F;
}
K.recline={
  hint:()=>tr('h.line'),
  draw(W,H){
    const ds=DS(), Q=Qd(ds), P=recPts(ds);
    if(!(Q>0)||!(num(ds.tp)>0)||P.length<2) return empty(W,H,tr('msg.nodata'));
    const m=mst(ds,'recline'); if(!m.rg) m.rg=[minOf(P.map(p=>p.x)),maxOf(P.map(p=>p.x))];
    const f=recFit(ds,m), F=recAxes(W,H,ds,P);
    let g=F.g+rangeShade(F,m.rg)+F.clip;
    if(f){ const xa=1, xb=10**F.x1; g+=`<line class="cv ln" x1="${F.X(xa)}" y1="${F.Y(f.a)}" x2="${F.X(xb)}" y2="${F.Y(f.a+f.b*Math.log10(xb))}"/>`;
      const k=Math.max(0,Math.floor(Math.log10(m.rg[0]))), a2=10**k, b2=a2*lgB(), ya=F.Y(f.a+f.b*k), yb=F.Y(f.a+f.b*Math.log10(b2));
      if(b2<=xb){ g+=`<line class="fl" x1="${F.X(a2)}" y1="${ya}" x2="${F.X(b2)}" y2="${ya}"/><line class="fl" x1="${F.X(b2)}" y1="${ya}" x2="${F.X(b2)}" y2="${yb}"/>`+slopeT(F.X(b2)+6,(ya+yb)/2+4,'start',`Δs′ = ${sig(f.b/lgk(),3)} m`,f.r2c); } }
    for(const p of P){ const use=p.on&&inR(p.x,m.rg); g+=use?`<circle class="pt" cx="${F.X(p.x)}" cy="${F.Y(p.s)}" r="3.8"/>`:`<circle class="px" cx="${F.X(p.x)}" cy="${F.Y(p.s)}" r="3.8"/>`; }
    g+='</g>'+handles(F,m.rg)+F.topLn+`<text x="${F.L+10}" y="${F.T+20}" class="ttl">tp = ${cl(num(ds.tp))} ${tuL(ds)}</text>`;
    if(st.opt.origin) g+=`<rect class="org" x="${F.X(1)-5}" y="${F.Y(0)-5}" width="10" height="10"/><text class="ovt ttl" x="${F.X(1)+12}" y="${F.Y(0)-10}">(0, 0)</text>`;
    else if(f) g+=`<circle class="mp" cx="${F.X(1)}" cy="${F.Y(f.a)}" r="5"/><text class="ovt ttl" x="${F.X(1)+12}" y="${F.Y(Math.max(0,f.a))-36}">s′ = ${sig(f.a,3)} m</text>`;
    return {svg:g,geo:{F,handles:m.rg.map((t,i)=>({px:F.X(t),set:v=>{ m.rg[i]=i===0?Math.min(Math.max(1,v),m.rg[1]*0.98):Math.max(v,m.rg[0]*1.02); }})),drag:null,picks:P.map(p=>({px:F.X(p.x),py:F.Y(p.s),toggle:()=>toggle(ds,p.i)}))}};
  },
  res(){
    const ds=DS(), m=ds.m&&ds.m.recline; if(!m||!m.rg) return null;
    const f=recFit(ds,m); if(!f) return null;
    const Q=Qd(ds), O=st.opt.origin;
    const fo=O?f:recFit(ds,m,true), ff=O?recFit(ds,m,false):f;
    const cells=[[tr('r.T'),`${sig(f.T,3)} <small>m²/d</small>`]], lines=[[tr('r.mode'),tr(O?'t.orig':'t.free')],[tr('r.T'),sig(f.T,3)+' m²/d']];
    let h=`<h2>${esc(tr('k.t.rec'))} · ${esc(tr(O?'t.orig':'t.free'))}</h2><p>${esc(tr('k.rec',sig(f.b/lgk(),4),L10()?'Δs′':'b',per()))}</p>`;
    const lg=L10(), bn=f.b/lgk(), fn=lg?'log₁₀':'ln';
    h+=O?`<p class="eq">s′ = ${lg?'Δs′':'b'} · ${fn}(t/t′) = ${sig(bn,4)} · ${fn}(t/t′)</p>`:`<p class="eq">s′ = ${sig(f.a,3)} + ${sig(bn,4)} · ${fn}(t/t′)</p>`;
    const k10=fmt(LN10,4); // ln 10 = 2,3026, la constante que se usa
    h+=lg?`<p class="eq">T = ${k10}·Q / (4π·Δs′) = ${k10} · ${fmt(Q,1)} m³/d / (4π · ${sig(f.b,4)} m) = <b>${sig(f.T,3)} m²/d</b> (R² = ${fmt(f.r2c,4)})</p>`
      :`<p class="eq">T = Q / (4π·b) = ${fmt(Q,1)} m³/d / (4π · ${sig(bn,4)} m) = <b>${sig(f.T,3)} m²/d</b> (R² = ${fmt(f.r2c,4)})</p>`;
    if(!O){ cells.push([tr('r.SS'),sig(f.SS,3)]); lines.push([tr('r.SS'),sig(f.SS,3)]); h+=`<p>${esc(tr('k.recS',sig(f.a,3),sig(f.SS,3)))}</p>`; }
    if(fo&&ff) h+=`<p>${esc(tr('k.recboth',sig(fo.T,3),sig(ff.T,3),sig(ff.SS,3)))}</p>`;
    h+=`<p class="note">${esc(tr('k.reco'))} ${esc(tr('k.recnote'))}</p>`;
    cells.push([tr('r.rms'),`${sig(f.rms*1000,2)} <small>mm</small>`],[tr('r.n'),String(f.n)]); lines.push(['R²',fmt(f.r2c,4)],[tr('r.rms'),sig(f.rms*1000,2)+' mm'],[tr('r.n'),String(f.n)]);
    const fT=lg?'log10':'ln', calcT=[O?`s' = ${sig(bn,4)}·${fT}(t/t')  (${tr('t.orig')})`:`s' = ${sig(f.a,3)} + ${sig(bn,4)}·${fT}(t/t')  (${tr('t.free')})`,lg?`T = ${k10}·Q/(4·pi·ds') = ${k10}·${fmt(Q,1)}/(4·pi·${sig(f.b,4)}) = ${sig(f.T,3)} m²/d`:`T = Q/(4·pi·b) = ${fmt(Q,1)}/(4·pi·${sig(bn,4)}) = ${sig(f.T,3)} m²/d`];
    if(fo&&ff) calcT.push(tr('k.recboth',sig(fo.T,3),sig(ff.T,3),sig(ff.SS,3)));
    return {cells,lines,calc:h,calcT};
  },
  toggle:{k:'origin',o:[['1','t.orig'],['0','t.free']]},
  opts:()=>optLg()
};
function recModel(ds,T,S,b,tpr){ const r=num(ds.r), Q=Qd(ds), tp=num(ds.tp)/tf(ds), t1=tp+tpr; const u=r*r*S/(4*T*t1), u2=r*r*S/(4*T*tpr); return Q/(4*PI*T)*(Core.Wh(u,b)-Core.Wh(u2,b)); }
K.reccurve={
  hint:()=>tr('h.reccurve'), fit:true,
  // Datos de los que depende el ajuste guardado (T y S escalan con Q y S con la unidad de tiempo): si cambian Q, su unidad, la unidad de
  // tiempo, tp, r o los puntos excluidos (también con 'Incluir todos los puntos' o al abrir un archivo), se rehace antes de dibujar o dar resultados
  key:ds=>[Qd(ds),tf(ds),num(ds.tp),num(ds.r),[...(ds.off||[])].sort((a,b)=>a-b).join()].join('|'),
  ensure(ds){ const m=mst(ds,'reccurve'); if(!(m.T>0)||m.leaky!==st.opt.leaky||m.key!==K.reccurve.key(ds)) K.reccurve.doFit(true); return m; },
  doFit(silent){
    const ds=DS(), m=mst(ds,'reccurve'), r=num(ds.r), Q=Qd(ds), leaky=st.opt.leaky;
    const P=recPts(ds).filter(p=>p.on&&p.s>0).map(p=>({t:p.tp/tf(ds),s:p.s}));
    m.T=NaN; // si no se puede ajustar no queda el ajuste de otros datos
    if(!(r>0&&Q>0&&num(ds.tp)>0)) return; if(P.length<3+(leaky?1:0)){ if(!silent) say(tr('msg.need3')); return; }
    // series largas (registradores): como en las curvas tipo, se ajusta una submuestra de a lo sumo NSUB puntos repartidos en log t′ (con
    // todos, 2000 lecturas tardaban casi 1 s por toque); el RMS y los puntos usados son los de toda la selección
    const F=logSub(P,NSUB), lf=Core.linfit(F.map(p=>Math.log10((num(ds.tp)/tf(ds)+p.t)/p.t)),F.map(p=>p.s),true);
    const T0=lf&&lf.b>0?LN10*Q/(4*PI*lf.b):100;
    let best=null; for(let ls=-7;ls<=-0.5;ls+=0.25){ const S=10**ls; const e=F.reduce((a,p)=>a+(p.s-recModel(ds,T0,S,leaky?0.05:0,p.t))**2,0); if(!best||e<best.e) best={S,e}; }
    const p0=[Math.log(T0),Math.log(best.S)]; if(leaky) p0.push(Math.log(0.05));
    const lo=[-20,-25,Math.log(1e-4)], hi=[25,0,Math.log(5)], fit=Core.lm(p=>F.map(q=>q.s-recModel(ds,Math.exp(p[0]),Math.exp(p[1]),leaky?Math.exp(p[2]):0,q.t)),p0,{lo,hi});
    const T=Math.exp(fit.p[0]), S=Math.exp(fit.p[1]), b=leaky?Math.exp(fit.p[2]):0, rms=F===P?fit.rms:Math.sqrt(P.reduce((a,q)=>a+(q.s-recModel(ds,T,S,b,q.t))**2,0)/P.length);
    // bnd: en una cota o a menos de 0,1 de ella (en ln), porque con el SSE casi plano hacia la cota (S → 0 en un piezómetro cercano,
    // r/L → 10⁻⁴ sin goteo) lm se detiene a veces justo antes (ln S = −24,9995); se: errores estándar de ln T, ln S y ln r/L; nfit: puntos ajustados
    Object.assign(m,{T,S,b,rms,n:P.length,nfit:F.length,leaky,key:K.reccurve.key(ds),bnd:fit.p.map((v,i)=>fit.bnd[i]||v<=lo[i]+0.1||v>=hi[i]-0.1),se:fit.se,capped:fit.capped});
    if(!silent) say(tr('msg.fitted'),true);
  },
  draw(W,H){
    const ds=DS(), Q=Qd(ds), P=recPts(ds);
    if(!(Q>0)||!(num(ds.tp)>0)||P.length<2) return empty(W,H,tr('msg.nodata'));
    if(!(num(ds.r)>0)) return empty(W,H,tr('k.needr'));
    const m=K.reccurve.ensure(ds), F=recAxes(W,H,ds,P);
    let g=F.g+F.clip;
    if(m.T>0){ const pts=[]; for(let i=0;i<=200;i++){ const x=10**(F.x0+(F.x1-F.x0)*i/200); if(x<=1.0001) continue; const tpr=(num(ds.tp)/tf(ds))/(x-1); const s=recModel(ds,m.T,m.S,m.b,tpr); if(isFinite(s)) pts.push([F.X(x),F.Y(s)]); } g+=`<path class="cv" d="${pathOf(pts)}"/>`; }
    for(const p of P) g+=p.on?`<circle class="pt" cx="${F.X(p.x)}" cy="${F.Y(p.s)}" r="3.8"/>`:`<circle class="px" cx="${F.X(p.x)}" cy="${F.Y(p.s)}" r="3.8"/>`;
    g+='</g>'+F.topLn+`<text x="${F.L+10}" y="${F.T+20}" class="ttl">r = ${cl(num(ds.r))} m · tp = ${cl(num(ds.tp))} ${tuL(ds)}</text>`;
    return {svg:g,geo:{F,handles:[],drag:null,picks:P.map(p=>({px:F.X(p.x),py:F.Y(p.s),toggle:()=>{ toggle(ds,p.i); ds.m.reccurve={}; }}))}};
  },
  res(){
    const ds=DS(), r=num(ds.r), m=K.reccurve.ensure(ds); if(!(m.T>0)||!(r>0)) return null;
    // Un parámetro en su cota (o casi, ver doFit) o con un error estándar de más de un factor 10 (se de ln S o de ln r/L > ln 10) no queda
    // determinado. r/L en la cota inferior (10⁻⁴) es que no se detecta goteo, y el goteo mínimo que impone la cota sesga S en los piezómetros
    // cercanos (exactos de Theis a 2 m: S 11 veces mayor): ni S, ni L, ni c; en la superior (5), que los datos no siguen el modelo: ni L ni c.
    // Con goteo el ajuste fija sobre todo c·S: sin S tampoco L ni c. Con r < 1 m (pozo de bombeo) u′ es tan pequeño que s′ casi no depende
    // de S: la recuperación da T, pero no S, L ni c
    const bd=m.bnd||[], se=m.se||[], pw=r<1, lk=m.leaky&&m.b>0, nl=lk&&bd[2]&&m.b<1, sS=!bd[1]&&se[1]>Math.LN10, sb=lk&&!bd[2]&&se[2]>Math.LN10;
    const T=bd[0]?NaN:m.T, S=bd[1]||sS||pw||nl?NaN:m.S, B=lk&&isFinite(S)&&!bd[2]&&!sb?m.b:NaN, L=r/B, c=L*L/T;
    const vc=(x,u)=>isFinite(x)?`${sig(x,3)} <small>${u}</small>`:'—', vl=(x,u)=>isFinite(x)?sig(x,3)+' '+u:'—';
    const cells=[[tr('r.T'),vc(T,'m²/d')],[tr('r.S'),sci(S,3)]], lines=[[tr('r.T'),vl(T,'m²/d')],[tr('r.S'),sci(S,3)]];
    let h=`<h2>${esc(tr('k.t.reccurve'))}</h2>`;
    if(lk){ cells.push([tr('r.L'),vc(L,'m')],[tr('r.c'),vc(c,'d')]); lines.push(['r/L',sig(B,3)],[tr('r.L'),vl(L,'m')],[tr('r.c'),vl(c,'d')]); if(isFinite(c)) h+=`<p class="eq">r/L = ${sig(B,3)} · L = <b>${sig(L,3)} m</b> · c = <b>${sig(c,3)} d</b></p>`; }
    cells.push([tr('r.rms'),`${sig(m.rms*1000,2)} <small>mm</small>`],[tr('r.n'),String(m.n)]); lines.push([tr('r.rms'),sig(m.rms*1000,2)+' mm'],[tr('r.n'),String(m.n)]);
    const calcT=[`T = ${vl(T,'m²/d')}; S = ${sci(S,3)}`+(m.leaky?`; r/L = ${sig(B,3)}`:'')];
    const wS=bd[1]?tr('k.rcbnd','S',sci(m.S,3))+(m.S<0.5?' '+tr('k.rcS0'):''):!pw&&!nl&&sS?tr('k.rcse','S',sci(m.S,3)):'';
    for(const w of [bd[0]?tr('k.rcbnd','T',sig(m.T,3)+' m²/d'):'',wS&&lk&&!pw&&!bd[2]?wS+' '+tr('k.rcSc'):wS,pw?tr('k.rcrw'):lk&&bd[2]?tr(m.b<1?'k.rcLlo':'k.rcLhi'):'',
      !pw&&sb&&isFinite(S)?tr('k.rcse','r/L',sig(m.b,3)):'',m.capped?tr('k.rccap'):'']) if(w){ h+=`<p class="bad">${esc(w)}</p>`; calcT.push(w); }
    if(m.nfit<m.n){ const t=tr('k.sub',m.nfit,m.n); h+=`<p class="note">${esc(t)}</p>`; calcT.push(t); }
    return {cells,lines,calc:h,calcT};
  },
  opts:()=>optChk('leaky','o.leaky',true)
};

// Ensayo escalonado: Hantush-Bierschenk y Rorabaugh
function stepCalc(ds){
  const Qs=String(ds.Qs||'').split(/[\s;\n]+/).map(num).filter(x=>x>0), qu=num(ds.Qu), dur=num(ds.dur), dt=num(ds.dt), tfit=Math.max(0,num(ds.tfit)||0);
  const off=new Set(ds.off||[]), P=parse(ds.txt).filter(p=>p.a>0).map(p=>({t:p.a,s:p.b,i:p.i,on:!off.has(p.i)}));
  if(Qs.length<2||!(dur>0)||!(dt>0)||P.length<4) return null;
  const steps=Qs.map((Q,n)=>({t0:n*dur,Q:Q*qu})), tu=tuL(ds);
  const r=Core.stepTest(P.filter(p=>p.on),steps,dt,tfit), b=r.bad;
  // Δt y el inicio de la extrapolación se cuentan desde el inicio de cada escalón; si falta un incremento no hay resultados
  const err=!(dt<=dur)?tr('k.step.dt',sig(dt,3),tu,sig(dur,3)):!(tfit<dur)?tr('k.step.fit',sig(tfit,3),tu,sig(dur,3)):r.ok?'':!b?tr('k.step.Q'):b.why==='line'?tr('k.step.line',b.n,sig(tfit,3),tu):b.why==='none'?tr('k.step.none',b.n):tr('k.step.span',b.n,sig(dt,3),tu);
  // Rorabaugh solo con pérdidas no lineales (C > 0) y al menos 3 escalones; ro.ok = false si P queda indeterminado
  const ro=!err&&r.C>0&&r.steps.length>=3?Core.rorabaugh(r.steps.map(o=>o.Q),r.steps.map(o=>o.sw),r.B,r.C):null;
  return {...r,ok:!err,err,ro,P,dur,dt,tfit,qu};
}
// Mensaje centrado en el gráfico, partido en renglones
function stepMsg(W,H,msg){
  const ln=[]; let cur='';
  for(const w of String(msg).replace(/(\d) /g,'$1\u00a0').split(' ')){ const t=cur?cur+' '+w:w; if(cur&&t.length*6.8>W-30){ ln.push(cur); cur=w; } else cur=t; }
  if(cur) ln.push(cur);
  return {svg:ln.map((l,i)=>`<text x="${W/2}" y="${H/2+(i-(ln.length-1)/2)*18+4}" text-anchor="middle">${esc(l)}</text>`).join(''),geo:null};
}
K.step={
  hint:()=>tr('h.step')+' '+tr('h.zoom'),
  zoom:true,
  draw(W,H){
    const ds=DS(), c=stepCalc(ds);
    if(!c) return empty(W,H,tr('msg.nodata'));
    const P=c.P, [fx0,fx1]=logR(P.map(p=>p.t),1.2,2), [fy0,fy1,fys]=linR(0,maxOf(P.map(p=>p.s))*1.06,6);
    // Rango completo o el rango ampliado por el usuario
    const full={x:[fx0,fx1],y:[fy0,fy1]}, z=ZM[st.method];
    const [x0,x1]=z?z.x:full.x, [y0,y1]=z?z.y:full.y, ys=z?nice((y1-y0)/6):fys;
    const F=frame(W,H,{xlog:1,x:[x0,x1],y:[y0,y1],ys,inv:st.opt.inv,xl:tr('ax.t',tuL(ds)),yl:tr('ax.s')});
    let g=F.g+F.clip;
    c.steps.forEach((o,n)=>{
      // curva de superposición del escalón, extrapolada hasta el siguiente: muestreada en log(t − t₀)
      if(o.line){ const ta=Math.max(o.t0+Math.max(c.tfit,c.dur*1e-3),10**x0), tb=Math.min(n+1<c.steps.length?c.steps[n+1].t0+c.dt*1.4:o.t0+c.dur,10**x1); if(tb>ta){ const pts=[]; for(let i=0;i<=40;i++){ const t=o.t0+(ta-o.t0)*((tb-o.t0)/(ta-o.t0))**(i/40); pts.push([F.X(t),F.Y(o.line.at(t))]); } g+=`<path class="cd" d="${pathOf(pts)}"/>`; } }
      const tx=o.t0+c.dt, x=F.X(tx);
      if(n>0&&isFinite(o.ds)) g+=`<line class="fl" x1="${x}" x2="${x}" y1="${F.Y(o.sPrev)}" y2="${F.Y(o.sObs)}"/><text x="${x+5}" y="${(F.Y(o.sPrev)+F.Y(o.sObs))/2+4}" class="ttl">Δs${sub(n+1)}</text>`;
      if(isFinite(o.sObs)) g+=`<circle class="mp" cx="${x}" cy="${F.Y(o.sObs)}" r="5"/>`;
    });
    for(const p of P){ const n=Math.min(c.steps.length-1,Math.floor((p.t-1e-9)/c.dur)); g+=p.on?`<circle class="${n%2?'ps2':'ps'}" cx="${F.X(p.t)}" cy="${F.Y(p.s)}" r="3"/>`:`<circle class="px" cx="${F.X(p.t)}" cy="${F.Y(p.s)}" r="3"/>`; }
    g+='</g>';
    return {svg:g,geo:{F,handles:[],drag:null,zoom:full,picks:P.map(p=>({px:F.X(p.t),py:F.Y(p.s),toggle:()=>toggle(ds,p.i)}))}};
  },
  draw2(W,H){
    const ds=DS(), c=stepCalc(ds); if(!c) return empty(W,H,'');
    if(!c.ok) return stepMsg(W,H,c.err);
    const Qm=maxOf(c.steps.map(o=>o.Q)), [x0,x1,xs]=linR(0,Qm*1.08,5);
    const yv=c.steps.map(o=>o.swQ), [y0,y1,ys]=linR(Math.min(0,minOf(yv))*1.0,maxOf(yv)*1.12,5);
    const F=frame(W,H,{x:[x0,x1],xs,y:[y0,y1],ys,xl:tr('ax.Q'),yl:'sw/Q (d/m²)'});
    let g=F.g+F.clip;
    if(isFinite(c.B)) g+=`<line class="cv ln" x1="${F.X(0)}" y1="${F.Y(c.B)}" x2="${F.X(x1)}" y2="${F.Y(c.B+c.C*x1)}"/>`;
    if(c.ro&&c.ro.ok){ const pts=[]; for(let i=1;i<=100;i++){ const Q=x1*i/100; pts.push([F.X(Q),F.Y(c.ro.B+c.ro.C*Q**(c.ro.P-1))]); } g+=`<path class="dvl" d="${pathOf(pts)}"/>`; }
    for(const o of c.steps) g+=`<circle class="pt" cx="${F.X(o.Q)}" cy="${F.Y(o.swQ)}" r="4.5"/>`;
    g+='</g>';
    if(isFinite(c.B)) g+=`<text class="ovt ttl" x="${F.L+8}" y="${F.Y(c.B)-10}">B = ${sci(c.B,3)}</text><text class="ovt ttl" x="${F.L+F.pw-8}" y="${F.T+20}" text-anchor="end">C = ${sci(c.C,3)}${isFinite(c.r2)?`<tspan x="${F.L+F.pw-8}" dy="17">R² = ${fmt(c.r2,4)}</tspan>`:''}</text>`;
    return {svg:g,geo:null};
  },
  res(){
    const ds=DS(), c=stepCalc(ds); if(!c) return null;
    if(!c.ok) return {cells:[],lines:[],calc:`<h2>${esc(tr('k.t.step'))}</h2><p class="msg">${esc(c.err)}</p>`,calcT:[c.err]};
    // B, el descenso y la eficiencia valen para t = Δt; con C ≤ 0 no hay pérdidas no lineales: ni eficiencia ni Rorabaugh; con B ≤ 0 (sin sentido
    // físico) tampoco hay eficiencia, y k.step6b lo explica
    const Qd_=num(ds.Qdes)*c.qu, sw=c.B*Qd_+c.C*Qd_*Qd_, E=c.B*Qd_/sw, tu=tuL(ds), at=`(t = ${sig(c.dt,3)} ${tu})`, ef=c.B>0&&c.C>0, rok=!!(c.ro&&c.ro.ok);
    const cells=[[`${tr('r.Bs')} ${at}`,`${sci(c.B,3)} <small>d/m²</small>`],[tr('r.Cs'),`${sci(c.C,3)} <small>d²/m⁵</small>`]];
    const lines=[[tr('r.Bs'),`${sci(c.B,3)} d/m² ${at}`],[tr('r.Cs'),sci(c.C,3)+' d²/m⁵']];
    if(isFinite(c.r2)) lines.push(['R²',fmt(c.r2,4)]);
    if(c.steps.length>=3){ cells.push([tr('r.P'),rok?fmt(c.ro.P,2):'—']); if(rok) lines.push(['Rorabaugh B, C, P',`${sci(c.ro.B,3)} · ${sci(c.ro.C,3)} · ${fmt(c.ro.P,2)}`]); }
    if(Qd_>0){ cells.push([`${tr('r.sw')} ${at}`,`${fmt(sw,2)} <small>m</small>`],[`${tr('r.E')} ${at}`,ef?`${fmt(E*100,0)} <small>%</small>`:'—']); lines.push([tr('r.sw'),`${fmt(sw,2)} m ${at}`],[tr('r.E'),ef?`${fmt(E*100,0)} % ${at}`:'—']); }
    const warn=[...(c.B>0?[]:[tr('k.step6b')]),...(c.C>0?[]:[tr('k.step6')]),...(c.C>0&&c.steps.length>=3&&!rok?[tr('k.step7')]:[])], qeq=`sw = ${sci(c.B,3)}·Q ${c.C<0?'−':'+'} ${sci(Math.abs(c.C),3)}·Q²`;
    const qlab=(QU.find(u=>u[0]===ds.Qu)||QU[2])[1];
    let h=`<h2>${esc(tr('k.t.step'))}</h2><p>${esc(tr('k.step1',sig(c.dt,3),tu,sig(c.tfit,3)))}</p>`;
    h+=`<div class="scroll"><table><thead><tr><th>${esc(tr('tab.step'))}</th><th>Q (${qlab})</th><th>Δs (m)</th><th>sw (m)</th><th>sw/Q (d/m²)</th><th>${esc(tr('tab.eff'))}</th></tr></thead><tbody>${c.steps.map(o=>`<tr><td>${o.n}</td><td>${sig(o.Q/c.qu,4)}</td><td>${fmt(o.ds,2)}</td><td>${fmt(o.sw,2)}</td><td>${sci(o.swQ,3)}</td><td>${ef?fmt(100*c.B*o.Q/(c.B*o.Q+c.C*o.Q*o.Q),0)+' %':'—'}</td></tr>`).join('')}</tbody></table></div>`;
    h+=`<p class="eq">${esc(tr('k.step2'))} B = <b>${sci(c.B,3)} d/m²</b>, C = <b>${sci(c.C,3)} d²/m⁵</b> (R² = ${fmt(c.r2,3)})</p>`;
    h+=`<p class="eq">${qeq} (t = Δt = ${sig(c.dt,3)} ${tu})</p>`;
    if(rok) h+=`<p class="eq">${esc(tr('k.step3'))} B = ${sci(c.ro.B,3)}, C = ${sci(c.ro.C,3)}, P = ${fmt(c.ro.P,2)}</p>`;
    for(const w of warn) h+=`<p class="msg">${esc(w)}</p>`;
    h+=`<p class="note">${esc(tr('k.step5',sig(c.dt,3),tu))} ${esc(tr('k.step4'))}</p>`;
    return {cells,lines,calc:h,calcT:[`${qeq}  (Q m³/d, t = Δt = ${sig(c.dt,3)} ${tu})`,...c.steps.map(o=>`${tr('tab.step')} ${o.n}: Q = ${sig(o.Q,4)} m³/d, Ds = ${fmt(o.ds,2)} m, sw = ${fmt(o.sw,2)} m, sw/Q = ${sci(o.swQ,3)}`),...warn,tr('k.step5',sig(c.dt,3),tu)]};
  },
  opts:()=>optChk('inv','o.inv',true)
};
const SUB={'0':'₀','1':'₁','2':'₂','3':'₃','4':'₄','5':'₅','6':'₆','7':'₇','8':'₈','9':'₉'};
function sub(n){ return String(n).split('').map(c=>SUB[c]).join(''); }

// Simulador de superposición con bordes rectilíneos
function simData(ds){
  const T=num(ds.T), S=num(ds.S), t=num(ds.t), rw=num(ds.rw)||0.1, bx=num(ds.bx)||0;
  const wells=parse(ds.wells).filter(p=>isFinite(p.c)).map(p=>({x:p.a,y:p.b,Q:p.c}));
  // puntos de control: nombre, x, y con los mismos separadores que los datos (cols), así que también se pegan en CSV (sin las columnas vacías del final: 'a, 40, 40,').
  // Con un espacio en el nombre cols parte en los espacios ('Pozo 1,40,30' → 'Pozo', '1,40,30'): si la línea tiene comas, ni tabuladores ni punto y coma, y
  // así no termina en dos números, se parte en las comas cuando eso da tres columnas ('"Pozo 1",40,30'); el nombre va sin coma final, comillas ni espacios repetidos ('Pozo 1, 40, 30')
  const end=tk=>{ while(tk.length&&tk[tk.length-1]==='') tk.pop(); return tk; }, xy=tk=>tk.length>=3&&tk.slice(-2).every(t=>!/\s/.test(t)&&isFinite(num(t)));
  const pts=String(ds.pts||'').split(/\r\n?|\n/).map(l=>{ let tk=end(cols(l)); if(!xy(tk)&&/,/.test(l)&&!/[\t;]/.test(l)){ const c=end(l.trim().split(/\s*,\s*/)); if(c.length===3&&xy(c)) tk=c; } return tk; })
    .filter(xy).map(tk=>({name:tk.slice(0,-2).join(' ').replace(/\s+/g,' ').replace(/,$/,'').replace(/^(["'])(.*)\1$/,'$2'),x:num(tk[tk.length-2]),y:num(tk[tk.length-1])}));
  const bnd={type:ds.bnd||'none',x:bx};
  const ok=T>0&&S>0&&t>0&&wells.length>0;
  const sAt=(x,y)=>Core.superpose(T,S,t,wells,bnd,x,y,rw);
  // el acuífero queda del lado del primer pozo; out() marca lo que está del otro lado del borde
  const side=wells.length&&bnd.type!=='none'?Math.sign(wells[0].x-bx)||1:0, out=p=>!!side&&Math.sign(p.x-bx)===-side;
  return {T,S,t,rw,wells,pts,bnd,ok,sAt,imgs:Core.imageWells(wells,bnd),side,out};
}
function contours(grid,nx,ny,levels,X,Y){
  const segs={};
  const interp=(a,b,va,vb,l)=>a+(b-a)*(l-va)/(vb-va);
  for(const l of levels){ let d='';
    for(let j=0;j<ny-1;j++) for(let i=0;i<nx-1;i++){
      const v0=grid[j][i], v1=grid[j][i+1], v2=grid[j+1][i+1], v3=grid[j+1][i];
      if(![v0,v1,v2,v3].every(isFinite)) continue;
      const c=(v0>l?1:0)|(v1>l?2:0)|(v2>l?4:0)|(v3>l?8:0); if(c===0||c===15) continue;
      const e=[[X(interp(i,i+1,v0,v1,l)),Y(j)],[X(i+1),Y(interp(j,j+1,v1,v2,l))],[X(interp(i,i+1,v3,v2,l)),Y(j+1)],[X(i),Y(interp(j,j+1,v0,v3,l))]];
      const T={1:[[3,0]],2:[[0,1]],3:[[3,1]],4:[[1,2]],5:[[3,0],[1,2]],6:[[0,2]],7:[[3,2]],8:[[2,3]],9:[[0,2]],10:[[0,1],[2,3]],11:[[1,2]],12:[[1,3]],13:[[0,1]],14:[[0,3]]}[c];
      for(const [a,b] of T) d+=`M${e[a][0].toFixed(1)} ${e[a][1].toFixed(1)}L${e[b][0].toFixed(1)} ${e[b][1].toFixed(1)}`;
    }
    segs[l]=d; }
  return segs;
}
K.sim={
  hint:()=>tr('h.sim'), map:true,
  draw(W,H){
    const ds=DS(), d=simData(ds); if(!d.ok) return empty(W,H,tr('msg.nodata'));
    const all=[...d.wells,...d.pts,...(d.bnd.type!=='none'?[...d.imgs,{x:d.bnd.x,y:d.wells[0].y}]:[])];
    let xa=minOf(all.map(p=>p.x)), xb=maxOf(all.map(p=>p.x)), ya=minOf(all.map(p=>p.y)), yb=maxOf(all.map(p=>p.y));
    const span=Math.max(xb-xa,yb-ya,10), pad=span*0.25; xa-=pad; xb+=pad; ya-=pad; yb+=pad;
    const sm=W<520, Lm=sm?46:60, pw=W-Lm-16, ph=H-14-42;
    const sc=Math.min(pw/(xb-xa),ph/(yb-ya)), cx=(xa+xb)/2, cy=(ya+yb)/2;
    xa=cx-pw/sc/2; xb=cx+pw/sc/2; ya=cy-ph/sc/2; yb=cy+ph/sc/2;
    const [,,xs]=linR(xa,xb,sm?4:7);
    const F=frame(W,H,{x:[xa,xb],xs,y:[ya,yb],ys:xs,xl:'x (m)',yl:'y (m)'});
    let g=F.g+F.clip;
    const side=d.side;
    if(side){ const xbP=F.X(d.bnd.x); g+=side>0?`<rect class="nz" x="${F.L}" y="${F.T}" width="${Math.max(0,xbP-F.L)}" height="${F.ph}"/>`:`<rect class="nz" x="${xbP}" y="${F.T}" width="${Math.max(0,F.L+F.pw-xbP)}" height="${F.ph}"/>`; }
    const nx=sm?44:70, ny=Math.max(10,Math.round(nx*F.ph/F.pw)), grid=[], vals=[];
    const gx=i=>xa+(xb-xa)*i/(nx-1), gy=j=>yb-(yb-ya)*j/(ny-1);
    for(let j=0;j<ny;j++){ const row=[]; for(let i=0;i<nx;i++){ const x=gx(i), y=gy(j); const v=side&&Math.sign(x-d.bnd.x)!==side?NaN:d.sAt(x,y); row.push(v); if(isFinite(v)) vals.push(v); } grid.push(row); }
    vals.sort((a,b)=>a-b);
    // se recortan las colas singulares junto a los pozos: la de arriba si alguno bombea, la de abajo si alguno inyecta
    const n=vals.length, vmin=d.wells.some(w=>w.Q<0)?vals[Math.floor(n*0.03)]:vals[0]||0, vmax=d.wells.some(w=>w.Q>0)?vals[Math.floor(n*0.97)]||1:vals[n-1];
    if(vmax>vmin){
      const stp=nice((vmax-vmin)/7), levels=[]; for(let l=Math.ceil(vmin/stp)*stp;l<=vmax;l+=stp) if(Math.abs(l)>stp*1e-6) levels.push(+l.toPrecision(6));
      const segs=contours(grid,nx,ny,levels,i=>F.X(xa+(xb-xa)*i/(nx-1)),j=>F.Y(yb-(yb-ya)*j/(ny-1)));
      for(const l of levels){ g+=`<path class="ctr" d="${segs[l]}"/>`; }
      // rótulos: sobre una línea horizontal que pasa por el primer pozo
      const w0=d.wells[0], yl=w0.y+(yb-ya)*0.18;
      levels.forEach((l,i)=>{ if(i%2) return; let px=null; for(let k=0;k<200;k++){ const x=xa+(xb-xa)*k/199; if(side&&Math.sign(x-d.bnd.x)!==side) continue; const a=d.sAt(x,yl), b=d.sAt(x+(xb-xa)/199,yl); if((a-l)*(b-l)<=0&&x>w0.x){ px=x; break; } } if(px!==null) g+=`<text class="ovt" x="${F.X(px)+3}" y="${F.Y(yl)-3}">${tickLin(l,stp)}</text>`; });
    }
    if(side) g+=`<line class="${d.bnd.type==='recarga'?'bR':'bB'}" x1="${F.X(d.bnd.x)}" x2="${F.X(d.bnd.x)}" y1="${F.T}" y2="${F.T+F.ph}"/>`;
    for(const w of d.imgs) g+=`<circle class="wi" cx="${F.X(w.x)}" cy="${F.Y(w.y)}" r="6"/>`;
    for(const w of d.wells) g+=`<circle class="wl" cx="${F.X(w.x)}" cy="${F.Y(w.y)}" r="6"/>`;
    for(const p of d.pts){ const x=F.X(p.x), y=F.Y(p.y); g+=`<path class="tri" d="M${x} ${y-7}L${x+6} ${y+4}L${x-6} ${y+4}Z"/><text x="${x+9}" y="${y-4}" class="ttl">${esc(p.name)}</text><text x="${x+9}" y="${y+11}">${d.out(p)?'—':fmt(d.sAt(p.x,p.y),2)+' m'}</text>`; }
    g+='</g>';
    return {svg:g,geo:null};
  },
  res(){
    const ds=DS(), d=simData(ds); if(!d.ok) return null;
    const Qt=d.wells.filter(w=>w.Q>0).reduce((a,w)=>a+w.Q,0), target=num(ds.target);
    // lo que está del otro lado del borde no tiene descenso físico: se avisa y no cuenta para el descenso mínimo
    const rows=d.pts.map(p=>({...p,out:d.out(p),s:d.out(p)?NaN:d.sAt(p.x,p.y)})), ro=rows.filter(r=>r.out), wo=d.wells.filter(d.out);
    const cells=[], lines=[], calcT=[`t = ${sig(d.t,3)} d, T = ${sig(d.T,3)} m²/d, S = ${sci(d.S,3)}`];
    let h=`<h2>${esc(tr('k.t.sim'))}</h2><p class="eq">t = ${sig(d.t,3)} d · T = ${sig(d.T,3)} m²/d · S = ${sci(d.S,3)}</p>`;
    if(d.bnd.type!=='none') h+=`<p>${esc(tr(d.bnd.type==='recarga'?'k.img.rech':'k.img.bar'))}</p>`;
    if(wo.length){ const ms=tr('k.sim5',wo.map(w=>sig(w.x,4)).join('; ')); h+=`<p class="bad">${esc(ms)}</p>`; calcT.push(ms); }
    if(rows.length){
      const smin=minOf(rows.filter(r=>!r.out).map(r=>r.s));
      if(isFinite(smin)){ cells.push([tr('r.smin'),`${fmt(smin,2)} <small>m</small>`]); lines.push([tr('r.smin'),fmt(smin,2)+' m']); }
      h+=`<div class="scroll"><table><thead><tr><th>${esc(tr('tab.point'))}</th><th>x (m)</th><th>y (m)</th><th>s (m)</th><th>Q/s (m³/d/m)</th></tr></thead><tbody>${rows.map(r=>`<tr><td>${esc(r.name)}</td><td>${sig(r.x,4)}</td><td>${sig(r.y,4)}</td><td>${r.out?'—':fmt(r.s,3)}</td><td>${r.s>0?sig(Qt/r.s,4):'—'}</td></tr>`).join('')}</tbody></table></div>`;
      if(ro.length){ const ms=tr('k.sim4',ro.map(r=>r.name).join(', ')); h+=`<p class="bad">${esc(ms)}</p>`; calcT.push(ms); }
      rows.forEach(r=>lines.push([`${tr('tab.point')} ${r.name}`,r.out?'-':`s = ${fmt(r.s,3)} m · Q/s = ${r.s>0?sig(Qt/r.s,4):'-'} m³/d/m`]));
      if(target>0&&isFinite(smin)&&smin>0){ const k=target/smin, q=d.wells.map(w=>w.Q*k), same=q.every(v=>Math.abs(v-q[0])<1e-6*Math.abs(q[0]));
        cells.push([tr('r.qreq'),same?`${sig(q[0],4)} <small>m³/d</small>`:`×${sig(k,3)}`]); lines.push([tr('r.qreq'),same?sig(q[0],4)+' m³/d':'x'+sig(k,3)]);
        h+=`<p>${esc(tr('k.sim2',fmt(target,2),sig(k,4)))}${same?` Q = <b>${sig(q[0],4)} m³/d</b>.`:''}</p>`; }
    }
    // caudal específico del pozo: Q/sw con sw en su cara (r = rw), sin depender de los puntos de control
    if(d.wells.length===1){ const w=d.wells[0], sw=d.sAt(w.x,w.y); if(sw>0) cells.push([tr('r.qs'),`${sig(w.Q/sw,4)} <small>m³/d/m</small>`]); }
    cells.push([tr('r.Qt'),`${sig(Qt,4)} <small>m³/d</small>`]);
    return {cells,lines,calc:h,calcT};
  },
  opts:()=>`<p class="note">${esc(tr('o.none'))}</p>`
};

/* ---------- Opciones ---------- */
function optChk(k,lab,show){ return show?`<label class="chk"><input type="checkbox" data-o="${k}" ${st.opt[k]?'checked':''}> ${esc(tr(lab))}</label>`:''; }
function optRes(){ return `<label for="oRes">${esc(tr('o.res'))}</label><select id="oRes" data-o="res"><option value="s" ${st.opt.res==='s'?'selected':''}>${esc(tr('o.res.s'))}</option><option value="log" ${st.opt.res==='log'?'selected':''}>${esc(tr('o.res.log'))}</option></select>`; }
const ULIM=['0.01','0.05','0.1']; // opciones de u límite (validez de Jacob); K.imgdist.res mira si hay una mayor
function optLg(){ return `<label for="oLg">${esc(tr('o.lg'))}</label><select id="oLg" data-o="lg"><option value="ln" ${L10()?'':'selected'}>${esc(tr('o.lg.ln'))}</option><option value="10" ${L10()?'selected':''}>${esc(tr('o.lg.10'))}</option></select>`; }
function optUlim(){ return `<label for="oU">${esc(tr('o.ulim'))}</label><select id="oU" data-o="ulim">${ULIM.map(v=>`<option value="${v}" ${st.opt.ulim===v?'selected':''}>${fmt(+v,2)}</option>`).join('')}</select>`; }

/* ---------- Paneles de datos ---------- */
const inp=(k,lab,v,ph,attr='data-k')=>`<label for="d_${k}">${esc(lab)}</label><input id="d_${k}" ${attr}="${k}" value="${esc(v??'')}" ${ph?`placeholder="${esc(ph)}"`:''} inputmode="decimal">`;
const sel=(k,lab,v,opts,attr='data-k')=>`<label for="d_${k}">${esc(lab)}</label><select id="d_${k}" ${attr}="${k}">${opts.map(o=>`<option value="${esc(o[0])}" ${o[0]===v?'selected':''}>${esc(o[1])}</option>`).join('')}</select>`;
const row=(a,b,cls='row')=>`<div class="${cls}"><div>${a}</div><div>${b}</div></div>`;
function panelData(){
  const ds=DS(), t=DSTYPE[M().ds], mm=M(), opt=tr('f.opt');
  let h=`<h2>${esc(tr('c.data'))}</h2>`;
  if(t==='time'){
    const o=obsOf(ds);
    h+=row(inp('Q',tr('f.Q'),ds.Q),sel('Qu',tr('f.unit'),ds.Qu,QU),'row3');
    h+=row(sel('Tu',tr('f.tu'),ds.Tu,TU),mm.ds==='leaky.time'?inp('Dp',tr('f.Dp'),ds.Dp,opt):inp('D',tr(mm.corr?'f.D0':'f.D'),ds.D,mm.corr?'':opt));
    h+=row(sel('act',tr('f.act'),String(ds.act||0),ds.obs.map((ob,i)=>[String(i),ob.name||('P'+(i+1))])),inp('r',tr('f.r'),o.r,'','data-ok'),'row3');
    h+=`<label for="d_name">${esc(tr('f.name'))}</label><input id="d_name" data-ok="name" value="${esc(o.name)}">`;
    h+=`<label for="d_txt">${esc(tr('f.data'))}</label><textarea id="d_txt" data-ok="txt" spellcheck="false">${esc(o.txt)}</textarea>`;
    h+=`<div class="bar"><button class="b" data-act="add">${esc(tr('b.add'))}</button><button class="b" data-act="del">${esc(tr('b.del'))}</button><button class="b" data-act="inc">${esc(tr('b.inc'))}</button></div><p class="note">${esc(tr('f.paste'))}</p>`;
  }else if(t==='dist'){
    h+=row(inp('Q',tr('f.Q'),ds.Q),sel('Qu',tr('f.unit'),ds.Qu,QU),'row3');
    if(mm.v==='jdist') h+=row(inp('t',tr('f.tmeas'),ds.t),sel('Tu',tr('f.tu'),ds.Tu,TU),'row3');
    if(mm.v==='dupuit') h+=row(inp('D',tr('f.H0'),ds.D),inp('rw',tr('f.rw'),ds.rw,opt));
    else if(mm.ds==='leaky.dist') h+=inp('Dp',tr('f.Dp'),ds.Dp,opt);
    else h+=inp('D',tr('f.D'),ds.D,opt);
    h+=`<label for="d_txt">${esc(tr('f.dataD'))}</label><textarea id="d_txt" data-k="txt" spellcheck="false" class="sm">${esc(ds.txt)}</textarea>`;
    h+=`<div class="bar"><button class="b" data-act="inc">${esc(tr('b.inc'))}</button></div><p class="note">${esc(tr('f.paste'))}</p>`;
  }else if(t==='rec'){
    h+=row(inp('Q',tr('f.Q'),ds.Q),sel('Qu',tr('f.unit'),ds.Qu,QU),'row3');
    h+=row(inp('tp',tr('f.tp'),ds.tp),sel('Tu',tr('f.tu'),ds.Tu,TU),'row3');
    h+=inp('r',tr('f.rOpt'),ds.r,mm.kind==='reccurve'?'':opt);
    h+=`<label for="d_txt">${esc(tr('f.dataR'))}</label><textarea id="d_txt" data-k="txt" spellcheck="false">${esc(ds.txt)}</textarea>`;
    h+=`<div class="bar"><button class="b" data-act="inc">${esc(tr('b.inc'))}</button></div><p class="note">${esc(tr('f.paste'))}</p>`;
  }else if(t==='step'){
    h+=row(sel('Qu',tr('f.unit'),ds.Qu,QU),sel('Tu',tr('f.tu'),ds.Tu,TU));
    h+=`<label for="d_Qs">${esc(tr('f.Qs'))}</label><textarea id="d_Qs" data-k="Qs" class="sm" spellcheck="false">${esc(ds.Qs)}</textarea>`;
    h+=row(inp('dur',tr('f.dur'),ds.dur),inp('dt',tr('f.dt'),ds.dt));
    h+=row(inp('tfit',tr('f.tfit'),ds.tfit),inp('Qdes',tr('f.Qdes'),ds.Qdes,opt));
    h+=`<label for="d_txt">${esc(tr('f.dataS'))}</label><textarea id="d_txt" data-k="txt" spellcheck="false">${esc(ds.txt)}</textarea>`;
    h+=`<div class="bar"><button class="b" data-act="inc">${esc(tr('b.inc'))}</button></div><p class="note">${esc(tr('f.paste'))}</p>`;
  }else{
    h+=row(inp('T',tr('f.T'),ds.T),inp('S',tr('f.S'),ds.S));
    h+=row(inp('t',tr('f.tsim'),ds.t),inp('rw',tr('f.rw'),ds.rw));
    h+=row(sel('bnd',tr('f.bnd'),ds.bnd,[['none',tr('bnd.none')],['recarga',tr('bnd.recarga')],['barrera',tr('bnd.barrera')]]),inp('bx',tr('f.bx'),ds.bx));
    h+=`<label for="d_w">${esc(tr('f.wells'))}</label><textarea id="d_w" data-k="wells" class="sm" spellcheck="false">${esc(ds.wells)}</textarea>`;
    h+=`<label for="d_p">${esc(tr('f.pts'))}</label><textarea id="d_p" data-k="pts" class="sm" spellcheck="false">${esc(ds.pts)}</textarea>`;
    h+=inp('target',tr('f.target'),ds.target,opt);
    h+=`<div class="bar"><button class="b" data-act="scale">${esc(tr('b.scale'))}</button></div>`;
  }
  return h;
}
function panelField(){
  const f=st.fs, opts=['const','rec','step','dist'].map(k=>[k,tr('fs.t.'+k)]);
  let h=`<h2>${esc(tr('c.field'))}</h2>`+sel('type',tr('fs.type'),f.type,opts,'data-f');
  if(f.type==='const'||f.type==='rec') h+=row(inp('np',tr('fs.npz'),f.np,'','data-f'),inp('durh',tr('fs.durh'),f.durh,'','data-f'));
  if(f.type==='step') h+=row(inp('ns',tr('fs.nsteps'),f.ns,'','data-f'),inp('sdur',tr('fs.sdur'),f.sdur,'','data-f'));
  if(f.type==='dist') h+=inp('npts',tr('fs.npts'),f.npts,'','data-f');
  h+=`<div class="bar"><button class="b" data-act="xlsx">${esc(tr('b.xlsx'))}</button><button class="b" data-act="fpdf">${esc(tr('b.fpdf'))}</button></div><p class="note">${esc(tr('fs.note'))}</p>`;
  return h;
}
function panelProj(){
  const ds=DS(), list=EXAMPLES[M().ds]||[];
  let h=`<h2>${esc(tr('c.proj'))}</h2>`;
  h+=`<label for="d_ex">${esc(tr('f.ex'))}</label><select id="d_ex">${list.map(e=>`<option value="${e.id}" ${e.id===ds.exid?'selected':''}>${esc(e.lab[st.lang]||e.lab.es)}</option>`).join('')}</select>`;
  h+=`<div class="bar"><button class="b" data-act="ex">${esc(tr('b.ex'))}</button><button class="b" data-act="save">${esc(tr('b.save'))}</button><button class="b" data-act="load">${esc(tr('b.load'))}</button></div>`;
  return h;
}

/* ---------- Render ---------- */
const svg=$('plot'), svg2=$('plot2');
let geo=null;
function applyStatic(){
  document.documentElement.lang=st.lang;
  document.title=tr('app.title');
  document.querySelectorAll('[data-i18n]').forEach(e=>{ e.textContent=tr(e.dataset.i18n); });
  document.querySelectorAll('[data-i18n-aria]').forEach(e=>e.setAttribute('aria-label',tr(e.dataset.i18nAria)));
  $('iLang').value=st.lang; applyTheme();
  document.querySelectorAll('[data-i]').forEach(e=>{ e.value=st.info[e.dataset.i]||''; });
}
// Modo claro u oscuro: 'auto' sigue al sistema; el botón fija el contrario del que se ve
function applyTheme(){
  const t=st.opt.theme, root=document.documentElement, b=$('bTheme');
  if(t==='dark'||t==='light') root.setAttribute('data-theme',t); else root.removeAttribute('data-theme');
  const dark=t==='dark'||t!=='light'&&!!(window.matchMedia&&window.matchMedia('(prefers-color-scheme: dark)').matches);
  b.textContent=tr(dark?'th.light':'th.dark'); b.dataset.dark=dark?'1':'';
}
$('bTheme').addEventListener('click',()=>{ st.opt.theme=$('bTheme').dataset.dark?'light':'dark'; applyTheme(); save(); });
/* ---------- Método y ecuaciones ---------- */
// Notación breve para escribir las ecuaciones: {a|b} fracción, {a} grupo, ^x o ^{..} superíndice,
// _x o _{..} subíndice, √{..} raíz, ∫ y Σ con límites _{..}^{..}, ;; separador, \\x carácter literal.
// Cada fila se arma con elementos centrados en el eje de la fracción; raíces, paréntesis y corchetes
// que encierran fracciones se dibujan con trazos que se estiran a la altura del contenido.
const DLM={'(':')','[':']'};
const DLP={'(':'M8 .5C2.6 5 2.6 15 8 19.5',')':'M2 .5C7.4 5 7.4 15 2 19.5','[':'M8 .5H3.6V19.5H8',']':'M2 .5H6.4V19.5H2'};
const svgDl=c=>`<svg class="dl" viewBox="0 0 10 20" preserveAspectRatio="none" aria-hidden="true"><path d="${DLP[c]}" vector-effect="non-scaling-stroke"/></svg>`;
const SVGRAD='<svg class="rad" viewBox="0 0 10 20" preserveAspectRatio="none" aria-hidden="true"><path d="M.4 12.4 2.5 10.9 5.3 19.5 9.6 .5H10" vector-effect="non-scaling-stroke"/></svg>';
function eqH(s){
  let i=0;
  const match=(o,c,j)=>{ let d=0; for(let k=j;k<s.length;k++){ if(s[k]==='\\'){ k++; continue; } if(s[k]===o) d++; else if(s[k]===c&&--d===0) return k; } return -1; };
  const atom=()=>{ if(s[i]==='{') return group(); if(s[i]==='\\') i++; return esc(s[i++]||''); };
  function group(){
    i++; const parts=[seq('|}')];
    while(s[i]==='|'){ i++; parts.push(seq('|}')); }
    i++;
    return parts.length>1?`<span class="fr"><span>${parts[0]}</span><span>${parts[1]}</span></span>`:parts[0];
  }
  function seq(stop){
    let out='', t='';
    const blk=h=>{ if(t){ out+=`<span class="tx">${t}</span>`; t=''; } out+=h; };
    while(i<s.length&&!stop.includes(s[i])){
      const c=s[i];
      if(c==='{') blk(group());
      else if(c==='^'){ i++; t+=`<sup>${atom()}</sup>`; }
      else if(c==='_'){ i++; t+=`<sub>${atom()}</sub>`; }
      else if(c==='√'){ i++; blk(`<span class="rt">${SVGRAD}<span class="sq">${atom()}</span></span>`); }
      else if(c==='∫'||c==='Σ'){
        i++; let lo='', hi='';
        for(let k=0;k<2;k++){ if(s[i]==='_'){ i++; lo=atom(); } else if(s[i]==='^'){ i++; hi=atom(); } }
        blk(`<span class="ol"><span class="op">${c}</span>${lo||hi?`<span class="lim"><span>${hi}</span><span>${lo}</span></span>`:''}</span>`);
      }
      else if(c==='('||c==='['){
        const k=match(c,DLM[c],i);
        if(k<0){ t+=esc(c); i++; continue; }
        const inner=eqH(s.slice(i+1,k)); i=k+1;
        if(inner.includes('class="fr"')) blk(`<span class="pg">${svgDl(c)}<span class="pc">${inner}</span>${svgDl(DLM[c])}</span>`);
        else t+=esc(c)+inner+esc(DLM[c]);
      }
      else if(c===';'&&s[i+1]===';'){ i+=2; blk('<span class="sep"></span>'); }
      else if(c==='\\'){ i++; t+=esc(s[i++]||''); }
      else { t+=esc(c); i++; }
    }
    blk('');
    return out;
  }
  return seq('');
}
// Ecuaciones de cada método: [clave de la descripción, ecuación]
const LNM=new Set(['jacob','jacobL','thiem','jdist','hj','dupuit','recline','imgdist']);
function eqRows(mk){
  const m=METHODS[mk], o=st.opt, R=[], dv=!!o.deriv;
  const W0=['e.W','W(u) = ∫_{u}^{∞}{e^{−y}|y}dy'];
  const WH=['e.W','W(u, r/L) = ∫_{u}^{∞}{1|y}·exp(−y − {r^2|4L^2y})dy'];
  const WAP=['e.Wap','W(u) ≈ −0,5772 − ln u'];
  const U=['e.u','u = {r^2S|4Tt}'];
  const BD=['e.bourdet','{ds|dX}\\|_i = {{Δs_1|ΔX_1}·ΔX_2 + {Δs_2|ΔX_2}·ΔX_1|ΔX_1 + ΔX_2}'];
  const RES=['e.res','c = {L^2|T};;K′ = {D′|c}'];
  const KD=['e.K','K = {T|D}'];
  const CORR=['e.corr','s′ = s − {s^2|2D}'];
  const FIT=['e.fit',o.res==='log'?'min Σ(log s_{obs} − log s_{calc})^2':'min Σ(s_{obs} − s_{calc})^2'];
  const VAL=['e.valid',`u = {r^2S|4Tt} < ${fmt(num(o.ulim),2)}`];
  const JAC=['e.approx',`${m.corr?'s′':'s'} = {2,303Q|4πT}·log {2,25Tt|r^2S}`];
  const LIN=['e.lin','Y = a + b·X'];
  switch(mk){
    case 'theis': case 'theisL':
      if(m.corr) R.push(CORR);
      R.push(['e.sol',`${m.corr?'s′':'s'} = {Q|4πT}·W(u)`],U,W0,['e.mp',`T = {Q·W(u)|4π·${m.corr?'s′':'s'}};;S = {4T·t·u|r^2}`],KD,FIT);
      if(dv) R.push(['e.deriv',`{d${m.corr?'s′':'s'}|d ln t} = {Q|4πT}·e^{−u}`],BD);
      break;
    case 'jacob': case 'jacobL':
      if(m.corr) R.push(CORR);
      R.push(WAP,JAC,['e.var',`X = log t;;Y = ${m.corr?'s′':'s'}`],LIN,['e.coef',`b = {2,303Q|4πT} = Δ${m.corr?'s′':'s'};;a = b·log {2,25T|r^2S}`],
        ['e.slope','T = {2,303Q|4π·b}'],['e.int','t_0 = 10^{−a/b};;S = {2,25T·t_0|r^2}'],VAL,KD);
      if(dv) R.push(['e.deriv',`{d${m.corr?'s′':'s'}|d ln t} = {b|2,303}`],BD);
      break;
    case 'thiem':
      R.push(['e.sol','s = {Q|2πT}·ln {R|r}'],['e.var','X = log r;;Y = s'],LIN,['e.coef','b = −{2,303Q|2πT} = −Δs;;a = −b·log R'],
        ['e.slope','T = {2,303Q|2π·Δs}'],['e.R','R = 10^{−a/b}'],['e.pairs','T = {Q·ln(r_2/r_1)|2π(s_1 − s_2)}'],KD);
      break;
    case 'jdist':
      R.push(WAP,JAC,['e.var','X = log r;;Y = s'],LIN,['e.coef','b = −{2,303Q|2πT} = −Δs;;a = {−b|2}·log {2,25Tt|S}'],
        ['e.slope','T = {2,303Q|2π·Δs}'],['e.int','r_0 = 10^{−a/b};;S = {2,25T·t|r_0^2}'],VAL,KD);
      break;
    case 'walton':
      R.push(['e.sol','s = {Q|4πT}·W(u, r/L)'],U,WH,['e.leak','L = √{T·c};;c = {D′|K′}'],['e.mp','T = {Q·W|4π·s};;S = {4T·t·u|r^2}'],['e.curve','L = {r|r/L}'],RES,FIT);
      if(dv) R.push(['e.deriv','{ds|d ln t} = {Q|4πT}·exp(−u − {r^2|4L^2u})'],BD);
      break;
    case 'hj':
      R.push(['e.sol','s = {Q|2πT}·K_0(r/L)'],['e.approx','s ≈ {2,303Q|2πT}·log {1,123L|r}'],['e.valid','r/L ≤ 0,05'],['e.var','X = log r;;Y = s'],LIN,
        ['e.coef','b = −{2,303Q|2πT} = −Δs;;a = −b·log(1,123L)'],['e.slope','T = {2,303Q|2π·Δs}'],['e.int','r_0 = 10^{−a/b};;L = {r_0|1,123}'],RES);
      break;
    case 'deglee':
      R.push(['e.sol','s = {Q|2πT}·K_0(r/L)'],['e.bessel','K_0(x) = ∫_{0}^{∞}e^{−x·cosh τ}dτ'],['e.mp','T = {Q·K_0(r/L)|2π·s};;L = {r|r/L}'],RES,FIT);
      break;
    case 'boulton':
      R.push(['e.early','s = {Q|4πT}·W(u_A, r/B);;u_A = {r^2S|4Tt}'],['e.late','s = {Q|4πT}·W(u_B, r/B);;u_B = {r^2S_y|4Tt}'],['e.validB','S_y/S > 10'],
        ['e.laplace','s̄(p) = {Q|2πTp}·K_0(r√{{p|T}(S + {αS_y|p + α})})'],['e.drain','B = √{{T|αS_y}};;{1|α} = {B^2S_y|T}'],
        ['e.mp','T = {Q·W|4π·s};;S = {4T·t·u_A|r^2};;S_y = {4T·t·u_B|r^2}'],KD,FIT);
      if(dv) R.push(BD);
      break;
    case 'dupuit':
      R.push(['e.dupuit','Q = {πK(H_0^2 − h^2)|ln(R/r)};;h = H_0 − s'],['e.var','X = ln r;;Y = H_0^2 − h^2'],LIN,['e.coef','b = −{Q|πK} = −{Δ|2,303};;a = −b·ln R'],
        ['e.slope','K = −{Q|π·b} = {2,303Q|π·Δ}'],['e.R','R = e^{−a/b}'],['e.T0','T_0 = K·H_0'],['e.pairs','K = {Q·ln(r_2/r_1)|π(h_2^2 − h_1^2)}'],['e.corrD','H_0^2 − h^2 = 2H_0·(s − {s^2|2H_0})']);
      break;
    case 'recline':
      R.push(['e.rec','s′ = {Q|4πT}·[W(u) − W(u′)]'],['e.u','u = {r^2S|4Tt};;u′ = {r^2S′|4Tt′};;t = t_p + t′'],
        ['e.approx','s′ = {2,303Q|4πT}·log({t|t′}·{S′|S})'],['e.var','X = log {t|t′};;Y = s′'],LIN,['e.coef','b = {2,303Q|4πT} = Δs′;;a = b·log {S′|S}'],
        ['e.slope','T = {2,303Q|4π·b}'],['e.orig','a = 0'],['e.ratio','{S′|S} = 10^{a/b}']);
      break;
    case 'reccurve':
      if(o.leaky) R.push(['e.rec','s′ = {Q|4πT}·[W(u, r/L) − W(u′, r/L)]'],['e.u','u = {r^2S|4T(t_p + t′)};;u′ = {r^2S|4Tt′}'],WH);
      else R.push(['e.rec','s′ = {Q|4πT}·[W(u) − W(u′)]'],['e.u','u = {r^2S|4T(t_p + t′)};;u′ = {r^2S|4Tt′}'],W0);
      R.push(['e.fit','min Σ(s′_{obs} − s′_{calc})^2']);
      break;
    case 'hb':
      R.push(['e.step','s_w = B(Δt)·Q + CQ^2'],['e.bt','B(t) = B(Δt) + {2,303|4πT}·log {t|Δt}'],['e.ext','s = a_n + b_n·H_n(t);;H_n = Σ_{i=1}^{n}ΔQ_i·log(t − t_{0i})'],['e.inc','Δs_n = s(t_{0n} + Δt) − s_{n−1}(t_{0n} + Δt)'],['e.cum','s_{w,n} = Σ_{i=1}^{n}Δs_i'],
        ['e.var','X = Q;;Y = {s_w|Q}'],['e.hb','Y = B + C·X'],['e.ror','s_w = BQ + CQ^P'],['e.eff','E = {BQ|BQ + CQ^2}·100 %']);
      break;
    case 'sim':
      R.push(['e.sup','s(x, y, t) = Σ_{i}{Q_i|4πT}·W(u_i)'],['e.u','u_i = {r_i^2S|4Tt}'],['e.ri','r_i = √{(x − x_i)^2 + (y − y_i)^2}'],['e.img','x′_i = 2x_0 − x_i;;y′_i = y_i;;Q′_i = ±Q_i'],['e.qreq','Q_n = Q·{s*|s_{min}}']);
      break;
    case 'imgdist':
      R.push(['e.solimg','s = {Q|4πT}·[W(u) ± W(u′)];;u′ = {r′^2S|4Tt}'],['e.approx','s ≈ {2,303Q|4πT}·log {2,25Tt|r^2S}'],
        ['e.var','X = log t;;Y = s'],['e.line','Y = a + b·X'],['e.coef','b = {2,303Q|4πT};;a = b·log {2,25T|r^2S}'],
        ['e.slope','T = {2,303Q|4π·b}'],['e.int','t_0 = 10^{−a/b};;S = {2,25T·t_0|r^2}'],VAL,['e.free','e^{−u′} < 0,05'],
        ['e.dev','s_i = s_{obs}(t*) − (a + b·log t*)'],['e.dist','W(u′) = {4πT·\\|s_i\\||Q};;r′ = √{{4T·t*·u′|S}}']);
      if(dv) R.push(['e.deriv','{ds|d ln t} = {Q|4πT}·(e^{−u} ± e^{−u′})'],BD);
      break;
  }
  // Con logaritmo natural las rectas se escriben en ln: b = Q/(4πT), sin el factor 2,303 ni la pendiente por ciclo
  if(!L10()&&LNM.has(mk)) for(const r of R) r[1]=r[1].replace(' = −{Δ|2,303}','').replace(' = {2,303Q|π·Δ}','').replace(/2,303Q/g,'Q').replace('{b|2,303}','b')
    .replace('T = {Q|2π·Δs}','T = −{Q|2π·b}').replace(/ = −?Δs′?(?=;;)/,'').replace(/10\^\{/g,'e^{').replace(/log(?=[ (])/g,'ln');
  return R;
}
// Recta ajustada en las variables transformadas, con sus coeficientes numéricos
function lineP(xl,yl,a,b,r2){
  const n=v=>sig(v,4).replace('-','−');
  return `<p class="eq">${esc(tr('k.line',xl,`${yl} = ${n(a)} ${b<0?'−':'+'} ${n(Math.abs(b))}·X`,isFinite(r2)?fmt(r2,4):'—'))}</p>`;
}
// Hipótesis de cada método
const HYP={theis:'conf',jacob:'conf',thiem:'confp',jdist:'conf',walton:'leaky',hj:'leakyp',deglee:'leakyp',theisL:'libre',jacobL:'libre',boulton:'boulton',dupuit:'dupuit',recline:'rec',reccurve:'reccurve',hb:'step',sim:'sup',imgdist:'sup'};
function methodHTML(mk){
  const dec=st.lang==='en'?'.':',';
  const rows=eqRows(mk).map(([d,e])=>`<span class="ed">${esc(tr(d))}</span><span class="em">${eqH(e.replace(/(\d),(\d)/g,'$1'+dec+'$2'))}</span>`).join('');
  return `<details class="mth"${st.opt.meth===false?'':' open'}><summary>${esc(tr('e.meth'))}</summary><p>${esc(tr('x.'+mk))}</p><p class="hyp"><b>${esc(tr('e.hyp'))}</b> ${esc(tr('y.'+HYP[mk]))}</p><div class="eqs">${rows}</div></details>`;
}

/* ---------- Zoom del gráfico (ensayo escalonado) ---------- */
const ZM={}, ZMODE={};
// Sin zoom se amplía con rectángulo; con zoom, la mano desplaza el gráfico (o se vuelve al rectángulo)
const zoomMode=()=>ZM[st.method]?(ZMODE[st.method]||'pan'):'box';
const ICO={
  box:'<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3.5" y="5" width="17" height="14" rx="1.5" stroke-dasharray="3.2 2.4"/><path d="M9 12h6M12 9v6"/></svg>',
  pan:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8.6 12.2V5.4a1.5 1.5 0 0 1 3 0v5.3M11.6 10.4V3.9a1.5 1.5 0 0 1 3 0v6.6M14.6 10.6V5.6a1.5 1.5 0 0 1 3 0v5.2M17.6 10.6V8.4a1.5 1.5 0 0 1 3 0v5.3a7.6 7.6 0 0 1-7.6 7.6h-.9a6.2 6.2 0 0 1-4.9-2.4l-3.6-4.6a1.6 1.6 0 0 1 2.4-2.1l2.2 2.2"/></svg>'
};
function zoomSet(x,y,full){
  // Limita el rango ampliado al rango completo y a un tamaño mínimo
  const fit=(r,f,min)=>{ let [a,b]=r[0]<=r[1]?r:[r[1],r[0]]; const span=Math.max(b-a,min); if(span>=f[1]-f[0]-1e-12) return f.slice(); const c=(a+b)/2; a=c-span/2; b=c+span/2; if(a<f[0]){ b+=f[0]-a; a=f[0]; } if(b>f[1]){ a-=b-f[1]; b=f[1]; } return [a,b]; };
  const nx=fit(x,full.x,0.02), ny=fit(y,full.y,(full.y[1]-full.y[0])*0.002);
  const same=(r,f)=>Math.abs(r[0]-f[0])<1e-9&&Math.abs(r[1]-f[1])<1e-9;
  const was=!!ZM[st.method];
  if(same(nx,full.x)&&same(ny,full.y)){ delete ZM[st.method]; delete ZMODE[st.method]; }
  else{ ZM[st.method]={x:nx,y:ny}; if(!was) ZMODE[st.method]='pan'; }
  draw();
}
// Desplazamiento con la mano: corre el rango ampliado según el arrastre, sin salir del rango completo
function panTo(d,m){
  const z=d.z0, dx=(m.x-d.m.x)/d.pw*(z.x[1]-z.x[0]), dy=(m.y-d.m.y)/d.ph*(z.y[1]-z.y[0])*(d.inv?-1:1);
  zoomSet([z.x[0]-dx,z.x[1]-dx],[z.y[0]+dy,z.y[1]+dy],d.full);
}
function zoomAt(px,py,f){
  if(!geo||!geo.zoom) return;
  const F=geo.F, cx=Math.log10(F.ix(px)), cy=F.iy(py);
  zoomSet([cx+(F.x0-cx)*f,cx+(F.x1-cx)*f],[cy+(F.y0-cy)*f,cy+(F.y1-cy)*f],geo.zoom);
}
function zoomCmd(z){
  if(!geo||!geo.zoom) return;
  if(z==='box'||z==='pan'){ if(z==='box'||ZM[st.method]) ZMODE[st.method]=z; draw(); return; }
  if(z==='all'){ delete ZM[st.method]; delete ZMODE[st.method]; draw(); return; }
  const F=geo.F; zoomAt(F.L+F.pw/2,F.T+F.ph/2,z==='in'?0.6:1/0.6);
}
const clampBox=(a,b,F)=>{ const cl=(v,lo,hi)=>Math.max(lo,Math.min(hi,v)); return {x0:cl(Math.min(a.x,b.x),F.L,F.L+F.pw),x1:cl(Math.max(a.x,b.x),F.L,F.L+F.pw),y0:cl(Math.min(a.y,b.y),F.T,F.T+F.ph),y1:cl(Math.max(a.y,b.y),F.T,F.T+F.ph)}; };
function showBox(a,b){
  let r=svg.querySelector('rect.zb');
  if(!r){ r=document.createElementNS('http://www.w3.org/2000/svg','rect'); r.setAttribute('class','zb'); svg.appendChild(r); }
  const q=clampBox(a,b,geo.F);
  r.setAttribute('x',q.x0); r.setAttribute('y',q.y0); r.setAttribute('width',q.x1-q.x0); r.setAttribute('height',q.y1-q.y0);
}
function boxZoom(a,b){
  const F=geo.F, q=clampBox(a,b,F), wx=q.x1-q.x0>=8, wy=q.y1-q.y0>=8;
  if(!wx&&!wy) return;
  zoomSet(wx?[Math.log10(F.ix(q.x0)),Math.log10(F.ix(q.x1))]:[F.x0,F.x1],wy?[F.iy(q.y0),F.iy(q.y1)]:[F.y0,F.y1],geo.zoom);
}

function renderNav(){
  $('groups').innerHTML=GROUPS.map(g=>`<button data-g="${g.k}" aria-pressed="${g.k===st.group}">${esc(tr('g.'+g.k))}</button>`).join('');
  const g=GROUPS.find(g=>g.k===st.group);
  $('methods').innerHTML=g.m.map(k=>`<button data-m="${k}" aria-pressed="${k===st.method}">${esc(tr('m.'+k))}${g.m.length>1&&METHODS[k].kind!=='sim'?`<small>${esc(tr('reg.'+METHODS[k].reg))}</small>`:''}</button>`).join('');
}
function renderPanels(){
  $('cData').innerHTML=panelData();
  const k=K[M().kind];
  $('cOpt').innerHTML=`<h2>${esc(tr('c.opt'))}</h2>`+k.opts();
  $('cField').innerHTML=panelField();
  $('cProj').innerHTML=panelProj();
}
function draw(){
  const k=K[M().kind];
  const W=svg.clientWidth, H=svg.clientHeight;
  if(W&&H){ const out=k.draw(W,H); svg.setAttribute('viewBox',`0 0 ${W} ${H}`); svg.innerHTML=out.svg; geo=out.geo; }
  svg.classList.toggle('zoomable',!!(geo&&geo.zoom));
  svg.classList.toggle('pan',!!(geo&&geo.zoom)&&zoomMode()==='pan');
  $('fig').classList.toggle('map',!!k.map);
  $('fig2').hidden=!k.draw2;
  if(k.draw2){ const W2=svg2.clientWidth, H2=svg2.clientHeight; if(W2&&H2){ const o2=k.draw2(W2,H2); svg2.setAttribute('viewBox',`0 0 ${W2} ${H2}`); svg2.innerHTML=o2.svg; } }
  info();
}
function info(){
  const k=K[M().kind], r=k.res();
  // valores largos con letra más chica y en varias líneas; con '≥ ' o '≤ ' delante (forma en una cota) desde 10 caracteres: '≥ 1874208 d'
  // y '≤ 0,0000563' se salían de la tarjeta y tapaban el número siguiente
  const lg=v=>v.length>(/^[≥≤]/.test(v)?9:11);
  $('readout').innerHTML=r?r.cells.map(c=>`<div><span>${esc(c[0])}</span><b class="big${lg(c[1].replace(/<[^>]+>/g,''))?' long':''}">${c[1]}</b></div>`).join(''):'';
  // Primero la aplicación a los datos; debajo, la explicación del método, las hipótesis y las ecuaciones
  const mb=methodHTML(st.method);
  // sin resultado (p. ej. Jacob corregido sin recta) igual se avisa si el descenso máximo alcanza el espesor inicial D
  const D=num(DS().D), sm=!r&&M().corr&&D>0?tpts(DS(),obsOf(DS()),false).reduce((a,p)=>Math.max(a,p.s),0):0;
  $('calc').innerHTML=r?r.calc.replace('</h2>','</h2>'+`<h3>${esc(tr('e.app'))}</h3>`)+mb:`<h2>${esc(tr('m.'+st.method))}</h2>`+(sm>0&&sm>=D?`<p class="bad">${esc(tr('k.sD',sig(sm,3),'D',sig(D,3)))}</p>`:'')+mb;
  $('hint').textContent=k.hint();
  const vw=$('views'); vw.hidden=!k.views&&!k.toggle&&!k.zoom;
  let vh='';
  if(k.views) vh=['abaco','data'].map(v=>`<button data-v="${v}" aria-pressed="${st.opt.view===v}">${esc(tr('v.'+v))}</button>`).join('');
  else if(k.toggle) vh=k.toggle.o.map(([v,lab])=>`<button data-tg="${k.toggle.k}" data-tv="${v}" aria-pressed="${!!st.opt[k.toggle.k]===(v==='1')}">${esc(tr(lab))}</button>`).join('');
  else if(k.zoom) vh=`<button class="zi" data-z="box" title="${esc(tr('z.box'))}" aria-label="${esc(tr('z.box'))}">${ICO.box}</button><button class="zi" data-z="pan" title="${esc(tr('z.pan'))}" aria-label="${esc(tr('z.pan'))}">${ICO.pan}</button><span class="vsep"></span><button class="zi" data-z="in" title="${esc(tr('z.in'))}" aria-label="${esc(tr('z.in'))}">+</button><button class="zi" data-z="out" title="${esc(tr('z.out'))}" aria-label="${esc(tr('z.out'))}">−</button><button data-z="all">${esc(tr('z.all'))}</button>`;
  // Solo se reescribe si cambió, para no perder el foco de los botones
  if(vwKey!==vh){ vw.innerHTML=vh; vwKey=vh; }
  if(k.zoom){
    const z=!!ZM[st.method], md=zoomMode(), q=sel=>vw.querySelector(sel);
    if(q('[data-z="all"]')) q('[data-z="all"]').disabled=!z;
    if(q('[data-z="pan"]')){ q('[data-z="pan"]').disabled=!z; q('[data-z="pan"]').setAttribute('aria-pressed',String(md==='pan')); }
    if(q('[data-z="box"]')) q('[data-z="box"]').setAttribute('aria-pressed',String(md==='box'));
  }
  $('bFit').hidden=!k.fit;
  const sh=$('shape'), c=k.controls?k.controls():'', key=st.method+'|'+(DS().act||0)+'|'+st.lang;
  if(!c||sh.dataset.key!==key){ sh.innerHTML=c; sh.dataset.key=c?key:''; }
  else sh.querySelectorAll('input[type=range]').forEach(inp=>{ const o=obsOf(DS()), m=o.m[st.method], i=+inp.dataset.sh; if(!m||!m.sh) return; if(document.activeElement!==inp) inp.value=Math.log10(m.sh[i]); inp.nextElementSibling.textContent=sig(m.sh[i],3); });
}
const FSK={type:'const',jacob:'const',imgdist:'const',dist:'dist',deglee:'dist',recline:'rec',reccurve:'rec',step:'step',sim:'const'};
let lastM=null, vwKey='';
function renderAll(){ if(lastM!==st.method){ st.fs.type=FSK[M().kind]||'const'; lastM=st.method; } renderNav(); renderPanels(); draw(); save(); }
function say(t,good){ const m=$('msg'); m.textContent=t||''; m.className='msg'+(good?' ok':''); if(t) setTimeout(()=>{ if(m.textContent===t) m.textContent=''; },5000); }

/* ---------- Eventos ---------- */
$('groups').addEventListener('click',e=>{ const b=e.target.closest('button[data-g]'); if(!b) return; st.gm[st.group]=st.method; st.group=b.dataset.g; const g=GROUPS.find(g=>g.k===st.group); st.method=g.m.includes(st.gm[st.group])?st.gm[st.group]:g.m[0]; renderAll(); });
$('methods').addEventListener('click',e=>{ const b=e.target.closest('button[data-m]'); if(!b) return; st.method=b.dataset.m; st.gm[st.group]=st.method; renderAll(); });
$('iLang').addEventListener('change',()=>{ st.lang=$('iLang').value; applyStatic(); renderAll(); });
document.querySelectorAll('[data-i]').forEach(e=>e.addEventListener('input',()=>{ st.info[e.dataset.i]=e.value; save(); }));
let tmr=null;
function onField(e){
  const el=e.target, ds=DS(); let redraw=true, rebuild=false;
  if(el.dataset.k!==undefined){
    const k=el.dataset.k;
    if(k==='act'){ ds.act=+el.value; rebuild=true; }
    else{
      const f0=tf(ds); ds[k]=el.value;
      // unidad de tiempo: los mismos números son otros días. Las curvas tipo (B en días) se reescalan para seguir sobre los datos, igual que
      // un nuevo ajuste, y conservan el tramo (en los números del usuario) y el ajuste manual; los demás vuelven a su tramo inicial
      if(k==='Tu'){ const q=f0/tf(ds); if(ds.obs) ds.obs.forEach(o=>{ for(const mk in o.m){ const m=o.m[mk]; if(m.B>0) m.B*=q; else m.rg=null; m.ts=null; } }); if(ds.m) for(const mk in ds.m){ ds.m[mk].rg=null; } }
      if(k==='txt'){ ds.off=[]; ds.m={}; delete ZM[st.method]; }
      if(k==='tp'||k==='r'&&DSTYPE[M().ds]==='rec'){ ds.m={}; }
      if(k==='Qs'||k==='dur'){ ds.off=[]; }
    }
  }else if(el.dataset.ok!==undefined){
    const o=obsOf(ds), k=el.dataset.ok; o[k]=el.value;
    if(k==='txt'){ o.off=[]; o.m={}; }
    if(k==='r'){ o.m={}; }
    if(k==='name'){ const s=$('d_act'); if(s&&s.options[ds.act]) s.options[ds.act].textContent=el.value; }
  }else if(el.dataset.o!==undefined){
    const k=el.dataset.o; st.opt[k]=el.type==='checkbox'?el.checked:el.value;
    if(k==='res'&&(M().kind==='type')) K.type.doFit();
    if(k==='res'&&M().kind==='deglee') K.deglee.doFit(true);
    if(k==='ulim'&&M().kind==='jacob'){ const o=obsOf(ds); if(o.m[st.method]) o.m[st.method].rg=null; }
  }else if(el.dataset.f!==undefined){
    st.fs[el.dataset.f]=el.value; if(el.dataset.f==='type') rebuild=true; redraw=false;
  }else if(el.dataset.sh!==undefined){
    const o=obsOf(ds), m=o.m[st.method], i=+el.dataset.sh; m.sh[i]=10**(+el.value); m.auto=false; el.nextElementSibling.textContent=sig(m.sh[i],3);
  }else return;
  if(rebuild) renderPanels();
  if(redraw) draw();
  save();
}
const side=$('side');
side.addEventListener('change',e=>{ if(e.target.tagName!=='TEXTAREA') onField(e); });
side.addEventListener('input',e=>{ if(e.target.tagName==='TEXTAREA'){ clearTimeout(tmr); tmr=setTimeout(()=>onField(e),450); } });
$('shape').addEventListener('input',onField);
side.addEventListener('click',e=>{
  const b=e.target.closest('button[data-act]'); if(!b) return;
  const a=b.dataset.act, ds=DS();
  if(a==='add'){ ds.obs.push({name:'P'+(ds.obs.length+1),r:'',txt:'',off:[],m:{}}); ds.act=ds.obs.length-1; renderPanels(); draw(); save(); $('d_r').focus(); }
  if(a==='del'){ if(ds.obs.length<2) return say(tr('msg.keep1')); ds.obs.splice(ds.act,1); ds.act=0; renderPanels(); draw(); save(); }
  if(a==='inc'){ if(ds.obs){ const o=obsOf(ds); o.off=[]; for(const mk in o.m) o.m[mk].rg=null; } else { ds.off=[]; if(ds.m) for(const mk in ds.m) if(ds.m[mk].rg) ds.m[mk].rg=null; } draw(); save(); }
  if(a==='ex'){ const id=$('d_ex').value, ex=(EXAMPLES[M().ds]||[]).find(e=>e.id===id); if(ex){ st.ds[M().ds]=fromExample(M().ds,ex); delete ZM[st.method]; renderPanels(); draw(); save(); say(tr('msg.exloaded'),true); } }
  if(a==='save') give(((st.info.proj||tr('app.title')).replace(/[^\w\-]+/g,'_'))+'.json',JSON.stringify(st,null,1));
  if(a==='load') $('iFile').click();
  if(a==='scale'){ const d=simData(ds), target=num(ds.target); const sm=minOf(d.pts.filter(p=>!d.out(p)).map(p=>d.sAt(p.x,p.y))); if(target>0&&isFinite(sm)&&sm>0){ const k=target/sm; ds.wells=d.wells.map(w=>[w.x,w.y,+(w.Q*k).toPrecision(5)].map(nfmt).join('\t')).join('\n'); renderPanels(); draw(); save(); } else say(tr('k.sim3')); }
  if(a==='xlsx'||a==='fpdf') fieldSheet(a);
});
$('iFile').addEventListener('change',async()=>{
  const f=$('iFile').files[0]; if(!f) return;
  const prev=st; // un archivo que no se puede abrir (o dibujar) deja el proyecto que estaba, también en el almacenamiento
  try{ const j=JSON.parse(await f.text()); if(!j||j.v!==3||!j.ds||adopt(j,st.lang)) throw 0; applyStatic(); renderAll(); say(tr('msg.opened'),true); }
  catch(e){ st=prev; applyStatic(); renderAll(); say(tr('msg.badfile')); }
  $('iFile').value='';
});
$('views').addEventListener('click',e=>{
  const b=e.target.closest('button'); if(!b) return;
  if(b.dataset.z){ zoomCmd(b.dataset.z); return; }
  if(b.dataset.v){ st.opt.view=b.dataset.v; }
  else if(b.dataset.tg){ st.opt[b.dataset.tg]=b.dataset.tv==='1'; }
  else return;
  draw(); save();
});
$('bFit').addEventListener('click',()=>{ const k=K[M().kind]; if(k.doFit){ k.doFit(false); draw(); save(); } });

// Arrastre, manijas y selección de puntos
let drag=null;
const pos=e=>{ const b=svg.getBoundingClientRect(); return {x:e.clientX-b.left,y:e.clientY-b.top}; };
svg.addEventListener('pointerdown',e=>{
  if(!geo) return;
  const m=pos(e); let h=null, bd=12;
  (geo.handles||[]).forEach(hd=>{ const d=Math.abs(hd.px-m.x); if(d<bd){ bd=d; h=hd; } });
  const zm=!h&&!geo.drag&&!!geo.zoom, md=zm?zoomMode():'';
  drag={m,h,s:geo.drag&&!h?geo.drag.start():null,moved:false,box:md==='box',pan:md==='pan'?{m,z0:{x:[geo.F.x0,geo.F.x1],y:[geo.F.y0,geo.F.y1]},pw:geo.F.pw,ph:geo.F.ph,inv:!!st.opt.inv,full:geo.zoom}:null};
  try{ svg.setPointerCapture(e.pointerId); }catch(_){}
});
svg.addEventListener('pointermove',e=>{
  if(!drag||!geo) return;
  const m=pos(e), dx=m.x-drag.m.x, dy=m.y-drag.m.y;
  if(Math.abs(dx)+Math.abs(dy)>3) drag.moved=true;
  if(!drag.moved) return;
  if(drag.box){ drag.e=m; showBox(drag.m,m); return; }
  if(drag.pan){ svg.classList.add('drag'); panTo(drag.pan,m); return; }
  if(drag.h) drag.h.set(geo.F.ix(m.x));
  else if(drag.s){ svg.classList.add('drag'); geo.drag.move(dx,dy,drag.s); }
  else return;
  draw();
});
function up(){
  if(!drag) return;
  svg.classList.remove('drag');
  const zb=svg.querySelector('rect.zb'); if(zb) zb.remove();
  if(drag.box&&drag.moved){ if(drag.e&&geo&&geo.zoom) boxZoom(drag.m,drag.e); drag=null; return; }
  // un toque sobre un punto lo excluye o lo incluye y rehace el ajuste automático: se dibuja ya sin el marco congelado al presionar (en
  // el ábaco, pointerdown llama a drag.start), que con el ajuste nuevo podía dejar puntos fuera del gráfico hasta el próximo dibujo
  if(!drag.moved&&geo&&geo.picks){ let best=null, bd=14; for(const p of geo.picks){ const d=Math.hypot(p.px-drag.m.x,p.py-drag.m.y); if(d<bd){ bd=d; best=p; } } if(best){ if(geo.drag&&geo.drag.end) geo.drag.end(); best.toggle(); draw(); } }
  if(geo&&geo.drag&&geo.drag.end) geo.drag.end();
  const mv=drag.moved; drag=null; // el último dibujo va sin arrastre: al soltar una barra, ensureType rehace el ajuste automático
  if(mv) draw();
  save();
}
svg.addEventListener('pointerup',up); svg.addEventListener('pointercancel',up);
// Ctrl + rueda (o el gesto de pellizcar del trackpad) acerca y aleja; doble clic vuelve a ver todo
svg.addEventListener('wheel',e=>{
  if(!geo||!geo.zoom||!(e.ctrlKey||e.metaKey)) return;
  e.preventDefault();
  const m=pos(e), d=e.deltaY*(e.deltaMode===1?33:e.deltaMode===2?400:1);
  zoomAt(m.x,m.y,Math.exp(Math.max(-0.5,Math.min(0.5,d*0.002))));
},{passive:false});
svg.addEventListener('dblclick',()=>{ if(geo&&geo.zoom&&ZM[st.method]){ delete ZM[st.method]; delete ZMODE[st.method]; draw(); } });
// Recordar si el bloque de método y ecuaciones está abierto o cerrado
$('calc').addEventListener('toggle',e=>{ const d=e.target; if(d.classList&&d.classList.contains('mth')&&d.isConnected&&(st.opt.meth!==false)!==d.open){ st.opt.meth=d.open; save(); } },true);
const ro=new ResizeObserver(()=>draw()); ro.observe(svg);

/* ---------- Exportación ---------- */
const PAL={'--bg':'#ffffff','--ink':'#13212b','--mute':'#5b6a74','--grid':'#f3c9b1','--gridM':'#e08a5a','--blue':'#1d4ed8','--blueS':'#dbe6ff','--der':'#aeb8c0','--derL':'#c9d0d6','--orange':'#ea580c','--line':'#d6dde2'};
// Lámina PDF: solo negro y grises, sin las barras ni la franja de selección, y la recta de ajuste negra y punteada
const PALBW={'--bg':'#ffffff','--ink':'#000000','--mute':'#6b6b6b','--grid':'#e2e2e2','--gridM':'#b4b4b4','--blue':'#000000','--blueS':'#ececec','--der':'#a6a6a6','--derL':'#8c8c8c','--orange':'#4d4d4d','--line':'#d0d0d0'};
const CSSBW='.hd,.hg,.hd2,.hg2,.rng{display:none}.ln{stroke:#000;stroke-width:2.2;stroke-dasharray:2.5 5;opacity:1}';
function standalone(fn,W,H,bw){
  const out=fn(W,H), pal=bw?PALBW:PAL;
  let css=$('svgcss').textContent+(bw?CSSBW:'');
  for(const k in pal) css=css.split(`var(${k})`).join(pal[k]);
  css=css.replace('"IBM Plex Sans",system-ui,sans-serif','Helvetica,Arial,sans-serif');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}"><style>${css}</style><rect width="${W}" height="${H}" fill="#fff"/>${out.svg}</svg>`;
}
function raster(markup,W,H,scale,type){
  return new Promise((ok,ko)=>{
    const img=new Image();
    img.onload=()=>{ const c=document.createElement('canvas'); c.width=Math.round(W*scale); c.height=Math.round(H*scale); const x=c.getContext('2d'); x.fillStyle='#fff'; x.fillRect(0,0,c.width,c.height); x.scale(scale,scale); x.drawImage(img,0,0);
      if(type==='jpeg'){ ok({bin:atob(c.toDataURL('image/jpeg',0.92).split(',')[1]),w:c.width,h:c.height}); }
      else c.toBlob(b=>b?ok({blob:b}):ko(new Error('png')),'image/png'); };
    img.onerror=ko;
    img.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(markup);
  });
}
let dl=null;
if(window.claude&&window.claude.use) window.claude.use('downloads').then(d=>{ dl=d; }).catch(()=>{});
async function give(filename,data){
  try{
    if(dl){ await dl.save({filename,data}); say(tr('msg.saved',filename),true); return; }
    const blob=data instanceof Blob?data:new Blob([data]); const a=document.createElement('a'); a.href=URL.createObjectURL(blob); a.download=filename; document.body.appendChild(a); a.click(); a.remove(); setTimeout(()=>URL.revokeObjectURL(a.href),4000);
    say(tr('msg.saved',filename),true);
  }catch(e){ say(e&&e.code==='declined'?tr('msg.cancel'):tr('msg.nodl')); }
}
const base=()=>{ const ds=DS(); const nm=ds.obs?obsOf(ds).name:''; return [st.method,nm].filter(Boolean).join('_').replace(/[^\w\-]+/g,'_'); };
const EW=1200, EH=760;
$('bSvg').addEventListener('click',()=>give(base()+'.svg',standalone(K[M().kind].draw,EW,EH)));
$('bPng').addEventListener('click',async()=>{ try{ const r=await raster(standalone(K[M().kind].draw,EW,EH),EW,EH,2,'png'); give(base()+'.png',r.blob); }catch(e){ say(tr('msg.noimg')); } });
$('bCopy').addEventListener('click',async()=>{
  const r=K[M().kind].res(); if(!r) return;
  const t=[`${tr('rp.title')} · ${tr('g.'+st.group)} · ${tr('m.'+st.method)}`,st.info.proj,...r.lines.map(l=>l[0]+': '+l[1]),...(r.calcT||[])].filter(Boolean).join('\n');
  try{ await navigator.clipboard.writeText(t); say(tr('msg.copied'),true); }catch(e){ say(tr('msg.nocopy')); }
});

// Lámina PDF para el informe
$('bPdf').addEventListener('click',async()=>{
  try{
    const k=K[M().kind], r=k.res(), ds=DS();
    const old=st.opt.view;
    if(k.views) st.opt.view='abaco';
    const im=await raster(standalone(k.draw,EW,EH,true),EW,EH,2,'jpeg');
    if(k.views) st.opt.view='data';
    const im2=k.draw2?await raster(standalone(k.draw2,1000,520,true),1000,520,2,'jpeg'):k.views?await raster(standalone(k.draw,1000,520,true),1000,520,2,'jpeg'):null;
    st.opt.view=old;
    const d=PDF.create(), ink=[0,0,0], grey=[95,95,95], blue=ink, X0=15, CW=180; // lámina en negro y grises
    let y=0;
    const page=()=>{ d.page(); d.stroke(...ink).lw(0.35).rect(10,10,190,277,'S'); y=20; };
    const ensure=h=>{ if(y+h>278) page(); };
    page();
    d.font(true,14).color(...ink).text(X0,y,tr('rp.title')); y+=5;
    d.font(false,9).color(...grey).text(X0,y+1.5,`${tr('g.'+st.group)} · ${tr('m.'+st.method)} · ${tr('reg.'+M().reg)}`); y+=7;
    d.font(false,9);
    const qt=ds.Q!==undefined?`${ds.Q} ${(QU.find(u=>u[0]===ds.Qu)||QU[2])[1]} (${fmt(Qd(ds),1)} m³/d)`:'';
    const pt=ds.obs?`${obsOf(ds).name} · r = ${obsOf(ds).r} m`:ds.r?`r = ${ds.r} m`:'';
    const meta=[[tr('i.proj'),st.info.proj],[tr('i.site'),st.info.site],[tr('i.wellP'),st.info.wellP],[tr('rp.point'),pt],[tr('rp.Q'),qt],[tr('i.date'),st.info.date],[tr('i.author'),st.info.author]].filter(m=>m[1]);
    meta.forEach((m,i)=>{ const x=i%2?108:X0; if(i%2===0&&i) y+=5.4; d.font(false,8).color(...grey).text(x,y,m[0],{maxw:33}); d.font(false,9).color(...ink).text(x+35,y,String(m[1]),{maxw:52}); });
    y+=4; d.stroke(...ink).lw(0.25).line(10,y,200,y); y+=4;
    const ih=CW*EH/EW; d.image(im.bin,im.w,im.h,X0,y,CW,ih); y+=ih+6;
    if(r){
      ensure(12); d.font(true,11).color(...blue).text(X0,y,tr('rp.results')); y+=6; d.font(false,9.2);
      for(const [a,b] of r.lines){ ensure(5.4); d.color(...grey).text(X0,y,a,{maxw:62}); d.color(...ink).font(/^(Trans|Alm|Stor|Arm|Perm|Hydr|Cond)/.test(a),9.2).text(X0+64,y,String(b),{maxw:CW-64}); d.font(false,9.2); y+=5.2; }
      if(r.calcT&&r.calcT.length){ y+=2; ensure(10); d.font(true,11).color(...blue).text(X0,y,tr('rp.calc')); y+=6; d.font(false,8.6).color(...ink);
        for(const l of r.calcT){ const words=String(l).split(' '); let cur=''; const out=[]; for(const w of words){ const t=cur?cur+' '+w:w; if(d.width(t,8.6)<=CW||!cur) cur=t; else { out.push(cur); cur=w; } } if(cur) out.push(cur); for(const o of out){ ensure(4.6); d.text(X0,y,o); y+=4.4; } } }
    }
    if(im2){ const h2=CW*0.52; y+=2; ensure(h2+4); d.image(im2.bin,im2.w,im2.h,X0,y,CW,h2); y+=h2+6; }
    // datos
    const rows=dataRows(); if(rows){ y+=3; ensure(14); d.font(true,11).color(...blue).text(X0,y,tr('rp.data')); y+=5.5; d.font(false,7.8);
      const cols=4, cw=CW/cols, per=Math.ceil(rows.r.length/cols);
      const head=()=>{ for(let c=0;c<cols;c++){ d.color(...grey).text(X0+c*cw,y,rows.h[0]).text(X0+c*cw+22,y,rows.h[1]); } y+=4; };
      head();
      for(let i=0;i<per;i++){ if(y>274){ page(); head(); } for(let c=0;c<cols;c++){ const q=rows.r[c*per+i]; if(!q) continue; d.color(...(q[2]?ink:[150,150,150])).text(X0+c*cw,y,q[0]).text(X0+c*cw+22,y,q[1]+(q[2]?'':' *')); } y+=3.7; }
      d.color(...grey).text(X0,y+1,tr('rp.unused')); y+=5; }
    const n=d.count();
    for(let i=0;i<n;i++){ d.go(i); d.font(false,7.2).color(...grey).text(X0,284,tr('rp.gen')).text(195,284,tr('fs.page',i+1,n),{align:'right'}); }
    give(base()+'.pdf',new Blob([d.save(tr('rp.title'))],{type:'application/pdf'}));
  }catch(e){ console.error(e); say(tr('msg.nopdf')); }
});
function dataRows(){
  const ds=DS(), t=DSTYPE[M().ds];
  if(t==='time'){ const o=obsOf(ds), m=o.m[st.method]||{}; return {h:[`t (${tuL(ds)})`,'s (m)'],r:tpts(ds,o,false).map(p=>[sig(p.t,4),fmt(p.s,3),p.on&&inR(p.t,m.rg)])}; }
  // Thiem-Dupuit no usa los descensos s ≥ H₀ (distFit los deja fuera y el gráfico tampoco los dibuja)
  if(t==='dist'){ const H0=M().v==='dupuit'?num(ds.D):Infinity; return {h:['r (m)','s (m)'],r:distPts(ds).map(p=>[sig(p.r,4),fmt(p.s,3),p.on&&!(p.s>=H0)])}; }
  if(t==='rec'){ const m=ds.m.recline||{}; return {h:[`t′ (${tuL(ds)})`,'s′ (m)'],r:recPts(ds).map(p=>[sig(p.tp,4),fmt(p.s,3),p.on&&(M().kind!=='recline'||inR(p.x,m.rg))])}; }
  if(t==='step') return {h:[`t (${tuL(ds)})`,'s (m)'],r:parse(ds.txt).map(p=>[sig(p.a,4),fmt(p.b,3),!(ds.off||[]).includes(p.i)])};
  return null;
}

// Planillas de campo
function fieldSheet(kind){
  try{
    const trn=Object.assign((k,...a)=>tr(k,...a),{num:v=>nfmt(v)});
    const doc=FieldSheets.build(st.fs.type,st.fs,st.info,trn);
    const name=`${tr('fs.file')}_${tr('fs.t.'+st.fs.type).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/[^\w]+/g,'_')}`;
    if(kind==='xlsx') give(name+'.xlsx',new Blob([FieldSheets.toXlsx(doc,tr('fs.footer'))],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'}));
    else give(name+'.pdf',new Blob([FieldSheets.toPdf(doc,trn,tr('fs.footer'))],{type:'application/pdf'}));
  }catch(e){ console.error(e); say(tr('msg.nopdf')); }
}

/* ---------- Inicio ---------- */
load();
const fsDefault={conf:'const',leaky:'const',libre:'const',rec:'rec',step:'step',sup:'const'};
if(!st.fs.type) st.fs.type=fsDefault[st.group];
// un estado guardado que igual no se puede dibujar no deja la página sin abrir: se empieza con los ejemplos
try{ applyStatic(); renderAll(); }catch(e){ console.error(e); fresh(st&&st.lang); applyStatic(); renderAll(); }
}
