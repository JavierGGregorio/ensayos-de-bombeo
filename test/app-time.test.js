// Métodos de tiempo-descenso en la interfaz (curvas tipo de Theis, Walton y Boulton, y Cooper-Jacob): errores estándar,
// arranques del ajuste automático, series largas, avisos y rótulos. Ejecutar con: node --test test/
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('fs'), path=require('path');
const {loadApp}=require('./helpers/load-app.js');

const A=loadApp(), C=A.Core;
A.st().opt.lg='10'; // estas pruebas revisan los textos con logaritmo decimal; el natural (por omisión) está en app-ln.test.js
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
  // datos de Theis: Sy/S termina en 1 y el ajuste no determina Sy ni B; T y S sí (antes, sin un arranque con r/B chico, T = 447 m²/d
  // con r/B = 0,07 y un RMS de 13 mm)
  const T=500,S=1e-3,r=20,B=r*r*S/(4*T),Aw=1000/(4*Math.PI*T);
  const P=Array.from({length:30},(_,i)=>{ const t=B*10**(-0.5+5.5*i/29); return {t,s:Aw*C.W(B/t)}; });
  const {k,ds,ob}=syn('boulton',P,r,{res:'s'}), m=A.ensureType(ds,ob), r0=k.res();
  assert.ok(m.bnd[3]&&m.sh[1]<1.0001,`Sy/S = ${m.sh[1]}`);
  assert.ok(r0.calc.includes('Sy/S quedó en el límite del ábaco (1)')&&r0.lines.find(l=>l[0].startsWith('Rendimiento'))[1].startsWith('≤ '));
  assert.ok(!r0.calc.includes('Intervalo aproximado'));
  const q=TS(ds,ob,m), e=r0.lines.find(l=>l[0]==='Error RMS')[1]; rel(q.T,T,0.01,'T'); rel(q.S,S,0.02,'S'); assert.ok(parseFloat(e.replace(',','.'))<1,e);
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
  const {k}=ex('jacob',0,0); k.draw(800,500); assert.match(k.res().calcT[0],/^T = 2,3026·Q\/\(4·pi·ds\) = 2,3026·/);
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

// ---------- Estado de los ajustes de las curvas tipo: unidad de tiempo, barras, puntos, 'Incluir todos', D y opciones ----------
// Por los manejadores reales (puntero, campos, botones) en otra instancia de la aplicación, con el gráfico de 800×500.
// Referencias: ajustes por mínimos cuadrados con scipy (least_squares sobre E1) de los datos de los ejemplos, y datos exactos de
// Walton (integral de Hantush con mpmath) y de Boulton (inversión de Talbot con mpmath) con un dato anómalo.
const U=loadApp(); U.els.plot.clientWidth=800; U.els.plot.clientHeight=500;
const uk=()=>U.K[U.METHODS[U.st().method].kind], uo=()=>U.obsOf(U.DS()), um=()=>uo().m[U.st().method];
const ptr=(type,x,y)=>U.fire('plot',type,{clientX:x,clientY:y,pointerId:1});
const geo=()=>uk().draw(800,500).geo; // la geometría del último dibujo (mismo tamaño y estado)
const tap=p=>{ ptr('pointerdown',p.px,p.py); ptr('pointerup',p.px,p.py); };
const field=(k,value,ok)=>U.fire('side','change',{target:{dataset:ok?{ok:k}:{k},value,tagName:'SELECT'}});
const setOpt=(k,v)=>U.fire('side','change',{target:{dataset:{o:k},value:v,checked:v,type:typeof v==='boolean'?'checkbox':'select-one',tagName:'INPUT'}});
const inc=()=>U.fire('side','click',{target:{closest:()=>({dataset:{act:'inc'}})}});
const fitBtn=()=>U.fire('bFit','click',{});
// cuenta los ajustes (Core.fitType) hechos por f
const fits=f=>{ const c=U.Core, f0=c.fitType; let n=0; c.fitType=(...a)=>{ n++; return f0(...a); }; try{ f(); }finally{ c.fitType=f0; } return n; };
// arrastre en n pasos; devuelve los ajustes hechos durante los movimientos y el estado visto en el último (antes de soltar)
function drag(x0,x1,y,n=8){ let seen; ptr('pointerdown',x0,y); const nm=fits(()=>{ for(let k=1;k<=n;k++) ptr('pointermove',x0+(x1-x0)*k/n,y); }); seen={A:um().A,B:um().B,r:uk().res()}; ptr('pointerup',x1,y); return {nm,seen}; }
// arrastra la curva (ajuste manual) desde un lugar alejado de las barras
function dragCurve(){ const g=geo(), hx=g.handles.map(h=>h.px); let x=g.F.L+40; while(hx.some(h=>Math.abs(h-x)<30)) x+=20; drag(x,x+25,g.F.T+g.F.ph*0.6,4); assert.equal(um().auto,false); }
function useEx(mk,o={}){ const s=U.st(); s.lang='es'; Object.assign(s.opt,{res:o.res||'s',fix:false,view:o.view||'abaco',deriv:false}); U.method(mk); const ds=U.example(0); ds.obs.forEach(ob=>ob.m={}); ds.act=o.act||0; U.draw(); return ds; }
function useSyn(mk,d,r,txt,o={}){ const ds=useEx(mk,o); Object.assign(ds,{Q:'1000',Qu:'1',D:'',Dp:'',act:0},d); ds.obs=[{name:'X',r:String(r),txt,off:[],m:{}}]; U.draw(); return ds; }
const uTS=()=>{ const ds=U.DS(), m=um(), T=U.Qd(ds)/(4*Math.PI*m.A); return {T,S:4*T*m.B/U.num(uo().r)**2}; };
const cell=(r,lab)=>(r.lines.find(l=>l[0]===lab)||[])[1];
const note=r=>r.calc.includes('Ajuste automático')?'auto':r.calc.includes('Ajuste manual.')?'manual':'';
const near=(id,ref,tT,tS)=>{ const q=uTS(); rel(q.T,ref[0],tT,id+' T'); rel(q.S,ref[1],tS??tT,id+' S'); };
const xAt=(t,view)=>{ const g=geo(); return g.F.X(view==='abaco'?t/(um().B*U.tf(U.DS())):t); }; // píxel del tiempo t (unidad del usuario)
// Walton: T = 500 m²/d, S = 10⁻⁴, r = 30 m, r/L = 0,3, Q = 1000 m³/d (t en d, s en m)
const WT=[0.0001,0.000132035,0.000174333,0.000230181,0.00030392,0.000401281,0.000529832,0.000699564,0.000923671,0.00121957,0.00161026,0.00212611,0.00280722,0.00370651,
  0.0048939,0.00646167,0.00853168,0.0112648,0.0148735,0.0196383,0.0259294,0.034236,0.0452035,0.0596846,0.0788046,0.10405,0.137382,0.181393,0.239503,0.316228];
const WS=[0.096736689,0.12493372,0.15537723,0.18730836,0.21996426,0.25258467,0.28440917,0.31467475,0.34262389,0.36753277,0.38876809,0.40587475,0.41868321,0.42740279,
  0.43264534,0.43532503,0.436433,0.4367804,0.43685639,0.4368668,0.43686758,0.43686761,0.43686761,0.43686761,0.43686761,0.43686761,0.43686761,0.43686761,0.43686761,0.43686761];
// Boulton: T = 300 m²/d, S = 2·10⁻³, r/B = 0,6, Sy/S = 30, r = 25 m, Q = 800 m³/d (t en min, s en m)
const BT=[0.2,0.2999,0.4496,0.6742,1.011,1.516,2.273,3.408,5.109,7.661,11.49,17.22,25.83,38.72,58.06,87.06,130.5,195.7,293.5,440.0,659.8,989.2,1483.0,2224.0,3335.0,5000.0];
const BS=[1.381944e-05,0.0002394321,0.001772843,0.007394244,0.0208075,0.0445736,0.07875104,0.1210381,0.1676051,0.2140642,0.2560729,0.2900832,0.3145583,0.3303675,
  0.3410922,0.3512782,0.3646032,0.3835674,0.4102752,0.4468049,0.4949473,0.5552073,0.6262556,0.7050276,0.7878865,0.8723756];
const txtOf=(t,s,k,f)=>t.map((x,i)=>x+'\t'+(i===k?s[i]*f:s[i])).join('\n');

test('cambio de unidad de tiempo: las curvas tipo siguen sobre los datos (S como un nuevo ajuste) y vuelven al revertir',()=>{
  // Theis exacto (serie de W, u < 1) con T = 500 m²/d, S = 2·10⁻⁴, r = 30 m y los tiempos en segundos, pero con la unidad en minutos:
  // el ajuste da S 60 veces mayor; al pasar a segundos S debe ser 2,00·10⁻⁴ (antes quedaba 0,0120 con RMS de 518 mm hasta Ajustar)
  const W=u=>{ let s=-0.5772156649015329-Math.log(u), t=1; for(let n=1;n<60;n++){ t*=-u/n; s-=t/n; } return s; };
  const txt=Array.from({length:31},(_,k)=>{ const t=10*10**(k*4/30); return t.toPrecision(8)+'\t'+(1000/(4*Math.PI*500)*W(900*2e-4/(4*500*t/86400))).toPrecision(8); }).join('\n');
  for(const view of ['abaco','data']){
    useSyn('theis',{Tu:'1440'},30,txt,{view}); const S0=uTS().S; rel(S0,60*2e-4,1e-3,'S con la unidad equivocada');
    field('Tu','86400'); near(view+' min → s',[500,2e-4],1e-4,1e-3); const r=uk().res();
    assert.ok(U.num(cell(r,'Error RMS').replace(' mm',''))<0.01,cell(r,'Error RMS')); assert.equal(note(r),'auto'); assert.match(r.lines[1][1],/ ± /);
    field('Tu','1440'); rel(uTS().S,S0,1e-12,view+' s → min');
    // un ajuste manual se reescala igual y sigue manual
    dragCurve(); const q=uTS(); field('Tu','86400'); rel(uTS().S,q.S/60,1e-12,view+' manual S'); rel(uTS().T,q.T,1e-12,view+' manual T'); assert.equal(note(uk().res()),'manual');
  }
  // P30 ajustado en 0,1-20 min y luego la unidad pasa a segundos: el tramo y los puntos no cambian (scipy: T = 374,85, S = 1,8637·10⁻⁴/60)
  for(const view of ['abaco','data']){
    useEx('theis',{view}); drag(geo().handles[1].px,xAt(20,view),300); fitBtn(); field('Tu','86400');
    near(view+' P30 0,1-20 → s',[374.85,1.8637e-4/60],2e-3); const r=uk().res();
    assert.equal(cell(r,'Puntos usados'),'18'); assert.equal(cell(r,'Tramo de ajuste'),'0,100 – 20,0 s'); assert.equal(note(r),'auto');
  }
  // Walton (ejemplo en días), Boulton y Theis corregido (en minutos): S se divide por 86 400 o por 60 y coincide con un nuevo ajuste
  for(const mk of ['walton','boulton','theisL']){
    useEx(mk); const S0=uTS().S, q=U.tf(U.DS())/86400; field('Tu','86400'); const S1=uTS().S; rel(S1,S0*q,1e-12,mk+' S reescalado');
    fitBtn(); rel(uTS().S,S1,1e-6,mk+' Ajustar');
  }
});

test('barras del tramo: el ajuste automático se rehace al soltar la barra, no en cada movimiento; uno manual no cambia',()=>{
  // P30 (Q = 9,12 L/s, r = 30 m): barra derecha a 20 min → scipy T = 374,85, S = 1,8637·10⁻⁴ con 18 puntos (antes quedaban
  // T = 480 y S = 1,13·10⁻⁴ del ajuste con los 34 puntos, rotulados como ajuste automático del tramo nuevo)
  for(const view of ['abaco','data']){
    useEx('theis',{view}); const m=um(), A0=m.A, B0=m.B;
    const {nm,seen}=drag(geo().handles[1].px,xAt(20,view),300);
    assert.equal(nm,0,'ajustes durante el arrastre'); assert.ok(seen.A===A0&&seen.B===B0,'el ajuste no cambia mientras se arrastra');
    assert.ok(!/ ± /.test(seen.r.lines[1][1])&&note(seen.r)==='','mientras se arrastra no se rotula como ajuste automático ni lleva ±');
    rel(m.rg[1],20,0.01,view+' la barra queda bajo el puntero');
    near(view+' barra a 20 min',[374.85,1.8637e-4],2e-3); const r=uk().res();
    assert.equal(cell(r,'Puntos usados'),'18'); assert.equal(note(r),'auto'); assert.match(r.lines[0][1],/ ± /);
    // con un ajuste manual la barra solo cambia la selección
    useEx('theis',{view}); dragCurve(); const a=um().A, b=um().B; drag(geo().handles[1].px,xAt(20,view),300);
    assert.ok(um().A===a&&um().B===b); assert.equal(cell(uk().res(),'Puntos usados'),'18'); assert.equal(note(uk().res()),'manual');
  }
  // Walton exacto con los 4 últimos descensos un 20 % altos: con la barra en 0,1 d se recuperan T, S y r/L
  for(const res of ['s','log']){
    useSyn('walton',{Tu:'1'},30,WT.map((t,i)=>t+'\t'+WS[i]*(i>=26?1.2:1)).join('\n'),{view:'data',res}); drag(geo().handles[1].px,xAt(0.1,'data'),300);
    near('Walton barra '+res,[500,1e-4],1e-4); rel(um().sh[0],0.3,1e-4,'r/L');
  }
});

test('puntos tocados: el ajuste automático se rehace (Theis, Walton, Boulton, y al abrir Theis tras excluir en Jacob); uno manual no cambia',()=>{
  // P30 sin los 5 últimos puntos: scipy T = 452,42, S = 1,3193·10⁻⁴ con 29 puntos (antes 480 y 1,13·10⁻⁴)
  for(const view of ['abaco','data']){
    useEx('theis',{view}); for(let k=0;k<5;k++){ const pk=geo().picks; tap(pk[pk.length-1-k]); }
    assert.deepEqual(uo().off.slice().sort((a,b)=>a-b),[29,30,31,32,33]);
    near(view+' P30 sin 5',[452.42,1.3193e-4],2e-3); assert.equal(cell(uk().res(),'Puntos usados'),'29'); assert.equal(note(uk().res()),'auto');
    useEx('theis',{view}); dragCurve(); const a=um().A, b=um().B; tap(geo().picks[33]);
    assert.ok(um().A===a&&um().B===b&&uo().off.includes(33)); assert.equal(note(uk().res()),'manual');
  }
  // Walton exacto con un descenso un 15 % alto (antes T = 444 o 475 m²/d) y Boulton exacto con uno un 10 % alto (r/B y Sy/S
  // quedaban del 1,5 al 4,3 % y del 4 al 9 % corridos): al tocarlo se recuperan los parámetros con que se generaron los datos
  for(const view of ['abaco','data']) for(const res of ['s','log']){
    useSyn('walton',{Tu:'1'},30,txtOf(WT,WS,10,1.15),{view,res}); assert.ok(Math.abs(uTS().T/500-1)>0.03);
    tap(geo().picks[10]); near(`Walton ${view} ${res}`,[500,1e-4],1e-4); rel(um().sh[0],0.3,1e-4,'r/L');
    useSyn('boulton',{Q:'800',Tu:'1440'},25,txtOf(BT,BS,18,1.1),{view,res}); assert.ok(Math.abs(um().sh[1]/30-1)>0.03);
    tap(geo().picks[18]); assert.deepEqual(uo().off,[18]); near(`Boulton ${view} ${res}`,[300,2e-3],1e-3); rel(um().sh[0],0.6,1e-3,'r/B'); rel(um().sh[1],30,1e-3,'Sy/S');
  }
  // puntos excluidos en Cooper-Jacob (mismo pozo): Theis se rehace al abrirlo. P30 sin los puntos 3 y 7: scipy 485,39 y 1,0600·10⁻⁴
  useEx('theis'); U.method('jacob'); U.draw(); for(const i of [3,7]) tap(geo().picks[i]); assert.deepEqual(uo().off,[3,7]);
  U.fire('methods','click',{target:{closest:()=>({dataset:{m:'theis'}})}});
  near('Theis tras Jacob',[485.39,1.0600e-4],2e-3); assert.equal(cell(uk().res(),'Puntos usados'),'32'); assert.equal(note(uk().res()),'auto');
});

test("'Incluir todos' rehace el ajuste automático con todos los puntos y deja el manual",()=>{
  // P30 ajustado en 0,1-20 min sin los puntos 2 y 5 (Ajustar), y luego 'Incluir todos': scipy T = 480,45, S = 1,1250·10⁻⁴ con 34 puntos
  for(const view of ['abaco','data']){
    useEx('theis',{view}); drag(geo().handles[1].px,xAt(20,view),300); tap(geo().picks[2]); tap(geo().picks[5]); fitBtn();
    assert.equal(cell(uk().res(),'Puntos usados'),'16'); inc();
    near(view+' inc',[480.45,1.1250e-4],2e-3); const r=uk().res();
    assert.equal(cell(r,'Puntos usados'),'34'); assert.equal(cell(r,'Tramo de ajuste'),'0,100 – 830 min'); assert.equal(note(r),'auto');
    useEx('theis',{view}); tap(geo().picks[2]); dragCurve(); const a=um().A, b=um().B; inc(); assert.ok(um().A===a&&um().B===b&&!uo().off.length); assert.equal(note(uk().res()),'manual');
  }
});

test('Theis corregido: al cambiar D se rehace el ajuste automático (y K = T/D usa el T nuevo)',()=>{
  // ejemplo 6 (P25, Q = 50 m³/h, r = 25 m) con s′ = s − s²/(2D); scipy: sin D 1052,44 y 0,11872; D = 1,2 m 1342,40 y 0,10703;
  // D = 8 m 1088,93 y 0,11728; D = 15 m 1071,64 y 0,11796 (antes quedaba el ajuste con el D anterior: 1052 con D = 1,2 m)
  useEx('theisL'); field('D',''); near('sin D',[1052.44,0.11872],2e-3);
  for(const [D,T,S] of [['1,2',1342.40,0.10703],['8',1088.93,0.11728],['15',1071.64,0.11796]]){
    field('D',D); near('D = '+D,[T,S],2e-3); const r=uk().res(); assert.equal(note(r),'auto');
    assert.equal(cell(r,'Permeabilidad K'),U.sig(uTS().T/U.num(D),3)+' m/d');
  }
  dragCurve(); const a=um().A, b=um().B; field('D','8'); assert.ok(um().A===a&&um().B===b); assert.equal(note(uk().res()),'manual');
  // en Theis sin corrección D solo da K: el ajuste no se rehace
  useEx('theis'); const m=um(), A0=m.A; assert.equal(fits(()=>field('D','20')),0); assert.equal(m.A,A0); assert.equal(note(uk().res()),'auto');
});

test('modo de residuos y forma fija: los ajustes automáticos de cada pozo siguen las opciones; los manuales no cambian',()=>{
  // P30 en log s: scipy 460,81 y 1,3686·10⁻⁴; P90 ajustado antes en s (501,03) debe pasar a log s (scipy 396,51 y 3,0322·10⁻⁴)
  useEx('theis'); field('act','1'); near('P90 en s',[501.03,2.0378e-4],2e-3); field('act','2'); dragCurve(); const m215=um(), a=m215.A, b=m215.B;
  field('act','0'); setOpt('res','log'); near('P30 en log s',[460.81,1.3686e-4],2e-3); assert.match(uk().res().calc,/Ajuste automático \(residuos en log s\)/);
  field('act','1'); near('P90 en log s',[396.51,3.0322e-4],2e-3); assert.match(uk().res().calc,/Ajuste automático \(residuos en log s\)/);
  field('act','2'); assert.ok(m215.A===a&&m215.B===b); assert.equal(note(uk().res()),'manual');
  field('act','0'); setOpt('res','s'); near('P30 en s',[480.45,1.1250e-4],2e-3);
  // forma fija en Walton (P90): mismos A, B y r/L, sin el intervalo de L y c (la forma no se ajusta); al desmarcarla vuelve
  useEx('walton',{act:2}); const m=um(), v=[m.A,m.B,m.sh[0]]; assert.ok(uk().res().calc.includes('Intervalo aproximado'));
  setOpt('fix',true); [m.A,m.B,m.sh[0]].forEach((x,i)=>rel(x,v[i],1e-8,'forma fija')); assert.ok(!uk().res().calc.includes('Intervalo aproximado')&&note(uk().res())==='auto');
  setOpt('fix',false); assert.ok(uk().res().calc.includes('Intervalo aproximado'));
});

test('caudal, su unidad y r: T y S se recalculan con los valores actuales, sin rehacer el ajuste',()=>{
  // A y B no dependen de Q ni de r: T = Q/(4πA) y S = 4TB/r² se calculan al mostrar (r reinicia los ajustes del pozo, como antes)
  useEx('theis'); const m=um(), q0=uTS(); assert.equal(fits(()=>field('Q','18,24')),0);
  rel(uTS().T,2*q0.T,1e-12,'T con 2Q'); rel(uTS().S,2*q0.S,1e-12,'S con 2Q'); assert.equal(note(uk().res()),'auto');
  field('Qu','24'); rel(uTS().T,2*q0.T*24/86.4,1e-12,'T en m³/h'); field('r','60',true); rel(uTS().S,2*q0.S*24/86.4/4,1e-6,'S con r = 60 m'); assert.ok(um()!==m);
});

// ---------- Revisión: grilla de formas de Boulton, formas junto a una cota, intervalos aproximados y textos de los métodos corregidos ----------
// cuenta los ajustes (Core.fitType) de la instancia A hechos por f
const fitsA=f=>{ const f0=C.fitType; let n=0; C.fitType=(...a)=>{ n++; return f0(...a); }; try{ f(); }finally{ C.fitType=f0; } return n; };
const theisB=(w1,n=30)=>{ const T=500,S=1e-3,r=20,B=r*r*S/(4*T),Aw=1000/(4*Math.PI*T); return Array.from({length:n},(_,i)=>{ const t=B*10**(-0.5+(w1+0.5)*i/(n-1)); return {t,s:Aw*C.W(B/t)}; }); };

test('Boulton: el primer ajuste automático recorre la grilla de formas (mínimos interiores y junto a las cotas)',()=>{
  // descensos de Talbot fijo (Abate y Valkó con scipy kv; independiente de Core.Wb, coinciden en 1,5·10⁻¹¹): T = 350 m²/d, S = 3·10⁻⁵,
  // r/B = 0,15, Sy/S = 3000, r = 35 m, Q = 800 m³/d, t = 0,2 min · 10^(i/6) en días (los del verificador). Con la grilla solo en una
  // cota exacta o en el tope, el primer ajuste en s terminaba en r/B = 0,175 y Sy/S = 2,38 con T = 1585 m²/d (4,5 veces), sin aviso
  // (con los descensos completos del verificador, r/B = 2,9973 y T = 1589)
  const tv=[0.00013888888888888892,0.00020386100939195413,0.00029922704028220606,0.0004392052305789415,0.0006446651157795525,0.0009462389848027238,
    0.0013888888888888885,0.0020386100939195407,0.002992270402822059,0.004392052305789412,0.006446651157795522,0.009462389848027235,0.013888888888888876,
    0.020386100939195385,0.02992270402822059,0.043920523057894116,0.06446651157795517,0.09462389848027225,0.13888888888888865,0.20386100939195384,
    0.2992270402822056,0.43920523057894073,0.6446651157795519,0.9462389848027226,1.3888888888888862,2.038610093919538,2.992270402822053,4.392052305789407,
    6.446651157795518,9.462389848027216];
  const sv=[0.2277071,0.2852501,0.3447227,0.4047422,0.4639677,0.5209987,0.5742918,0.6221375,0.6627578,0.6945983,0.716845,0.7300132,0.7361645,0.738246,0.7387655,
    0.7389813,0.7392416,0.7396213,0.7401778,0.7409931,0.7421864,0.7439309,0.7464761,0.7501794,0.7555459,0.7632767,0.7743191,0.7898998,0.8115044,0.8407413];
  for(const res of ['s','log']){
    opt({res}); A.method('boulton'); const ds=A.example(0); Object.assign(ds,{Q:'800',Qu:'1',Tu:'1',D:'',Dp:'',act:0});
    ds.obs=[{name:'X',r:'35',txt:sv.map((s,i)=>tv[i]+'\t'+s).join('\n'),off:[],m:{}}]; const ob=ds.obs[0], m=A.ensureType(ds,ob), q=TS(ds,ob,m);
    rel(q.T,350,1e-4,res+' T'); rel(q.S,3e-5,1e-4,res+' S'); rel(m.sh[0],0.15,1e-4,res+' r/B'); rel(m.sh[1],3000,1e-4,res+' Sy/S');
  }
  // datos de Theis (sin drenaje diferido) en s: el óptimo tiene r/B = 0,001 y Sy/S = 1 (las dos cotas) con T = 500 m²/d; sin un
  // arranque con r/B chico quedaba en r/B = 0,07 y Sy/S = 1 con T = 447 m²/d y un RMS 70 veces mayor (13 mm)
  for(const w1 of [4.5,5]){
    const {k,ds,ob}=syn('boulton',theisB(w1),20,{res:'s'}), m=A.ensureType(ds,ob), q=TS(ds,ob,m), r=k.res();
    rel(q.T,500,0.01,w1+' T'); rel(q.S,1e-3,0.02,w1+' S'); assert.ok(m.sh[0]<0.0011&&m.sh[1]<1.001,`forma ${m.sh}`);
    const e=r.lines.find(l=>l[0]==='Error RMS')[1]; assert.ok(parseFloat(e.replace(',','.'))<1,e);
    assert.ok(r.calc.includes('r/B quedó en el límite del ábaco (0,001)')&&r.calc.includes('Sy/S quedó en el límite del ábaco (1)'));
  }
});

test('forma junto a una cota del ábaco: avisos y cotas aunque lm no la marque',()=>{
  // lm marca la cota solo si la alcanza; r/B = 2,9973 o r/L = 2,999 (que se muestran 3,00) se tratan como la cota
  let {k,ds,ob}=ex('boulton',0,0,{res:'log'}), m=A.ensureType(ds,ob); assert.ok(!k.res().calc.includes('límite del ábaco'));
  m.sh=[2.9973,m.sh[1]]; m.bnd=[false,false,false,false]; let r=k.res();
  assert.ok(r.calc.includes('r/B quedó en el límite del ábaco (3)')&&r.lines.find(l=>l[0]==='Factor de drenaje B')[1].startsWith('≤ ')&&!r.calc.includes('Intervalo aproximado'));
  m.sh=[2.99,m.sh[1]]; assert.ok(!k.res().calc.includes('límite del ábaco'),'a 0,3 % de la cota ya no es la cota');
  ({k,ds,ob}=ex('walton',0,2,{res:'s'})); m=A.ensureType(ds,ob); m.sh=[2.999]; m.bnd=[false,false,false]; r=k.res();
  assert.ok(r.calc.includes('r/L quedó en el límite superior del ábaco (3)')&&r.lines.find(l=>l[0]==='Factor de goteo L')[1].startsWith('≤ '));
});

test('intervalo aproximado solo con errores moderados; si no, aviso de forma mal definida',()=>{
  // P90 (ejemplo de goteo) ajustado hasta 0,25 d: error estándar de ln L 1,22 y de ln c 2,41 (un factor de 3,4 y 11); un intervalo
  // linealizado así no vale (con errores mayores se mostraban 'L de 0 a — m' o cifras de 150 dígitos)
  const {k,ds,ob}=ex('walton',0,2,{res:'s'}), m=A.ensureType(ds,ob); assert.ok(k.res().calc.includes('Intervalo aproximado'));
  m.rg=[m.rg[0],0.25]; A.ensureType(ds,ob); const r=k.res();
  assert.ok(!r.calc.includes('Intervalo aproximado')&&!r.calc.includes('—'),r.calc);
  assert.ok(r.calc.includes('Los datos definen mal la forma de la curva: el error estándar de ln L o de ln c pasa de 1')&&r.calcT.some(l=>l.startsWith('Los datos definen mal')));
  // los extremos del intervalo usan sci: nunca '—' ni decenas de cifras
  m.rg=[m.rg[0],1e9]; A.ensureType(ds,ob); const l=k.res().calcT.find(l=>l.startsWith('Intervalo aproximado')); assert.ok(l&&!/—|\d{7}/.test(l),l);
});

test('Boulton: rehacer un ajuste interior bien determinado no recorre la grilla; en una cota o si la selección crece, sí',()=>{
  // datos de Theis: el ajuste queda en r/B = 0,001 y Sy/S = 1 (en las cotas); al excluir un punto se rehace con la grilla (siguiendo el
  // mínimo anterior, una selección que vuelve a crecer podía quedar en uno equivocado) y da lo mismo que un ajuste nuevo de la misma selección
  const {ds,ob}=syn('boulton',theisB(5),20,{res:'s'}); let m;
  assert.ok(fitsA(()=>{ m=A.ensureType(ds,ob); })>=13,'primer ajuste con la grilla');
  ob.off=[7]; assert.ok(fitsA(()=>A.ensureType(ds,ob))>=13,'rehecho en las cotas: con la grilla');
  const q=TS(ds,ob,m); assert.equal(m.key,A.ensureType(ds,ob)&&m.key); ob.m={}; const n=fitsA(()=>A.ensureType(ds,ob)), q2=TS(ds,ob,ob.m.boulton);
  assert.ok(n>=13); rel(q.T,q2.T,1e-5,'T'); rel(q.S,q2.S,1e-5,'S');
  // otro modo de residuos es otra función objetivo: el ajuste se rehace con la grilla
  A.st().opt.res='log'; assert.ok(fitsA(()=>A.ensureType(ds,ob))>=13,'cambio de modo de residuos'); A.st().opt.res='s';
  // un ajuste interior bien determinado se sigue, sin la grilla (que costaba de 0,3 a 0,75 s por toque): datos exactos de Boulton con un
  // dato un 10 % alto, que al excluirlo da la forma verdadera; si el punto vuelve (la selección crece) se recorre la grilla
  const T=300,S=2e-3,r=25,B=r*r*S/(4*T),Aw=800/(4*Math.PI*T), P=Array.from({length:26},(_,i)=>{ const t=B*10**(-1+5*i/25); return {t,s:Aw*C.Wb(B/t,0.6,30)*(i===18?1.1:1)}; });
  const z=syn('boulton',P,r,{res:'s'}); m=A.ensureType(z.ds,z.ob); assert.ok(Math.abs(m.sh[1]/30-1)>0.01);
  z.ob.off=[18]; assert.ok(fitsA(()=>A.ensureType(z.ds,z.ob))<=3); rel(m.B,B,1e-5,'B'); rel(m.sh[0],0.6,1e-5,'r/B'); rel(m.sh[1],30,1e-5,'Sy/S');
  z.ob.off=[]; assert.ok(fitsA(()=>A.ensureType(z.ds,z.ob))>=13,'la selección creció');
});

test('métodos corregidos: s′ y Δs′ también en el punto de ajuste, la recta y la derivada; S y su error con el mismo formato',()=>{
  // Jacob corregido (ejemplo 6, D = 15 m): 'Pendiente Δs′' y 's′ = 0'; con la derivada, 'Δs′/2,3026'; Theis corregido: 'cae sobre s′ ='
  let {k,ds}=ex('jacobL',0,0,{deriv:true}); ds.D='15'; k.draw(800,500); let c=k.res().calc;
  assert.ok(c.includes('Pendiente Δs′ = ')&&c.includes('la recta corta s′ = 0 en t₀')&&c.includes('Δs′/2,3026 = '),c);
  ({k,ds}=ex('theisL',0,0)); ds.D='15'; k.draw(800,500); assert.ok(k.res().calc.includes('que cae sobre s′ = '));
  ({k}=ex('jacob',0,0,{deriv:true})); k.draw(800,500); c=k.res().calc; assert.ok(c.includes('Pendiente Δs = ')&&c.includes('corta s = 0')&&c.includes('Δs/2,3026 = '));
  ({k}=ex('theis',0,0)); k.draw(800,500); assert.ok(k.res().calc.includes('que cae sobre s = '));
  opt({lang:'en',deriv:true}); A.method('jacobL'); ds=A.example(0); ds.act=0; A.obsOf(ds).m={}; ds.D='15'; A.K.jacob.draw(800,500); c=A.K.jacob.res().calc;
  assert.ok(c.includes('Slope Δs′ = ')&&c.includes('crosses s′ = 0')&&c.includes('Δs′/2.3026 = '),c);
  // Theis corregido sin D (S = 0,119): el error de S sin exponente, como S (antes 'S: 0,119 ± 4,2·10⁻³')
  ({k,ds}=ex('theisL',0,0,{res:'s'})); ds.D=''; k.draw(800,500); const r=k.res(), e=r.lines[1][1];
  assert.match(e,/^0,\d+ ± 0,\d+$/); assert.ok(r.calc.includes(`±${e.split(' ± ')[1]} en S`));
});
