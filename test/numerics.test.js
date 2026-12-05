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

test('sHantush y sDeGlee: descensos dimensionales frente a mpmath (quad de la integral de Hantush y besselk, 50 dígitos)',()=>{
  // s = Q/(4πT)·W(r²S/(4Tt), r/L) con argumentos (Q, T, S, L, r, t) y s = Q/(2πT)·K0(r/L) con (Q, T, L, r); m, d, m³/d y m²/d
  for(const [a,v] of [[[761,1800,1.5e-3,900,90,0.1],0.11404447013997074],[[761,1800,1.5e-3,900,90,10],0.1633106129571986],[[1000,500,1e-4,50,20,0.01],0.35476564194336762],
    [[1000,500,1e-4,2000,5,1e-4],0.60751901304549185],[[432,250,2e-4,120,300,3],0.017146807974472085]]) near(C.sHantush(...a),v,1e-12,`sHantush(${a})`);
  for(const [a,v] of [[[720,349,188,10],1.0023161158705711],[[720,349,188,300],0.062050769872435147],[[1000,500,1e3,0.5],2.4563447177611832],[[761,2000,1000,50],0.18859320396934194]])
    near(C.sDeGlee(...a),v,1e-14,`sDeGlee(${a})`);
  // régimen permanente: W(u → 0, r/L) = 2·K0(r/L), así que Hantush a tiempo muy largo da De Glee
  near(C.sHantush(761,1800,1.5e-3,900,90,1e9),C.sDeGlee(761,1800,900,90),1e-12,'Hantush a tiempo largo = De Glee');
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

test('Wb y WbB con u subnormal: límites de Theis en vez de NaN (mpmath invertlaplace por Talbot, 60 dígitos)',()=>{
  // antes: NaN en el primer caso, 705,86 en el segundo (aD = (r/B)²/(Sy/S) < u: Theis con S) y 724,72 en el tercero (meseta 2·K0(r/B))
  near(C.Wb(4.5887745510793e-311,1.6349639451613115e-133,3.173152026856332e-43),714.00313525015601,1e-12,'Wb, forma absurda');
  near(C.Wb(1e-310,1e-160,1),713.22416316322763,1e-12,'Wb con aD < u');
  near(C.WbB(1e-310,1e-160),737.05909278943644,1e-12,'WbB con (r/B)² < u');
  near(C.Wb(1e-310,0.2,100),708.60904264641137,1e-12,'Wb con u subnormal en el dominio de la aplicación');
  near(C.WbB(1e-310,0.2),713.22416316325263,1e-12,'WbB con u subnormal en el dominio de la aplicación');
});

test('Wb y WbB con u diminuto: |q| sin subdesborde en Talbot e inversión exacta de argumento pequeño para u < 1e-300 (mpmath, Talbot a 60 dígitos)',()=>{
  // 1e-300 ≤ u ≲ 1e-158: qr² + qi² se anulaba en Talbot (antes: de −1,3 % a −3,3 %)
  for(const [u,rB,g,v] of [[1e-200,1e-100,1e4,459.7046018757368],[1e-170,1e-85,1e3,390.6270750042686],[1e-250,1e-120,1e2,570.4539370667686],
    [1e-180,1e-95,1,413.8881010740017],[1.0000001e-300,1e-150,1e4,689.9631110972607]]) near(C.Wb(u,rB,g),v,1e-10,`Wb(${u}, ${rB}, ${g})`);
  for(const [u,rB,v] of [[1e-200,1e-100,460.9840855683513],[1e-180,1e-95,437.7230307002105],[1e-160,1e-82,377.8558432821841],[1e-250,1e-130,598.9039872097937]])
    near(C.WbB(u,rB),v,1e-10,`WbB(${u}, ${rB})`);
  // u < 1e-300: la meseta 2·K0(r/B) con aD ≤ u < (r/B)² y las transiciones (antes: Theis con S, +1,6 % y +1,9 % en los dos primeros; hasta 5,5e-3 en el resto)
  for(const [u,rB,g,v] of [[1e-305,1e-150,1e6,691.0322345435338],[1e-310,1e-152,1e10,700.2177563012505],[1e-302,1e-150,1e4,691.0097893728973],
    [1e-303,1e-151,1e2,695.6033471453042],[5e-301,1e-150,1e4,690.4476279876463],[9.99e-301,1e-150,1e4,689.9638902736506],[1e-306,1e-155,1,704.0137977917452],
    [2e-308,1e-151,1e4,698.7154057071225]]) near(C.Wb(u,rB,g),v,1e-13,`Wb(${u}, ${rB}, ${g})`);
  for(const [u,rB,v] of [[1e-305,10**-152.5,702.7555203327262],[1e-305,1e-152,701.7361526161527],[1e-305,1e-153,704.8477461014976],[5e-301,1e-150,691.4512330086483],
    [1e-310,1e-155,714.2684457976964],[1e-302,1e-152,700.2202297398744]]) near(C.WbB(u,rB),v,1e-13,`WbB(${u}, ${rB})`);
  // Sy/S = ∞ es Hantush: W(u, β) = 2·K0(β) − E1(β²/4u), con β²/4y < 1e-300 en la integral que queda (besselk y e1 de mpmath; antes: Theis con S)
  for(const [u,rB,v] of [[1e-305,1e-150,691.00739092953053],[1e-301,1e-150,690.98247601166026],[1e-310,1e-155,712.98895922502725]])
    near(C.Wb(u,rB,Infinity),v,1e-13,`Wb(${u}, ${rB}, ∞)`);
  // sin salto en u = 1e-300, donde empieza Talbot
  for(const [rB,g] of [[1e-150,1e4],[1e-149,10],[1e-151,1],[1e-150,0.1]]){ const j=Math.abs(C.Wb(1e-300*(1-1e-12),rB,g)/C.Wb(1e-300,rB,g)-1); assert.ok(j<1e-11,`Wb en u = 1e-300, r/B = ${rB}, Sy/S = ${g}: ${j}`); }
  for(const rB of [1e-150,1e-152]){ const j=Math.abs(C.WbB(1e-300*(1-1e-12),rB)/C.WbB(1e-300,rB)-1); assert.ok(j<1e-11,`WbB en u = 1e-300, r/B = ${rB}: ${j}`); }
});

/* ---------- Levenberg-Marquardt con cotas y covarianza ---------- */

// Búsqueda inicial en malla de B con A óptimo en forma cerrada (como initType en app.js)
function inicio(f,P,sh){
  let best=null; const t0=Math.log10(Math.min(...P.map(p=>p.t))), t1=Math.log10(Math.max(...P.map(p=>p.t)));
  for(let lb=t0-4;lb<=t1+1;lb+=0.1){
    const B=10**lb, w=P.map(p=>f(B/p.t,sh)); let sw=0,ww=0; P.forEach((p,i)=>{ sw+=p.s*w[i]; ww+=w[i]*w[i]; }); if(!(ww>0)) continue;
    const A=sw/ww; let e=0; P.forEach((p,i)=>{ e+=(Math.log(p.s)-Math.log(Math.max(A*w[i],1e-12)))**2; }); if(!best||e<best.e) best={A,B,e};
  }
  return best;
}

test('lm con cotas: Walton sobre datos exactos de Theis acaba en r/L = 0.001 (cota) sin agotar las iteraciones',()=>{
  const Q=1000, r=30, T=500, S=1e-4, A=Q/(4*Math.PI*T), B=r*r*S/(4*T), P=[];
  for(let i=0;i<30;i++){ const t=10**(-3.5+3.5*i/29); P.push({t,s:A*C.W(B/t)}); }
  const g=inicio(C.TYPE.walton.f,P,[0.1]), f=C.fitType('walton',P,g.A,g.B,[0.1],'s',false);
  const sse=P.reduce((a,p)=>a+(p.s-f.A*C.Wh(f.B/p.t,f.sh[0]))**2,0);
  near(f.sh[0],0.001,1e-12,'r/L'); assert.deepEqual(f.bnd,[false,false,true]); assert.equal(f.capped,false);
  assert.ok(f.it<=30,`iteraciones: ${f.it}`); // antes: 150 (el máximo), con SSE = 6.64e-7
  assert.ok(sse<5.9e-7,`SSE = ${sse}`);
  assert.equal(f.se[2],0); assert.deepEqual(f.cov[2],[0,0,0]); assert.ok(f.se[0]>0&&f.se[1]>0&&f.seS>0);
});

test('lm con cotas: Boulton sintético recupera r/B = 1 y Sy/S = 10 partiendo de r/B = 0.2 y Sy/S = 100',()=>{
  const Q=1000, r=20, T=500, S=1e-3, A=Q/(4*Math.PI*T), B=r*r*S/(4*T), P=[];
  for(let i=0;i<30;i++){ const t=B*10**(-0.5+5.5*i/29); P.push({t,s:A*C.Wb(B/t,1,10)}); }
  const g=inicio(C.TYPE.boulton.f,P,[0.2,100]), f=C.fitType('boulton',P,g.A,g.B,[0.2,100],'log',false);
  near(f.sh[0],1,1e-6,'r/B'); near(f.sh[1],10,1e-6,'Sy/S'); near(f.A,A,1e-6,'A'); near(f.B,B,1e-6,'B'); // antes: r/B y Sy/S en sus cotas
  assert.deepEqual(f.bnd,[false,false,false,false]); assert.equal(f.capped,false);
});

test('lm con cotas: no fija en su cota un parámetro cuyo gradiente apunta hacia dentro (óptimos exactos de mínimos cuadrados acotados)',()=>{
  // Modelos lineales con el óptimo exacto en racionales (enumeración de caras con sympy; coincide con scipy lsq_linear, BVLS)
  // y su gradiente dSSE/dp. 1) p1, p2 ≥ 0 desde p = 0: el paso de Newton saca a los dos, pero el gradiente solo a p2; antes se
  // fijaban ambos y lm paraba (capped = false) en un punto no KKT con SSE = 56.357. 2) El mismo problema reflejado (p1, p2 ≤ 0:
  // cotas superiores). 3) Cotas de dos lados y arranque en una esquina: antes p2 se quedaba en su cota superior (SSE = 70.615).
  const cs=[
    {X:[[1,-2,3],[3,-1,-1],[0,3,-2],[0,-1,1],[2,2,-1]],y:[-5,0,-4,0,4],lo:[-Infinity,0,0],hi:[Infinity,Infinity,Infinity],p0:[0,0,0],
      p:[63/265,87/265,0],e:14394/265,g:[0,0,3142/265],b:[false,false,true]},
    {X:[[1,2,-3],[3,1,1],[0,-3,2],[0,1,-1],[2,-2,1]],y:[-5,0,-4,0,4],lo:[-Infinity,-Infinity,-Infinity],hi:[Infinity,0,0],p0:[0,0,0],
      p:[63/265,-87/265,0],e:14394/265,g:[0,0,-3142/265],b:[false,false,true]},
    {X:[[3,3,-1],[-2,2,2],[-1,3,3],[-1,2,0],[-1,3,3],[-1,3,0],[3,3,3]],y:[-3,4,-4,-3,2,1,5],lo:[0,0,-1],hi:[2,2,1],p0:[2,0,1],
      p:[3/17,0,11/17],e:1134/17,g:[0,464/17,0],b:[false,true,false]}];
  cs.forEach((c,k)=>{
    const res=p=>c.y.map((v,i)=>v-c.X[i].reduce((a,x,j)=>a+x*p[j],0)), f=C.lm(res,c.p0,{lo:c.lo,hi:c.hi}), r=res(f.p);
    near(f.sse,c.e,1e-12,`caso ${k+1}: SSE`); assert.deepEqual(f.bnd,c.b,`caso ${k+1}: bnd`); assert.equal(f.capped,false);
    c.p.forEach((v,j)=>{
      assert.ok(Math.abs(f.p[j]-v)<1e-8,`caso ${k+1}: p${j} = ${f.p[j]} (exacto ${v})`);
      const g=-2*c.X.reduce((a,row,i)=>a+row[j]*r[i],0); assert.ok(Math.abs(g-c.g[j])<1e-6,`caso ${k+1}: dSSE/dp${j} = ${g} (exacto ${c.g[j]})`);
    });
  });
});

test('lm: covarianza = s²·(JᵀJ)⁻¹ con J por diferencias centradas, y error estándar de ln S (ejemplo 1, P30)',()=>{
  const d=EX['conf.time'][0].d, o=d.obs[0], Q=d.Q*d.Qu, r=o.r, pts=o.data.map(([t,s])=>({t:t/1440,s}));
  const f=C.fitType('theis',pts,Q/(4*Math.PI*500),r*r*1e-4/(4*500),[],'s',false);
  near(Q/(4*Math.PI*f.A),480.450,1e-5,'T'); near(f.B*Q/(Math.PI*f.A*r*r),1.12502e-4,1e-5,'S');
  const res=p=>pts.map(q=>q.s-Math.exp(p[0])*C.W(Math.exp(p[1])/q.t)), p=[Math.log(f.A),Math.log(f.B)], r0=res(p), m=pts.length, h=1e-5;
  const J=r0.map(()=>[0,0]);
  for(let j=0;j<2;j++){ const a=p.slice(), b=p.slice(); a[j]+=h; b[j]-=h; const ra=res(a), rb=res(b); for(let i=0;i<m;i++) J[i][j]=(ra[i]-rb[i])/(2*h); }
  let a=0, b=0, c=0; for(const [x,y] of J){ a+=x*x; b+=x*y; c+=y*y; }
  const s2=r0.reduce((s,v)=>s+v*v,0)/(m-2), det=a*c-b*b, cov=[[s2*c/det,-s2*b/det],[-s2*b/det,s2*a/det]];
  for(let i=0;i<2;i++) for(let j=0;j<2;j++) near(f.cov[i][j],cov[i][j],1e-4,`cov[${i}][${j}]`);
  near(f.se[0],0.02074,5e-4,'se(ln A)'); near(f.se[1],0.1167,5e-4,'se(ln B)'); near(f.cov[0][1],2.237e-3,5e-4,'cov(ln A, ln B)');
  near(f.seS,Math.sqrt(cov[0][0]+cov[1][1]-2*cov[0][1]),1e-4,'se(ln S)'); near(f.seS,0.09782,5e-4,'se(ln S)');
  assert.deepEqual(f.bnd,[false,false]); assert.equal(f.capped,false);
});

test('lm: covarianza exacta de mínimos cuadrados en un modelo lineal, también con un parámetro en su cota',()=>{
  const x=[], y=[]; for(let i=0;i<12;i++){ x.push(i/2); y.push(1+0.25*i+0.1*Math.sin(3*i)); }
  const res=p=>x.map((v,i)=>y[i]-p[0]-p[1]*v), m=x.length, l=C.linfit(x,y), f=C.lm(res,[0,0]);
  near(f.p[0],l.a,1e-8,'a'); near(f.p[1],l.b,1e-8,'b');
  let sx=0, sxx=0; for(const v of x){ sx+=v; sxx+=v*v; }
  const s2=f.sse/(m-2), det=m*sxx-sx*sx;
  near(f.cov[0][0],s2*sxx/det,1e-8,'var(a)'); near(f.cov[1][1],s2*m/det,1e-8,'var(b)'); near(f.cov[0][1],-s2*sx/det,1e-8,'cov(a, b)');
  assert.deepEqual(f.bnd,[false,false]); assert.equal(f.capped,false);
  // pendiente acotada por debajo de la óptima: queda en la cota y solo se estima a (s² con m − 1 grados de libertad)
  const g=C.lm(res,[0,0],{lo:[-Infinity,-Infinity],hi:[Infinity,0.3]}), a=y.reduce((s,v,i)=>s+v-0.3*x[i],0)/m;
  assert.equal(g.p[1],0.3); assert.deepEqual(g.bnd,[false,true]); near(g.p[0],a,1e-8,'a con b = 0.3');
  near(g.cov[0][0],g.sse/(m-1)/m,1e-8,'var(a) con b en la cota'); assert.deepEqual([g.cov[0][1],g.cov[1][0],g.cov[1][1],g.se[1]],[0,0,0,0]);
  const k=C.lm(res,[0,0],{iter:1}); assert.equal(k.capped,true); assert.equal(k.it,1);
});

/* ---------- De Glee ---------- */

test('De Glee: si los descensos crecen con r, L se queda en su cota superior (1e6·r máx.) en vez de desbordar',()=>{
  const P=[[10,0.06],[30,0.15],[90,0.3],[200,0.5]].map(([r,s])=>({r,s}));
  for(const mode of ['s','log']){
    const f=C.fitDeGlee(P,0.1,2000,mode); // antes: L = 1.8e308
    near(f.L,2e8,1e-12,`L (${mode})`); assert.deepEqual(f.bnd,[false,true]); assert.equal(f.capped,false);
    assert.ok(f.A>0&&isFinite(f.A)&&isFinite(f.rms),`A = ${f.A}, rms = ${f.rms}`); assert.equal(f.se[1],0);
  }
});

test('De Glee: el ejemplo 5 queda en el interior (sin cotas activas)',()=>{
  const d=EX['leaky.dist'][1].d, f=C.fitDeGlee(d.data.map(([r,s])=>({r,s})),720/(2*Math.PI*300),200,'s');
  // L = 188,1355 m es un valor de regresión (el resultado actual del ajuste, no una referencia independiente); lo que se prueba es bnd y se
  near(f.L,188.1355,1e-6,'L (valor de regresión)'); assert.deepEqual(f.bnd,[false,false]); assert.ok(f.se.every(v=>v>0),`se = ${f.se}`);
});

/* ---------- Regresión lineal ---------- */

test('linfit: R² centrado (r2c) junto al R² sin centrar en las rectas por el origen (ejemplos 9 a 11)',()=>{
  const ref={r1:[0.9963,0.9813],r2:[0.9940,0.7548],r3:[0.9741,0.9243]};
  for(const ex of EX['rec']){
    const d=ex.d, x=d.data.map(p=>Math.log10((d.tp+p[0])/p[0])), y=d.data.map(p=>p[1]), o=C.linfit(x,y,true), f=C.linfit(x,y,false);
    near(o.r2,ref[ex.id][0],1e-4,`${ex.id}: R² sin centrar`); near(o.r2c,ref[ex.id][1],1e-4,`${ex.id}: R² centrado`);
    assert.equal(f.r2c,f.r2); assert.ok(o.r2c<=f.r2,`${ex.id}: la recta libre no puede ajustar peor`);
  }
});

test('linfit con sumas centradas: igual que la fórmula con sumas brutas en datos normales y exacta con x desplazadas',()=>{
  const d=EX['rec'][0].d, x=d.data.map(p=>Math.log10((d.tp+p[0])/p[0])), y=d.data.map(p=>p[1]), n=x.length, l=C.linfit(x,y);
  let sx=0, sy=0, sxx=0, sxy=0; for(let i=0;i<n;i++){ sx+=x[i]; sy+=y[i]; sxx+=x[i]*x[i]; sxy+=x[i]*y[i]; }
  const b=(n*sxy-sx*sy)/(n*sxx-sx*sx); near(l.b,b,1e-12,'pendiente'); near(l.a,(sy-b*sx)/n,1e-12,'ordenada');
  const X=[], Y=[]; for(let i=0;i<20;i++){ X.push(1e8+i); Y.push(2+3*i+(i%3-1)*0.01); }
  const s=C.linfit(X,Y), c=C.linfit(X.map(v=>v-1e8),Y); // sumas brutas: pendiente 3.117 en vez de 3.00005
  near(s.b,c.b,1e-12,'pendiente con x ≈ 1e8'); near(s.r2,c.r2,1e-12,'R² con x ≈ 1e8'); near(s.a+s.b*1e8,c.a,1e-7,'recta en x = 1e8');
});
