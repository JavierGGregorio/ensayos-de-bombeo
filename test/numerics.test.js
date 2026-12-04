// Pruebas numéricas del núcleo con referencias independientes: mpmath (besselk, besseli, quad e invertlaplace
// por Talbot, con 20 a 40 dígitos), identidades exactas o resultados de mínimos cuadrados en forma cerrada.
// Ejecutar con: node --test test/
const test=require('node:test');
const assert=require('node:assert/strict');
const C=require('../src/core.js');
const EX=require('../src/examples.js');

const near=(a,b,rel,msg)=>assert.ok(Math.abs(a-b)<=rel*Math.abs(b),`${msg}: ${a} vs ${b} (error relativo ${Math.abs(a/b-1)})`);
const isNaN_=(v,msg)=>assert.ok(Number.isNaN(v),`${msg}: ${v} (se esperaba NaN)`);
// Salto relativo de F en x0: cambio de ln F entre x0·(1 − d) y x0·(1 + d), descontada la variación suave
// (pendiente de ln F estimada entre x0·(1 ∓ 1e-6)).
const salto=(F,x0,d)=>{
  const D=Math.log(F(x0*(1+1e-6))/F(x0*(1-1e-6)))/Math.log((1+1e-6)/(1-1e-6));
  return Math.abs(Math.log(F(x0*(1+d))/F(x0*(1-d)))-D*Math.log((1+d)/(1-d)));
};

/* ---------- K0, I0 y W ---------- */

test('K0: referencias de mpmath con error relativo < 1e-14',()=>{
  const ref=[[1e-10,23.141782445598869],[0.1,2.4270690247020166],[0.5,0.92441907122766586],[1,0.42102443824070833],[1.5,0.21380556264752574],
    [2,0.11389387274953344],[2.5,0.062347553200366186],[3,0.034739504386279248],[5,0.0036910983340425943],[10,1.7780062316167652e-5],
    [100,4.656628229175902e-45],[700,4.6697764316853769e-306]];
  for(const [x,v] of ref) near(C.K0(x),v,1e-14,`K0(${x})`);
});

test('K0: continua en x = 2 (cambio de desarrollo) y casos límite',()=>{
  const j=salto(C.K0,2,1e-15); assert.ok(j<1e-14,`salto en x = 2: ${j}`); // A&S: 6.7e-8
  assert.equal(C.K0(0),Infinity); assert.equal(C.K0(800),0); assert.equal(C.K0(Infinity),0);
  isNaN_(C.K0(NaN),'K0(NaN)'); isNaN_(C.K0(-1),'K0(-1)');
});

test('I0: serie exacta para |x| ≤ 2 y casos límite',()=>{
  for(const [x,v] of [[0.5,1.0634833707413235],[1,1.2660658777520084],[1.5,1.6467231897728908],[2,2.2795853023360673]]){
    near(C.I0(x),v,1e-15,`I0(${x})`); near(C.I0(-x),v,1e-15,`I0(${-x})`);
  }
  near(C.I0(3),4.880792585865024,5e-7,'I0(3)'); near(C.I0(5),27.239871823604447,5e-7,'I0(5)');
  assert.equal(C.I0(0),1); assert.equal(C.I0(Infinity),Infinity); assert.ok(isFinite(C.I0(710)),'I0(710) sin desborde');
  isNaN_(C.I0(NaN),'I0(NaN)');
});

test('W(u) de Theis: referencias de mpmath y NaN',()=>{
  for(const [u,v] of [[1,0.21938393439552027],[2,0.04890051070806112],[10,4.1569689296853243e-6]]) near(C.W(u),v,5e-14,`W(${u})`);
  assert.equal(C.W(0),Infinity); assert.equal(C.W(800),0);
  isNaN_(C.W(NaN),'W(NaN)'); isNaN_(C.W(-1),'W(-1)');
});

/* ---------- Hantush ---------- */

test('Wh: referencias de mpmath.quad con error relativo < 1e-11',()=>{
  const ref=[[1e-6,1e-4,13.2357974902874573],[1e-3,0.1,4.82924292109232346],[0.01,0.1,3.81501652068086206],[1,0.2,0.21790444961167882],
    [1,2,0.113893872749533436],[3,1,0.0121918371574873757],[5,3,7.77983903778070711e-4],[0.01,5,7.38219666808518855e-3],
    [4,10,2.71275215753414936e-5],[1e-9,10,3.5560124632335303623e-5],[20,1e-3,9.83552517308917701e-11]];
  for(const [u,b,v] of ref) near(C.Wh(u,b),v,1e-11,`Wh(${u}, ${b})`);
  // W(β/2, β) = K0(β) (simetría W(u,β) + W(β²/(4u),β) = 2·K0(β))
  for(const b of [0.02,0.6,2,20,60,200]) near(C.Wh(b/2,b),C.K0(b),1e-13,`Wh(${b/2}, ${b})`);
  near(C.Wh(1e-305,1e-300),C.W(1e-305),1e-14,'Wh(1e-305, 1e-300)');
});

test('Wh: continua en los cambios de método (β = 1, u = β/2, u = 1)',()=>{
  for(const u of [1e-6,0.01,0.3,0.5,2,10,40]){ const j=salto(b=>C.Wh(u,b),1,1e-14); assert.ok(j<1e-12,`β = 1, u = ${u}: ${j}`); }
  for(const b of [1e-3,0.05,0.8,1,1.5,4,12,20]){ const j=salto(u=>C.Wh(u,b),b/2,1e-14); assert.ok(j<1e-12,`u = β/2, β = ${b}: ${j}`); }
  for(const b of [0.1,0.5,3]){ const j=salto(u=>C.Wh(u,b),1,1e-14); assert.ok(j<1e-12,`u = 1, β = ${b}: ${j}`); }
});

test('Wh: límites y NaN',()=>{
  assert.equal(C.Wh(0,0.1),2*C.K0(0.1)); assert.equal(C.Wh(0,0),Infinity); assert.equal(C.Wh(1,0),C.W(1)); assert.equal(C.Wh(1,-1),C.W(1));
  near(C.Wh(1e-12,3),2*C.K0(3),1e-12,'u → 0 da 2·K0(β)'); near(C.Wh(0.3,1e-160),C.W(0.3),1e-15,'β → 0 da Theis');
  assert.equal(C.Wh(800,1),0); assert.equal(C.Wh(1,Infinity),0);
  isNaN_(C.Wh(NaN,1),'Wh(NaN, 1)'); isNaN_(C.Wh(1,NaN),'Wh(1, NaN)'); isNaN_(C.Wh(-1,1),'Wh(-1, 1)'); isNaN_(C.Wh(0,NaN),'Wh(0, NaN)');
});

/* ---------- Boulton ---------- */

test('Wb y WbB: referencias de mpmath (Talbot a 20 dígitos y forma integral exacta) con error relativo < 1e-9',()=>{
  const ref=[[1e-10,3,1,21.75548808467898],[1e-6,0.01,1e4,9.444887254314592],[1e-3,0.2,100,3.588814197877412],
    [0.03162277660168379,2.5,1e4,0.12556989141092062],[0.1,1,10,0.8917670801450727],[0.2,0.2,100,1.19438072574905],
    [0.15,1,1000,0.772333712529503],[0.002,2,1e4,0.241690183346508],[0.31622776601683794,1.5,1000,0.3751940172991058],
    [0.5623413251903491,3,100,0.06929751385813314],[1,0.5,3,0.21036219614807267],[3,3,1,0.007632752929890536],
    [3.1622776601683795,3,1,0.006331261203849106],[10,1,10,4.062330563419504e-6],[31.622776601683793,2,1,5.494699957108985e-16],
    [100,0.2,100,3.6832329976051925e-46],[300,3,1,1.6976467151166775e-133]];
  for(const [u,rB,g,v] of ref) near(C.Wb(u,rB,g),v,1e-9,`Wb(${u}, ${rB}, ${g})`);
  const refB=[[3.1622776601683795e-5,0.001,14.055267668058244],[0.01,0.5,4.0409067912947565],[0.5,2.5,0.668493926425308],
    [0.5623413251903491,2.5,0.6142030646044837],[1,3,0.35985167507920074],[100,1,0.8435530332244664],[31622.776601683792,3,0.06948758035843289]];
  for(const [u,rB,v] of refB) near(C.WbB(u,rB),v,1e-9,`WbB(${u}, ${rB})`);
});

test('Wb con Sy/S → ∞ es la función de Hantush (comprobación de la inversión de Talbot)',()=>{
  for(const rB of [0.01,0.5,3]) for(const u of [1e-6,1e-3,0.1,1,2.9,3,8]) near(C.Wb(u,rB,Infinity),C.Wh(u,rB),1e-9,`Wb(${u}, ${rB}, ∞)`);
});

test('Wb continua donde Stehfest con K0 de A&S saltaba y en u = 3 (Talbot | Gauss-Laguerre)',()=>{
  let j=salto(u=>C.Wb(u,1,10),0.13669,1e-9); assert.ok(j<1e-10,`r/B = 1, Sy/S = 10, u = 0.13669: ${j}`); // antes 1.6e-2
  j=salto(u=>C.Wb(u,0.2,100),1/5.601183624,1e-9); assert.ok(j<1e-10,`r/B = 0.2, Sy/S = 100, 1/u = 5.601183624: ${j}`); // antes 1.3e-2
  for(const [rB,g] of [[0.001,1e4],[0.2,100],[1,10],[3,1],[3,1e4]]){ j=salto(u=>C.Wb(u,rB,g),3,1e-14); assert.ok(j<1e-10,`u = 3, r/B = ${rB}, Sy/S = ${g}: ${j}`); }
});

test('Wb y WbB suaves: indicador de saltos en un barrido fino de ln u',()=>{
  // |Δ³_h − Δ³_2h/8| de ln W: O(h⁴) si la función es suave; un salto δ deja un pico ~δ
  const ind=(F,u0,u1,h)=>{ const v=[]; for(let l=Math.log(u0);l<=Math.log(u1);l+=h) v.push(Math.log(F(Math.exp(l))));
    let m=0; for(let i=6;i<v.length;i++) m=Math.max(m,Math.abs(v[i-3]-3*v[i-4]+3*v[i-5]-v[i-6]-(v[i]-3*v[i-2]+3*v[i-4]-v[i-6])/8)); return m; };
  for(const [rB,g] of [[0.2,100],[3,1]]){ const m=ind(u=>C.Wb(u,rB,g),1e-6,30,2e-3); assert.ok(m<1e-9,`Wb, r/B = ${rB}, Sy/S = ${g}: ${m}`); }
  for(const rB of [0.5,3]){ const m=ind(u=>C.WbB(u,rB),1e-4,1e4,2e-3); assert.ok(m<1e-9,`WbB, r/B = ${rB}: ${m}`); }
});

test('Wb y WbB: límites, casos extremos y NaN',()=>{
  near(C.Wb(1e-12,1,10),C.W(11e-12),1e-10,'tiempos largos: Theis con S + Sy');
  near(C.Wb(1e-300,1,10),C.W(1.1e-299),1e-14,'u muy pequeño, sin desbordes');
  near(C.WbB(1e-200,0.5),C.W(1e-200),1e-14,'curva B, u muy pequeño');
  near(C.WbB(1e12,0.5),2*C.K0(0.5),1e-9,'curva B: meseta 2·K0(r/B)');
  near(C.Wb(0.5,1e-200,10),C.W(0.5),1e-12,'r/B → 0 da Theis');
  assert.equal(C.Wb(0.5,0,10),C.W(0.5)); assert.equal(C.Wb(0.5,1,0),C.W(0.5)); assert.equal(C.WbB(0.5,0),C.W(0.5));
  assert.equal(C.Wb(0,1,10),Infinity); assert.equal(C.WbB(0,1),Infinity); assert.equal(C.Wb(800,1,10),0);
  for(const a of [[NaN,1,10],[1,NaN,10],[1,1,NaN],[-1,1,10]]) isNaN_(C.Wb(...a),`Wb(${a})`);
  isNaN_(C.WbB(NaN,1),'WbB(NaN, 1)'); isNaN_(C.WbB(1,NaN),'WbB(1, NaN)'); isNaN_(C.WbB(-1,1),'WbB(-1, 1)');
});
