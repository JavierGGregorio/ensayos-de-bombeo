// Rectas de ajuste con logaritmo natural (por omisión) o decimal: mismos T, S, R y r′; cambian la pendiente mostrada, las ecuaciones y
// las cuentas. También: R² en gráfico e informe, eje de descensos por omisión y lámina en negro y grises.
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('fs'), path=require('path');
const {loadApp}=require('./helpers/load-app.js');

const A=loadApp();
const LINE=['jacob','jacobL','imgdist','thiem','jdist','hj','dupuit','recline'];
const run=(mk,lg,e=0)=>{ const s=A.st(); s.lang='es'; s.opt.lg=lg; s.opt.view='abaco'; const k=A.method(mk); A.example(e); const d=k.draw(800,500), r=k.res(); return {d,r,eq:A.methodHTML(mk)}; };

test('por omisión: logaritmo natural, descensos hacia arriba y tema automático',()=>{
  const o=A.fresh('es').opt;
  assert.equal(o.lg,'ln'); assert.equal(o.inv,false); assert.equal(o.theme,'auto');
});

test('ln y log10 dan los mismos resultados; con ln no aparece 2,3026 ni log, y la pendiente es la de log10 dividida por ln 10',()=>{
  const num=x=>+String(x).replace(/<[^>]*>.*$/,'').replace(',','.');
  for(const mk of LINE) for(let e=0;e<A.EXAMPLES[A.METHODS[mk].ds].length;e++){
    const a=run(mk,'ln',e), b=run(mk,'10',e); if(!a.r||!b.r){ assert.equal(!!a.r,!!b.r,mk); continue; }
    assert.deepEqual(a.r.cells,b.r.cells,`${mk} ${e+1}: resultados`);
    const ta=a.r.calc+a.r.calcT.join(' ')+a.eq, tb=b.r.calc+b.r.calcT.join(' ')+b.eq;
    assert.ok(!/2,3026|2,303|log|10\^/.test(ta.replace(/logar[ií]tm\w+/g,'')),`${mk} ${e+1}: ln sin constantes de log10: ${(ta.replace(/logar[ií]tm\w+/g,'').match(/.{30}(2,3026|2,303|log|10\^).{20}/)||[])[0]}`);
    if(mk!=='dupuit'&&mk!=='imgdist') assert.match(tb,/2,3026/,`${mk}: log10 con su constante`);
    // pendiente de la recta ajustada: '·X' en las dos formas
    const sl=t=>num((t.match(/([\d,]+)·X/)||[])[1]);
    if(mk!=='dupuit'&&mk!=='recline') assert.ok(Math.abs(sl(tb)/sl(ta)-Math.LN10)<2e-3,`${mk} ${e+1}: ${sl(tb)} / ${sl(ta)}`);
  }
});

test('cuentas con ln: T = Q/(4π·b) sale de los números mostrados',()=>{
  const {r}=run('jacob','ln');
  const m=r.calcT[0].match(/^T = Q\/\(4·pi·b\) = ([\d,]+)\/\(4·pi·([\d,]+)\) = ([\d,]+) m²\/d$/); assert.ok(m,r.calcT[0]);
  const n=x=>+x.replace(',','.'); assert.ok(Math.abs(n(m[1])/(4*Math.PI*n(m[2]))/n(m[3])-1)<5e-3,r.calcT[0]);
  assert.match(r.calc,/por unidad de logaritmo natural/); assert.match(r.calc,/X = ln t/);
  assert.match(run('jacob','10').r.calc,/por ciclo logarítmico/);
});

test('R² sobre la recta y en el informe de todos los ajustes de rectas',()=>{
  for(const mk of [...LINE,'hb']){
    const {d:d1,r}=run(mk,'ln'), d=mk==='hb'?A.K[A.METHODS.hb.kind].draw2(800,300):d1; // en el escalonado la recta está en el segundo gráfico
    assert.match(d.svg,/R² = \d[,.]\d{4}/,`${mk}: gráfico`);
    assert.ok(r.lines.some(l=>l[0]==='R²'&&/^\d[,.]\d{4}$/.test(l[1])),`${mk}: informe`);
    if(mk!=='imgdist') assert.match(d.svg,/class="cv ln"/,`${mk}: recta de ajuste marcada`); else assert.match(d.svg,/class="cd ln"/);
  }
  assert.doesNotMatch(run('theis','ln').d.svg,/class="cv ln"/); // las curvas tipo no son rectas de ajuste
});

test('estado guardado sin la opción de logaritmo: pasa a ln y a descensos hacia arriba; uno nuevo conserva lo elegido',()=>{
  const src=fs.readFileSync(path.join(__dirname,'..','src','app.js'),'utf8');
  assert.match(src,/if\(!j\.opt\|\|j\.opt\.lg===undefined\) st\.opt\.inv=false;/);
});

test('lámina PDF: paleta sin color, sin barras de selección, recta punteada y sin la leyenda de los ábacos',()=>{
  const src=fs.readFileSync(path.join(__dirname,'..','src','app.js'),'utf8');
  const pal=src.match(/const PALBW=(\{[^}]+\})/)[1];
  for(const c of pal.match(/#[0-9a-f]{6}/g)) assert.ok(c.slice(1,3)===c.slice(3,5)&&c.slice(3,5)===c.slice(5,7),`gris: ${c}`);
  assert.match(src,/\.hd,\.hg,\.hd2,\.hg2,\.rng\{display:none\}\.ln\{stroke:#000;[^}]*stroke-dasharray/);
  for(const t of A.I18N['rp.gen']) assert.doesNotMatch(t,/[ÁA]bacos|Type curves|Curvas-tipo/);
});
