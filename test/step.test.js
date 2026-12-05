// Pruebas del ensayo escalonado (Hantush-Bierschenk y Rorabaugh). Ejecutar con: node --test test/
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('fs'), vm=require('vm'), path=require('path');
const C=require('../src/core.js');
const EX=require('../src/examples.js');

const near=(a,b,rel,msg)=>assert.ok(Math.abs(a-b)<=rel*Math.abs(b),`${msg}: ${a} vs ${b}`);
// E1(u) por su serie (u < 1), independiente de Core.W; coincide con mpmath.e1 a 4e-16 en estos datos
const E1=u=>{ let s=0,t=1; for(let k=1;k<80;k++){ t*=-u/k; s+=t/k; if(Math.abs(t/k)<1e-18) break; } return -0.5772156649015329-Math.log(u)-s; };
// Ensayo escalonado exacto: superposición de Theis en el pozo + C·Q² (t en min, Q en m³/d, T en m²/d)
function synth(Qs,dur,reads,{T=500,S=1e-4,rw=0.15,Cw=1.5e-7}={}){
  const data=[];
  Qs.forEach((Q,n)=>reads.filter(r=>r<=dur).forEach(r=>{ const t=n*dur+r; let s=Cw*Q*Q; for(let i=0;i<=n;i++) s+=(Qs[i]-(i?Qs[i-1]:0))/(4*Math.PI*T)*E1(rw*rw*S/(4*T*(t-i*dur)/1440)); data.push({t,s}); }));
  return {data,steps:Qs.map((Q,n)=>({t0:n*dur,Q}))};
}
const R60=[1,2,3,4,5,6,7,8,9,10,12,14,16,18,20,25,30,35,40,45,50,55,60], R180=[...R60,70,80,90,100,120,150,180];
const ex=EX['step'][0].d, exData=ex.data.map(([t,s])=>({t,s})), exSteps=Qs=>Qs.map((Q,n)=>({t0:n*ex.dur,Q}));

// La interfaz (app.js) en un vm con un DOM falso; el tiempo límite detecta los cuelgues
function loadApp(){
  const rd=f=>fs.readFileSync(path.join(__dirname,'..','src',f),'utf8');
  const P=new Proxy(function(){},{get:(t,k)=>k===Symbol.toPrimitive?()=>0:k==='then'?undefined:k==='length'?0:P,set:()=>true,apply:()=>P,construct:()=>P});
  const ctx=vm.createContext({console,document:P,window:{},navigator:P,localStorage:{getItem:()=>null,setItem:()=>{}},Image:function(){ return P; },ResizeObserver:function(){ return P; },Blob:function(){},URL:P,setTimeout:()=>0,clearTimeout:()=>0,TextEncoder,TextDecoder});
  for(const f of ['i18n.js','core.js','examples.js','pdf.js','xlsx.js','sheets.js']) vm.runInContext(rd(f).replace(/if\(typeof module!=='undefined'\)[^\n]*/g,''),ctx);
  const app=rd('app.js'), cut=app.lastIndexOf('\nload();');
  vm.runInContext(app.slice(0,cut)+`\nfresh('es'); st.method='hb'; st.group='step'; globalThis.__A={K,stepCalc,st:()=>st};\n}`,ctx);
  return {A:ctx.__A,run:(e,ms=3000)=>vm.runInContext(e,ctx,{timeout:ms})};
}

test('escalonado: sin la curva del escalón anterior no hay resultados (antes sumaba el descenso total)',()=>{
  // 4 escalones de 60 min, Δt = 50 min; extrapolar desde 60 min deja a cada escalón con una sola lectura
  const {data,steps}=synth([1000,2000,3000,4000],60,R60);
  const r=C.stepTest(data,steps,50,60);
  assert.equal(r.ok,false); assert.deepEqual(r.bad,{n:1,why:'line'});
  assert.ok(!isFinite(r.B)&&!isFinite(r.C),`B y C no se calculan (antes 1,0067e-3 y 1,7356e-6): ${r.B} ${r.C}`);
  assert.ok(!isFinite(r.steps[1].ds),'Δs2 no es el descenso total');
  const q=C.stepTest(data,steps,50,20);
  assert.equal(q.ok,true); assert.equal(q.bad,null); assert.ok(isFinite(q.B)&&isFinite(q.C));
});

test('escalonado: escalón sin lecturas, Δt fuera de las lecturas y caudales iguales',()=>{
  let r=C.stepTest(exData,exSteps([...ex.Qs,5800]),ex.dt,ex.tfit);   // 7 caudales con datos de 6 escalones
  assert.equal(r.ok,false); assert.deepEqual(r.bad,{n:7,why:'none'});
  r=C.stepTest(exData,exSteps(ex.Qs),200,ex.tfit);                   // Δt mayor que la duración (180 min)
  assert.equal(r.ok,false); assert.deepEqual(r.bad,{n:1,why:'dt'});
  r=C.stepTest(exData,exSteps(ex.Qs),2,ex.tfit);                     // Δt antes de la primera lectura (5 min)
  assert.equal(r.ok,false); assert.deepEqual(r.bad,{n:1,why:'dt'});
  r=C.stepTest(exData,exSteps(ex.Qs.map(()=>2000)),ex.dt,ex.tfit);   // todos los caudales iguales
  assert.equal(r.ok,false); assert.equal(r.bad,null);
  // en t = Δt justo sobre una lectura sí se calcula
  assert.equal(C.stepTest(exData,exSteps(ex.Qs),180,ex.tfit).ok,true);
});

test('escalonado: la curva de superposición recupera B y C exactos en datos de Theis',()=>{
  // Referencias con mpmath: B(Δt) = E1(rw²S/(4TΔt))/(4πT); con la recta en log t salían B +0,60 % y C −7,1 %
  const a=synth([1306,1693,2423,3261,4094,5019],180,R180), r=C.stepTest(a.data,a.steps,100,60);
  assert.equal(r.ok,true);
  near(r.B,2.76309516547e-3,1e-6,'B (caudales del ejemplo 12, escalones de 180 min, Δt = 100 min)'); near(r.C,1.5e-7,1e-6,'C');
  // escalones de 60 min, Δt = 50 min, tfit = 20 min (antes B = 2,6711·10⁻³ y C = 1,3709·10⁻⁷)
  const b=synth([1000,2000,3000,4000],60,R60), q=C.stepTest(b.data,b.steps,50,20);
  near(q.B,2.65277736797e-3,1e-6,'B (escalones de 60 min)'); near(q.C,1.5e-7,1e-6,'C (escalones de 60 min)');
  // la curva del primer escalón sigue siendo la recta semilogarítmica
  const o=r.steps[0];
  for(const t of [70,120,280]) near(o.line.at(t),o.line.a+o.line.b*Math.log10(t),1e-12,'escalón 1 en t = '+t);
});

test('escalonado: superposición exacta con datos de Jacob, escalones desiguales y un caudal que baja',()=>{
  // s = Σ ΔQ_i·(a + b·log10(t − t_i)) + C·Q_n²  ⇒  B(Δt) = a + b·log10 Δt y Δs_n = ΔQ_n·B(Δt) + C·(Q_n² − Q_{n−1}²)
  const a=1e-3, b=7e-4, Cw=2e-7, Qs=[800,1500,1200,2600], t0s=[0,120,200,330], data=[];
  Qs.forEach((Q,n)=>{ for(let k=1;k<=80;k++){ const t=t0s[n]+k; let s=Cw*Q*Q; for(let i=0;i<=n;i++) s+=(Qs[i]-(i?Qs[i-1]:0))*(a+b*Math.log10(t-t0s[i])); data.push({t,s}); } });
  const r=C.stepTest(data,Qs.map((Q,n)=>({t0:t0s[n],Q})),60,30), B60=a+b*Math.log10(60);
  assert.equal(r.ok,true);
  near(r.B,B60,1e-9,'B'); near(r.C,Cw,1e-7,'C');
  r.steps.forEach((o,n)=>{ if(n) near(o.ds,(Qs[n]-Qs[n-1])*B60+Cw*(Qs[n]**2-Qs[n-1]**2),1e-9,'Δs'+(n+1)); });
});

test('escalonado: Δt igual a la duración con tiempos en horas (redondeo binario en los límites)',()=>{
  // 3,6 − 2,4 = 1,1999… en coma flotante: la última lectura del escalón quedaba fuera de Δt = 1,2 h ("no abarcan Δt");
  // datos de Jacob exactos con lecturas tipeadas con 4 decimales ⇒ B(Δt) = a + b·log10 Δt y C exactos
  const a=1e-3, b=7e-4, Cw=1.5e-7, Qs=[1306,1693,2423,3261,4094,5019];
  for(const dur of [0.3,0.7,1.2]){
    const data=[]; Qs.forEach((Q,n)=>{ for(let j=1;j<=12;j++){ const t=+(n*dur+j*dur/12).toFixed(4); let s=Cw*Q*Q; for(let i=0;i<=n;i++) s+=(Qs[i]-(i?Qs[i-1]:0))*(a+b*Math.log10(t-i*dur)); data.push({t,s}); } });
    const r=C.stepTest(data,Qs.map((Q,n)=>({t0:n*dur,Q})),dur,dur/3);
    assert.equal(r.ok,true,`escalones de ${dur} h: ${JSON.stringify(r.bad)}`);
    near(r.B,a+b*Math.log10(dur),1e-9,`B (${dur} h)`); near(r.C,Cw,1e-7,`C (${dur} h)`);
  }
});

test('escalonado: ejemplo 12 (Clark 1977; tabla 14.1 de Kruseman y De Ridder)',()=>{
  // Referencias de una implementación independiente (numpy) del mismo procedimiento con la curva de superposición;
  // con la recta en log t eran Δs3..6 = 2,589 3,207 3,548 4,142, B = 3,0367·10⁻³, C = 1,4996·10⁻⁷, R² = 0,9922
  const r=C.stepTest(exData,exSteps(ex.Qs),ex.dt,ex.tfit);
  assert.equal(r.ok,true);
  [4.226,1.38404,2.63384,3.303961,3.646067,4.255334].forEach((v,i)=>near(r.steps[i].ds,v,1e-6,'Δs'+(i+1)));
  near(r.B,3.006805382e-3,1e-8,'B'); near(r.C,1.707460381e-7,1e-8,'C'); near(r.r2,0.995521425,1e-8,'R²');
  // K&dR publican B = 3,26·10⁻³ d/m² y C = 1,45·10⁻⁷ d²/m⁵ (Q en m³/d, Δt = 100 min): una recta trazada por sus
  // escalones 2-6, con incrementos leídos a ojo. La recta de mínimos cuadrados por sus seis sw/Q (tabla 14.2) da
  // C = 1,75·10⁻⁷, a menos de 3 % del valor calculado (con la recta en log t, 1,50·10⁻⁷: −14,5 %)
  const swK=[4.25,5.95,8.75,12.15,15.8,20], k=C.linfit(ex.Qs,swK.map((s,i)=>s/ex.Qs[i]));
  near(r.C,k.b,0.03,'C frente a la tabla 14.2');
});

test('Rorabaugh: P y C solo cuando quedan determinados',()=>{
  const Qs=[1000,1500,2000,2500,3000,3500], run=f=>{ const sw=Qs.map(f), h=C.linfit(Qs,sw.map((s,i)=>s/Qs[i])); return {h,r:C.rorabaugh(Qs,sw,h.a,h.b)}; };
  // datos exactos sw = B·Q + C·Q^P
  let {h,r}=run(Q=>3e-3*Q+1e-9*Q**2.5);
  assert.ok(h.b>0); assert.equal(r.ok,true); near(r.P,2.5,1e-6,'P'); near(r.C,1e-9,1e-5,'C'); near(r.B,3e-3,1e-6,'B');
  ({h,r}=run(Q=>3e-3*Q+1e-12*Q**3)); assert.equal(r.ok,true); near(r.P,3,1e-6,'P = 3');
  // pendiente de Hantush-Bierschenk C0 < 0: antes devolvía P = 2 y C = 1e-30, los valores iniciales
  ({h,r}=run(Q=>3e-3*Q-1e-8*Q*Q)); assert.ok(h.b<0); assert.equal(r.ok,false); assert.ok(Number.isNaN(r.P)&&Number.isNaN(r.C));
  // P mayor que 4: antes devolvía el límite P = 4 como ajustado
  ({h,r}=run(Q=>3e-3*Q+1e-18*Q**5)); assert.equal(r.ok,false); assert.ok(Number.isNaN(r.P));
  // sin pérdidas no lineales: C·Qᴾ despreciable
  ({h,r}=run(Q=>3e-3*Q)); assert.equal(r.ok,false);
});

test('Rorabaugh: P indeterminado aunque el LM se detenga antes del límite o con error estándar grande',()=>{
  // Referencias con mpmath: perfil SSE(P) con B y C por mínimos cuadrados lineales y error estándar de P con el jacobiano analítico
  const Qs=[1000,1500,2000,2500,3000,3500], run=sw=>{ const h=C.linfit(Qs,sw.map((s,i)=>s/Qs[i])); return C.rorabaugh(Qs,sw,h.a,h.b); };
  // sw = 3e-3·Q + 1e-12·Q³ + ruido de 3 cm: el perfil crece en todo (1, 4] y el óptimo está en el límite P = 1
  // (SSE(1,001) = 9,468·10⁻⁴), pero el LM se detenía en P = 1,058 (SSE 9,830·10⁻⁴) y lo mostraba como ajustado
  let r=run([2.95,4.4574,5.9971,7.518,9.0121,10.5459]);
  assert.equal(r.ok,false); assert.ok(Number.isNaN(r.P)&&Number.isNaN(r.C),`antes P = 1,058: ${r.P}`);
  // sw = 3e-3·Q + 2e-8·Q² + ruido de 2 cm: óptimo interior P = 3,224, pero con error estándar 1,26 (el P verdadero es 2)
  r=run([2.9943,4.5364,6.0466,7.6191,9.1534,10.7861]);
  assert.equal(r.ok,false,`antes P = 3,22 como ajustado: ${r.P}`);
  // ejemplo 12: P = 2,2566 con error estándar 0,149 sigue determinado
  const e=C.stepTest(exData,exSteps(ex.Qs),ex.dt,ex.tfit), q=C.rorabaugh(ex.Qs,e.steps.map(o=>o.sw),e.B,e.C);
  assert.equal(q.ok,true); near(q.P,2.2565869,1e-4,'P del ejemplo 12');
  // 3 escalones: el ajuste es exacto y no hay error estándar; con datos exactos P queda determinado...
  const Q3=[1000,2000,3500], run3=sw=>{ const h=C.linfit(Q3,sw.map((s,i)=>s/Q3[i])); return C.rorabaugh(Q3,sw,h.a,h.b); };
  const t=run3(Q3.map(Q=>3e-3*Q+1e-9*Q**2.5)); assert.equal(t.ok,true); near(t.P,2.5,1e-6,'P con 3 escalones');
  // ...y sin solución exacta en [1, 4] solo el perfil detecta el óptimo en el límite: crece en todo (1, 4], SSE(1,001) = 7,28·10⁻⁶
  // contra 1,77·10⁻⁵ en P = 1,108, donde se detenía el LM (sw = 3e-3·Q + 2e-8·Q² + ruido de 2 cm)
  assert.equal(run3([3.004,6.0835,10.7411]).ok,false,'antes P = 1,108 como ajustado');
});

test('escalonado en la interfaz: t = Δt en los resultados, C ≤ 0 y Rorabaugh indeterminado',()=>{
  const {A,run}=loadApp(), ds=A.st().ds.step, txt0=ds.txt;
  let r=run('__A.K.step.res()');
  const lab=r.cells.map(c=>c[0]);
  for(const k of ['Pérdida lineal B','Descenso a Q de diseño','Eficiencia a Q de diseño']) assert.ok(lab.includes(k+' (t = 100 min)'),k);
  assert.ok(r.calc.includes('t = Δt = 100 min'));
  // escalones 5 y 6 bajados 3,5 m: C < 0, la eficiencia pasaba de 100 % y Rorabaugh mostraba P = 2,00
  const low=d=>ex.data.map(([t,s])=>[t,t>720?s-d:s].join('\t')).join('\n');
  ds.txt=low(3.5); r=run('__A.K.step.res()');
  assert.ok(A.stepCalc(ds).C<0); assert.equal(A.stepCalc(ds).ro,null);
  assert.equal(r.cells.find(c=>c[0].startsWith('Eficiencia'))[1],'—'); assert.equal(r.cells.find(c=>c[0]==='Exponente P')[1],'—');
  assert.ok(r.calc.includes('C ≤ 0')&&!/\d{3} %/.test(r.calc),'sin eficiencias de 100 % o más');
  // bajados 1,2 m: Rorabaugh terminaba en el límite P = 4
  ds.txt=low(1.2); r=run('__A.K.step.res()');
  assert.equal(A.stepCalc(ds).ro.ok,false); assert.equal(r.cells.find(c=>c[0]==='Exponente P')[1],'—'); assert.ok(r.calc.includes('Rorabaugh: P'));
  assert.ok(!/class="dvl"/.test(run('__A.K.step.draw2(640,420).svg')),'sin curva de Rorabaugh');
  ds.txt=txt0; assert.ok(/class="dvl"/.test(run('__A.K.step.draw2(640,420).svg')));
});

test('escalonado en la interfaz: mensajes en lugar de números y sin cuelgues',()=>{
  const {A,run}=loadApp(), ds=A.st().ds.step;
  // ejemplo 12: cada extrapolación es una curva muestreada (41 puntos), no un segmento recto
  const main0=run('__A.K.step.draw(900,520).svg'), cd=[...main0.matchAll(/<path class="cd" d="([^"]+)"/g)].map(m=>m[1]);
  assert.equal(cd.length,6); cd.forEach(d=>assert.equal((d.match(/[ML]/g)||[]).length,41));
  assert.ok(!/<line class="cd"/.test(main0)&&!/NaN/.test(main0));
  const Qs=ds.Qs, cases=[
    [()=>{ ds.Qs=Qs+'\n5800'; },/escalón 7/],                          // antes: draw2 no terminaba
    [()=>{ ds.Qs=Qs; ds.dur='240'; },/escalón 6/],                     // antes: draw2 no terminaba
    [()=>{ ds.dur='180'; ds.dt='200'; },/200/],
    [()=>{ ds.dt='100'; ds.tfit='180'; },/180/],
    [()=>{ ds.tfit='60'; ds.txt=ds.txt.split('\n').filter(l=>!/^(2[4-9]\d|3[0-5]\d)\t/.test(l)).join('\n'); },/escalón 2/]
  ];
  for(const [set,re] of cases){
    set();
    const c=A.stepCalc(ds);
    assert.equal(c.ok,false); assert.match(c.err,re);
    const main=run('__A.K.step.draw(900,520).svg'), svg2=run('__A.K.step.draw2(640,420).svg'), r=run('__A.K.step.res()');
    assert.ok(!/NaN|Infinity|undefined/.test(main+svg2),'sin NaN en los gráficos: '+c.err);
    assert.ok(svg2.includes('<text'),'el gráfico de sw/Q muestra el mensaje');
    assert.equal(r.cells.length,0); assert.ok(r.calc.includes(c.err.replace(/'/g,'&#39;')),'el cálculo muestra el mensaje');
  }
});
