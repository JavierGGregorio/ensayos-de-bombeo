// Pruebas del pozo imagen (bordes) y de la inversa de W. Ejecutar con: node --test test/
// Las referencias se calcularon aparte con mpmath (40 dígitos): W = E1 y raíces de E1(u) = w.
const test=require('node:test');
const assert=require('node:assert/strict');
const C=require('../src/core.js');
const EX=require('../src/examples.js');

const near=(a,b,rel,msg)=>assert.ok(Math.abs(a-b)<=rel*Math.abs(b),`${msg}: ${a} vs ${b}`);

// Cuenta de K.imgdist.calc: recta de Jacob en el tramo (x = log t, t en d), sᵢ en t* y
// r′ = √(4T·t*·u′/S) con W(u′) = 4πT·|sᵢ|/Q; rlog es la forma logarítmica anterior
function imgdist(x,y,r,Q,ts,sObs){
  const l=C.linfit(x,y), T=Math.LN10*Q/(4*Math.PI*l.b), S=2.25*T*10**(-l.a/l.b)/(r*r);
  const si=sObs-(l.a+l.b*Math.log10(ts)), w=4*Math.PI*T*Math.abs(si)/Q;
  return {T,S,si,ri:Math.sqrt(4*T*ts*C.Winv(w)/S),rlog:Math.sqrt(2.25*T*ts/(S*Math.exp(w)))};
}

test('Winv invierte W(u) de Theis',()=>{
  const ref={1e-6:13.238295893062491,1e-3:6.3315393641361493,0.05:2.4678984885099744,0.5:0.55977359477616081,1:0.21938393439552027,5:0.0011482955912753258};
  for(const u in ref){ near(C.Winv(ref[u]),+u,1e-12,`Winv(W(${u}))`); near(C.Winv(C.W(+u)),+u,1e-12,`ida y vuelta en u = ${u}`); }
  near(C.Winv(0.2194),0.99995633106632472,1e-12,'W⁻¹(0,2194)');
  near(C.Winv(1.8229),0.10000264785339588,1e-12,'W⁻¹(1,8229)');
  near(C.Winv(4.0379),0.010000298742379521,1e-12,'W⁻¹(4,0379)');
  for(const w of [0,-1,NaN,undefined]) assert.ok(Number.isNaN(C.Winv(w)),`Winv(${w}) tiene que ser NaN`);
  near(Math.sqrt(4*500*0.1*C.Winv(C.W(0.5))/1e-4),1000,1e-9,'r′ con u′ = 0,5');
});

test('Pozo imagen: r′ con W completa en datos exactos de Theis + imagen (r′ = 1000 m)',()=>{
  // Q = 1000 m³/d, T = 500 m²/d, S = 1e-4, r = 20 m; tramo de Jacob con log t = −2,6 … −2,0 (t en d).
  // En t* = 0,1 y 0,05 d, u′ = 0,5 y 1: la forma logarítmica daba r′ = 807 y 677 m (barrera), 816 y 683 m (recarga).
  const x=[-2.6,-2.5,-2.4,-2.3,-2.2,-2.1,-2.0];
  const D={
    barrera:{s:[0.67860288879919485,0.71498996844131573,0.75143034878939837,0.7879136897298294,0.82443592054608894,0.86101347787052371,0.89771977966509363],
      ts:{0.1:[1.3528092354014609,1003.43816188004],0.05:[1.1883485645126499,1003.7668968564]}},
    recarga:{s:[0.67860288876462324,0.71498996586001964,0.75143026595484483,0.78791233184285785,0.82442287891334843,0.86093165873290829,0.89735426582612944],
      ts:{0.1:[1.1746277661595698,1019.92828699096],0.05:[1.1185164893246596,1022.15274135333]}}};
  for(const k in D) for(const ts in D[k].ts){
    const [sObs,ref]=D[k].ts[ts], c=imgdist(x,D[k].s,20,1000,+ts,sObs);
    near(c.ri,ref,1e-9,`${k}, t* = ${ts} d: la misma cuenta con mpmath`);
    near(c.ri,1000,0.025,`${k}, t* = ${ts} d: r′ con que se generaron los datos`);
    assert.ok(c.rlog<850,`${k}, t* = ${ts} d: la forma logarítmica tendría que quedarse corta (${c.rlog})`);
  }
});

test('Pozo imagen: ejemplo 15 con el tramo por defecto (datos generados con r′ = 159 m)',()=>{
  const o=EX['bar.time'][0].d.obs[0], Q=60*24, r=10, P=o.data.map(([t,s])=>({t,s}));
  const l0=Math.log10(P[0].t), sp=Math.log10(P[P.length-1].t)-l0, rg=[10**(l0+0.3*sp),10**(l0+0.55*sp)];
  const J=P.filter(p=>p.t>=rg[0]*0.99999&&p.t<=rg[1]*1.00001), x=J.map(p=>Math.log10(p.t)), y=J.map(p=>p.s);
  // t* = 40 d excluyendo la lectura de 40 d: t* pasa a la última lectura incluida (30 d)
  for(const [ts,last,ref] of [[40,40,160.970767711],[3,40,167.044645669],[1,40,167.955861151],[40,30,163.117401807]]){
    const on=P.filter(p=>p.t<=last), t=Math.min(ts,on[on.length-1].t), c=imgdist(x,y,r,Q,t,C.interpLog(on,t));
    near(c.T,527.243817797,1e-9,'T'); near(c.S,0.116398657295,1e-9,'S');
    near(c.ri,ref,1e-8,`t* = ${t} d: la misma cuenta con mpmath`);
    near(c.ri,159,0.06,`t* = ${t} d: r′ con que se generaron los datos`);
    if(ts===40&&last===40){
      // los dos avisos del tramo por defecto: u en su primer punto ≥ 0,01 y el pozo imagen ya inclina la recta al final
      near(r*r*c.S/(4*c.T*J[0].t),0.036794696,1e-6,'u en el primer punto del tramo');
      near(Math.exp(-c.ri*c.ri*c.S/(4*c.T*rg[1])),0.22456029,1e-6,'aporte del pozo imagen al final del tramo');
    }
  }
});
