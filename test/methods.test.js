// Pruebas de los textos de los métodos y de las cotas que citan. Ejecutar con: node --test test/
const test=require('node:test');
const assert=require('node:assert/strict');
const C=require('../src/core.js');
const I18N=require('../src/i18n.js');

const near=(a,b,rel,msg)=>assert.ok(Math.abs(a-b)<=rel*Math.abs(b),`${msg}: ${a} vs ${b}`);
// Recta de Hantush-Jacob como en la interfaz: T = 2,303·Q/(2π·Δs), L = r₀/1,123, c = L²/T y r/L máximo con ese L
const hj=(r,s,Q)=>{ const l=C.linfit(r.map(Math.log10),s), T=Math.LN10*Q/(2*Math.PI*-l.b), L=10**(-l.a/l.b)/1.123; return {T,L,c:L*L/T,mx:Math.max(...r)/L}; };

test('Hantush-Jacob: sesgo de T, L y c con descensos exactos de De Glee, y cotas de los mensajes',()=>{
  // Q = 761 m³/d, T = 2000 m²/d, L = 1000 m (c = 500 d); s = Q/(2πT)·K₀(r/L) y resultados de referencia con scipy (k0, polyfit)
  const Q=761;
  // r/L de 0,005 a 0,05 (condición de Kruseman y de Ridder): c +0,89 %
  let f=hj([5,7.92447,12.5594,19.9054,31.5479,50],[0.3278809796,0.2999960127,0.2721152714,0.2442441436,0.216394652,0.188593204],Q);
  near(f.T,2002.0,5e-4,'T'); near(f.L,1004.95,5e-4,'L'); near(f.c,504.462,5e-4,'c'); assert.ok(f.mx<=0.05,'r/L '+f.mx);
  // r/L de 0,10 a 0,16: el descenso tiene error < 1 %, pero T +2,2 %, L +6,4 % y c +10,8 %
  f=hj([100,109.856,120.684,132.578,145.645,160],[0.1469795524,0.1413770427,0.135789635,0.1302197317,0.124670086,0.1191438447],Q);
  near(f.T,2044.85,5e-4,'T'); near(f.L,1064.38,5e-4,'L'); near(f.c,554.027,5e-4,'c'); assert.ok(f.mx>0.05&&f.mx<0.16,'r/L '+f.mx);
  // peor caso de cada nivel (dos puntos en el borde, según el r/L que se muestra): c +2,9 % con r/L ≤ 0,05; T +3,7 %, L +9,6 % y c +15,9 % con r/L < 0,16
  f=hj([49.6,50.3],[0.1890774382,0.1882325835],Q); near(f.c,514.551,5e-4,'c'); assert.ok(f.mx<=0.05&&f.c/500-1<0.03);
  f=hj([172.8,175.1],[0.1146392748,0.1138673398],Q); near(f.T,2074.6,5e-4,'T'); near(f.L,1096.39,5e-4,'L'); near(f.c,579.419,5e-4,'c');
  assert.ok(f.mx<0.16&&f.T/2000-1<0.04&&f.L/1000-1<0.10&&f.c/500-1<0.16);
  // los mensajes citan esas cotas en los tres idiomas
  for(const t of I18N['k.hjgood']) assert.match(t,/r\/L ≤ 0[,.]05.*~3 %/);
  for(const t of I18N['k.hjwarn']) assert.match(t,/1 %.*r\/L < 0[,.]16.*~10 %.*~16 %.*~4 %.*r\/L ≤ 0[,.]05/);
  for(const t of I18N['k.hjbad']) assert.match(t,/r\/L ≥ 0[,.]16/);
});

test('textos: condiciones de validez y rótulos de Thiem, Thiem-Dupuit, De Glee y Boulton',()=>{
  for(const t of I18N['y.leakyp']) assert.match(t,/L > 3D/);
  for(const t of I18N['y.boulton']) assert.match(t,/Sy ≫ S.*Sy\/S > 10/);
  for(const t of I18N['e.validB']) assert.match(t,/Sy ≫ S/);
  for(const t of I18N['k.bsplit']) assert.match(t,/Sy ≫ S.*Sy\/S/);
  for(const t of I18N['k.pairsr']) assert.match(t,/\{0\}.*r₁ = r₂/);
  for(const t of I18N['k.dup']) assert.match(t,/m²\{2\}/); // {2}: el Δ por ciclo, solo con logaritmo decimal
  // el descenso en el pozo de Thiem-Dupuit se calcula con el caudal del ensayo, no con el de diseño
  for(const t of I18N['r.swr']){ assert.match(t,/rw = \{0\} m/); assert.doesNotMatch(t,/diseño|design|projeto/); }
  // De Glee no tiene barras de tramo
  for(const t of I18N['h.abacoD']) assert.doesNotMatch(t,/barra|bar/);
});
