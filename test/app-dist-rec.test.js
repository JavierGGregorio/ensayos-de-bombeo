// Pruebas de la interfaz de los métodos de distancia, De Glee y recuperación, con app.js cargado por test/helpers/load-app.js y los
// eventos reales (toques sobre el gráfico, botones y campos de la barra lateral). Las referencias son independientes: ajustes con
// scipy (k0, exp1 y la función de Hantush por cuadratura), sumas exactas o datos exactos. Ejecutar con: node --test test/
const test=require('node:test');
const assert=require('node:assert/strict');
const path=require('path'), {spawnSync}=require('child_process');
const {loadApp}=require('./helpers/load-app.js');
const PDF=require('../src/pdf.js');

const A=loadApp(); A.els.plot.clientWidth=800; A.els.plot.clientHeight=500;
const near=(a,b,rel,msg)=>assert.ok(Math.abs(a-b)<=rel*Math.abs(b),`${msg}: ${a} vs ${b}`);
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const txt=h=>h.replace(/<[^>]+>/g,' ').replace(/\s+/g,' ').trim();
const tsv=rows=>rows.map(r=>r.map(v=>String(v).replace('.',',')).join('\t')).join('\n');
// toque sin arrastre sobre un punto del gráfico, botón de la barra lateral y cambio de un campo, por los manejadores de app.js
const tap=p=>{ A.fire('plot','pointerdown',{clientX:p.px,clientY:p.py,pointerId:1}); A.fire('plot','pointerup',{}); };
const click=act=>A.fire('side','click',{target:{closest:()=>({dataset:{act}})}});
const field=(k,value)=>A.fire('side','change',{target:{dataset:{k},value,tagName:'SELECT'}});
const setup=(mk,ex,opt={})=>{ const s=A.st(); s.lang='es'; Object.assign(s.opt,{res:'s',leaky:true,origin:true,view:'abaco'},opt); A.method(mk); const ds=A.example(ex); A.draw(); return ds; };
const cell=(r,lab)=>{ const c=r.cells.find(c=>c[0]===lab); return c&&txt(c[1]); };
const cnum=(r,lab)=>A.num(cell(r,lab).split(' ')[0]);

// Recuperación exacta de Theis (scipy exp1): Q = 1000 m³/d, T = 500 m²/d, S = S′ = 10⁻⁴, tp = 1440 min; t′ (min), s′ (m) a r = 30 m y 0,1 m
const THEIS30=[[1,1.147407252],[1.5,1.086277285],[2,1.042233249],[3,0.9795076792],[4,0.934683273],[5,0.8997909699],[7,0.8470459386],[10,0.7910492324],[15,0.727408146],[20,0.6823396473],[30,0.6190658647],[40,0.5744446766],[60,0.5121350332],[80,0.4684999137],[100,0.4350916865],[150,0.3756793229],[200,0.3348380781],[300,0.2797433283],[400,0.2428592271],[600,0.1947577764],[800,0.1638607326],[1000,0.1419598108]];
const WELL01=[[1,1.157548524],[1.5,1.093072],[2,1.04734119],[3,0.9829197658],[4,0.9372440078],[5,0.9018397942],[7,0.8485087125],[10,0.7920717642],[15,0.7280878579],[20,0.6828478225],[30,0.6194024343],[40,0.5746954321],[60,0.5122999969],[80,0.4686220168],[100,0.4351881043],[150,0.3757415835],[200,0.3348833511],[300,0.2797717765],[400,0.2428794039],[600,0.194769909],[800,0.1638690197],[1000,0.1419658971]];

test('De Glee: tocar un punto, excluirlo en Hantush-Jacob o cambiar el criterio rehace el ajuste automático; Incluir todos vuelve al original',()=>{
  // referencias: scipy (k0 + least_squares) sobre el ejemplo 4, Q = 761 m³/d; antes quedaba T = 1935, L = 845 como ajuste automático
  const ref={all:[1935.3684,844.8162],no400:[1958.6832,880.9201],log:[1901.6172,805.9596]};
  const chk=(lab,[T,L])=>{ const m=A.DS().m.deglee; near(761/(2*Math.PI*m.A),T,2e-4,lab+': T'); near(m.L,L,2e-4,lab+': L');
    const r=A.K.deglee.res(); near(cnum(r,'Transmisividad T'),T,2e-3,lab+': T en el panel'); assert.doesNotMatch(r.calc,/Ajuste manual/,lab); };
  setup('deglee',0); chk('6 puntos',ref.all);
  tap(A.K.deglee.draw(800,500).geo.picks[5]); assert.deepEqual(A.DS().off,[5]); chk('sin r = 400 m',ref.no400);
  assert.equal(cell(A.K.deglee.res(),'Puntos usados'),'5');
  click('inc'); assert.deepEqual(A.DS().off,[]); chk('Incluir todos',ref.all);
  // Hantush-Jacob comparte los datos: el punto que allí se excluye (como aconseja k.hjbad) también sale del ajuste de De Glee
  A.method('hj'); A.draw(); tap(A.K.dist.draw(800,500).geo.picks[5]); assert.deepEqual(A.DS().off,[5]);
  A.method('deglee'); A.draw(); chk('excluido en Hantush-Jacob',ref.no400);
  // el criterio logarítmico elegido en otro método
  click('inc'); A.method('theis'); A.draw(); A.fire('side','change',{target:{dataset:{o:'res'},value:'log',tagName:'SELECT'}});
  A.method('deglee'); A.draw(); chk('criterio log',ref.log);
  A.st().opt.res='s';
});

test('De Glee: si no se puede rehacer (menos de 3 puntos) el ajuste anterior queda como manual, y al incluir todos vuelve a ser automático',()=>{
  const ds=setup('deglee',0); ds.off=[2,3,4,5]; A.draw();
  let r=A.K.deglee.res(); assert.match(r.calc,/Ajuste manual/); assert.equal(cell(r,'Puntos usados'),'2');
  click('inc'); r=A.K.deglee.res(); assert.doesNotMatch(r.calc,/Ajuste manual/); near(761/(2*Math.PI*ds.m.deglee.A),1935.3684,2e-4,'T');
});

test('De Glee: con L en su cota superior T, L y c no se dan como resultado (tampoco en el rótulo del ábaco), y un ajuste sin converger se avisa',()=>{
  // descensos que crecen con r, y descensos planos: L queda en 10⁶·r máx. = 2·10⁸ m, donde K₀(r/L) ≈ ln(1,123·L/r) casi no varía y
  // T = Q/(2πA) depende de la cota (scipy, A óptimo con L fijo en 2·10⁷, 2·10⁸ y 2·10⁹ m: T = 6679, 7772 y 8869 m²/d; con los planos
  // 5309, 6232 y 7158). Antes se mostraban T = 7772 m²/d (6232 con descensos planos), y en el ábaco también L = 200000000 m y c = 5,1·10¹² d
  const lab=()=>(A.K.deglee.draw(800,500).svg.match(/T = [^<]*· L = [^<]*· c = [^<]*/)||[''])[0];
  for(const [data,T] of [[[[10,0.06],[30,0.15],[90,0.3],[200,0.5]],7772.41],[[[10,0.3],[30,0.3],[90,0.3],[200,0.3]],6232.49]]){
    const ds=setup('deglee',0); ds.txt=tsv(data); ds.m={}; A.draw();
    assert.deepEqual(ds.m.deglee.bnd,[false,true]); near(ds.m.deglee.L,2e8,1e-9,'L'); near(761/(2*Math.PI*ds.m.deglee.A),T,1e-5,'T con L en la cota');
    const r=A.K.deglee.res(); for(const k of ['Transmisividad T','Factor de goteo L','Resistencia c']) assert.equal(cell(r,k),'—',k);
    assert.doesNotMatch(r.calc,/class="eq"/); assert.match(r.calc,/<p class="bad">L queda en su cota superior .*así que T, L y c no quedan determinados/);
    assert.ok(r.calcT.some(l=>/^L queda en su cota superior/.test(l))); assert.match(r.calcT[0],/= —; L = —; c = L²\/T = —$/);
    // el rótulo del ábaco, que va en la figura principal del informe en PDF, dice lo mismo que el panel
    assert.equal(lab(),'T = — · L = — · c = —');
  }
  // el ejemplo 4 queda en el interior y sin avisos; si el ajuste guardado llegó al máximo de iteraciones, se avisa
  setup('deglee',0); let r=A.K.deglee.res(); assert.doesNotMatch(r.calc,/class="bad"/); assert.equal(cell(r,'Factor de goteo L'),'845 m');
  assert.equal(lab(),'T = 1935 m²/d · L = 845 m · c = 369 d');
  A.DS().m.deglee.capped=true; r=A.K.deglee.res(); assert.match(r.calc,/no convergió/); assert.ok(r.calcT.some(l=>/no convergió/.test(l)));
});

test('Curva de recuperación: cambiar Q, su unidad, la unidad de tiempo o los puntos excluidos rehace el ajuste',()=>{
  // referencias: scipy (least_squares con la función de Hantush por cuadratura) sobre el ejemplo 11 con goteo
  const chk=(lab,T,S,b)=>{ const m=A.DS().m.reccurve; near(m.T,T,1e-4,lab+': T'); near(m.S,S,1e-3,lab+': S'); near(m.b,b,1e-3,lab+': r/L');
    const r=A.K.reccurve.res(); near(cnum(r,'Transmisividad T'),T,2e-3,lab+': T en el panel'); near(A.num(cell(r,'Almacenamiento S')),S,5e-3,lab+': S en el panel'); };
  setup('reccurve',2); chk('ejemplo 11',798.5168,1.866278e-4,0.048481);
  field('Qu','86.4'); chk('Q en L/s',68991.85,1.612465e-2,0.048481); // antes seguían T = 799 m²/d y S = 1,87·10⁻⁴
  field('Qu','1'); field('Q','2000'); chk('Q = 2000 m³/d',1597.0335,3.732557e-4,0.048481);
  field('Q','1000'); field('Tu','86400'); chk('tiempos en s',798.5168,3.110464e-6,0.048481);
  field('Tu','1440'); chk('tiempos en min',798.5168,1.866278e-4,0.048481);
  // toques sobre los dos primeros puntos y luego Incluir todos (antes quedaban T = 802 m²/d y S = 1,45·10⁻⁴)
  tap(A.K.reccurve.draw(800,500).geo.picks[0]); tap(A.K.reccurve.draw(800,500).geo.picks[1]);
  assert.deepEqual(A.DS().off,[0,1]); chk('sin los puntos 0 y 1',802.2982,1.454395e-4,0.042532);
  click('inc'); chk('Incluir todos',798.5168,1.866278e-4,0.048481);
  // sin Q no queda el ajuste anterior en el panel
  field('Q',''); assert.equal(A.K.reccurve.res(),null); field('Q','1000');
});

test('Curva de recuperación: S o r/L en su cota, y S en el pozo de bombeo, se avisan en lugar de darse como resultado',()=>{
  // ejemplo 11 sin goteo: S termina en su cota e⁻²⁵ = 1,39·10⁻¹¹, que antes se mostraba como resultado
  let ds=setup('reccurve',2,{leaky:false}); assert.deepEqual(ds.m.reccurve.bnd,[false,true]); near(ds.m.reccurve.S,Math.exp(-25),1e-9,'S');
  let r=A.K.reccurve.res(); assert.equal(cell(r,'Almacenamiento S'),'—'); assert.match(r.calc,/<p class="bad">S queda en su cota/);
  assert.ok(r.calcT.some(l=>/^S queda en su cota/.test(l))); assert.match(r.calcT[0],/S = —/);
  // recuperación exacta de Theis a 30 m con goteo: r/L termina en 10⁻⁴ (antes L = 300000 m y c = 1,8·10⁸ d)
  ds=A.example(2); Object.assign(ds,{Q:'1000',Qu:'1',Tu:'1440',tp:'1440',r:'30',txt:tsv(THEIS30),off:[],m:{}}); A.st().opt.leaky=true; A.draw();
  near(ds.m.reccurve.T,500,1e-4,'T'); near(ds.m.reccurve.S,1e-4,2e-3,'S'); assert.equal(ds.m.reccurve.bnd[2],true);
  r=A.K.reccurve.res(); assert.equal(cell(r,'Factor de goteo L'),'—'); assert.equal(cell(r,'Resistencia c'),'—'); assert.match(r.calc,/r\/L queda en su cota inferior/);
  // sin goteo el ajuste de esos datos es exacto y no hay avisos
  A.st().opt.leaky=false; A.draw(); near(ds.m.reccurve.T,500,1e-6,'T'); near(ds.m.reccurve.S,1e-4,1e-5,'S'); assert.doesNotMatch(A.K.reccurve.res().calc,/class="bad"/);
  // pozo de bombeo (r = 0,1 m) con goteo: T sale bien, pero antes se daban S = 0,41 (real 10⁻⁴), L = 1000 m y c = 2001 d
  Object.assign(ds,{r:'0,1',txt:tsv(WELL01),m:{}}); A.st().opt.leaky=true; A.draw(); near(ds.m.reccurve.T,500,2e-3,'T');
  r=A.K.reccurve.res(); for(const k of ['Almacenamiento S','Factor de goteo L','Resistencia c']) assert.equal(cell(r,k),'—',k);
  assert.match(r.calc,/r &lt; 1 m \(pozo de bombeo\) la recuperación solo determina T/); near(cnum(r,'Transmisividad T'),500,2e-3,'T en el panel');
});

test('Recta de recuperación: el R² de la recta por (0, 0) es el centrado, comparable con el de la recta libre',()=>{
  for(let e=0;e<3;e++){
    setup('recline',e,{origin:true});
    // recta por el origen con sumas exactas: b = Σxy/Σx² y R² = 1 − RSS/TSS, con TSS respecto de la media
    const d=A.EXAMPLES.rec[e].d, x=d.data.map(p=>Math.log10((d.tp+p[0])/p[0])), y=d.data.map(p=>p[1]), my=y.reduce((a,v)=>a+v,0)/y.length;
    const b=x.reduce((a,v,i)=>a+v*y[i],0)/x.reduce((a,v)=>a+v*v,0), r2=1-x.reduce((a,v,i)=>a+(y[i]-b*v)**2,0)/y.reduce((a,v)=>a+(v-my)**2,0);
    const r=A.K.recline.res(); assert.equal(r.lines.find(l=>l[0]==='R²')[1],A.fmt(r2,4),'ejemplo '+(e+9)); assert.ok(r.calc.includes(`R² = ${A.fmt(r2,4)}`));
  }
  // ejemplo 10: 0,7548 (antes 0,9940, más que el 0,9825 de la recta libre aunque el ajuste es mucho peor)
  setup('recline',1,{origin:true}); assert.equal(A.K.recline.res().lines.find(l=>l[0]==='R²')[1],'0,7548');
  setup('recline',1,{origin:false}); assert.equal(A.K.recline.res().lines.find(l=>l[0]==='R²')[1],'0,9825');
});

test('Thiem-Dupuit: los descensos s ≥ H₀ no se ajustan ni se dibujan, y se avisan',()=>{
  // ejemplo 7 (H₀ = 22 m, Q = 432 m³/d) con una lectura imposible s = 23 m a 5 m, que antes entraba en la recta
  const ds=setup('dupuit',0), d=A.EXAMPLES['libre.dist'][0].d; ds.txt=tsv([[5,23],...d.data]); A.draw();
  // K con los tres puntos válidos: mínimos cuadrados exactos de H₀² − h² contra ln r
  const X=d.data.map(p=>Math.log(p[0])), Y=d.data.map(p=>22*22-(22-p[1])**2), mx=X.reduce((a,v)=>a+v,0)/3, my=Y.reduce((a,v)=>a+v,0)/3;
  const K=-432/(Math.PI*X.reduce((a,v,i)=>a+(v-mx)*(Y[i]-my),0)/X.reduce((a,v)=>a+(v-mx)**2,0));
  const r=A.K.dist.res(); near(cnum(r,'Permeabilidad K'),K,4e-3,'K'); assert.equal(cell(r,'Puntos usados'),'3');
  assert.match(r.calc,/<p class="bad">El descenso máximo \(23,0 m\) alcanza o supera H₀ = 22,0 m/); assert.ok(r.calcT.some(l=>/alcanza o supera H₀/.test(l)));
  assert.equal((A.K.dist.draw(800,500).svg.match(/<circle class="p[tx]"/g)||[]).length,3,'la lectura imposible no se dibuja');
  // con H₀ = 0,4 m queda un solo punto válido: no hay ajuste y el gráfico dice por qué
  ds.D='0,4'; assert.equal(A.K.dist.res(),null); assert.match(A.K.dist.draw(800,500).svg,/alcanza o supera H₀ = 0,400 m/);
});

test('Hantush-Jacob: el nivel del aviso coincide con el r/L que se muestra, y k.hjbad no da el sesgo por seguro',()=>{
  // descensos exactos de De Glee (scipy k0): Q = 761 m³/d, T = 2000 m²/d, L = 1000 m, seis r log-espaciados; antes 0,050 salía
  // con el aviso de r/L > 0,05 y 0,16 con el de r/L < 0,16
  const CASES=[
    ['0,050','ok','k.hjgood',[[5,0.3278809796],[7.94025,0.2998755181],[12.6095,0.271874336],[20.0246,0.243882924],[31.8,0.2159135745],[50.5,0.1879933722]]],
    ['0,15','bad','k.hjwarn',[[100,0.1469795524],[109.856,0.1413770427],[120.684,0.135789635],[132.578,0.1302197317],[145.645,0.124670086],[160,0.1191438447]]],
    ['0,16','bad','k.hjbad',[[5,0.3278809796],[9.98747,0.2859872063],[19.9499,0.2441088894],[39.8498,0.2022829086],[79.5997,0.1606285727],[159,0.1195116333]]],
    ['0,39','bad','k.hjbad',[[100,0.1469795524],[135.096,0.1291073096],[182.509,0.1114518171],[246.563,0.09413719048],[333.096,0.07734684745],[450,0.06134054531]]]];
  const ds=setup('hj',0);
  for(const [shown,cls,key,data] of CASES){
    Object.assign(ds,{Q:'761',Qu:'1',Dp:'',txt:tsv(data),off:[]});
    const m=A.K.dist.res().calc.match(/<p class="(ok|bad)">r\/L máximo de los puntos usados = ([\d,]+): (.*?)<\/p>/);
    assert.ok(m,shown); assert.equal(m[2],shown); assert.equal(m[1],cls,shown); assert.equal(m[3],esc(A.I18N[key][0]),shown);
  }
  A.I18N['k.hjbad'].forEach((t,i)=>assert.match(t,[/pueden quedar muy sobrestimados/,/may be strongly overestimated/,/podem ficar muito superestimados/][i]));
});

test('Cálculo para el informe: las constantes llevan el separador decimal del idioma, también con los avisos',()=>{
  const s=A.st(), MK=['thiem','jdist','hj','deglee','dupuit','recline','reccurve'];
  const all=lang=>{ const out=[]; s.lang=lang;
    for(const mk of MK) for(let e=0;e<A.EXAMPLES[A.METHODS[mk].ds].length;e++) for(const [origin,leaky] of [[true,true],[false,false]]){
      Object.assign(s.opt,{origin,leaky,res:'s',view:'abaco'}); const k=A.method(mk); A.example(e); k.draw(800,500); const r=k.res(); if(r) out.push(...r.calcT.map(l=>[`${mk} ${e+1}`,l]));
    }
    // con avisos: De Glee con L en su cota, Thiem-Dupuit con s ≥ H₀ y la curva de recuperación con r/L en su cota o en el pozo de bombeo
    let k=A.method('deglee'), ds=A.example(0); ds.txt=tsv([[10,0.06],[30,0.15],[90,0.3],[200,0.5]]); k.draw(800,500); out.push(...k.res().calcT.map(l=>['deglee cota',l]));
    k=A.method('dupuit'); ds=A.example(0); ds.txt=tsv([[5,23],[10,0.7],[30,0.42],[70,0.21]]); k.draw(800,500); out.push(...k.res().calcT.map(l=>['dupuit s ≥ H₀',l]));
    s.opt.leaky=true; k=A.method('reccurve');
    for(const [r,data] of [['30',THEIS30],['0,1',WELL01]]){ ds=A.example(2); Object.assign(ds,{tp:'1440',r,txt:tsv(data)}); k.draw(800,500); out.push(...k.res().calcT.map(l=>['reccurve r = '+r,l])); }
    return out;
  };
  // cada línea pasa por el generador de PDF sin caracteres que no pueda escribir (saldrían como '?')
  const pdfOk=l=>{ const d=PDF.create(); d.page(); d.font(false,8.6).text(15,20,l); return ![...Buffer.from(d.save('x')).toString('latin1').matchAll(/\(((?:[^()\\]|\\.)*)\) Tj/g)].some(m=>m[1].includes('?')); };
  for(const lang of ['es','en','pt']){ const L=all(lang); assert.ok(L.length>25);
    for(const [id,l] of L){ if(lang!=='en') assert.doesNotMatch(l,/\d\.\d/,`${lang} ${id}: ${l}`); assert.ok(pdfOk(l),`${lang} ${id}, PDF: ${l}`); }
    for(const key of ['k.dgLhi','k.sD','k.rcbnd','k.rcS0','k.rcLlo','k.rcrw']){
      const frag=A.I18N[key][['es','en','pt'].indexOf(lang)].split(/\{\d\}/).sort((a,b)=>b.length-a.length)[0].slice(0,20);
      assert.ok(L.some(([,l])=>l.includes(frag)),`${lang}: falta el aviso ${key}`);
    }
  }
  const es=all('es').map(x=>x[1]).join('\n'), en=all('en').map(x=>x[1]).join('\n');
  for(const c of ['2,303·Q','2,25·T','r0/1,123']) assert.ok(es.includes(c),c);
  for(const c of ['2.303·Q','2.25·T','r0/1.123']) assert.ok(en.includes(c),c);
  s.lang='es';
});

test('Sin cuelgues con escalas no finitas: De Glee (vista de datos) con L o A infinitos y recuperación con tp = 1e300',()=>{
  // en un proceso aparte con tiempo límite, porque antes el bucle de marcas no terminaba (más de 8 s, la pestaña quedaba colgada)
  const code=`const {loadApp}=require(${JSON.stringify(path.join(__dirname,'helpers','load-app.js'))}); const A=loadApp(), s=A.st(); s.lang='es';
    const out=[], t0=Date.now(); A.method('deglee'); s.opt.view='data'; A.example(0); out.push(A.K.deglee.draw(800,500).svg);
    for(const k of ['L','A']){ const m=A.DS().m.deglee, v=m[k]; m[k]=Infinity; m.auto=false; out.push(A.K.deglee.draw(800,500).svg); m[k]=v; }
    for(const mk of ['recline','reccurve']){ A.method(mk); A.example(2); Object.assign(A.DS(),{tp:'1e300',txt:'0,000000001\\t0,5\\n0,00000001\\t0,4\\n0,0000001\\t0,3'}); out.push(A.K[mk].draw(800,500).svg); }
    console.log(JSON.stringify({ms:Date.now()-t0,n:out.length,nan:out.some(x=>/NaN/.test(x))}));`;
  const p=spawnSync(process.execPath,['-e',code],{timeout:30000,encoding:'utf8'});
  assert.equal(p.signal,null,'el dibujo no terminó'); assert.equal(p.status,0,p.stderr);
  const o=JSON.parse(p.stdout.trim().split('\n').pop()); assert.equal(o.n,5); assert.equal(o.nan,false); assert.ok(o.ms<5000,`tardó ${o.ms} ms`);
});
