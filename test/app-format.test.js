// Formato de números y textos que comparten todos los métodos: cifras significativas, leyenda de los métodos corregidos y
// tabla de datos del informe. Ejecutar con: node --test test/
const test=require('node:test');
const assert=require('node:assert/strict');
const {loadApp}=require('./helpers/load-app.js');

const A=loadApp();

test('sig: n cifras significativas también cuando el redondeo llega a la potencia de 10 siguiente',()=>{
  const s=A.st(); s.lang='es';
  const cases=[[9.9999,3,'10,0'],[0.0099999,3,'0,0100'],[99.9996,4,'100,0'],[999.6,3,'1000'],[-9.9999,3,'-10,0'],
    [9.995,3,'10,0'],[0.09995,3,'0,100'],[0.9995,3,'1,00'],[9.97,2,'10'],[480.2,3,'480'],[0.012345,3,'0,0123'],[1234.4,3,'1234'],
    [1,3,'1,00'],[0.1,2,'0,10'],[0,3,'0']];
  for(const [x,n,want] of cases) assert.equal(A.sig(x,n),want,`sig(${x}, ${n})`);
  assert.equal(A.sig(NaN),'—'); assert.equal(A.sig(Infinity),'—');
  s.lang='en'; assert.equal(A.sig(9.9999,3),'10.0'); assert.equal(A.sig(0.0099999,3),'0.0100');
  s.lang='pt'; assert.equal(A.sig(9.9999,3),'10,0');
  // barrido: nunca n + 1 cifras significativas, y el valor mostrado redondea al dado
  for(const lang of ['es','en','pt']){ s.lang=lang;
    for(let e=-6;e<=2;e++) for(const m of [1,1.5,2.4999,4.995,9.95,9.995,9.9995,9.99995]) for(const n of [2,3,4]){
      const x=m*10**e, t=A.sig(x,n), y=parseFloat(t.replace(',','.'));
      const dig=t.replace(/^-?0[.,]0*/,'').replace(/[.,]/,'').replace(/^-/,'');
      if(t.includes(',')||t.includes('.')) assert.ok(dig.length===n,`sig(${x}, ${n}) = ${t} (${lang})`);
      assert.ok(Math.abs(y-x)<=0.5*10**(Math.floor(Math.log10(Math.abs(y)))-n+1)*(1+1e-9),`sig(${x}, ${n}) = ${t} (${lang})`);
    }
  }
});

test('leyenda de la derivada: s′ en los métodos corregidos con D, s en los demás',()=>{
  const s=A.st(); s.lang='es'; s.opt.deriv=true;
  for(const view of ['abaco','data']){
    s.opt.view=view;
    let k=A.method('theisL'), ds=A.example(0); ds.D='15';
    let svg=k.draw(800,500).svg;
    assert.ok(svg.includes('descenso corregido s′')&&svg.includes('derivada ds′/d ln t'),'theisL '+view);
    ds.D='';
    svg=k.draw(800,500).svg;
    assert.ok(svg.includes('>descenso<')&&svg.includes('derivada ds/d ln t')&&!svg.includes('s′/d'),'theisL sin D '+view);
    k=A.method('theis'); A.example(0);
    svg=k.draw(800,500).svg;
    assert.ok(svg.includes('derivada ds/d ln t')&&!svg.includes('corregido'),'theis '+view);
  }
  let k=A.method('jacobL'), ds=A.example(0); ds.D='15';
  assert.ok(k.draw(800,500).svg.includes('derivada ds′/d ln t'),'jacobL');
  s.lang='en'; assert.ok(k.draw(800,500).svg.includes('corrected drawdown s′'),'jacobL en');
  s.lang='es'; s.opt.deriv=false;
});

test('informe: la tabla de Thiem-Dupuit no marca como usados los descensos s ≥ H₀',()=>{
  const s=A.st(); s.lang='es';
  const k=A.method('dupuit'), ds=A.example(0);
  let rows=A.dataRows().r;
  assert.ok(rows.length>2&&rows.every(r=>r[2]===true),'con H₀ = 22 m se usan todos');
  ds.D='0,5';
  rows=A.dataRows().r;
  const P=A.distPts(ds);
  P.forEach((p,i)=>assert.equal(rows[i][2],p.on&&p.s<0.5,`r = ${p.r} m, s = ${p.s} m`));
  assert.ok(rows.some(r=>r[2]===false)&&rows.some(r=>r[2]===true));
  assert.ok(k.res(),'el ajuste sigue con los puntos s < H₀');
  // Thiem no tiene H₀: la tabla marca solo lo que excluyó el usuario
  A.method('thiem'); const d2=A.example(0); d2.off=[0];
  const P2=A.distPts(d2);
  A.dataRows().r.forEach((r,i)=>assert.equal(r[2],P2[i].on,'thiem fila '+i));
  assert.equal(A.dataRows().r[0][2],false);
});

test('recta por el origen: con todos los y iguales y error, el R² centrado no se define',()=>{
  const l=A.Core.linfit([1,2,3],[0.5,0.5,0.5],true);
  assert.ok(Number.isNaN(l.r2c)&&l.rms>0);
  const e=A.Core.linfit([1,2,3],[2,4,6],true);
  assert.equal(e.r2c,1); assert.ok(Math.abs(e.b-2)<1e-15&&e.rms<1e-15);
  const z=A.Core.linfit([1,2,3],[0,0,0],true);
  assert.equal(z.r2c,1); assert.equal(z.rms,0);
});

test('S no determinado: el subtítulo del ábaco y el cálculo coinciden con los resultados',()=>{
  const s=A.st(); s.lang='es'; s.opt.view='abaco'; s.opt.res='s'; s.opt.fix=false;
  // Theis sin drenaje diferido (T 480 m²/d, S 1,13·10⁻⁴, r 30 m, ±3 mm) ajustado con Boulton: r/B queda en la cota superior y los
  // datos solo fijan S + Sy, así que S se da como '—' (aviso k.bS)
  const t=[0.5,1,1.5,2,3,4,5,7,10,15,20,30,45,60,90,120,180,240,360,480,720];
  const d=[0.189,0.273,0.322,0.355,0.410,0.445,0.472,0.517,0.560,0.618,0.654,0.706,0.758,0.797,0.847,0.884,0.942,0.978,1.030,1.070,1.120];
  let k=A.method('boulton'), ds=A.example(0), o=A.obsOf(ds);
  Object.assign(ds,{Q:'9,12',Qu:'86.4',Tu:'1440'}); Object.assign(o,{r:'30',txt:t.map((x,i)=>x+'\t'+String(d[i]).replace('.',',')).join('\n'),m:{},off:[]});
  let svg=k.draw(800,500).svg, r=k.res();
  assert.equal(r.cells[1][1],'—');
  assert.ok(r.calc.includes('S + Sy'),'aviso k.bS');
  const lab=(svg.match(/<text[^>]*>([^<]*S = [^<]*)<\/text>/)||[])[1];
  assert.ok(lab&&lab.includes('S = —')&&!/S = \d/.test(lab),'subtítulo: '+lab);
  assert.ok(lab.includes('Sy = '+r.cells[2][1]),'Sy del subtítulo como en los resultados: '+lab+' / '+r.cells[2][1]);
  assert.ok(!/S = 4·T·t·u \/ r² = [^<]*<b>/.test(r.calc)&&r.calc.includes('(no determinado)'));
  assert.ok(r.calcT[1].endsWith('(no determinado)'),r.calcT[1]);
  // Theis con el mismo descenso en todas las lecturas: B en su cota, S '—' también en el subtítulo
  k=A.method('theis'); ds=A.example(0); o=A.obsOf(ds);
  Object.assign(ds,{Q:'1000',Qu:'1',Tu:'1440'}); Object.assign(o,{r:'30',txt:'1\t0,5\n2\t0,5\n5\t0,5\n10\t0,5\n20\t0,5',m:{},off:[]});
  svg=k.draw(800,500).svg; r=k.res();
  assert.equal(r.cells[1][1],'—');
  assert.ok(/S = —<\/text>/.test(svg),'subtítulo de Theis');
  // con un ajuste que determina S, el subtítulo da el mismo S que los resultados
  for(const mk of ['theis','walton','boulton']){
    k=A.method(mk); A.example(0); svg=k.draw(800,500).svg; r=k.res();
    assert.ok(svg.includes('S = '+r.cells[1][1]+(mk==='boulton'?' · Sy = '+r.cells[2][1]:'')),mk);
    assert.ok(/<b>[^<]*<\/b><\/p>/.test(r.calc)&&!r.calc.includes('(no determinado)'),mk);
  }
});
