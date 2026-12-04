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
