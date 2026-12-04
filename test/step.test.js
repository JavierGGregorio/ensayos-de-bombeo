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

test('escalonado en la interfaz: mensajes en lugar de números y sin cuelgues',()=>{
  const {A,run}=loadApp(), ds=A.st().ds.step;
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
