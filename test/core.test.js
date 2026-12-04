// Pruebas del núcleo de cálculo. Ejecutar con: node --test test/
const test=require('node:test');
const assert=require('node:assert/strict');
const C=require('../src/core.js');
const EX=require('../src/examples.js');

const near=(a,b,rel,msg)=>assert.ok(Math.abs(a-b)<=rel*Math.abs(b),`${msg}: ${a} vs ${b}`);

test('W(u) coincide con los valores tabulados',()=>{
  const ref={1e-10:22.4486,1e-5:10.9357,1e-3:6.3315,1e-2:4.0379,0.1:1.8229,0.5:0.5598,1:0.2194,2:0.04890,5:0.001148};
  for(const u in ref) near(C.W(+u),ref[u],5e-4,`W(${u})`);
});

test('K0 coincide con valores de referencia',()=>{
  near(C.K0(0.1),2.4270690247,1e-6,'K0(0.1)');
  near(C.K0(1),0.4210244382,1e-6,'K0(1)');
  near(C.K0(3),0.0347395,1e-5,'K0(3)');
});

test('W(u, r/L) de Hantush: límites y verificación con Stehfest',()=>{
  near(C.Wh(0.01,1e-7),C.W(0.01),1e-6,'r/L → 0 da Theis');
  near(C.Wh(1e-10,0.1),2*C.K0(0.1),1e-6,'u → 0 da 2·K0');
  for(const [u,b] of [[0.01,0.1],[0.1,0.1],[1e-3,0.5],[1,0.2]]){
    const st=C.stehfest(p=>2*C.K0(Math.sqrt(p+b*b))/p,1/(4*u));
    near(C.Wh(u,b),st,1e-3,`Wh(${u},${b})`);
  }
});

test('Boulton: tiende a Theis con S y con S + Sy, y la curva B coincide con el límite',()=>{
  near(C.Wb(1,0.2,100),C.W(1),0.02,'tiempos cortos');
  near(C.Wb(1e-6,0.2,100),C.W(1e-6*101),1e-3,'tiempos largos');
  for(const uB of [1,0.1,0.01]) near(C.WbB(uB,0.2),C.Wb(uB/1e4,0.2,1e4),1e-3,`curva B uB=${uB}`);
});

test('Walton recupera los parámetros del ejemplo 3 (P90)',()=>{
  const o=EX['leaky.time'][0].d.obs[2], Q=761, r=90;
  const pts=o.data.map(([t,s])=>({t,s}));
  const f=C.fitType('walton',pts,Q/(4*Math.PI*1800),r*r*1.5e-3/(4*1800),[0.1],'s',false);
  const T=Q/(4*Math.PI*f.A), S=4*T*f.B/(r*r);
  near(T,1662,0.02,'T'); near(S,1.78e-3,0.03,'S'); near(f.sh[0],0.12,0.05,'r/L');
});

test('Boulton recupera los parámetros con que se generó el ejemplo 8',()=>{
  const o=EX['libre.boulton'][0].d.obs[0], Q=1000, r=20;
  const pts=o.data.map(([t,s])=>({t:t/1440,s}));
  const f=C.fitType('boulton',pts,Q/(4*Math.PI*400),r*r*2e-3/(4*400),[0.3,50],'s',false);
  const T=Q/(4*Math.PI*f.A), S=4*T*f.B/(r*r);
  near(T,500,0.02,'T'); near(S,1e-3,0.05,'S'); near(S*f.sh[1],0.1,0.05,'Sy'); near(f.sh[0],0.2,0.05,'r/B');
});

test('Thiem, Hantush-Jacob y Thiem-Dupuit',()=>{
  const th=[[0.8,2.236],[30,1.088],[90,0.716]], Q=9.12*86.4;
  const l=C.linfit(th.map(p=>Math.log(p[0])),th.map(p=>p[1]));
  near(-Q/(2*Math.PI*l.b),391,0.01,'Thiem T');
  const hj=EX['leaky.dist'][0].d.data, lh=C.linfit(hj.map(p=>Math.log(p[0])),hj.map(p=>p[1]));
  near(-761/(2*Math.PI*lh.b),1983,0.01,'Hantush-Jacob T');
  const H0=22, Qd=432, du=[[10,0.7],[30,0.42],[70,0.21]];
  const ld=C.linfit(du.map(p=>Math.log(p[0])),du.map(p=>H0*H0-(H0-p[1])**2));
  near(-Qd/(Math.PI*ld.b),12.67,0.01,'Dupuit K');
});

test('De Glee: ejemplo 5',()=>{
  const d=EX['leaky.dist'][1].d, Q=30*24;
  const f=C.fitDeGlee(d.data.map(([r,s])=>({r,s})),Q/(2*Math.PI*300),200,'s');
  near(Q/(2*Math.PI*f.A),349,0.03,'T'); near(f.L,188,0.03,'L');
});

test('Recuperación de Theis: ejemplo 9, recta por (0,0) y recta libre',()=>{
  const d=EX['rec'][0].d, x=d.data.map(p=>Math.log((d.tp+p[0])/p[0])), y=d.data.map(p=>p[1]);
  const o=C.linfit(x,y,true), f=C.linfit(x,y,false);
  assert.equal(o.a,0);
  near(2500/(4*Math.PI*o.b),1151,0.01,'T por (0,0)');
  near(2500/(4*Math.PI*f.b),1191,0.01,'T con recta libre');
});

test('Ensayo escalonado: Hantush-Bierschenk',()=>{
  const d=EX['step'][0].d;
  const r=C.stepTest(d.data.map(([t,s])=>({t,s})),d.Qs.map((Q,n)=>({t0:n*d.dur,Q})),d.dt,d.tfit);
  assert.equal(r.steps.length,6);
  near(r.steps[0].ds,4.23,0.01,'Δs1');
  assert.ok(r.B>2.8e-3&&r.B<3.3e-3,'B '+r.B);
  assert.ok(r.C>1.2e-7&&r.C<1.8e-7,'C '+r.C);
});

test('Superposición e imágenes',()=>{
  const wells=[[0,0],[80,0],[0,80],[80,80]].map(([x,y])=>({x,y,Q:1}));
  near(1.5/C.superpose(1600,0.16,30,wells,null,40,0),1438,0.01,'caudal necesario');
  const s=C.superpose(1500,1e-4,10,[{x:50,y:0,Q:1}],{type:'recarga',x:0},50.2,0);
  near(1/s,1516,0.01,'caudal específico junto al río');
});
