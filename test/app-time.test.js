// Métodos de tiempo-descenso en la interfaz (curvas tipo de Theis, Walton y Boulton, y Cooper-Jacob): errores estándar,
// arranques del ajuste automático, series largas, avisos y rótulos. Ejecutar con: node --test test/
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('fs'), path=require('path');
const {loadApp}=require('./helpers/load-app.js');

const A=loadApp(), C=A.Core;
const rel=(x,ref,tol,msg)=>assert.ok(Math.abs(x/ref-1)<=tol,`${msg||''} ${x} vs ${ref} (tolerancia relativa ${tol})`);
const opt=(o={})=>{ const s=A.st(); s.lang=o.lang||'es'; s.opt.res=o.res||'s'; s.opt.fix=!!o.fix; s.opt.view=o.view||'abaco'; s.opt.deriv=!!o.deriv; return s; };
// Ejemplo e del método mk, con el pozo de observación act y sin ajustes previos
function ex(mk,e,act,o){ opt(o); const k=A.method(mk), ds=A.example(e); ds.act=act; const ob=A.obsOf(ds); ob.m={}; return {k,ds,ob}; }
// Datos sintéticos (t en d, s en m, Q = 1000 m³/d) en el conjunto de datos del método mk
function syn(mk,P,r,o){ opt(o); const k=A.method(mk), ds=A.example(0); Object.assign(ds,{Q:'1000',Qu:'1',Tu:'1',D:'',Dp:'',act:0});
  ds.obs=[{name:'X',r:String(r),txt:P.map(p=>p.t+'\t'+p.s).join('\n'),off:[],m:{}}]; return {k,ds,ob:ds.obs[0]}; }
const TS=(ds,ob,m)=>{ const T=A.Qd(ds)/(4*Math.PI*m.A); return {T,S:4*T*m.B/A.num(ob.r)**2}; };
const pnum=x=>+x.replace(',','.');
// Ruido pseudoaleatorio reproducible (normal, Box-Muller sobre un generador congruencial)
function rng(seed){ let s=seed; const u=()=>{ s=(s*1103515245+12345)%2147483648; return (s+1)/2147483649; }; return ()=>Math.sqrt(-2*Math.log(u()))*Math.cos(2*Math.PI*u()); }

test('error estándar de S con la covarianza de ln A y ln B (ejemplos)',()=>{
  // referencias: método delta con la covarianza completa, var(ln S) = var(ln A) + var(ln B) − 2·cov (revisión de los ajustes);
  // sin la covarianza se mostraba de 1,2 a 3 veces más (P30: 1,33·10⁻⁵ en vez de 1,10·10⁻⁵)
  for(const [mk,act,res,ref] of [['theis',0,'s',1.100e-5],['theis',1,'log',9.354e-6],['walton',3,'s',1.347e-4],['boulton',0,'log',1.510e-6]]){
    const {k,ds,ob}=ex(mk,0,act,{res}), m=A.ensureType(ds,ob), r=k.res(), {S}=TS(ds,ob,m);
    rel(S*m.seS,ref,0.01,`${mk} ${ob.name} ${res}: error estándar de S`);
    assert.equal(r.lines[1][1],`${A.sci(S,3)} ± ${A.sci(ref,2)}`);
    assert.ok(r.calc.includes(`±${A.sci(ref,2)} en S`)&&r.calcT.some(l=>l.includes(`±${A.sci(ref,2)} en S`)));
    assert.match(r.lines[0][1],/^[\d,]+ ± [\d,]+ m²\/d$/);
  }
  // el ejemplo de referencia no cambia: P30 con residuos en s
  const {ds,ob}=ex('theis',0,0,{res:'s'}), {T,S}=TS(ds,ob,A.ensureType(ds,ob));
  rel(T,480.450,1e-5,'T'); rel(S,1.12502e-4,1e-5,'S');
});

test('Walton: intervalo aproximado de L y c con la covarianza (ejemplo de goteo)',()=>{
  // referencias del método delta: P30 L = 1939 ± 570 m y c = 1951 ± 1100 d; P90 L = 738,0 ± 165,5 m y error de ln c 0,387;
  // P120 L = 1037 ± 390 m y c = 613 ± 413 d. Se muestran como L·e^(±σ) con σ el error estándar de ln L (y de ln c)
  for(const [act,L,sL,c,sc] of [[0,1939,570/1939,1951,1100/1951],[2,738.0,165.5/738.0,null,0.387],[3,1037,390/1037,613,413/613]]){
    const {k,ds,ob}=ex('walton',0,act,{res:'s'}); A.ensureType(ds,ob); const r=k.res();
    const l=r.calcT.find(l=>l.startsWith('Intervalo aproximado')); assert.ok(l,`${ob.name}: falta el intervalo de L y c`);
    assert.ok(r.calc.includes(l));
    const q=l.match(/L de ([\d,]+) a ([\d,]+) m y c de ([\d,]+) a ([\d,]+) d/).slice(1).map(pnum);
    rel(Math.sqrt(q[0]*q[1]),L,0.005,`${ob.name} L`); rel(Math.log(q[1]/q[0])/2,sL,0.015,`${ob.name} σ(ln L)`);
    if(c) rel(Math.sqrt(q[2]*q[3]),c,0.005,`${ob.name} c`); rel(Math.log(q[3]/q[2])/2,sc,0.015,`${ob.name} σ(ln c)`);
  }
});

test('Boulton: el ajuste automático no queda en mínimos locales de la cota',()=>{
  // datos exactos de Boulton (T = 500 m²/d, S = 10⁻³, r = 20 m, 30 lecturas de t = 10^w0·r²S/4T a 10^w1·r²S/4T): en los cinco
  // primeros casos un solo arranque terminaba con r/B o Sy/S en la cota (A de 0,56 a 1,11 veces el verdadero); el último ya andaba
  const T=500,S=1e-3,r=20,B=r*r*S/(4*T),Aw=1000/(4*Math.PI*T);
  for(const [rB,g,res,w0,w1] of [[2,5,'s',-0.5,5],[2,5,'log',-0.5,5],[1.5,8,'log',-0.5,5],[0.5,10,'s',-1,4],[3,100,'s',-1,4],[1,10,'log',-0.5,5]]){
    const P=Array.from({length:30},(_,i)=>{ const t=B*10**(w0+(w1-w0)*i/29); return {t,s:Aw*C.Wb(B/t,rB,g)}; });
    const {ds,ob}=syn('boulton',P,r,{res}), m=A.ensureType(ds,ob), id=`r/B = ${rB}, Sy/S = ${g}, ${res}:`;
    rel(m.A,Aw,1e-5,id+' A'); rel(m.B,B,1e-5,id+' B'); rel(m.sh[0],rB,1e-5,id+' r/B'); rel(m.sh[1],g,1e-5,id+' Sy/S');
  }
});

test('Boulton: casos de referencia calculados con la inversión de Talbot',()=>{
  // descensos de Boulton por inversión numérica de Talbot (independiente de Core.Wb; revisión de acuífero libre): T = 500 m²/d,
  // Sy = 0,1, r = 20 m, Q = 1000 m³/d, 28 lecturas de 0,5 a 4320 min. Un solo arranque terminaba con r/B = 0,001 y Sy/S = 1:
  // T = 548 y 1338 m²/d (r/B = 2, Sy/S = 10, en s y en log s) y 2325 m²/d (r/B = 3, Sy/S = 100, en log s)
  const tm=[0.5,0.75,1,1.5,2,3,4,5,7,10,15,20,30,40,50,70,100,150,200,300,400,500,700,1000,1500,2000,3000,4320];
  const CASOS=[[2,10,0.01,['s','log'],[6.4849e-05,0.000587532,0.00183173,0.0058953,0.0106973,0.0193902,0.0258814,0.0305793,0.0368063,0.0427531,0.050337,0.0573413,
    0.070852,0.0838173,0.096238,0.119475,0.150586,0.194019,0.229363,0.283916,0.324961,0.357715,0.408183,0.462685,0.525482,0.57041,0.634088,0.691604]],
  [3,100,0.001,['log'],[0.0109712,0.0116941,0.0121076,0.0128639,0.0136189,0.01514,0.0166747,0.018222,0.0213494,0.026107,0.0341522,0.04226,0.0583812,0.0740668,
    0.0891017,0.116896,0.152987,0.201105,0.238739,0.295222,0.33703,0.370174,0.421031,0.475787,0.538762,0.583771,0.647528,0.70509]]];
  for(const [rB,g,S,modes,sv] of CASOS) for(const res of modes){
    const {ds,ob}=syn('boulton',tm.map((t,i)=>({t:t/1440,s:sv[i]})),20,{res}), m=A.ensureType(ds,ob), q=TS(ds,ob,m), id=`r/B = ${rB}, Sy/S = ${g}, ${res}:`;
    rel(q.T,500,1e-3,id+' T'); rel(q.S,S,1e-3,id+' S'); rel(m.sh[0],rB,1e-3,id+' r/B'); rel(m.sh[1],g,1e-3,id+' Sy/S');
  }
});

test('Walton: arranques extra cuando se llega al tope de iteraciones',()=>{
  // datos exactos con r/L = 1 en una ventana corta: un solo arranque llegaba al tope de 150 iteraciones con r/L = 0,12
  const T=500,S=1e-4,r=30,B=r*r*S/(4*T),Aw=1000/(4*Math.PI*T);
  const P=Array.from({length:30},(_,i)=>{ const t=10**(-3+2*i/29); return {t,s:Aw*C.Wh(B/t,1)}; });
  for(const res of ['s','log']){ const {ds,ob}=syn('walton',P,r,{res}), m=A.ensureType(ds,ob); rel(m.sh[0],1,1e-5,res+' r/L'); rel(m.A,Aw,1e-5,res+' A'); rel(m.B,B,1e-5,res+' B'); }
});

test('Walton sin goteo: r/L en la cota inferior, aviso y L y c como cotas',()=>{
  const T=500,S=1e-4,r=30,B=r*r*S/(4*T),Aw=1000/(4*Math.PI*T);
  const P=Array.from({length:30},(_,i)=>{ const t=10**(-3.5+3.5*i/29); return {t,s:Aw*C.W(B/t)}; });
  const {k,ds,ob}=syn('walton',P,r,{res:'s'}), m=A.ensureType(ds,ob), r0=k.res();
  assert.ok(m.bnd[2]&&!m.capped&&Math.abs(m.sh[0]/0.001-1)<1e-9,`r/L = ${m.sh[0]}`);
  assert.ok(r0.calc.includes('r/L quedó en el límite inferior del ábaco (0,001)')&&r0.calcT.some(l=>l.startsWith('r/L quedó en el límite inferior')));
  assert.ok(r0.cells.find(c=>c[0]==='Factor de goteo L')[1].startsWith('≥ ')&&r0.lines.find(l=>l[0]==='Resistencia c')[1].startsWith('≥ '));
  assert.ok(!r0.calc.includes('Intervalo aproximado'));
  rel(TS(ds,ob,m).T,T,1e-3,'T');
});

test('Boulton sin drenaje diferido: aviso de forma en la cota del ábaco',()=>{
  // datos de Theis: Sy/S termina en 1 y el ajuste no determina Sy ni B
  const T=500,S=1e-3,r=20,B=r*r*S/(4*T),Aw=1000/(4*Math.PI*T);
  const P=Array.from({length:30},(_,i)=>{ const t=B*10**(-0.5+5.5*i/29); return {t,s:Aw*C.W(B/t)}; });
  const {k,ds,ob}=syn('boulton',P,r,{res:'s'}), m=A.ensureType(ds,ob), r0=k.res();
  assert.ok(m.bnd[3]&&m.sh[1]<1.0001,`Sy/S = ${m.sh[1]}`);
  assert.ok(r0.calc.includes('Sy/S quedó en el límite del ábaco (1)')&&r0.lines.find(l=>l[0].startsWith('Rendimiento'))[1].startsWith('≤ '));
  assert.ok(!r0.calc.includes('Intervalo aproximado'));
});

test('aviso de tope de iteraciones y ajuste manual',()=>{
  const {k,ds,ob}=ex('theis',0,0,{res:'s'}), m=A.ensureType(ds,ob);
  assert.ok(!k.res().calc.includes('no convergió'));
  m.capped=true; assert.ok(k.res().calc.includes('El ajuste no convergió en el máximo de iteraciones')&&k.res().calcT.some(l=>l.includes('no convergió')));
  m.auto=false; const r=k.res(); assert.ok(!r.calc.includes('no convergió')&&!r.lines[1][1].includes('±')&&r.calc.includes('Ajuste manual'));
});

test('series largas: se ajusta una submuestra en log t; RMS y puntos con toda la selección',()=>{
  // 10 000 lecturas de Walton (T = 500 m²/d, S = 10⁻⁴, r/L = 0,1) y de Boulton (S = 10⁻³, r/B = 0,2, Sy/S = 100) con 0,5 % de ruido,
  // de 10 s a 3 d (Walton) o a 10⁴·r²S/(4T) (Boulton). Se cuentan las evaluaciones de la curva tipo: con todos los puntos eran
  // 1,16 y 1,36 millones (1,0 y 5,1 s); con la submuestra, unas 13 000 y 22 000
  for(const [type,sh,r,S] of [['walton',[0.1],30,1e-4],['boulton',[0.2,100],20,1e-3]]){
    const n=10000,T=500,B=r*r*S/(4*T),Aw=1000/(4*Math.PI*T),f=C.TYPE[type].f,g=rng(7),t1=type==='walton'?3:B*1e4;
    const P=Array.from({length:n},(_,i)=>{ const t=10/86400*(t1*8640)**(i/(n-1)); return {t,s:Aw*f(B/t,sh)*(1+0.005*g())}; });
    const {k,ds,ob}=syn(type,P,r,{res:'s'}); let cnt=0; C.TYPE[type].f=(u,s)=>{ cnt++; return f(u,s); };
    let m; try{ m=A.ensureType(ds,ob); }finally{ C.TYPE[type].f=f; }
    assert.ok(cnt<1e5,`${type}: ${cnt} evaluaciones`);
    assert.ok(m.nfit<=300&&m.nfit>=250&&m.nsel===n,`${m.nfit} de ${m.nsel}`);
    const {T:Tf,S:Sf}=TS(ds,ob,m); rel(Tf,T,0.01,type+' T'); rel(Sf,S,0.02,type+' S'); sh.forEach((v,i)=>rel(m.sh[i],v,0.03,type+' forma'));
    const r0=k.res(), rms=Math.sqrt(P.reduce((a,p)=>a+(p.s-m.A*f(m.B/p.t,m.sh))**2,0)/n);
    assert.equal(r0.cells.find(c=>c[0]==='Puntos usados')[1],String(n));
    assert.equal(r0.lines.find(l=>l[0]==='Error RMS')[1],A.sig(rms*1000,2)+' mm');
    assert.ok(r0.calc.includes(`usa ${m.nfit} de los ${n} puntos`));
  }
  // las series cortas se ajustan completas y no llevan la nota
  const {k,ds,ob}=ex('theis',0,0,{res:'s'}), m=A.ensureType(ds,ob); assert.equal(m.nfit,m.nsel); assert.ok(!k.res().calc.includes('Serie larga'));
});

test('métodos corregidos: aviso de s ≥ D en Theis y Jacob, también sin recta',()=>{
  for(const mk of ['theisL','jacobL']){
    for(const [D,warn] of [['0,3',true],['15',false]]){
      const {k,ds,ob}=ex(mk,0,0); ds.D=D; k.draw(800,500); const r=k.res(); A.draw();
      assert.equal(r.calc.includes('alcanza o supera D = '),warn,`${mk} D = ${D}`);
      assert.equal(r.calcT.some(l=>l.includes('alcanza o supera D = ')),warn);
    }
  }
  // con D = 0,03 la recta de Jacob corregida no existe (res() da null): el aviso sale igual en el panel de cálculo
  const {k,ds}=ex('jacobL',0,0); ds.D='0,03'; k.draw(800,500); assert.equal(k.res(),null); A.draw();
  assert.ok(A.els.calc.innerHTML.includes(`alcanza o supera D = ${A.sig(0.03,3)} m`));
  // los métodos sin corrección no avisan
  const t=ex('theis',0,0); t.ds.D='0,3'; t.k.draw(800,500); assert.ok(!t.k.res().calc.includes('alcanza o supera'));
});

test('cálculo del informe en español: constantes con coma decimal y tiempos con unidad',()=>{
  let n=0;
  for(const mk of ['theis','theisL','jacob','jacobL','walton','boulton']) for(const res of ['s','log']){
    const key=A.METHODS[mk].ds;
    A.EXAMPLES[key].forEach((e,i)=>{ opt({res}); const k=A.method(mk), ds=A.example(i);
      (ds.obs||[]).forEach((ob,j)=>{ ds.act=j; ob.m={}; k.draw(800,500); const r=k.res(); if(!r) return; n++;
        for(const l of r.calcT) assert.doesNotMatch(l,/\d\.\d/,`${mk} ${ob.name}: ${l}`);
        assert.match(r.calcT[1],/^S = .* d\//,`${mk}: falta la unidad del tiempo`); }); });
  }
  assert.ok(n>=20,`${n} resultados`);
  const {k}=ex('jacob',0,0); k.draw(800,500); assert.match(k.res().calcT[0],/^T = 2,303·Q\/\(4·pi·ds\) = 2,303·/);
});

test('Jacob: con un solo tiempo no hay recta',()=>{
  // cinco lecturas a t = 7 d: el resto de coma flotante de la media de log t daba una pendiente de 0,4 m (o infinita) y un T falso
  const {k,ds,ob}=syn('jacob',[0.5,0.6,0.7,0.8,0.9].map(s=>({t:7,s})),30);
  assert.equal(A.jacobFit(ds,ob,{rg:null}),null);
  const o=k.draw(800,500); assert.doesNotMatch(o.svg,/NaN/); assert.equal(k.res(),null);
});

test('vista de datos con B o A infinitos: el dibujo termina',()=>{
  for(const p of ['B','A']){
    const {k,ds,ob}=ex('theis',0,0,{view:'data'}), m=A.ensureType(ds,ob); m[p]=Infinity;
    const t0=Date.now(); assert.ok(k.drawData(800,500).svg); assert.ok(Date.now()-t0<3000,p);
  }
});

test('métodos corregidos: s′ en ejes, ecuaciones y cálculo; D inicial en el panel',()=>{
  let {k}=ex('theisL',0,0,{view:'data'}); assert.ok(k.draw(800,500).svg.includes('Descenso corregido s′ (m)'));
  opt({view:'abaco'}); assert.ok(k.draw(800,500).svg.includes('s′ (m)')); assert.ok(k.res().calc.includes('T = Q·W / (4π·s′)'));
  ({k}=ex('jacobL',0,0)); const svg=k.draw(800,500).svg, r=k.res();
  assert.ok(svg.includes('Descenso corregido s′ (m)')&&svg.includes('Δs′ = ')); assert.ok(r.calc.includes('(4π·Δs′)')&&r.calcT[0].includes('(4·pi·ds′)'));
  ({k}=ex('theis',0,0,{view:'data'})); assert.ok(k.draw(800,500).svg.includes('Descenso s (m)')&&!k.res().calc.includes('s′'));
  opt({deriv:true}); const eq=mk=>A.eqRows(mk).map(r=>r[1]).join(' | ');
  for(const t of ['s′ = {Q|4πT}·W(u)','T = {Q·W(u)|4π·s′}','{ds′|d ln t}']) assert.ok(eq('theisL').includes(t),t);
  for(const t of ['= Δs′;;','{ds′|d ln t} = {b|2,303}']) assert.ok(eq('jacobL').includes(t),t);
  assert.ok(eq('theis').includes('s = {Q|4πT}·W(u)')&&!eq('theis').includes('s′')&&eq('jacob').includes('= Δs;;'));
  for(const [mk,lab] of [['theisL','Espesor saturado inicial D (m)'],['jacobL','Espesor saturado inicial D (m)'],['theis','Espesor saturado D (m)']]){
    opt(); A.method(mk); A.fire('methods','click',{target:{closest:()=>({dataset:{m:mk}})}}); assert.ok(A.els.cData.innerHTML.includes(lab),mk);
  }
});

test('Boulton en pantalla angosta: sin la línea de leyenda r/B · Sy/S',()=>{
  const {k}=ex('boulton',0,0,{view:'abaco'}), leg=/r\/B = [^<]* · Sy\/S = /;
  assert.match(k.draw(800,500).svg,leg); assert.doesNotMatch(k.draw(360,300).svg,leg);
});

test('semilogTime (código muerto) ya no está',()=>{
  assert.ok(!fs.readFileSync(path.join(__dirname,'..','src','app.js'),'utf8').includes('semilogTime'));
});
