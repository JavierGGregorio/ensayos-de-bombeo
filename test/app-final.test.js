// Verificación final de revision-metodos: casos que fallaban en la revisión antes de publicar (núcleo, datos grandes, estados
// inválidos, errores estándar, rehechos de Boulton, textos y presentación). Ejecutar con: node --test test/
const test=require('node:test');
const assert=require('node:assert/strict');
const {loadApp}=require('./helpers/load-app.js');

const A=loadApp(), C=A.Core;
const rel=(x,ref,tol,msg)=>assert.ok(Math.abs(x/ref-1)<=tol,`${msg||''} ${x} vs ${ref} (tolerancia relativa ${tol})`);
const ms=f=>{ const t=process.hrtime.bigint(); const v=f(); return [v,Number(process.hrtime.bigint()-t)/1e6]; };

test('núcleo: K0 complejo con formas absurdas sin cuelgues, W(u, r/L) con r/L diminuto y R² centrado con y constantes',()=>{
  // formas muy fuera del ábaco (solo desde un archivo editado a mano): la cantidad de trapecios de K0(z) crecía sin tope (2 s por
  // llamada, y más de 20 s con r/B = 10³²); la función es e^{-Re z}, que no se puede representar: 0
  for(const [f,a] of [['Wb',[1,1e14,1e28]],['WbB',[1e28,1e-170]],['WbB',[1e32,1e-170]]]){
    const [v,t]=ms(()=>C[f](...a)); assert.ok(v>=0&&v<1e-300,`${f}(${a}) = ${v}`); assert.ok(t<300,`${f}(${a}): ${t.toFixed(0)} ms`);
  }
  // r/L con (r/L)²/4 subnormal: referencias de mpmath por la simetría exacta 2·K0(β) − W(β²/(4u), β), con la W interior por cuadratura
  // de la integral que la define (50 cifras); antes, error relativo de 2,6e-5 y 2,9e-8
  for(const [u,b,v] of [[1e-200,1e-161,459.9398029339076],[1e-170,1e-160,390.86225014408623],[1e-320,1e-162,736.2500002259503]]) rel(C.Wh(u,b),v,1e-14,`Wh(${u}, ${b})`);
  // y = 0,1 repetido: la media redondeada dejaba TSS ≈ 1e-34 y R² centrado ≈ −1e31 (n = 3, 6, 7, 10) en vez de indefinido
  for(const n of [3,4,6,7,10]){
    const x=Array.from({length:n},(_,i)=>0.2+0.3*i), y=Array(n).fill(0.1);
    assert.ok(Number.isNaN(C.linfit(x,y,true).r2c),`recta por el origen, n = ${n}: ${C.linfit(x,y,true).r2c}`);
    const l=C.linfit(x,y); assert.equal(l.r2,1); assert.ok(Math.abs(l.a-0.1)<1e-15&&Math.abs(l.b)<1e-15);
  }
});

test('registradores de más de 120 000 filas: el dibujo, los resultados y la carga no desbordan la pila',()=>{
  // 130 000 lecturas de Theis (T = 500 m²/d, S = 2·10⁻⁴, r = 30 m, Q = 1000 m³/d, cada 1 s durante 36 h): Math.min(...arreglo) con
  // tantos valores lanzaba RangeError en ensureType, jacobDefault y los ejes (y la página no volvía a cargar si quedaban guardados)
  const rows=Array.from({length:130000},(_,i)=>{ const t=(i+1)/60; return [t.toFixed(4),C.sTheis(1000,500,2e-4,30,t/1440).toFixed(3)]; }), txt=rows.map(r=>r.join('\t')).join('\n');
  const s=A.st(); s.lang='es'; Object.assign(s.opt,{res:'s',fix:false,view:'data',deriv:true});
  for(const mk of ['theis','jacob']){
    const k=A.method(mk), ds=A.example(0); Object.assign(ds,{Q:'1000',Qu:'1',Tu:'1440',act:0}); ds.obs=[{name:'L',r:'30',txt,off:[],m:{}}];
    const o=k.draw(800,500), r=k.res(); assert.ok(o.svg.length>0&&r,mk);
    const T=+r.lines[0][1].replace(/ .*/,'').replace(',','.'); rel(T,500,0.01,mk+' T');
    if(mk==='theis') assert.equal(r.lines.find(l=>l[0]==='Puntos usados')[1],String(rows.filter(r=>+r[1]>0).length));
  }
});
